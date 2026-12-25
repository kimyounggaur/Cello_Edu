/// <reference types="node" />
/**
 * 실제 3D 모델 파일을 열고, 손의 살이 어디에 있는지 mm로 재는 도구. 그리지 않으므로 WebGL이 필요 없다.
 * 살은 뼈와 보정 모양까지 입힌 정점의 자리다. 화면에 보이는 바로 그 겉면이다.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Mesh, type Object3D, type SkinnedMesh, Texture, Vector3 } from 'three';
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
export function placesOf(mesh: Mesh, vertices: number[]): Point[] {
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

const CELL = 10;
const cellOf = (value: number) => Math.floor(value / CELL);
/** 메시의 세모들을 앞에서 본 칸에 나눠 담고, (x, z) 자리에서 만나는 겉면들의 y를 찾는 함수를 만든다(첼로 좌표, mm). */
function surfacesOf(model: Object3D, name: string) {
  const { geometry, matrixWorld } = model.getObjectByName(name) as Mesh;
  const index = geometry.getIndex();
  if (!index) throw new Error(`${name}에 세모 번호가 없다`);
  const corner = (i: number): Point => {
    const { x, y, z } = vertex
      .fromBufferAttribute(geometry.attributes.position, index.getX(i))
      .applyMatrix4(matrixWorld);
    return [x * 1000, -z * 1000, y * 1000];
  };
  const cells = new Map<string, Point[][]>();
  for (let i = 0; i < index.count; i += 3) {
    const face = [corner(i), corner(i + 1), corner(i + 2)];
    const [xs, zs] = [face.map((point) => cellOf(point[0])), face.map((point) => cellOf(point[2]))];
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1)
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1) {
        const cell = cells.get(`${x},${z}`);
        if (cell) cell.push(face);
        else cells.set(`${x},${z}`, [face]);
      }
  }
  return (x: number, z: number) =>
    (cells.get(`${cellOf(x)},${cellOf(z)}`) ?? []).flatMap(([a, b, c]) => {
      const area = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / area;
      const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / area;
      return u >= 0 && v >= 0 && u + v <= 1 ? [u * a[1] + v * b[1] + (1 - u - v) * c[1]] : [];
    });
}

/**
 * 첼로 몸통 속으로 들어간 깊이(첼로 좌표, mm)를 재는 함수를 만든다. 앞판 겉면과 뒤판 겉면 사이에 있으면 양수다.
 * 몸통은 속이 빈 껍데기라, 앞에서 볼 때 두 판이 겹치는 자리에서 앞뒤를 견준다. 몸통 둘레 밖이면 -Infinity다.
 */
export function openBody(model: Object3D) {
  const [top, back] = [surfacesOf(model, 'TopPlate'), surfacesOf(model, 'BackPlate')];
  return ([x, y, z]: Point) => {
    const [front, rear] = [top(x, z), back(x, z)];
    return front.length && rear.length ? Math.min(y - Math.min(...front), Math.max(...rear) - y) : -Infinity;
  };
}

/** 목 뒤의 겉면에서 뒤로 떨어진 거리(첼로 좌표, mm)를 재는 함수를 만든다. 파고들었으면 음수, 목 둘레 밖이면 Infinity다. */
export function openNeck(model: Object3D) {
  const neck = surfacesOf(model, 'Neck');
  return ([x, y, z]: Point) => {
    const faces = neck(x, z);
    return faces.length ? y - Math.max(...faces) : Infinity;
  };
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
