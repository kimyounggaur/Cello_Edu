import { describe, expect, test } from 'vitest';
import { MOTION } from '../performance/timeline';
import { type HandsSpot, carryBow, landing, moveSeconds, reachAt } from './reach';

type Lifts = HandsSpot['left']['lifts'];
const at = (string: number, place: number, lifts: Lifts = [1, 1, 1, 1]): HandsSpot => ({
  left: { position: 'p1', string, lifts },
  bow: { string, place, hop: 0 },
  arm: { string, place },
});
const steps = Array.from({ length: 101 }, (_, i) => i / 100);

describe('carryBow', () => {
  test('가까우면 현에 댄 채로, 멀면 현에서 들어서 가져간다', () => {
    const highest = (from: HandsSpot, to: HandsSpot) =>
      Math.max(...steps.map((x) => carryBow(from.bow, to.bow, x).hop));
    expect(highest(at(0, 0.2), at(0, 0.25))).toBe(0);
    expect(highest(at(0, 0.2), at(1, 0.2))).toBe(0);
    expect(highest(at(0, 0.8), at(0, 0.2))).toBeCloseTo(1, 1);
    expect(highest(at(0, 0.2), at(3, 0.2))).toBeCloseTo(1, 1);
  });

  test('떠 있던 활은 내려앉으며 간다', () => {
    const floating = { ...at(0, 0.2).bow, hop: 0.6 };
    expect(carryBow(floating, at(0, 0.2).bow, 0).hop).toBe(0.6);
    expect(carryBow(floating, at(0, 0.2).bow, 1).hop).toBe(0);
  });
});

test('moveSeconds: 멀수록 오래 걸린다', () => {
  const { near, beside, far } = MOTION.reach;
  expect(moveSeconds(at(0, 0.2), at(0, 0.2))).toBe(near);
  expect(moveSeconds(at(0, 0.2), at(1, 0.2))).toBe(beside);
  expect(moveSeconds(at(0, 0.2), at(3, 0.2))).toBe(far);
  expect(moveSeconds(at(0, 0.8), at(0, 0.2))).toBe(far);
});

describe('reachAt', () => {
  const total = MOTION.reach.far;
  /** 시간표 대신 landing이 손가락을 내려놓는다. */
  const go = (from: HandsSpot, goal: HandsSpot, passed: number, keepPressed = true) =>
    reachAt(from, landing(goal, passed, total), goal, passed, total, { keepPressed });

  test('보이던 모습에서 출발해 도착할 모습으로 끝난다', () => {
    const [from, goal] = [at(0, 0.8, [0, 0, 0, 1]), at(3, 0.2, [0, 0, 1, 1])];
    expect(go(from, goal, 0)).toEqual(from);
    expect(go(from, goal, total)).toEqual(goal);
  });

  test('손을 옆 현으로 옮기는 동안에는 손가락이 모두 떠 있다', () => {
    const [from, goal] = [at(0, 0.2, [0, 0, 0, 0]), at(3, 0.2, [0, 0, 0, 0])];
    for (const x of steps) {
      const { string, lifts } = go(from, goal, x * total).left;
      if (string > 0.1 && string < 2.9) for (const lift of lifts) expect(lift, `${string}`).toBeGreaterThan(0.45);
    }
  });

  test('이미 누르고 있는 손가락은 떼지 않고 간다. 짚는 모습을 보여 줄 때는 들었다가 내린다', () => {
    const [from, goal] = [at(0, 0.2, [0, 0, 0, 0]), at(0, 0.2, [0, 0, 1, 1])];
    const highest = (finger: number, keepPressed: boolean) =>
      Math.max(...steps.map((x) => go(from, goal, x * total, keepPressed).left.lifts[finger]));
    expect(highest(0, true)).toBe(0);
    expect(highest(2, true)).toBe(1);
    expect(highest(0, false)).toBeGreaterThan(0.95);
  });

  test('팔은 활보다 조금 앞서 가고, 출발할 때 앞서 있던 만큼은 차츰 없앤다', () => {
    const [from, goal] = [at(0, 0.8), at(0, 0.2)];
    const middle = go(from, goal, total / 2);
    expect(middle.arm.place).toBeLessThan(middle.bow.place);
    const leading = { ...from, arm: { string: 0, place: 0.83 } };
    expect(go(leading, goal, 0).arm.place).toBeCloseTo(0.83);
    expect(go(leading, goal, 0.3).arm.place).toBeCloseTo(go(from, goal, 0.3).arm.place);
  });
});
