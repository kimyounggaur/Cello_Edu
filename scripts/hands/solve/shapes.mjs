#!/usr/bin/env node
/**
 * 3D 모델에서 공용 손과 첼로의 모양을 꺼내, 손 자세를 푸는 파이썬이 읽을 수 있게 적는다.
 *
 *   node scripts/hands/solve/shapes.mjs     → node_modules/.cache/hands-solve/shapes.json · shapes.bin
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Texture, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const WORK = join(ROOT, 'node_modules', '.cache', 'hands-solve');
const CELLO_PARTS = ['Neck', 'Fingerboard', 'Nut', 'TopPlate', 'Ribs'];

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
loader.register(({ json }) => {
  for (const texture of json.textures) delete texture.extensions; // 그림은 읽지 않는다
  return { name: 'no-textures', loadTexture: async () => new Texture() };
});
const file = readFileSync(join(ROOT, 'public', 'models', 'hands', 'cello-hands.glb'));
const { scene } = await loader.parseAsync(new Uint8Array(file).buffer, '');
scene.updateMatrixWorld(true);

const arrays = {};
const parts = [];
let offset = 0;
function put(name, values, shape, type = 'float') {
  const data = type === 'float' ? Float32Array.from(values) : Int32Array.from(values);
  arrays[name] = { offset, length: data.length, type, shape };
  parts.push(Buffer.from(data.buffer));
  offset += data.byteLength;
}
/** 정수로 줄여 적은 값까지 풀어서 꺼낸다. */
const valuesOf = (attribute) =>
  Array.from({ length: attribute.count * attribute.itemSize }, (_, i) =>
    attribute.getComponent(Math.floor(i / attribute.itemSize), i % attribute.itemSize),
  );

const root = scene.getObjectByName('MasterHand_R');
let hand;
root.traverse((node) => {
  if (node.isSkinnedMesh) hand = node;
});
const { geometry, skeleton } = hand;
const { position, skinIndex, skinWeight } = geometry.attributes;
const { bones, boneInverses } = skeleton;
const morphs = geometry.morphAttributes.position;
put('position', valuesOf(position), [position.count, 3]);
put('skinIndex', valuesOf(skinIndex), [position.count, 4], 'int');
put('skinWeight', valuesOf(skinWeight), [position.count, 4]);
put('morph', morphs.flatMap(valuesOf), [morphs.length, position.count, 3]);
put(
  'bonePosition',
  bones.flatMap((bone) => bone.position.toArray()),
  [bones.length, 3],
);
put(
  'boneTurn',
  bones.flatMap((bone) => bone.quaternion.toArray()),
  [bones.length, 4],
);
put(
  'boneInverse',
  boneInverses.flatMap((matrix) => matrix.toArray()),
  [bones.length, 4, 4],
);
put('bind', hand.bindMatrix.toArray(), [4, 4]);

// 첼로는 월드 좌표(m, Y가 위) → 첼로 좌표(mm). 뜻은 celloGeometry.ts에 있다.
const point = new Vector3();
for (const name of CELLO_PARTS) {
  const { geometry: shape, matrixWorld } = scene.getObjectByName(name);
  const { count } = shape.attributes.position;
  const places = Array.from({ length: count }, (_, i) => {
    const { x, y, z } = point.fromBufferAttribute(shape.attributes.position, i).applyMatrix4(matrixWorld);
    return [x * 1000, -z * 1000, y * 1000];
  });
  put(name, places.flat(), [count, 3]);
  put(`${name}Faces`, shape.index.array, [shape.index.count / 3, 3], 'int');
}

const names = Object.entries(hand.morphTargetDictionary).sort((a, b) => a[1] - b[1]);
mkdirSync(WORK, { recursive: true });
writeFileSync(join(WORK, 'shapes.bin'), Buffer.concat(parts));
writeFileSync(
  join(WORK, 'shapes.json'),
  JSON.stringify({
    arrays,
    bones: bones.map(({ name }) => name),
    parents: bones.map(({ parent }) => bones.indexOf(parent)),
    morphs: names.map(([name]) => name),
    drivers: root.userData.drivers,
  }),
);
console.info(`손 정점 ${position.count}개, 보정 모양 ${morphs.length}개, 첼로 부품 ${CELLO_PARTS.length}개 → ${WORK}`);
