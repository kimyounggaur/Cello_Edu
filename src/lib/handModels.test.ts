/// <reference types="node" />
/**
 * 3D 모델(GLB) 계약 테스트 — 3D 보기(HandViewer3D)가 믿고 쓰는 노드 이름·구조가 84개 파일 모두에 있는지 확인한다.
 * GLB 안의 JSON만 읽으므로 three.js나 WebGL 없이 돌고, 84개를 모두 읽어도 1초 안팎이다.
 */
import { closeSync, openSync, readSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import manifest from '../data/hands/manifest.json';

const MODELS = `${resolve(process.cwd(), 'public', 'models', 'hands')}/`;

interface GltfNode {
  name?: string;
  children?: number[];
  mesh?: number;
  camera?: number;
  extras?: Record<string, unknown>;
}
interface GltfJson {
  extensionsRequired?: string[];
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: GltfNode[];
  cameras?: { type: string; perspective?: { yfov: number; aspectRatio?: number } }[];
}

/** GLB 머리(12바이트) + JSON 청크만 읽는다. 바이너리 청크(1MB)는 읽지 않는다. */
function readGlbJson(file: string): { json: GltfJson; totalBytes: number } {
  const fd = openSync(file, 'r');
  try {
    const head = Buffer.alloc(20);
    readSync(fd, head, 0, 20, 0);
    expect(head.toString('ascii', 0, 4), `${file}: glTF 머리말`).toBe('glTF');
    expect(head.readUInt32LE(4), `${file}: glTF 버전`).toBe(2);
    expect(head.toString('ascii', 16, 20), `${file}: 첫 청크는 JSON`).toBe('JSON');
    const jsonLength = head.readUInt32LE(12);
    const body = Buffer.alloc(jsonLength);
    readSync(fd, body, 0, jsonLength, 20);
    return { json: JSON.parse(body.toString('utf8')) as GltfJson, totalBytes: head.readUInt32LE(8) };
  } finally {
    closeSync(fd);
  }
}

const namesOf = (json: GltfJson) => new Set(json.nodes.map((node) => node.name).filter(Boolean) as string[]);

describe('GLB 3D 모델 84개의 구조', () => {
  test.each(manifest.placements.map((placement) => [placement.id, placement] as const))(
    '%s: 3D 보기가 쓰는 노드·카메라·확장이 있다',
    (id, placement) => {
      const { json, totalBytes } = readGlbJson(`${MODELS}${id}.glb`);
      expect(totalBytes).toBe(placement.glbBytes);

      // 최상위는 CelloFingering 하나이고, extras가 파일 이름과 같은 말을 한다.
      const root = json.nodes[json.scenes[json.scene ?? 0].nodes[0]];
      expect(json.scenes[json.scene ?? 0].nodes).toHaveLength(1);
      expect(root.name).toBe('CelloFingering');
      expect(root.extras).toMatchObject({
        id,
        string: placement.string,
        position: placement.position,
        finger: placement.finger,
        soundingString: `String_${placement.string}_Sounding`,
      });

      // 3D 보기가 이름으로 찾는 노드들
      const names = namesOf(json);
      for (const name of [
        'LeftHand',
        'LeftHand_Nails',
        'RightHand',
        'RightHand_Nails',
        'Bow',
        'Strings',
        `String_${placement.string}`,
        `String_${placement.string}_Sounding`,
        'Cam_LeftHand',
        'Cam_RightHand',
        'Cam_Overview',
      ]) {
        expect(names.has(name), `${id}에 노드 ${name}이(가) 있어야 한다`).toBe(true);
      }

      // 카메라 3개는 모두 원근 카메라(정사각 비율)
      const cameraNodes = json.nodes.filter((node) => node.camera !== undefined);
      expect(cameraNodes.map((node) => node.name).sort()).toEqual(['Cam_LeftHand', 'Cam_Overview', 'Cam_RightHand']);
      for (const camera of json.cameras ?? []) {
        expect(camera.type).toBe('perspective');
        expect(camera.perspective?.aspectRatio).toBe(1);
        expect(camera.perspective?.yfov).toBeGreaterThan(0.3);
        expect(camera.perspective?.yfov).toBeLessThan(1.2);
      }

      // meshopt 디코더가 꼭 필요하다는 사실(코드가 setMeshoptDecoder를 부르는 이유)이 바뀌면 알려 준다.
      expect(json.extensionsRequired).toContain('EXT_meshopt_compression');
    },
  );

  test('소리 나는 현(String_X_Sounding)은 지금 누르는 현 하나뿐이다', () => {
    for (const placement of manifest.placements) {
      const { json } = readGlbJson(`${MODELS}${placement.id}.glb`);
      const sounding = [...namesOf(json)].filter((name) => name.endsWith('_Sounding'));
      expect(sounding, placement.id).toEqual([`String_${placement.string}_Sounding`]);
    }
  });
});
