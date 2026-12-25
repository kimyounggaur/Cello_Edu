/**
 * 멈춰 있던 두 손이 새 음을 켜러 가는 길. 3D를 모르는 순수 계산이다.
 *
 * 관절을 직접 섞지 않고 "어느 현에, 활의 어디로"를 섞는다. 그래서 가는 동안에도 손은 활에, 손끝은 현 위에 제대로 놓인다.
 */
import { MOTION, clamp01, glide } from '../performance/timeline';
import type { BowSpot } from './bowPath';
import type { LeftSpot } from './leftHand';

/** 두 손이 있는 곳 */
export interface HandsSpot {
  left: LeftSpot;
  bow: BowSpot;
  /** 오른팔과 손목이 따라가는 활. 활보다 조금 앞서 간다. */
  arm: Pick<BowSpot, 'string' | 'place'>;
}

/** 손가락을 드는 시간과, 다 들기 전에 손이 옆으로 떠나기 시작하는 때(초) */
const LIFT = 0.18;
const LEAVE = 0.08;
/** 옆 현에 도착하고 나서 손가락이 내려오기까지 남겨 두는 시간(초) */
const LAND = 0.22;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 활을 현에서 들어야 할 만큼 먼가 */
export const isFar = (from: BowSpot, to: BowSpot) =>
  Math.abs(from.place - to.place) > 0.12 || Math.abs(from.string - to.string) > 1.4;

/** 활을 from에서 to로 가져간다(x = 0~1). 멀면 현에서 들어서 간다. */
export function carryBow(from: BowSpot, to: BowSpot, x: number): BowSpot {
  const t = glide(x);
  const arc = isFar(from, to) ? Math.sin(Math.PI * t) ** 2 : 0;
  return {
    string: mix(from.string, to.string, t),
    place: mix(from.place, to.place, t),
    hop: Math.max(mix(from.hop, to.hop, t), arc),
  };
}

/** 스스로 자리를 옮길 때(처음으로 · 음계 바꾸기) 걸리는 시간(초) */
export function moveSeconds(from: HandsSpot, to: HandsSpot) {
  const { near, beside, far } = MOTION.reach;
  const strings = Math.max(Math.abs(from.left.string - to.left.string), Math.abs(from.bow.string - to.bow.string));
  if (isFar(from.bow, to.bow) || strings > 1.4) return far;
  return strings > 0.3 ? beside : near;
}

/**
 * 시간표 없이 스스로 자리를 옮길 때 시간표 노릇을 하는 것: 누를 손가락은 들려 있다가 도착하기 직전에 내려온다.
 */
export function landing(goal: HandsSpot, passed: number, total: number): HandsSpot {
  const down = glide((passed - total + MOTION.drop) / MOTION.drop);
  const lifts = goal.left.lifts.map((lift) => 1 - (1 - lift) * down) as LeftSpot['lifts'];
  return { ...goal, left: { ...goal.left, lifts } };
}

export interface ReachOptions {
  /** 도착해서 누르고 있을 손가락(goal에서 들림이 0인 손가락)이 이미 눌려 있으면 떼지 않고 간다. */
  keepPressed: boolean;
}

/**
 * 출발한 지 passed초 뒤의 두 손.
 * @param from 출발할 때의 두 손
 * @param now 연주 시간표가 말하는 지금의 두 손. 손가락이 내려오는 때는 이것을 따른다.
 * @param goal 도착할 때의 두 손
 */
export function reachAt(
  from: HandsSpot,
  now: HandsSpot,
  goal: HandsSpot,
  passed: number,
  total: number,
  { keepPressed }: ReachOptions,
): HandsSpot {
  if (passed >= total) return now;
  const t = Math.max(0, passed);

  // 왼손: 손가락을 들고, 옆 현으로 옮기고, 시간표대로 내려온다.
  const stays = from.left.position === goal.left.position && Math.abs(from.left.string - goal.left.string) < 0.01;
  const rise = 1 - (1 - clamp01(t / LIFT)) ** 2.4;
  const lifts = now.left.lifts.map((lift, i) => {
    const was = from.left.lifts[i];
    const rests = keepPressed && stays && goal.left.lifts[i] === 0;
    return Math.min(lift, rests ? was : mix(was, 1, rise));
  }) as LeftSpot['lifts'];
  // 포지션을 옮기는 길은 아직 풀지 않았다. 음을 고르면 손이 바로 그 포지션으로 바뀌므로 지금은 지나갈 일이 없다.
  const string =
    stays || from.left.position !== goal.left.position
      ? goal.left.string
      : mix(from.left.string, goal.left.string, glide((t - LEAVE) / (total - LEAVE - LAND)));

  // 활과 팔: 팔은 활보다 조금 앞서 간다. 출발할 때 이미 앞서 있던 만큼은 차츰 없앤다.
  const lead = MOTION.ahead * Math.min(1, t / 0.2);
  const arm = t + MOTION.ahead < total ? carryBow(from.bow, goal.bow, (t + lead) / total) : now.arm;
  const fade = Math.max(0, 1 - t / 0.25);
  return {
    left: { position: goal.left.position, string, lifts },
    bow: carryBow(from.bow, goal.bow, t / total),
    arm: {
      string: Math.min(3, Math.max(0, arm.string + (from.arm.string - from.bow.string) * fade)),
      place: arm.place + (from.arm.place - from.bow.place) * fade,
    },
  };
}
