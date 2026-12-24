/**
 * 3D 모델 파일(cello-hands.glb)과 손 자세 자료(src/data/hands/*.json), 두 손을 움직이는 코드가 서로 맞물리는지 확인한다.
 * 실제 파일을 three.js로 열어 운지 84개를 모두 짚고 음계를 켜 보며, 화면에 보이는 살이 어디에 닿는지 mm로 잰다.
 * 그리지는 않으므로 WebGL이 필요 없다.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Material, Mesh, MeshStandardMaterial, Object3D, SkinnedMesh } from 'three';
import { Vector3 } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, test } from 'vitest';
import manifest from '../../data/hands/manifest.json';
import { type FingeringFinger, type PositionId, SCALES, noteInfoAt, placementToNoteInfo } from '../../lib/celloData';
import { distanceToBow, fleshOn, openBody, openHandModel, placesIn, placesOf } from '../../test/handModel';
import { type PlannedNote, planNote, planScale } from '../performance/score';
import { type Cue, handsAt } from '../performance/timeline';
import { hairHalf } from './bowModel';
import { HAIR } from './bowPath';
import {
  type Point,
  STRING_IDS,
  STRING_LINES,
  STRING_RADIUS_MM,
  intoFingerboard,
  openStringAt,
  pointToGltf,
  stopsOf,
} from './celloGeometry';
import { FINGERS } from './handBones';
import { type HandRig, createHandRig } from './handRig';
import { parseGrip } from './leftHand';

let gltf: GLTF;
let model: Object3D;
let rig: HandRig;
/** 왼손 손가락마다 끝마디의 살 */
let tips: number[][];
const node = (name: string) => {
  const found = model.getObjectByName(name);
  if (!found) throw new Error(`3D 모델에 ${name}이(가) 없다`);
  return found;
};
const materialOf = (name: string) => ((node(name) as Mesh).material as Material).name;

/** 매니페스트의 운지 84개를 앱이 켜는 음으로 */
const PLACEMENTS = manifest.placements.map((placement): PlannedNote => {
  const { string, position, finger, semitone, midi } = placement as typeof placement & {
    string: PlannedNote['info']['string']['id'];
    position: PositionId | 'open';
    finger: FingeringFinger;
  };
  return planNote(placementToNoteInfo({ string, position, finger, semitone, midi } as never))[0];
});

beforeAll(async () => {
  gltf = await openHandModel();
  model = gltf.scene;
  rig = createHandRig(model);
  tips = FINGERS.map((finger) => fleshOn(rig.left.bones.mesh, [`${finger}-finger-phalanx-distal`], 0.6));
});

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** 살이 direction 쪽으로 가장 멀리 나온 자리. 가장 튀어나온 정점 하나가 아니라 그 언저리를 부드럽게 고른다. */
function furthest(flesh: Point[], direction: Point): Point {
  const reach = flesh.map((point) => dot(point, direction));
  const most = Math.max(...reach);
  const weights = reach.map((value) => Math.exp((value - most) / 0.22));
  const sum = weights.reduce((a, b) => a + b);
  return [0, 1, 2].map((k) => flesh.reduce((total, point, i) => total + point[k] * weights[i], 0) / sum) as Point;
}

/** 지금 누르는 손끝이 그 음의 자리에서 벗어난 거리(mm). 손끝은 지판에 눌려 살이 0.7mm 들어간 자리가 제자리다. */
function missOf({ info, grip }: PlannedNote, finger: number, flesh = tips[finger - 1]) {
  const { position } = parseGrip(grip);
  const stop = stopsOf(info.string.id, position)[finger - 1];
  const into = intoFingerboard(stop);
  const goal = stop.map((value, k) => value + into[k] * (STRING_RADIUS_MM[info.string.id] + 0.7)) as Point;
  return Math.hypot(...minus(furthest(placesOf(rig.left.bones.mesh, flesh), into), goal));
}

/** 현마다 활털에 눌린 깊이(mm)와 활털의 어디에 닿는지(m). 깊이가 음수면 떨어져 있다. */
function hairOn(id: (typeof STRING_IDS)[number]) {
  // 울리는 구간의 두 끝(짚은 자리와 브릿지)을 활 좌표로 옮겨, 활털의 폭 안에서 활털 면에 가장 가까운 높이를 잰다.
  const bow = (point: Vector3) => rig.bow.worldToLocal(point).multiplyScalar(1000);
  const from = bow(node(`String_${id}_Start`).getWorldPosition(new Vector3()));
  const to = bow(new Vector3(...pointToGltf(STRING_LINES[id].bridge)));
  const at = (z: number) => from.clone().lerp(to, (z - from.z) / (to.z - from.z));
  const { x } = at(0);
  const half = hairHalf(x);
  return { depth: Math.max(at(-half).y, at(half).y) + STRING_RADIUS_MM[id], along: x / 1000 };
}

describe('3D 모델 파일', () => {
  test('공용 손 하나에 뼈대 26개, 피부 그림 두 장, 보정 모양 68개와 그 규칙이 들어 있다', () => {
    let hands = 0;
    model.traverse((child) => {
      if ((child as SkinnedMesh).isSkinnedMesh && !child.name.startsWith('String_')) hands += 1;
    });
    expect(hands).toBe(2); // 파일에는 하나이고, handRig가 왼손을 하나 더 만들었다
    const { mesh } = rig.right.bones;
    expect(mesh.skeleton.bones).toHaveLength(26);
    const { map, normalMap } = mesh.material as MeshStandardMaterial;
    expect([map, normalMap].every(Boolean)).toBe(true);
    const { drivers } = node('MasterHand_R').userData as { drivers: { shape: string }[] };
    expect(drivers).toHaveLength(68);
    expect(Object.keys(mesh.morphTargetDictionary ?? {}).sort()).toEqual(drivers.map(({ shape }) => shape).sort());
  });

  test('두 손은 정점 자료를 함께 쓰되 뼈대와 모양의 세기는 따로다', () => {
    const [left, right] = [rig.left.bones.mesh, rig.right.bones.mesh];
    expect(left.geometry).toBe(right.geometry);
    expect(left.skeleton).not.toBe(right.skeleton);
    expect(left.morphTargetInfluences).not.toBe(right.morphTargetInfluences);
  });

  test('손을 만든 곳의 사용 허락을 파일과 사이트에 함께 싣는다', () => {
    const { copyright = '' } = gltf.asset as { copyright?: string };
    expect(copyright).toContain('Apache License 2.0');
    expect(copyright).toContain('MIT License');
    expect(copyright).toContain('/licenses/3d-hands.txt');
    expect(existsSync(resolve(process.cwd(), 'public/licenses/3d-hands.txt'))).toBe(true);
  });
});

describe('운지 84개', () => {
  test('누르는 손끝은 모두 그 음의 자리를 누르고, 나머지 손가락은 현 위에 떠 있다', () => {
    expect(PLACEMENTS).toHaveLength(84);
    for (const note of PLACEMENTS) {
      rig.show(note);
      const { string, finger } = note.info;
      const { position } = parseGrip(note.grip);
      for (let pressing = 1; pressing <= finger; pressing += 1)
        expect(missOf(note, pressing), `${note.assetId}: ${pressing}번`).toBeLessThan(0.15);
      stopsOf(string.id, position).forEach((stop, i) => {
        if (i < finger) return;
        const into = intoFingerboard(stop);
        const tip = furthest(placesOf(rig.left.bones.mesh, tips[i]), into);
        const above = dot(minus(openStringAt(string.id, stop[2]), tip), into) - STRING_RADIUS_MM[string.id];
        expect(above, `${note.assetId}: 뜬 ${i + 1}번`).toBeGreaterThan(10);
        expect(above, `${note.assetId}: 뜬 ${i + 1}번`).toBeLessThan(16);
      });
    }
  });

  test('손가락이 지판을 뚫거나, 누르지 않은 현에 닿지 않는다', () => {
    const { mesh } = rig.left.bones;
    const fingers = FINGERS.map((finger) =>
      fleshOn(
        mesh,
        ['proximal', 'intermediate', 'distal'].map((bone) => `${finger}-finger-phalanx-${bone}`),
        0.5,
        3,
      ),
    );
    for (const note of PLACEMENTS) {
      rig.show(note);
      const { string, finger } = note.info;
      const stops = stopsOf(string.id, parseGrip(note.grip).position);
      fingers.forEach((flesh, i) => {
        for (const point of placesOf(mesh, flesh)) {
          if (point[2] > -5) continue; // 너트 위쪽
          // 지판 겉면에서 얼마나 들어갔는지. 음수면 떠 있다.
          const radius = 40 + (8 * -point[2]) / 580;
          if (Math.abs(point[0]) < 21) {
            const onBoard = radius - Math.sqrt(radius ** 2 - point[0] ** 2);
            const deep = point[1] - onBoard - 0.8 * Math.sin((Math.PI * -point[2]) / 580);
            const pressing = i < finger && Math.hypot(...minus(point, stops[i])) < 9;
            expect(deep, `${note.assetId}: ${i + 1}번`).toBeLessThan(pressing ? 1.3 : -2);
          }
          for (const id of STRING_IDS) {
            if (id === string.id) continue;
            const [x, y] = openStringAt(id, point[2]);
            const gap = Math.hypot(point[0] - x, point[1] - y) - STRING_RADIUS_MM[id];
            if (gap < 0.1)
              throw new Error(`${note.assetId}: ${i + 1}번 손가락이 ${id}현에 닿는다(${gap.toFixed(2)}mm)`);
          }
        }
      });
    }
  });

  test('울리는 현만 금빛이 되고, 표시를 껐다 켜도 지금 울리는 현에 돌아온다', () => {
    const golden = () => STRING_IDS.filter((id) => materialOf(`String_${id}_Sounding`) === 'SoundingString');
    for (const note of PLACEMENTS) {
      rig.show(note);
      expect(golden(), note.assetId).toEqual([note.info.string.id]);
      expect(rig.glowing).toBe(note.info.string.id);
    }
    rig.show(planNote(noteInfoAt('A', 3))[0]);
    rig.setSoundingHighlight(false);
    rig.show(planNote(noteInfoAt('D', 4))[0]);
    expect(golden()).toEqual([]);
    expect(rig.glowing).toBeNull();
    for (const id of STRING_IDS) expect(materialOf(`String_${id}_Sounding`)).toBe(materialOf(`String_${id}`));
    rig.setSoundingHighlight(true);
    expect(golden()).toEqual(['D']);
  });

  test('손 틀이 없는 자리는 조용히 넘어가지 않고 알린다', () => {
    const [note] = planNote(noteInfoAt('A', 3));
    expect(() => rig.show({ ...note, grip: 'A-p9' })).toThrow('A-p9');
  });

  test('손을 감싸는 공이 어느 자세에서나 살을 모두 담는다(화면 밖으로 잘못 가려 손이 사라지지 않게)', () => {
    const point = new Vector3();
    for (const note of PLACEMENTS.filter((_, i) => i % 9 === 0)) {
      rig.show(note);
      for (const { mesh } of [rig.left.bones, rig.right.bones])
        for (let i = 0; i < mesh.geometry.attributes.position.count; i += 25)
          expect(mesh.boundingSphere?.containsPoint(mesh.getVertexPosition(i, point)), `${note.assetId} ${i}`).toBe(
            true,
          );
    }
  });
});

describe('활과 오른손', () => {
  const rest = { position: 'p1' as const, string: 0, lifts: [1, 1, 1, 1] as [number, number, number, number] };
  const hold = (string: number, place: number, hop = 0) =>
    rig.place({ left: rest, bow: { string, place, hop }, arm: { string, place } });

  test('어느 현에서 활의 어디를 쓰든, 현을 넘어가는 중에도 다섯 손가락이 활에 닿아 있고 파고들지 않는다', () => {
    const { mesh } = rig.right.bones;
    const own = [
      ['thumb-phalanx-proximal', 'thumb-phalanx-distal'],
      ...FINGERS.map((finger) => [`${finger}-finger-phalanx-intermediate`, `${finger}-finger-phalanx-distal`]),
    ].map((joints) => fleshOn(mesh, joints));
    const hand = fleshOn(
      mesh,
      mesh.skeleton.bones.map(({ name }) => name).filter((name) => name !== 'forearm'),
    );
    for (let string = 0; string <= 3; string += 0.5)
      for (const place of [0.1, 0.35, 0.5, 0.65, 0.9]) {
        hold(string, place);
        const when = `현 ${string}, 활 ${place}`;
        own.forEach((flesh, i) => {
          const gap = Math.min(...placesIn(rig.bow, mesh, flesh).map(distanceToBow));
          expect(gap, `${when}: ${['엄지', '검지', '중지', '약지', '새끼'][i]}`).toBeLessThan(0.1);
        });
        expect(Math.min(...placesIn(rig.bow, mesh, hand).map(distanceToBow)), when).toBeGreaterThan(-1.4);
      }
  });

  test('활털은 켜는 현에만 닿고, 현에서 떼면 어느 현에도 닿지 않는다', () => {
    STRING_IDS.forEach((playing, string) => {
      for (const place of [0.1, 0.5, 0.9]) {
        hold(string, place);
        for (const id of STRING_IDS) {
          const { depth } = hairOn(id);
          if (id === playing) expect(Math.abs(depth), `${playing}현`).toBeLessThan(0.5);
          else expect(depth, `${playing}현을 켤 때 ${id}현`).toBeLessThan(-1);
        }
        hold(string, place, 1);
        for (const id of STRING_IDS) expect(hairOn(id).depth, `${playing}현에서 뗐을 때 ${id}현`).toBeLessThan(-5);
      }
    });
  });

  test('오른손과 활을 숨기면 소매도 함께 숨는다', () => {
    rig.setRightHandVisible(false);
    expect([rig.bow.visible, rig.sleeves.right.mesh.visible, rig.sleeves.left.mesh.visible]).toEqual([
      false,
      false,
      true,
    ]);
    rig.setRightHandVisible(true);
    expect([rig.bow.visible, rig.sleeves.right.mesh.visible]).toEqual([true, true]);
  });
});

describe('두 팔과 첼로 몸통', () => {
  let inside: (point: Point) => number;
  beforeAll(() => {
    inside = openBody(model);
  });
  /** 손과 소매에서 몸통 속으로 가장 깊이 들어간 깊이(mm). 모두 밖에 있으면 음수다. */
  const deepest = (side: 'left' | 'right') =>
    [rig[side].bones.mesh, rig.sleeves[side].mesh].reduce((most, mesh: Mesh) => {
      const skin = Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => i);
      return placesOf(mesh, skin).reduce((depth, point) => Math.max(depth, inside(point)), most);
    }, -Infinity);

  test('손이 몸통 어깨까지 내려가는 IV포지션에서도 왼손과 왼팔이 몸통을 뚫지 않는다', () => {
    expect(inside([50, 157, -600]), '몸통 한가운데').toBeGreaterThan(60);
    const grips = new Map(PLACEMENTS.map((note) => [note.grip, note]));
    expect(grips.size).toBe(20);
    for (const [grip, note] of grips) {
      rig.show(note);
      expect(deepest('left'), grip).toBeLessThan(0);
    }
  });

  test('프로그 끝까지 그어도 오른손과 오른팔이 몸통을 뚫지 않는다', () => {
    const left = { position: 'p1' as const, string: 0, lifts: [1, 1, 1, 1] as [number, number, number, number] };
    for (let string = 0; string <= 3; string += 0.5)
      for (const place of [0, 0.5, 1]) {
        rig.place({ left, bow: { string, place, hop: 0 }, arm: { string, place } });
        expect(deepest('right'), `현 ${string}, 활 ${place}`).toBeLessThan(0);
      }
  });
});

const cuesOf = (plan: PlannedNote[]): Cue[] => plan.map((note, index) => ({ note, start: index, end: index + 1 }));
/** 장면마다 지켜볼 곳: 두 손목, 왼손 손끝, 활의 두 끝 */
const watched = () => [
  rig.left.where('wrist'),
  rig.right.where('wrist'),
  ...FINGERS.map((finger) => rig.left.where(`${finger}-finger-tip`)),
  new Vector3(HAIR.frog, 0, 0).applyMatrix4(rig.bow.matrixWorld),
  new Vector3(HAIR.tip, 0, 0).applyMatrix4(rig.bow.matrixWorld),
];
const furthestMove = (before: Vector3[], after: Vector3[]) =>
  Math.max(...after.map((place, i) => place.distanceTo(before[i]) * 1000));

describe.each(
  SCALES.flatMap((scale) =>
    [48, 132].map((bpm) => ({ name: `${scale.name.split(' ')[0]} · 템포 ${bpm}`, scale, bpm })),
  ),
)('음계 켜기: $name', ({ scale, bpm }) => {
  const cues = cuesOf(planScale(scale));
  const beat = 60 / bpm;
  const end = cues.length * beat;
  const perform = (seconds: number) => rig.perform({ state: handsAt(cues, seconds / beat, beat) });
  const cueAt = (seconds: number) => cues[Math.min(Math.floor(seconds / beat + 1e-9), cues.length - 1)];

  test('소리가 나는 내내 누르는 손끝은 그 음 자리에, 활털은 그 현에만 닿아 있다', () => {
    // 닿는 자리를 정하는 살만 골라 재면 빠르다.
    const pads = tips.map((flesh) => flesh.filter((_, i) => i % 2 === 0));
    for (let t = 0; t < end; t += 0.02) {
      perform(t);
      const { note } = cueAt(t);
      const when = `${t.toFixed(2)}초(${note.info.scientific})`;
      for (let pressing = 1; pressing <= note.info.finger; pressing += 1)
        expect(missOf(note, pressing, pads[pressing - 1]), `${when} ${pressing}번`).toBeLessThan(0.25);
      const away = Math.abs(t / beat - Math.round(t / beat)) * beat; // 소리가 바뀌는 순간에서 떨어진 시간
      const { depth, along } = hairOn(note.info.string.id);
      expect(Math.abs(depth), `${when} 켜는 현`).toBeLessThan(0.5);
      expect(along, when).toBeGreaterThan(HAIR.frog);
      expect(along, when).toBeLessThan(HAIR.tip);
      const changing = away < (0.7 * beat) / 2; // 현을 넘어가는 동안은 두 현에 함께 닿는다
      for (const id of STRING_IDS)
        if (id !== note.info.string.id) expect(hairOn(id).depth, `${when} ${id}현`).toBeLessThan(changing ? 0.4 : -1.2);
    }
  });

  test('화면 한 장면(1/60초) 사이에 손과 활이 건너뛰지 않는다', () => {
    let before: Vector3[] | undefined;
    for (let t = -0.4; t < end; t += 1 / 60) {
      perform(t);
      const now = watched();
      if (before) expect(furthestMove(before, now), `${t.toFixed(2)}초`).toBeLessThan(18);
      before = now;
    }
  });
});

describe('멈춰 있던 손이 새 음을 켜러 가는 길', () => {
  const beat = 0.8;
  // 음계 탭에서 아무 음이나 누를 때 생기는 이동: 1포지션에서 가까운 현, 먼 현, 같은 현으로
  const [low, , high] = SCALES.map(planScale);
  const notes = [low[3], low[4], high[4], high[7]];
  /** 재생기가 하는 대로: 지금 모습을 붙잡아 두고, 첫 소리가 날 때까지 total초 동안 간다. */
  const reach = (note: PlannedNote, total: number, passed: number) => {
    const cues = cuesOf([note]);
    const goal = handsAt(cues, 0, beat);
    return { state: handsAt(cues, (passed - total) / beat, beat), reach: { goal, passed, total } };
  };

  test.each(notes.flatMap((from) => notes.map((to) => ({ name: `${from.assetId} → ${to.assetId}`, from, to }))))(
    '$name: 보이던 자리에서 출발해, 건너뛰지 않고, 첫 소리의 자세로 끝난다',
    ({ from, to }) => {
      rig.show(from);
      const start = watched();
      const total = 0.95;
      rig.hold(reach(to, total, 0).reach.goal);
      rig.perform(reach(to, total, 0));
      expect(furthestMove(start, watched())).toBeLessThan(0.01);
      let before = start;
      for (let passed = 1 / 60; passed < total; passed += 1 / 60) {
        rig.perform(reach(to, total, passed));
        const now = watched();
        expect(furthestMove(before, now), `${passed.toFixed(2)}초`).toBeLessThan(20);
        before = now;
      }
      rig.perform(reach(to, total, total));
      const arrived = watched();
      rig.perform({ state: handsAt(cuesOf([to]), 0, beat) });
      expect(furthestMove(arrived, watched())).toBeLessThan(0.01);
    },
  );

  test('재생기가 길을 주지 않으면 스스로 이어 가서, 끝나면 그 자세가 된다', () => {
    const [from, to] = [notes[0], notes[3]];
    const goal = handsAt(cuesOf([to]), 0.5, beat);
    rig.show(from);
    const start = watched();
    const seconds = rig.hold(goal);
    expect(seconds).toBeGreaterThan(0.5);
    rig.settle(goal, 0, seconds);
    expect(furthestMove(start, watched())).toBeLessThan(0.01);
    rig.settle(goal, seconds, seconds);
    const arrived = watched();
    rig.perform({ state: goal });
    expect(furthestMove(arrived, watched())).toBeLessThan(0.01);
  });
});
