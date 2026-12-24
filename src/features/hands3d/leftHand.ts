/**
 * 왼손: 풀어 둔 손 틀(src/data/hands/leftHandFrames.json)을 섞어 공용 손에 입히고 지판 위에 놓는다.
 * 손 틀은 현마다 포지션마다 하나라서, 한 틀 안에서는 손목과 손바닥이 움직이지 않고 손가락만 오르내린다.
 */
import { Matrix4, type Object3D, Quaternion, Vector3 } from 'three';
import data from '../../data/hands/leftHandFrames.json';
import type { PositionId, StringId } from '../../lib/celloData';
import type { Lifts } from '../performance/timeline';
import { STRING_IDS } from './celloGeometry';
import { FINGER_ANGLES, type HandBones, type JointAngles } from './handBones';

interface Frame {
  at: number[];
  turn: number[];
  pressed: number[];
  lifted: number[];
  touch: number[];
}
const FRAMES = data.frames as Record<string, Frame>;
/** 옆 현으로 옮기는 동안 엄지는 힘을 빼고 목을 스쳐 지나간다: 벌리는 각도(도) */
const THUMB_EASE = 1.1;

/** 왼손이 있는 곳. string은 현의 순서(0 C ~ 3 A)이고, 사이 값은 옆 현으로 옮겨 가는 중이다. */
export interface LeftSpot {
  position: PositionId;
  string: number;
  /** 손가락 1~4번이 들린 정도(0 누름 ~ 1 듦) */
  lifts: Lifts;
}

/** 손 틀의 이름(`C-p1`) → 현과 포지션 */
export function parseGrip(grip: string) {
  const [string, position] = grip.split('-') as [StringId, PositionId];
  return { string: STRING_IDS.indexOf(string), position };
}

export function frameOf(string: number, position: PositionId): Frame {
  const frame = FRAMES[`${STRING_IDS[string]}-${position}`];
  if (!frame) throw new Error(`손 틀이 없어요: ${STRING_IDS[string]}-${position}`);
  return frame;
}

const mix = (a: readonly number[], b: readonly number[], t: number) => a.map((value, i) => value + (b[i] - value) * t);

/** 손 틀 하나에서 손가락이 lifts만큼 들렸을 때의 관절 각도 */
function anglesIn({ pressed, lifted }: Frame, lifts: Lifts): number[] {
  return pressed.map((value, i) => {
    const finger = i - FINGER_ANGLES;
    return finger < 0 ? value : value + (lifted[finger] - value) * lifts[finger >> 2];
  });
}

export function createLeftHand(bones: HandBones, root: Object3D) {
  root.matrixAutoUpdate = false;
  const wrist = bones.bone('wrist');
  const [turn, next, at] = [new Quaternion(), new Quaternion(), new Vector3()];
  const [place, inverse] = [new Matrix4(), new Matrix4()];
  const mirror = new Vector3(-1, 1, 1); // 공용 손은 오른손이라 뒤집어 왼손으로 쓴다

  /** 손목이 at·turn에 오도록 손 전체를 놓는다. */
  const settle = (angles: JointAngles) => {
    bones.bend(angles);
    root.matrix.identity();
    root.updateMatrixWorld(true);
    inverse.copy(wrist.matrixWorld).invert();
    root.matrix.multiplyMatrices(place.compose(at, turn, mirror), inverse);
    root.updateMatrixWorld(true);
  };

  return {
    bones,
    root,
    wear({ string, position, lifts }: LeftSpot) {
      const low = Math.min(STRING_IDS.length - 2, Math.max(0, Math.floor(string)));
      const share = string - low;
      const from = frameOf(share < 1 ? low : low + 1, position);
      at.fromArray(from.at);
      turn.fromArray(from.turn);
      let angles = anglesIn(from, lifts);
      if (share > 0 && share < 1) {
        const to = frameOf(low + 1, position);
        at.lerp(new Vector3().fromArray(to.at), share);
        turn.slerp(next.fromArray(to.turn), share);
        angles = mix(angles, anglesIn(to, lifts), share);
        angles[4] += THUMB_EASE * 4 * share * (1 - share);
      }
      settle(angles);
    },
    /** 관절의 자리(월드 좌표) */
    where: (joint: string, out = new Vector3()) => out.setFromMatrixPosition(bones.bone(joint).matrixWorld),
  };
}
export type LeftHand = ReturnType<typeof createLeftHand>;
