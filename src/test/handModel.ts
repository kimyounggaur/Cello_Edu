/// <reference types="node" />
/**
 * 실제 3D 모델 파일을 열고, 손의 살이 어디에 있는지 mm로 재는 도구. 그리지 않으므로 WebGL이 필요 없다.
 * 살은 뼈와 보정 모양까지 입힌 정점의 자리다. 화면에 보이는 바로 그 겉면이다.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Object3D, type SkinnedMesh, Texture, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import size from '../data/hands/bowShape.json';
import { frogHalf, frogOutline, stickRadius, stickY } from '../features/hands3d/bowModel';
import type { Point } from '../features/hands3d/celloGeometry';

export async function openHandModel(): Promise<GLTF> {
  const file = readFileSync(resolve(process.cwd(), 'public/models/hands/cello-hands.glb'));
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder); // 모델이 meshopt로 압축돼 있어, 이 줄이 없으면 열리지 않는다.
  // jsdom은 그림을 풀지 못하므로 텍스처만 빈 것으로 바꿔 끼운다(WebP인지 살피는 확장도 함께 지운다).
  loader.register(({ json }) => {
    for (const texture of (json as { textures: { extensions?: object }[] }).textures) delete texture.extensions;
    return { name: 'blank-textures', loadTexture: async () => new Texture() };
  });
  return loader.parseAsync(new Uint8Array(file).buffer, '');
}

/** 뼈 하나(또는 여럿)에 atLeast 넘게 매달린 정점들. every마다 하나씩만 고른다. */
export function fleshOn(mesh: SkinnedMesh, joints: string[], atLeast = 0.5, every = 1) {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const wanted = new Set(joints.map((name) => mesh.skeleton.bones.findIndex((bone) => bone.name === name)));
  const picked: number[] = [];
  for (let i = 0; i < skinIndex.count; i += 1) {
    let weight = 0;
    for (let k = 0; k < 4; k += 1)
      if (wanted.has(skinIndex.getComponent(i, k))) weight += skinWeight.getComponent(i, k);
    if (weight > atLeast) picked.push(i);
  }
  return picked.filter((_, i) => i % every === 0);
}

const vertex = new Vector3();
/** 정점들의 지금 자리(첼로 좌표, mm) */
export function placesOf(mesh: SkinnedMesh, vertices: number[]): Point[] {
  return vertices.map((index) => {
    const { x, y, z } = mesh.getVertexPosition(index, vertex).applyMatrix4(mesh.matrixWorld);
    return [x * 1000, -z * 1000, y * 1000];
  });
}
/** 정점들의 지금 자리(root 좌표, mm) */
export function placesIn(root: Object3D, mesh: SkinnedMesh, vertices: number[]): Point[] {
  return vertices.map((index) => {
    const { x, y, z } = root.worldToLocal(mesh.getVertexPosition(index, vertex).applyMatrix4(mesh.matrixWorld));
    return [x * 1000, y * 1000, z * 1000];
  });
}

const outline = frogOutline();
/** 프로그의 옆모습까지의 거리. 안쪽이 음수다. */
function distanceToOutline(x: number, y: number) {
  let [nearest, inside] = [Infinity, false];
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    nearest = Math.min(nearest, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    if (ay > y !== by > y && x < ax + ((y - ay) / dy) * dx) inside = !inside;
  });
  return inside ? -nearest : nearest;
}
const between = (a: number, b: number) => Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);

/** 활대·가죽·프로그·페룰의 겉면까지의 거리(활 좌표, mm). 안쪽이 음수다. */
export function distanceToBow([x, y, z]: Point) {
  const { stick, leather, winding, button, ferrule } = size;
  const wrap = x > leather.x0 && x < leather.x1 ? leather.add : x >= winding.x0 && x < winding.x1 ? winding.add : 0;
  const parts = [
    between(Math.hypot(y - stickY(x), z) - stickRadius(x) - wrap, Math.max(stick.x0 - x, x - stick.x1)),
    between(Math.hypot(y - stick.y0, z) - button.r, Math.max(button.x0 - x, x - button.x1)),
    between(distanceToOutline(x, y), Math.abs(z) - frogHalf(y)),
    between(
      between(Math.max(ferrule.y0 - y, y - ferrule.y1), Math.abs(z) - ferrule.half),
      Math.max(ferrule.x0 - x, x - ferrule.x1),
    ),
  ];
  return Math.min(...parts);
}
