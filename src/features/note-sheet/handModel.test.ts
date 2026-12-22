/// <reference types="node" />
/**
 * 3D 모델 파일(cello-hands.glb)과 3D 보기 코드(handPose·handScene)가 서로 맞물리는지 확인한다.
 * 실제 파일을 three.js로 열어 운지를 바꿔 본다. 그리지는 않으므로 WebGL이 필요 없다.
 * 손끝·현·활의 위치를 정밀하게 재는 검사는 `npm run hands:check`가 맡는다.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Material, type Mesh, type Object3D, PerspectiveCamera, type SkinnedMesh, Texture, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, test } from 'vitest';
import manifest from '../../data/hands/manifest.json';
import { createHandPoser } from './handPose';
import { HAND_CAMERAS, type HandCameraName, presetFromModelCamera } from './handScene';

const PADS = ['', 'L_index-finger-pad', 'L_middle-finger-pad', 'L_ring-finger-pad', 'L_pinky-finger-pad'];
const STRINGS = ['C', 'G', 'D', 'A'];

let gltf: GLTF;
let model: Object3D;
const node = (name: string) => {
  const found = model.getObjectByName(name);
  if (!found) throw new Error(`3D 모델에 ${name}이(가) 없다`);
  return found;
};
const placeOf = (name: string) => node(name).getWorldPosition(new Vector3());
const materialOf = (name: string) => ((node(name) as Mesh).material as Material).name;

beforeAll(async () => {
  const file = readFileSync(resolve(process.cwd(), 'public/models/hands/cello-hands.glb'));
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder); // 모델이 meshopt로 압축돼 있어, 이 줄이 없으면 열리지 않는다.
  // jsdom은 그림을 풀지 못하므로 텍스처만 빈 것으로 바꿔 끼운다.
  loader.register(() => ({ name: 'blank-textures', loadTexture: async () => new Texture() }));
  gltf = await loader.parseAsync(new Uint8Array(file).buffer, '');
  model = gltf.scene;
});

describe('3D 모델 파일', () => {
  test('운지 84개가 매니페스트와 같은 순서로 들어 있고, 시간표의 t초가 t번째 운지다', () => {
    const { poses, clip } = node('CelloFingering').userData as { poses: string[]; clip: string };
    expect(poses).toEqual(manifest.placements.map((placement) => placement.id));
    const timetable = gltf.animations.find((animation) => animation.name === clip);
    expect(timetable?.duration).toBe(poses.length - 1);
  });

  test('왼손은 뼈대가 달린 메시이고, 손톱도 같은 뼈대를 쓴다', () => {
    const [hand, nails] = ['LeftHand', 'LeftHand_Nails'].map((name) => node(name) as SkinnedMesh);
    expect(hand.isSkinnedMesh).toBe(true);
    expect(hand.skeleton.bones).toHaveLength(21);
    expect(nails.skeleton.bones).toEqual(hand.skeleton.bones);
  });

  test('활과 오른손은 한 덩어리(BowRig)로 숨길 수 있다', () => {
    const rig = node('BowRig');
    for (const name of ['Bow', 'RightHand', 'RightHand_Nails']) expect(rig.getObjectByName(name), name).toBeDefined();
  });

  test('카메라 3개는 모두 정사각 비율의 원근 카메라다', () => {
    for (const { node: name } of Object.values(HAND_CAMERAS)) {
      const camera = node(name) as PerspectiveCamera;
      expect(camera, name).toBeInstanceOf(PerspectiveCamera);
      expect(camera.aspect).toBe(1);
      expect(camera.fov).toBeGreaterThan(15);
      expect(camera.fov).toBeLessThan(70);
    }
  });
});

describe('운지 바꾸기', () => {
  test('84개 운지 모두에서 누르는 손가락이 현 위의 그 자리에 놓이고, 울리는 현만 금빛이 된다', () => {
    const poser = createHandPoser(model, gltf.animations);
    for (const { id, string, finger } of manifest.placements) {
      poser.show(id);
      for (let pressing = 1; pressing <= finger; pressing += 1) {
        const gap = placeOf(PADS[pressing]).distanceTo(placeOf(`String_${string}_Stop${pressing}`));
        expect(gap * 1000, `${id}: ${pressing}번 손가락`).toBeLessThan(2); // mm
      }
      const golden = STRINGS.filter((name) => materialOf(`String_${name}_Sounding`) === 'SoundingString');
      expect(golden, id).toEqual([string]);
    }
  });

  test('소리 나는 현 표시를 끄면 운지를 바꿔도 꺼져 있고, 켜면 지금 울리는 현에 돌아온다', () => {
    const poser = createHandPoser(model, gltf.animations);
    poser.show('A-p1-2');
    poser.setSoundingHighlight(false);
    poser.show('D-p4-4');
    for (const name of STRINGS) expect(materialOf(`String_${name}_Sounding`)).toBe(materialOf(`String_${name}`));
    poser.setSoundingHighlight(true);
    expect(materialOf('String_D_Sounding')).toBe('SoundingString');
    expect(materialOf('String_A_Sounding')).toBe(materialOf('String_A'));
  });

  test('모델에 없는 운지는 조용히 넘어가지 않고 알린다', () => {
    const poser = createHandPoser(model, gltf.animations);
    expect(() => poser.show('A-p9-1')).toThrow('A-p9-1');
  });

  test('보는 위치가 손을 따라간다: 왼손 시점은 포지션을, 오른손 시점은 현을 따라 옮겨 간다', () => {
    const poser = createHandPoser(model, gltf.animations);
    const presetAt = (id: string, name: HandCameraName) => {
      poser.show(id);
      const preset = presetFromModelCamera(model, name);
      if (!preset) throw new Error(`${name} 시점이 없다`);
      return preset;
    };
    const moved = (name: HandCameraName, from: string, to: string) =>
      presetAt(from, name).position.distanceTo(presetAt(to, name).position);

    expect(moved('left', 'A-p1-1', 'A-p4-1')).toBeGreaterThan(0.05); // m
    expect(moved('left', 'A-p1-1', 'C-p1-4')).toBeLessThan(0.0001);
    expect(moved('right', 'A-p1-1', 'C-p1-1')).toBeGreaterThan(0.005);
    expect(moved('overview', 'A-p1-1', 'C-p4-4')).toBeLessThan(0.0001);

    // 돌려 볼 때의 중심은 손 가까이에 있다.
    const { target } = presetAt('A-p4-4', 'left');
    expect(target.distanceTo(placeOf('L_middle-finger-metacarpal'))).toBeLessThan(0.1);
  });
});
