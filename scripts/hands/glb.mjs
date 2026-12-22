/**
 * GLB를 읽고 쓰는 최소한의 도구. 손 모양 모델에 필요한 것(양자화 메시, 스킨, 보정 모양, 자세 시간표, meshopt 압축)만 다룬다.
 */
import { readFile } from 'node:fs/promises';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { IDENTITY, fromTRS, multiply } from './affine.mjs';

const COMPONENT = {
  5120: { array: Int8Array, max: 127 },
  5121: { array: Uint8Array, max: 255 },
  5122: { array: Int16Array, max: 32767 },
  5123: { array: Uint16Array, max: 65535 },
  5125: { array: Uint32Array, max: 1 },
  5126: { array: Float32Array, max: 1 },
};
const ITEM_SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const MESHOPT = 'EXT_meshopt_compression';

const align4 = (value) => (value + 3) & ~3;

// ───────────────────────────── 읽기 ─────────────────────────────

/** GLB 하나를 연다. 접근자는 처음 쓸 때 풀고, 정수 값을 그대로(양자화 전 단위로) 돌려준다. */
export async function openGlb(path) {
  await MeshoptDecoder.ready;
  const file = await readFile(path);
  if (file.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${path}: GLB가 아닙니다`);
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
  const binary = file.subarray(20 + jsonLength + 8);

  const views = new Map();
  const readView = (index) => {
    if (views.has(index)) return views.get(index);
    const view = json.bufferViews[index];
    const packed = view.extensions?.[MESHOPT];
    let bytes;
    if (packed) {
      bytes = new Uint8Array(packed.count * packed.byteStride);
      const offset = packed.byteOffset ?? 0;
      const source = new Uint8Array(binary.subarray(offset, offset + packed.byteLength));
      MeshoptDecoder.decodeGltfBuffer(bytes, packed.count, packed.byteStride, source, packed.mode, packed.filter);
    } else {
      const offset = view.byteOffset ?? 0;
      bytes = new Uint8Array(binary.subarray(offset, offset + view.byteLength));
    }
    views.set(index, bytes);
    return bytes;
  };

  /** { array(빈틈없이 편 값), itemSize, count, componentType, normalized, scale(정규화 정수를 실수로 바꾸는 배율) } */
  const readAccessor = (index) => {
    const accessor = json.accessors[index];
    const { array: ArrayType, max } = COMPONENT[accessor.componentType];
    const itemSize = ITEM_SIZE[accessor.type];
    const bytes = readView(accessor.bufferView);
    const size = ArrayType.BYTES_PER_ELEMENT;
    const stride = json.bufferViews[accessor.bufferView].byteStride ?? itemSize * size;
    const array = new ArrayType(accessor.count * itemSize);
    const source = new DataView(bytes.buffer, bytes.byteOffset + (accessor.byteOffset ?? 0));
    const read = {
      5120: 'getInt8',
      5121: 'getUint8',
      5122: 'getInt16',
      5123: 'getUint16',
      5125: 'getUint32',
      5126: 'getFloat32',
    }[accessor.componentType];
    for (let item = 0; item < accessor.count; item += 1)
      for (let part = 0; part < itemSize; part += 1)
        array[item * itemSize + part] = source[read](item * stride + part * size, true);
    const { componentType, normalized = false } = accessor;
    return { array, itemSize, count: accessor.count, componentType, normalized, scale: normalized ? 1 / max : 1 };
  };

  const parents = new Map();
  json.nodes.forEach((node, index) => (node.children ?? []).forEach((child) => parents.set(child, index)));
  const nodeIndex = (name) => {
    const index = json.nodes.findIndex((node) => node.name === name);
    if (index < 0) throw new Error(`${path}: 노드 ${name}이(가) 없습니다`);
    return index;
  };

  return {
    path,
    json,
    parents,
    byteLength: file.length,
    readView,
    readAccessor,
    nodeIndex,
    hasNode: (name) => json.nodes.some((node) => node.name === name),
  };
}

/** 노드의 월드 배치. `override(번호)`가 { translation, rotation }을 주면 그 값을 파일 값 대신 쓴다(자세 적용). */
export function worldMatrices(glb, override = () => undefined) {
  const { json, parents } = glb;
  const cache = new Map();
  const visit = (index) => {
    if (cache.has(index)) return cache.get(index);
    const node = { ...json.nodes[index], ...override(index) };
    const local = fromTRS(node.translation, node.rotation, node.scale);
    const parent = parents.get(index);
    const world = parent === undefined ? multiply(IDENTITY, local) : multiply(visit(parent), local);
    cache.set(index, world);
    return world;
  };
  json.nodes.forEach((_, index) => visit(index));
  return cache;
}

// ───────────────────────────── 쓰기 ─────────────────────────────

/** 같은 형식의 자료를 한 흐름(stream)에 이어 붙이고, 끝에서 흐름마다 한 번씩 압축한다. */
const STREAMS = {
  image: { compress: false },
  matrix: { compress: false, tight: true },
  index: { stride: 2, mode: 'TRIANGLES', target: 34963, tight: true },
  position: { stride: 8, mode: 'ATTRIBUTES', target: 34962 },
  floatPosition: { stride: 12, mode: 'ATTRIBUTES', target: 34962 },
  normal: { stride: 4, mode: 'ATTRIBUTES', filter: 'OCTAHEDRAL', target: 34962 },
  uv: { stride: 4, mode: 'ATTRIBUTES', target: 34962 },
  color: { stride: 4, mode: 'ATTRIBUTES', target: 34962 },
  joints: { stride: 4, mode: 'ATTRIBUTES', target: 34962 },
  weights: { stride: 8, mode: 'ATTRIBUTES', target: 34962 },
  shape: { stride: 8, mode: 'ATTRIBUTES', target: 34962 },
  shapeNormal: { stride: 4, mode: 'ATTRIBUTES', target: 34962 },
  time: { stride: 4, mode: 'ATTRIBUTES', tight: true },
  translation: { stride: 12, mode: 'ATTRIBUTES', tight: true },
  rotation: { stride: 8, mode: 'ATTRIBUTES', filter: 'QUATERNION', tight: true },
  strength: { mode: 'ATTRIBUTES', tight: true },
};

export class GlbWriter {
  constructor({ generator, compress = true }) {
    this.compress = compress;
    this.json = { asset: { version: '2.0', generator }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [] };
    this.json.accessors = [];
    this.json.bufferViews = [];
    this.streams = new Map();
  }

  /**
   * 자료를 흐름에 덧붙이고 접근자 번호를 돌려준다. `array`는 한 항목에 itemSize개씩 빈틈없이 편 값이고,
   * 흐름의 간격(stride)이 더 넓으면 빈자리를 0으로 채운다. 이미 간격에 맞춰 놓은 값이면 `padded`를 준다.
   */
  accessor(kind, array, { type, normalized, stride, min, max, padded = false }) {
    const config = STREAMS[kind];
    const itemSize = ITEM_SIZE[type];
    const step = stride ?? config.stride ?? itemSize * array.BYTES_PER_ELEMENT;
    const count = padded ? array.byteLength / step : array.length / itemSize;
    const key = stride ? `${kind}:${stride}` : kind;
    if (!this.streams.has(key)) this.streams.set(key, { ...config, stride: step, chunks: [], length: 0 });
    const stream = this.streams.get(key);

    let bytes;
    if (config.tight || padded || itemSize * array.BYTES_PER_ELEMENT === step) {
      bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    } else {
      const width = step / array.BYTES_PER_ELEMENT;
      const spaced = new array.constructor(count * width);
      for (let item = 0; item < count; item += 1)
        spaced.set(array.subarray(item * itemSize, item * itemSize + itemSize), item * width);
      bytes = new Uint8Array(spaced.buffer);
    }
    const byteOffset = stream.length;
    stream.chunks.push(bytes);
    stream.length += bytes.length;

    const componentType = Number(Object.keys(COMPONENT).find((id) => COMPONENT[id].array === array.constructor));
    const accessor = { bufferView: key, componentType, count, type };
    if (byteOffset) accessor.byteOffset = byteOffset;
    if (normalized) accessor.normalized = true;
    if (min) Object.assign(accessor, { min, max });
    return this.json.accessors.push(accessor) - 1;
  }

  image(bytes, { name, mimeType }) {
    const key = `image:${name}`;
    this.streams.set(key, { ...STREAMS.image, chunks: [bytes], length: bytes.length });
    this.json.images ??= [];
    return this.json.images.push({ name, mimeType, bufferView: key }) - 1;
  }

  node(node, parent) {
    const index = this.json.nodes.push(node) - 1;
    if (parent === undefined) this.json.scenes[0].nodes.push(index);
    else (this.json.nodes[parent].children ??= []).push(index);
    return index;
  }

  /** GLB 파일 내용. 흐름마다 압축하고 bufferView 이름을 번호로 바꾼다. */
  async finish() {
    await MeshoptEncoder.ready;
    const { json } = this;
    const parts = [];
    let length = 0;
    let unpacked = 0;
    const push = (bytes) => {
      const offset = length;
      parts.push(bytes, new Uint8Array(align4(bytes.length) - bytes.length));
      length += align4(bytes.length);
      return offset;
    };
    const numbers = new Map();
    for (const [key, stream] of this.streams) {
      const bytes = Buffer.concat(stream.chunks);
      const view = { buffer: 0, byteOffset: 0, byteLength: bytes.length };
      if (stream.stride && !stream.tight) view.byteStride = stream.stride;
      if (stream.target) view.target = stream.target;
      if (this.compress && stream.compress !== false) {
        const count = bytes.length / stream.stride;
        const packed = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(bytes), count, stream.stride, stream.mode);
        const extension = { buffer: 0, byteOffset: push(packed), byteLength: packed.length, byteStride: stream.stride };
        Object.assign(extension, { count, mode: stream.mode }, stream.filter && { filter: stream.filter });
        Object.assign(view, { buffer: 1, byteOffset: unpacked, extensions: { [MESHOPT]: extension } });
        unpacked += align4(bytes.length);
      } else {
        view.byteOffset = push(bytes);
      }
      numbers.set(key, json.bufferViews.push(view) - 1);
    }
    for (const holder of [...json.accessors, ...(json.images ?? [])])
      holder.bufferView = numbers.get(holder.bufferView);
    json.buffers = [{ byteLength: length }];
    if (unpacked) {
      json.buffers.push({ byteLength: unpacked, extensions: { [MESHOPT]: { fallback: true } } });
      for (const list of ['extensionsUsed', 'extensionsRequired']) json[list] = [...(json[list] ?? []), MESHOPT];
    }

    const text = Buffer.from(JSON.stringify(json));
    const jsonChunk = Buffer.concat([text, Buffer.alloc(align4(text.length) - text.length, 0x20)]);
    const header = Buffer.alloc(20);
    header.write('glTF', 0, 'latin1');
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(20 + jsonChunk.length + 8 + length, 8);
    header.writeUInt32LE(jsonChunk.length, 12);
    header.write('JSON', 16, 'latin1');
    const binaryHeader = Buffer.alloc(8);
    binaryHeader.writeUInt32LE(length, 0);
    binaryHeader.write('BIN\0', 4, 'latin1');
    return Buffer.concat([header, jsonChunk, binaryHeader, ...parts]);
  }
}

/**
 * 단위 법선(실수 3개씩) → 4바이트 간격의 8비트 값. 압축할 때는 meshopt OCTAHEDRAL 필터가 받는 모양으로 접는다.
 * 결과는 이미 간격에 맞춰져 있으므로 accessor()에 `padded: true`로 넘긴다.
 */
export function packNormals(normals, compress) {
  const count = normals.length / 3;
  const vectors = new Float32Array(count * 4);
  for (let item = 0; item < count; item += 1) vectors.set(normals.subarray(item * 3, item * 3 + 3), item * 4);
  if (!compress) return Int8Array.from(vectors, (value) => Math.round(value * 127));
  const packed = MeshoptEncoder.encodeFilterOct(vectors, count, 4, 8);
  return new Int8Array(packed.buffer, packed.byteOffset, count * 4);
}

/** 쿼터니언(실수 4개씩) → 16비트 값. 압축할 때는 meshopt QUATERNION 필터가 받는 모양이다. */
export function packRotations(rotations, compress) {
  if (!compress) return Int16Array.from(rotations, (value) => Math.round(value * 32767));
  const packed = MeshoptEncoder.encodeFilterQuat(Float32Array.from(rotations), rotations.length / 4, 8, 16);
  return new Int16Array(packed.buffer, packed.byteOffset, rotations.length);
}

export const encoderReady = MeshoptEncoder.ready;
