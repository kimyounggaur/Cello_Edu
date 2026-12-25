/**
 * 활과 오른팔이 놓이는 자리. 세 숫자(BowSpot)로 정해진다.
 *
 * 현을 바꿀 때는 지금 현에 닿은 채로 기울어 두 현에 함께 닿고, 거기서부터는 새 현에 닿은 채로 마저 기운다.
 * 그래서 넘어가는 동안에도 활털이 울리는 현에서 떨어지거나 다른 현을 파고들지 않는다.
 * 오른팔은 현 넷 × 활의 자리 아홉에서 풀어 둔 자세(src/data/hands/bowArm.json)를 부드럽게 잇는다.
 */
import { MathUtils, type Matrix4, Quaternion, Vector3 } from 'three';
import data from '../../data/hands/bowArm.json';
import shape from '../../data/hands/bowShape.json';
import type { BowState } from '../performance/timeline';
import { STRING_IDS } from './celloGeometry';
import { JOINT_COUNT, type JointAngles } from './handBones';

/** 활털의 양 끝(활 좌표의 x, m) */
export const HAIR = { frog: shape.hair.x0 / 1000, tip: shape.hair.x1 / 1000 };
/** 활을 현에서 떼어 옮길 때 뜨는 높이(m) */
const HOP_HEIGHT = 0.03;
const LAST = STRING_IDS.length - 1;

export interface BowSpot {
  /** 현의 순서(0 C ~ 3 A). 사이 값은 옆 현으로 기우는 중이다. */
  string: number;
  /** 활털의 어디가 현에 닿는지(0 프로그 ~ 1 활끝) */
  place: number;
  /** 현에서 떠오른 정도(0~1) */
  hop: number;
}

/** 활을 잡은 오른손과 오른팔 */
export interface ArmPose {
  /** 손목의 자리(m)와 방향(사원수). 활 좌표에서 잰다. */
  at: number[];
  turn: number[];
  joints: JointAngles;
  /** 어깨의 자리(3D 좌표, m) */
  shoulder: number[];
}

const FRAMES = STRING_IDS.map((id) => ({
  turn: new Quaternion().fromArray(data.strings[id].turn),
  line: new Vector3().fromArray(data.strings[id].line),
}));
const POSES = STRING_IDS.map((id) => data.poses[id]);

/** 현 string과 string + 1에 함께 닿는 기울기(0~1). 활털 평면에서 잰 다음 현의 높이가 0이 되는 곳을 반씩 좁혀 찾는다. */
const MEETINGS = [0, 1, 2].map((string) => {
  const [from, to] = [FRAMES[string], FRAMES[string + 1]];
  const across = new Vector3().subVectors(to.line, from.line);
  const [turn, up] = [new Quaternion(), new Vector3()];
  let [low, high] = [0, 1];
  for (let i = 0; i < 24; i += 1) {
    const middle = (low + high) / 2;
    up.set(0, 1, 0).applyQuaternion(turn.slerpQuaternions(from.turn, to.turn, middle));
    if (across.dot(up) < 0) low = middle;
    else high = middle;
  }
  return low;
});

/** 연주 시간표의 활 → 활의 자리 */
export function bowSpotOf({ from, to, tilt, place, hop }: BowState): BowSpot {
  const [start, end] = [STRING_IDS.indexOf(from), STRING_IDS.indexOf(to)];
  if (start === end) return { string: end, place, hop };
  const step = end - start;
  // 떨어진 현으로는 사이의 현을 건드리지 않게 들어서 옮긴다.
  if (Math.abs(step) > 1)
    return { string: start + step * tilt, place, hop: Math.max(hop, Math.sin(Math.PI * MathUtils.clamp(tilt, 0, 1))) };
  // tilt의 절반에서 두 현에 함께 닿는다.
  const both = step > 0 ? MEETINGS[start] : 1 - MEETINGS[end];
  const share = tilt < 0.5 ? 2 * tilt * both : both + (2 * tilt - 1) * (1 - both);
  return { string: start + step * share, place, hop };
}

/** 현의 순서 → 아래쪽 현의 번호와, 거기서 다음 현 쪽으로 간 정도 */
function split(string: number): [low: number, share: number] {
  const low = MathUtils.clamp(Math.floor(string), 0, LAST - 1);
  return [low, string - low];
}

const [turn, axis, up, across, at] = [new Quaternion(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const UNIT = new Vector3(1, 1, 1);

/** 활의 배치를 out에 쓴다. */
export function placeBow({ string, place, hop }: BowSpot, out: Matrix4) {
  const [low, share] = split(string);
  const [from, to] = [FRAMES[low], FRAMES[low + 1]];
  turn.slerpQuaternions(from.turn, to.turn, share);
  axis.set(1, 0, 0).applyQuaternion(turn);
  up.set(0, 1, 0).applyQuaternion(turn);
  const along = across.subVectors(to.line, from.line).dot(axis);
  if (share <= MEETINGS[low]) at.copy(from.line).addScaledVector(axis, along * share);
  else at.copy(to.line).addScaledVector(axis, along * (share - 1));
  at.addScaledVector(axis, -(HAIR.frog + place * (HAIR.tip - HAIR.frog))).addScaledVector(up, hop * HOP_HEIGHT);
  return out.compose(at, turn, UNIT);
}

/** 활의 자리를 따라 풀어 둔 자세들을 잇는다(Catmull-Rom). 처음과 끝에서는 같은 기울기로 이어 간다. */
function along(rows: number[][], place: number): number[] {
  const { places } = data;
  const t = MathUtils.clamp((place - places[0]) / (places[1] - places[0]), 0, places.length - 1);
  const i = Math.min(places.length - 2, Math.floor(t));
  const f = t - i;
  const [before, from, to, after] = [rows[i - 1], rows[i], rows[i + 1], rows[i + 2]];
  return from.map((p1, k) => {
    const p2 = to[k];
    const p0 = before ? before[k] : 2 * p1 - p2;
    const p3 = after ? after[k] : 2 * p2 - p1;
    const curve = (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f;
    return 0.5 * (2 * p1 + (p2 - p0) * f + curve);
  });
}

/** 활을 그 자리에 댔을 때의 오른손과 오른팔 */
export function armAt({ string, place }: Pick<BowSpot, 'string' | 'place'>): ArmPose {
  const [low, share] = split(string);
  let pose = along(POSES[low], place);
  if (share > 0) {
    const next = along(POSES[low + 1], place);
    pose = pose.map((value, i) => value + (next[i] - value) * share);
  }
  const length = Math.hypot(...pose.slice(3, 7));
  return {
    at: pose.slice(0, 3),
    turn: pose.slice(3, 7).map((value) => value / length),
    joints: pose.slice(7, 7 + JOINT_COUNT),
    shoulder: pose.slice(7 + JOINT_COUNT),
  };
}
