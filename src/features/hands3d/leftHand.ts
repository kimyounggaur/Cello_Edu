/**
 * 왼손: 풀어 둔 손 틀(src/data/hands/leftHandFrames.json)을 섞어 공용 손에 입히고 지판 위에 놓는다.
 *
 * 왼손이 있는 곳은 숫자 셋으로 정해진다: 어느 현에(string), 지판의 어디에(first), 얼마나 벌리고(stretch).
 * 손 틀은 이 숫자들이 만드는 길 위의 점들이고, 그 사이는 이웃한 두 틀을 섞는다. 그래서 자리를 옮기는 동안에도
 * 엄지와 팔이 손가락과 함께 간다. 한 틀 안에서는 손목과 손바닥이 움직이지 않고 손가락만 오르내린다.
 */
import { Matrix4, type Object3D, Quaternion, Vector3 } from 'three';
import data from '../../data/hands/leftHandFrames.json';
import { type PositionId, POSITIONS } from '../../lib/celloData';
import { parseGrip } from '../performance/grip';
import { type Lifts, TOUCH, clamp01 } from '../performance/timeline';
import { STRING_IDS } from './celloGeometry';
import { FINGER_ANGLES, type HandBones } from './handBones';

/** 왼손이 있는 곳 */
export interface LeftSpot {
  /** 현의 순서(0 C ~ 3 A). 사이 값은 옆 현으로 옮겨 가는 중이다. */
  string: number;
  /** 닫힌 손일 때 1번 손가락이 짚는 반음. 사이 값은 포지션을 옮기는 중이다. */
  first: number;
  /** 손을 벌린 정도: 0 닫힌 손, 1 앞벌림, -1 뒤벌림 */
  stretch: number;
  /** 손가락 1~4번이 들린 정도(0 누름, TOUCH 현에 닿음, 1 듦) */
  lifts: Lifts;
}

/** 손 틀의 이름(`C-p1f`)이 가리키는 자리 */
export function placeOf(grip: string): Omit<LeftSpot, 'lifts'> {
  const { string, position, stretch } = parseGrip(grip);
  return {
    string: STRING_IDS.indexOf(string),
    first: POSITIONS.find(({ id }) => id === position)!.firstFingerSemitone,
    stretch: stretch ? { forward: 1, back: -1 }[stretch] : 0,
  };
}

/** 손 틀 하나. 숫자의 뜻은 leftHandFrames.json의 about에 적혀 있다. */
interface Frame {
  at: Vector3;
  turn: Quaternion;
  pressed: number[];
  lifted: number[];
  touch: number[];
  ease?: number[][];
}
const FRAMES = new Map(
  Object.entries(data.frames).map(([name, { at, turn, ...angles }]): [string, Frame] => [
    name,
    { ...angles, at: new Vector3().fromArray(at), turn: new Quaternion().fromArray(turn) },
  ]),
);
const frameNamed = (string: number, shape: string) => FRAMES.get(`${STRING_IDS[string]}-${shape}`)!;

/** 닫힌 손의 자리들: 1번 손가락이 짚는 반음의 차례 */
const PLACES = POSITIONS.map(({ id, firstFingerSemitone }) => ({ id, first: firstFingerSemitone }));
/** 너트에서 잰 거리의 비율. 반음 사이의 간격은 브릿지 쪽으로 갈수록 좁아진다. */
const along = (semitone: number) => 1 - 2 ** (-semitone / 12);
/** 벌리는 길에서 ease를 풀어 둔 곳(0 닫힌 손 ~ 1 벌린 손). scripts/hands/solve/left_hand.py의 EASE_AT과 같다. */
const EASE_AT = [0.2, 0.5, 0.8];
/** 옆 현으로 옮기는 동안 엄지는 힘을 빼고 목을 스쳐 지나간다: 벌리는 각도(도) */
const THUMB_EASE = 1.1;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixAll = (a: readonly number[], b: readonly number[], t: number) => a.map((value, i) => mix(value, b[i], t));
const blend = (a: Frame, b: Frame, t: number): Frame => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return {
    at: a.at.clone().lerp(b.at, t),
    turn: a.turn.clone().slerp(b.turn, t),
    pressed: mixAll(a.pressed, b.pressed, t),
    lifted: mixAll(a.lifted, b.lifted, t),
    touch: mixAll(a.touch, b.touch, t),
  };
};

/** 닫힌 손: 이웃한 두 포지션 사이 */
function closedAt(string: number, first: number): Frame {
  const upper = Math.max(
    1,
    PLACES.findIndex((place) => place.first >= first),
  );
  const [from, to] = [PLACES[upper - 1], PLACES[upper]];
  const share = clamp01((along(first) - along(from.first)) / (along(to.first) - along(from.first)));
  const shape = (id: PositionId) => frameNamed(string, id);
  return blend(shape(from.id), shape(to.id), share);
}

/** 벌린 만큼을 닫힌 손에 더한다. 벌리는 동안 누르고 있는 손가락은 ease가 제자리에 붙잡아 둔다. */
function openUp(closed: Frame, string: number, stretch: number): Frame {
  if (stretch === 0) return closed;
  const [base, wide] = [frameNamed(string, 'p1'), frameNamed(string, stretch > 0 ? 'p1f' : 'p1b')];
  const t = Math.min(1, Math.abs(stretch));
  const add = (from: number[], a: number[], b: number[]) => from.map((value, i) => value + (b[i] - a[i]) * t);
  const pressed = add(closed.pressed, base.pressed, wide.pressed);
  EASE_AT.forEach((x, i) => {
    const others = EASE_AT.filter((other) => other !== x);
    // 세 곳에서 저마다 1이고 나머지 두 곳과 양 끝에서는 0인 곡선
    const weight = others.reduce((w, other) => (w * (t - other)) / (x - other), (t * (1 - t)) / (x * (1 - x)));
    wide.ease![i].forEach((more, angle) => (pressed[FINGER_ANGLES + angle] += weight * more));
  });
  const turned = wide.turn.clone().multiply(base.turn.clone().invert());
  return {
    at: closed.at.clone().addScaledVector(wide.at.clone().sub(base.at), t),
    turn: new Quaternion().slerp(turned, t).multiply(closed.turn),
    pressed,
    lifted: add(closed.lifted, base.lifted, wide.lifted),
    touch: add(closed.touch, base.touch, wide.touch),
  };
}

function frameAt({ string, first, stretch }: Omit<LeftSpot, 'lifts'>): Frame {
  const low = Math.min(STRING_IDS.length - 2, Math.max(0, Math.floor(string)));
  const share = string - low;
  const on = (index: number) => openUp(closedAt(index, first), index, stretch);
  if (share <= 0) return on(low);
  if (share >= 1) return on(low + 1);
  const frame = blend(on(low), on(low + 1), share);
  frame.pressed[4] += THUMB_EASE * 4 * share * (1 - share);
  return frame;
}

/** 손가락이 lifts만큼 들렸을 때의 관절 각도. 들림이 TOUCH일 때 손끝이 누르지 않은 현에 막 닿는다. */
function anglesIn({ pressed, lifted, touch }: Frame, lifts: Lifts): number[] {
  const raised = lifts.map((lift, i) =>
    lift < TOUCH ? (lift / TOUCH) * touch[i] : mix(touch[i], 1, (lift - TOUCH) / (1 - TOUCH)),
  );
  return pressed.map((value, i) => {
    const finger = i - FINGER_ANGLES;
    return finger < 0 ? value : mix(value, lifted[finger], raised[finger >> 2]);
  });
}

export function createLeftHand(bones: HandBones, root: Object3D) {
  root.matrixAutoUpdate = false;
  const wrist = bones.bone('wrist');
  const [place, inverse] = [new Matrix4(), new Matrix4()];
  const mirror = new Vector3(-1, 1, 1); // 공용 손은 오른손이라 뒤집어 왼손으로 쓴다

  return {
    bones,
    root,
    wear({ lifts, ...where }: LeftSpot) {
      const frame = frameAt(where);
      bones.bend(anglesIn(frame, lifts));
      // 손목이 손 틀의 자리에 오도록 손 전체를 놓는다.
      root.matrix.identity();
      root.updateMatrixWorld(true);
      inverse.copy(wrist.matrixWorld).invert();
      root.matrix.multiplyMatrices(place.compose(frame.at, frame.turn, mirror), inverse);
      root.updateMatrixWorld(true);
    },
    /** 관절의 자리(월드 좌표) */
    where: (joint: string, out = new Vector3()) => out.setFromMatrixPosition(bones.bone(joint).matrixWorld),
  };
}
export type LeftHand = ReturnType<typeof createLeftHand>;
