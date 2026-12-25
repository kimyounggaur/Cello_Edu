/**
 * 3D 모델 파일(cello-hands.glb)과 손 자세 자료(src/data/hands/*.json), 두 손을 놓는 코드가 서로 맞물리는지 확인한다.
 * 실제 파일을 three.js로 열어 운지를 모두 짚어 보며, 화면에 보이는 살이 어디에 닿는지 mm로 잰다.
 * 그리지는 않으므로 WebGL이 필요 없다. 움직임은 handMotion.test.ts가 본다.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Material, type Mesh, type MeshStandardMaterial, type SkinnedMesh, Vector3 } from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import manifest from '../../data/hands/manifest.json';
import { type FingeringFinger, type PositionId, noteInfoAt, placementToNoteInfo } from '../../lib/celloData';
import { readNote } from '../../lib/pieces';
import { distanceToBow, fleshOn, placesIn, placesOf } from '../../test/handModel';
import { type HandStage, minus, openHandStage, stopsIn } from '../../test/handStage';
import { type PlannedNote, planNote } from '../performance/score';
import { TOUCH } from '../performance/timeline';
import { STRING_IDS, STRING_RADIUS_MM, openStringAt } from './celloGeometry';
import { FINGERS } from './handBones';
import type { HandRig } from './handRig';
import { type LeftSpot, placeOf } from './leftHand';

let stage: HandStage;
let rig: HandRig;
beforeAll(async () => {
  stage = await openHandStage();
  ({ rig } = stage);
});
const materialOf = (name: string) => ((stage.node(name) as Mesh).material as Material).name;

const noteOf = (placement: Parameters<typeof placementToNoteInfo>[0]) => planNote(placementToNoteInfo(placement))[0];
/** 매니페스트의 운지 84개를 앱이 켜는 음으로 */
const PLACEMENTS = manifest.placements.map((placement): PlannedNote => {
  const { string, position, finger, semitone, midi } = placement as typeof placement & {
    string: PlannedNote['info']['string']['id'];
    position: PositionId | 'open';
    finger: FingeringFinger;
  };
  return noteOf({ string, position, finger, semitone, midi } as never);
});
/** 벌린 손으로 짚는 운지: 현 넷 × 앞벌림·뒤벌림 × 손가락 넷 */
const STRETCHED = STRING_IDS.flatMap((id) =>
  ['f', 'b'].flatMap((mark) => [1, 2, 3, 4].map((finger) => noteOf(readNote(`${id}${finger}${mark}`)))),
);
const ALL = [...PLACEMENTS, ...STRETCHED];
/** 손 틀마다 하나씩: 네 손가락을 모두 누른 음 */
const GRIPS = ALL.filter(({ info }) => info.finger === 4);

describe('3D 모델 파일', () => {
  test('공용 손 하나에 뼈대 26개, 피부 그림 두 장, 보정 모양 68개와 그 규칙이 들어 있다', () => {
    let hands = 0;
    stage.model.traverse((child) => {
      if ((child as SkinnedMesh).isSkinnedMesh && !child.name.startsWith('String_')) hands += 1;
    });
    expect(hands).toBe(2); // 파일에는 하나이고, handRig가 왼손을 하나 더 만들었다
    const { mesh } = rig.right.bones;
    expect(mesh.skeleton.bones).toHaveLength(26);
    const { map, normalMap } = mesh.material as MeshStandardMaterial;
    expect([map, normalMap].every(Boolean)).toBe(true);
    const { drivers } = stage.node('MasterHand_R').userData as { drivers: { shape: string }[] };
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
    const { copyright = '' } = stage.gltf.asset as { copyright?: string };
    expect(copyright).toContain('Apache License 2.0');
    expect(copyright).toContain('MIT License');
    expect(copyright).toContain('/licenses/3d-hands.txt');
    expect(existsSync(resolve(process.cwd(), 'public/licenses/3d-hands.txt'))).toBe(true);
  });
});

describe('운지 84개와 벌린 운지 32개', () => {
  test('누르는 손끝은 모두 그 음의 자리를 누르고, 나머지 손가락은 현 위에 떠 있다', () => {
    expect([PLACEMENTS.length, STRETCHED.length, GRIPS.length]).toEqual([84, 32, 28]);
    for (const note of ALL) {
      rig.show(note);
      const { string, finger } = note.info;
      for (let pressing = 1; pressing <= finger; pressing += 1)
        expect(stage.missOf(note.grip, pressing), `${note.assetId}: ${pressing}번`).toBeLessThan(0.15);
      for (let lifted = finger + 1; lifted <= 4; lifted += 1) {
        const { height } = stage.aboveString(string.id, lifted);
        expect(height, `${note.assetId}: 뜬 ${lifted}번`).toBeGreaterThan(10);
        expect(height, `${note.assetId}: 뜬 ${lifted}번`).toBeLessThan(16);
      }
    }
  });

  test('들림이 TOUCH이면 손끝이 누르지 않은 현에 막 닿는다', () => {
    const lifts: LeftSpot['lifts'] = [TOUCH, TOUCH, TOUCH, TOUCH];
    for (const { grip, info } of GRIPS) {
      rig.place({ ...rig.shown!, left: { ...placeOf(grip), lifts } });
      for (const finger of [1, 2, 3, 4]) {
        const { height, aside } = stage.aboveString(info.string.id, finger);
        expect(Math.abs(height), `${grip}: ${finger}번의 높이`).toBeLessThan(0.6);
        expect(aside, `${grip}: ${finger}번이 옆으로`).toBeLessThan(2.5);
      }
    }
  });

  test('엄지는 어느 자리에서나 목 뒤에 닿아 있다', () => {
    for (const note of GRIPS) {
      rig.show(note);
      expect(stage.thumbGap(), note.grip).toBeGreaterThan(-1.5);
      expect(stage.thumbGap(), note.grip).toBeLessThan(0.3);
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
    for (const note of ALL) {
      rig.show(note);
      const { string, finger } = note.info;
      const { stops } = stopsIn(note.grip);
      fingers.forEach((flesh, i) => {
        const flat = note.info.stretch !== undefined && i === 0; // 벌린 손의 1번은 펴서 넓게 닿는다
        for (const point of placesOf(mesh, flesh)) {
          if (point[2] > -5) continue; // 너트 위쪽
          // 지판 겉면에서 얼마나 들어갔는지. 음수면 떠 있다.
          const radius = 40 + (8 * -point[2]) / 580;
          if (Math.abs(point[0]) < 21) {
            const onBoard = radius - Math.sqrt(radius ** 2 - point[0] ** 2);
            const deep = point[1] - onBoard - 0.8 * Math.sin((Math.PI * -point[2]) / 580);
            const pressing = i < finger && Math.hypot(...minus(point, stops[i])) < (flat ? 12 : 9);
            expect(deep, `${note.assetId}: ${i + 1}번`).toBeLessThan(pressing ? 1.3 : -2);
          }
          for (const id of STRING_IDS) {
            if (id === string.id) continue;
            const [x, y] = openStringAt(id, point[2]);
            const gap = Math.hypot(point[0] - x, point[1] - y) - STRING_RADIUS_MM[id];
            if (gap < (flat ? -1 : 0.1))
              // 넓게 눌린 살이 옆 현을 스친다
              throw new Error(`${note.assetId}: ${i + 1}번 손가락이 ${id}현에 닿는다(${gap.toFixed(2)}mm)`);
          }
        }
      });
    }
  });

  test('울리는 현만 금빛이 되고, 표시를 껐다 켜도 지금 울리는 현에 돌아온다', () => {
    const golden = () => STRING_IDS.filter((id) => materialOf(`String_${id}_Sounding`) === 'SoundingString');
    for (const note of ALL) {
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
    for (const note of ALL.filter((_, i) => i % 9 === 0)) {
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
  const rest: LeftSpot = { string: 0, first: 2, stretch: 0, lifts: [1, 1, 1, 1] };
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
          const { depth } = stage.hairOn(id);
          if (id === playing) expect(Math.abs(depth), `${playing}현`).toBeLessThan(0.5);
          else expect(depth, `${playing}현을 켤 때 ${id}현`).toBeLessThan(-1);
        }
        hold(string, place, 1);
        for (const id of STRING_IDS)
          expect(stage.hairOn(id).depth, `${playing}현에서 뗐을 때 ${id}현`).toBeLessThan(-5);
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
  test('손이 몸통 어깨까지 내려가는 IV포지션에서도 왼손과 왼팔이 몸통을 뚫지 않는다', () => {
    expect(stage.inBody([50, 157, -600]), '몸통 한가운데').toBeGreaterThan(60);
    for (const note of GRIPS) {
      rig.show(note);
      expect(stage.depthInBody('left'), note.grip).toBeLessThan(0);
    }
  });

  test('프로그 끝까지 그어도 오른손과 오른팔이 몸통을 뚫지 않는다', () => {
    const left: LeftSpot = { string: 0, first: 2, stretch: 0, lifts: [1, 1, 1, 1] };
    for (let string = 0; string <= 3; string += 0.5)
      for (const place of [0, 0.5, 1]) {
        rig.place({ left, bow: { string, place, hop: 0 }, arm: { string, place } });
        expect(stage.depthInBody('right'), `현 ${string}, 활 ${place}`).toBeLessThan(0);
      }
  });
});
