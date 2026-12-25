/**
 * GLB 여러 개에서 필요한 노드만 골라 하나로 잇는 도구.
 * 정점 자료는 풀었다가 다시 압축하지 않고 바이트 그대로 옮긴다(다시 압축하면 손끝의 자리가 조금씩 어긋날 수 있다).
 */
import { readFile } from 'node:fs/promises';

const MESHOPT = 'EXT_meshopt_compression';
const WEBP = 'EXT_texture_webp';

const align4 = (value) => (value + 3) & ~3;
const padded = (bytes, fill = 0) => Buffer.concat([bytes, Buffer.alloc(align4(bytes.length) - bytes.length, fill)]);

/** @returns {Promise<{ json: object, binary: Buffer }>} */
export async function readGlb(path) {
  const file = await readFile(path);
  if (file.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${path}: GLB가 아닙니다`);
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
  return { json, binary: file.subarray(20 + jsonLength + 8) };
}

export class GlbBuilder {
  constructor(generator) {
    this.json = { asset: { version: '2.0', generator }, scene: 0, scenes: [{ nodes: [] }] };
    for (const name of ['nodes', 'meshes', 'skins', 'materials', 'textures', 'images', 'samplers', 'accessors'])
      this.json[name] = [];
    this.json.bufferViews = [];
    this.parts = [];
    this.length = 0;
    this.unpacked = 0; // meshopt로 압축한 자료를 풀었을 때의 크기. 파일에는 자리만 적고 내용은 넣지 않는다
    this.used = new Set();
    this.required = new Set();
  }

  /** 자료를 파일 끝에 붙이고 시작하는 자리를 돌려준다. */
  push(bytes) {
    const offset = this.length;
    this.parts.push(padded(bytes));
    this.length += align4(bytes.length);
    return offset;
  }

  /**
   * 다른 GLB의 장면을 옮긴다. 노드에 매달린 것만 따라오므로, 안 쓰는 그림이나 애니메이션은 저절로 빠진다.
   * @param {{ json: object, binary: Buffer }} source
   * @param {(node: object) => boolean} keep 옮길 노드. false면 그 노드와 거기 매달린 것을 모두 뺀다
   */
  addScene({ json: from, binary }, keep = () => true) {
    const { json } = this;
    const kept = (list) => list.filter((index) => keep(from.nodes[index]));
    const known = new Map();
    /** list[index]를 한 번만 옮기고 새 번호를 돌려준다. 번호부터 정해 두어 서로 가리키는 것(뼈대 ↔ 노드)도 옮길 수 있다. */
    const bring = (list, index, copy) => {
      const key = `${list}/${index}`;
      if (!known.has(key)) {
        const to = json[list].push(null) - 1;
        known.set(key, to);
        json[list][to] = copy(structuredClone(from[list][index]));
      }
      return known.get(key);
    };
    const view = (index) =>
      bring('bufferViews', index, (item) => {
        const packed = item.extensions?.[MESHOPT];
        const { byteOffset = 0, byteLength } = packed ?? item;
        const at = this.push(binary.subarray(byteOffset, byteOffset + byteLength));
        if (!packed) return { ...item, buffer: 0, byteOffset: at };
        Object.assign(packed, { buffer: 0, byteOffset: at });
        Object.assign(item, { buffer: 1, byteOffset: this.unpacked });
        this.unpacked += align4(item.byteLength);
        return item;
      });
    const accessor = (index) =>
      bring('accessors', index, (item) => {
        if (item.sparse) throw new Error('sparse 접근자는 다루지 않습니다');
        return { ...item, bufferView: view(item.bufferView) };
      });
    const image = (index) => bring('images', index, (item) => ({ ...item, bufferView: view(item.bufferView) }));
    const sampler = (index) => bring('samplers', index, (item) => item);
    const texture = (index) =>
      bring('textures', index, (item) => {
        if (item.sampler !== undefined) item.sampler = sampler(item.sampler);
        if (item.source !== undefined) item.source = image(item.source);
        const webp = item.extensions?.[WEBP];
        if (webp) webp.source = image(webp.source);
        return item;
      });
    const material = (index) =>
      bring('materials', index, (item) => {
        for (const slot of textureSlots(item)) slot.index = texture(slot.index);
        return item;
      });
    const attributes = (list) => Object.fromEntries(Object.entries(list).map(([name, i]) => [name, accessor(i)]));
    const mesh = (index) =>
      bring('meshes', index, (item) => {
        for (const primitive of item.primitives) {
          if (primitive.indices !== undefined) primitive.indices = accessor(primitive.indices);
          if (primitive.material !== undefined) primitive.material = material(primitive.material);
          primitive.attributes = attributes(primitive.attributes);
          if (primitive.targets) primitive.targets = primitive.targets.map(attributes);
        }
        return item;
      });
    const node = (index) =>
      bring('nodes', index, (item) => {
        delete item.camera;
        if (item.mesh !== undefined) item.mesh = mesh(item.mesh);
        if (item.skin !== undefined) item.skin = skin(item.skin);
        if (item.children) item.children = kept(item.children).map(node);
        return item;
      });
    const skin = (index) =>
      bring('skins', index, (item) => {
        if (item.inverseBindMatrices !== undefined) item.inverseBindMatrices = accessor(item.inverseBindMatrices);
        if (item.skeleton !== undefined) item.skeleton = node(item.skeleton);
        item.joints = item.joints.map(node);
        return item;
      });

    const roots = kept(from.scenes[from.scene ?? 0].nodes);
    if (roots.length === 0) throw new Error('옮길 노드가 없습니다');
    json.scenes[0].nodes.push(...roots.map(node));
    for (const name of from.extensionsUsed ?? []) this.used.add(name);
    for (const name of from.extensionsRequired ?? []) this.required.add(name);
  }

  /** WebP 그림을 담고 텍스처 번호를 돌려준다. */
  addWebp(bytes, name, sampler) {
    const view = this.json.bufferViews.push({ buffer: 0, byteOffset: this.push(bytes), byteLength: bytes.length }) - 1;
    const source = this.json.images.push({ name, mimeType: 'image/webp', bufferView: view }) - 1;
    this.used.add(WEBP);
    this.required.add(WEBP);
    return this.json.textures.push({ sampler, extensions: { [WEBP]: { source } } }) - 1;
  }

  /** GLB 파일 내용 */
  finish() {
    const { json } = this;
    json.buffers = [{ byteLength: this.length }];
    if (this.unpacked) json.buffers.push({ byteLength: this.unpacked, extensions: { [MESHOPT]: { fallback: true } } });
    json.extensionsUsed = [...this.used].sort();
    json.extensionsRequired = [...this.required].sort();
    const text = padded(Buffer.from(JSON.stringify(json)), 0x20);
    const header = Buffer.alloc(20);
    header.write('glTF', 0, 'latin1');
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(20 + text.length + 8 + this.length, 8);
    header.writeUInt32LE(text.length, 12);
    header.write('JSON', 16, 'latin1');
    const binaryHeader = Buffer.alloc(8);
    binaryHeader.writeUInt32LE(this.length, 0);
    binaryHeader.write('BIN\0', 4, 'latin1');
    return Buffer.concat([header, text, binaryHeader, ...this.parts]);
  }
}

/** 재질 속의 텍스처 자리들(`…Texture: { index }`). 확장 속에 든 것도 찾는다. */
function textureSlots(value) {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) =>
    key.endsWith('Texture') && child?.index !== undefined ? [child] : textureSlots(child),
  );
}
