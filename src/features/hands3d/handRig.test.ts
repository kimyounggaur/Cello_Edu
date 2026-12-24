/// <reference types="node" />
/**
 * 3D 모델 파일(cello-hands.glb)과 3D 보기 코드(handRig·bowPath·views)가 서로 맞물리는지 확인한다.
 * 실제 파일을 three.js로 열어 운지를 바꾸고 음계를 켜 본다. 그리지는 않으므로 WebGL이 필요 없다.
 * 정지 자세의 손끝·현·활을 정밀하게 재는 검사는 `npm run hands:check`가 맡는다.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  type Material,
  Matrix4,
  type Mesh,
  type Object3D,
  PerspectiveCamera,
  type SkinnedMesh,
  Texture,
  Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, test } from 'vitest';
import manifest from '../../data/hands/manifest.json';
import { SCALES, type StringId, noteInfoAt } from '../../lib/celloData';
import { type PlannedNote, planNote, planScale } from '../performance/score';
import { type Cue, handsAt } from '../performance/timeline';
import { HAIR } from './bowPath';
import { type HandRig, createHandRig } from './handRig';
import {
  MODEL_CAMERAS,
  type SingleView,
  bowView,
  fovFor,
  leftHandBall,
  leftHandPoints,
  leftHandView,
  modelView,
} from './views';

const PADS = ['', 'L_index-finger-pad', 'L_middle-finger-pad', 'L_ring-finger-pad', 'L_pinky-finger-pad'];
const STRINGS: StringId[] = ['C', 'G', 'D', 'A'];

let gltf: GLTF;
let model: Object3D;
let rig: HandRig;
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
  rig = createHandRig(model, gltf.animations);
});

describe('3D 모델 파일', () => {
  test('운지 84개가 매니페스트와 같은 순서로 들어 있고, 시간표의 t초가 t번째 운지다', () => {
    const { poses, clip, lifted } = node('CelloFingering').userData as Record<'clip' | 'lifted', string> & {
      poses: string[];
    };
    expect(poses).toEqual(manifest.placements.map((placement) => placement.id));
    for (const name of [clip, lifted]) {
      const timetable = gltf.animations.find((animation) => animation.name === name);
      expect(timetable?.duration, name).toBe(poses.length - 1);
    }
  });

  test('음계가 쓰는 손 틀이 모두 들어 있다', () => {
    const { frames } = node('CelloFingering').userData as { frames: { clip: string; ids: string[] } };
    const used = new Set(SCALES.flatMap((scale) => planScale(scale).map((note) => note.grip)));
    expect(frames.ids).toEqual(expect.arrayContaining([...used]));
    expect(gltf.animations.find(({ name }) => name === frames.clip)?.duration).toBe(frames.ids.length * 2 - 1);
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
    for (const { node: name } of Object.values(MODEL_CAMERAS)) {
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
    for (const { id, string, finger } of manifest.placements) {
      rig.show(id);
      for (let pressing = 1; pressing <= finger; pressing += 1) {
        const gap = placeOf(PADS[pressing]).distanceTo(placeOf(`String_${string}_Stop${pressing}`));
        expect(gap * 1000, `${id}: ${pressing}번 손가락`).toBeLessThan(2); // mm
      }
      const golden = STRINGS.filter((name) => materialOf(`String_${name}_Sounding`) === 'SoundingString');
      expect(golden, id).toEqual([string]);
    }
  });

  test('소리 나는 현 표시를 끄면 운지를 바꿔도 꺼져 있고, 켜면 지금 울리는 현에 돌아온다', () => {
    rig.show('A-p1-2');
    rig.setSoundingHighlight(false);
    rig.show('D-p4-4');
    for (const name of STRINGS) expect(materialOf(`String_${name}_Sounding`)).toBe(materialOf(`String_${name}`));
    rig.setSoundingHighlight(true);
    expect(materialOf('String_D_Sounding')).toBe('SoundingString');
    expect(materialOf('String_A_Sounding')).toBe(materialOf('String_A'));
  });

  test('왼손을 감싸는 공이 어느 운지에서나 살과 손톱을 모두 담는다(화면 밖으로 잘못 가려 손이 사라지지 않게)', () => {
    const { ball, follow } = leftHandBall(model);
    const point = new Vector3();
    for (const id of ['C-half-1', 'C-p4-4', 'G-p2-3', 'D-open-0', 'A-half-4', 'A-p4-1']) {
      rig.show(id);
      follow();
      for (const name of ['LeftHand', 'LeftHand_Nails']) {
        const mesh = node(name) as SkinnedMesh;
        for (let i = 0; i < mesh.geometry.attributes.position.count; i += 25) {
          mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
          expect(ball.containsPoint(point), `${id} ${name} ${i}`).toBe(true);
        }
        // 공은 월드 좌표인데 three.js는 메시의 지역 좌표로 읽는다. 메시가 원점에 있어야 둘이 같다.
        expect(mesh.matrixWorld.equals(new Matrix4()), name).toBe(true);
      }
    }
  });

  test('모델에 없는 운지는 조용히 넘어가지 않고 알린다', () => {
    expect(() => rig.show('A-p9-1')).toThrow('A-p9-1');
  });

  test('보는 위치가 손을 따라간다: 왼손 시점은 포지션을, 오른손 시점은 현을 따라 옮겨 간다', () => {
    const viewAt = (id: string, name: SingleView) => {
      rig.show(id);
      return modelView(model, name);
    };
    const moved = (name: SingleView, from: string, to: string) =>
      viewAt(from, name).position.distanceTo(viewAt(to, name).position);

    expect(moved('left', 'A-p1-1', 'A-p4-1')).toBeGreaterThan(0.05); // m
    expect(moved('left', 'A-p1-1', 'C-p1-4')).toBeLessThan(0.0001);
    expect(moved('right', 'A-p1-1', 'C-p1-1')).toBeGreaterThan(0.005);
    expect(moved('overview', 'A-p1-1', 'C-p4-4')).toBeLessThan(0.0001);

    // 돌려 볼 때의 중심은 손 가까이에 있다.
    const { target } = viewAt('A-p4-4', 'left');
    expect(target.distanceTo(placeOf('L_middle-finger-metacarpal'))).toBeLessThan(0.1);
  });
});

/** 현마다, 활털이 있는 평면에서 현이 떨어진 거리(mm). 0이면 활털 한가운데 줄에 닿아 있고, 음수면 아직 닿지 않았다. */
function gapsToHair() {
  const bow = node('BowRig');
  return Object.fromEntries(
    STRINGS.map((id) => {
      // 현 위의 두 점(활이 닿는 점과 너트)을 활 좌표로 옮겨, 활털의 줄(z=0)을 지나는 곳을 찾는다.
      const [contact, nut] = [rig.bowContacts[id].clone(), placeOf(`String_${id}_Stop4`)].map((p) =>
        bow.worldToLocal(p),
      );
      const crossing = contact.lerp(nut, contact.z / (contact.z - nut.z));
      return [id, { gap: crossing.y * 1000, along: crossing.x }];
    }),
  ) as Record<StringId, { gap: number; along: number }>;
}

const cuesOf = (plan: PlannedNote[]): Cue[] => plan.map((note, index) => ({ note, start: index, end: index + 1 }));

describe.each(
  SCALES.flatMap((scale) =>
    [48, 132].map((bpm) => ({ name: `${scale.name.split(' ')[0]} · 템포 ${bpm}`, scale, bpm })),
  ),
)('음계 켜기: $name', ({ scale, bpm }) => {
  const cues = cuesOf(planScale(scale));
  const beat = 60 / bpm;
  const end = cues.length * beat;
  const perform = (seconds: number) => rig.perform(handsAt(cues, seconds / beat, beat));
  const cueAt = (seconds: number) => cues[Math.min(Math.floor(seconds / beat + 1e-9), cues.length - 1)];

  test('소리가 나는 내내 누르는 손끝은 그 음 자리에, 활털은 그 현에만 닿아 있다', () => {
    for (let t = 0; t < end; t += 0.01) {
      perform(t);
      const { info } = cueAt(t).note;
      const when = `${t.toFixed(2)}초(${info.scientific})`;
      for (let pressing = 1; pressing <= info.finger; pressing += 1) {
        // 현의 중심에서 지문면까지는 현 반지름과 살이 눌린 깊이(0.9mm)를 더한 만큼 떨어져 있다.
        const gap = placeOf(PADS[pressing]).distanceTo(placeOf(`String_${info.string.id}_Stop${pressing}`)) * 1000;
        expect(gap, `${when} ${pressing}번 손가락`).toBeLessThan(2);
      }
      const hair = gapsToHair();
      const changing = Math.abs(t / beat - Math.round(t / beat)) * beat < 0.13; // 현을 바꾸는 동안은 두 현에 함께 닿는다
      expect(Math.abs(hair[info.string.id].gap), `${when} 켜는 현`).toBeLessThan(0.5);
      expect(hair[info.string.id].along, when).toBeGreaterThan(HAIR.frog);
      expect(hair[info.string.id].along, when).toBeLessThan(HAIR.tip);
      for (const other of STRINGS.filter((id) => id !== info.string.id))
        expect(hair[other].gap, `${when} ${other}현`).toBeLessThan(changing ? 0.5 : -1);
    }
  });

  test('화면 한 장면(1/60초) 사이에 손과 활이 건너뛰지 않는다', () => {
    const watched = ['L_wrist', ...PADS.slice(1), 'BowRig'];
    let before: Vector3[] | undefined;
    for (let t = -0.4; t < end; t += 1 / 60) {
      perform(t);
      const now = watched.map(placeOf);
      now.forEach((place, i) => {
        if (before) expect(place.distanceTo(before[i]) * 1000, `${t.toFixed(2)}초의 ${watched[i]}`).toBeLessThan(22);
      });
      before = now;
    }
  });
});

describe('이 음 연주 보기', () => {
  test('시작 전에 든 손가락은 현에서 떨어져 있고, 소리가 날 때는 정지 자세와 똑같다', () => {
    const info = noteInfoAt('D', 4);
    const [note] = planNote(info);
    const cues = cuesOf([note]);
    rig.show(note.assetId);
    const still = PADS.slice(1).map(placeOf);
    rig.perform(handsAt(cues, 0.5, 1.5));
    PADS.slice(1).forEach((pad, i) => expect(placeOf(pad).distanceTo(still[i])).toBeLessThan(1e-5));
    rig.perform(handsAt(cues, -1, 1.5));
    for (let finger = 1; finger <= info.finger; finger += 1)
      expect(placeOf(PADS[finger]).distanceTo(still[finger - 1]) * 1000, `${finger}번`).toBeGreaterThan(9);
  });

  test('건너뛴 자세는 붙잡아 둔 모습에서 새 모습까지 이어진다', () => {
    const [from, to] = [planNote(noteInfoAt('C', 2))[0], planNote(noteInfoAt('A', 5))[0]].map((note) =>
      handsAt(cuesOf([note]), 0.5, 1.5),
    );
    rig.perform(from);
    const start = placeOf('L_wrist');
    rig.hold();
    rig.perform(to, 0);
    expect(placeOf('L_wrist').distanceTo(start)).toBeLessThan(1e-5);
    rig.perform(to, 1);
    const goal = placeOf('L_wrist');
    rig.perform(to);
    expect(placeOf('L_wrist').distanceTo(goal)).toBeLessThan(1e-9);
  });
});

describe('연주를 보는 시점', () => {
  const inside = (point: Vector3, view: ReturnType<typeof leftHandView>, aspect: number) => {
    const camera = new PerspectiveCamera(fovFor(view, aspect), aspect, 0.01, 20);
    camera.position.copy(view.position);
    camera.lookAt(view.target);
    camera.updateMatrixWorld(true);
    const { x, y } = point.clone().project(camera);
    return Math.max(Math.abs(x), Math.abs(y)) <= 1;
  };

  test('음계를 켜는 왼손과 활을 쥔 손이 어떤 화면 비율에서도 늘 화면 안에 있다', () => {
    for (const scale of SCALES) {
      const cues = cuesOf(planScale(scale));
      const poses = Array.from({ length: 80 }, (_, i) => handsAt(cues, i / 10, 0.8));
      const settled = cues.map(({ note }) => {
        rig.perform(handsAt([{ note, start: 0, end: 1 }], 0.5, 1));
        return leftHandPoints(model);
      });
      const left = leftHandView(settled.flat());
      const right = bowView([...new Set(cues.map(({ note }) => note.info.string.id))].map((id) => rig.bowContacts[id]));
      for (const pose of poses) {
        rig.perform(pose);
        const [fingers, hand] = [PADS.slice(1).map(placeOf), placeOf('BowRig')];
        for (const aspect of [0.7, 1, 1.9]) {
          for (const finger of fingers) expect(inside(finger, left, aspect)).toBe(true);
          expect(inside(hand, right, aspect)).toBe(true);
        }
      }
    }
  });
});
