import { describe, expect, test } from 'vitest';
import { SCALES, noteInfoAt } from '../../lib/celloData';
import { planNote, planScale } from './score';
import { type Cue, MOTION, bowing, handsAt, reachSeconds, strokeOf } from './timeline';

const TEMPOS = [48, 76, 132];
const FRAME = 1 / 60; // 화면 한 장면(초)

const cuesOf = (scale: (typeof SCALES)[number]): Cue[] =>
  planScale(scale).map((note, index) => ({ note, start: index, end: index + 1 }));

/** 음계 하나를 빠르기 하나로 켜는 모든 경우 */
const cases = SCALES.flatMap((scale) =>
  TEMPOS.map((bpm) => ({ name: `${scale.name.split(' ')[0]} · 템포 ${bpm}`, cues: cuesOf(scale), beat: 60 / bpm })),
);

describe.each(cases)('$name', ({ cues, beat }) => {
  const at = (seconds: number) => handsAt(cues, seconds / beat, beat);

  test('누르는 손가락은 그 음이 울리는 내내 현에 닿아 있고, 손 틀은 제자리다', () => {
    for (const { note, start, end } of cues)
      for (let t = start * beat; t < end * beat - 1e-6; t += 0.005) {
        const { lifts, grip } = at(t);
        const pressing = lifts.slice(0, note.info.finger);
        expect(pressing, `${start + 1}번째 음, ${t.toFixed(3)}초`).toEqual(pressing.map(() => 0));
        if (note.info.finger > 0)
          expect(grip.travel === 1 && grip.to === note.grip, `${t.toFixed(3)}초의 손 틀`).toBe(true);
      }
  });

  test('쓰지 않는 손가락은 음이 울리는 가운데에 현에서 떨어져 있다', () => {
    for (const { note, start } of cues) {
      const { lifts } = at((start + 0.5) * beat);
      for (const lift of lifts.slice(note.info.finger)) expect(lift, `${start + 1}번째 음`).toBeGreaterThan(0.5);
    }
  });

  test('새로 누르는 손가락은 소리보다 조금 먼저 닿는다', () => {
    cues.slice(1).forEach(({ note, start }, index) => {
      const before = cues[index].note;
      const newest = note.info.finger;
      if (newest === 0 || (before.info.string.id === note.info.string.id && before.info.finger >= newest)) return;
      const lift = (seconds: number) => at(start * beat - seconds).lifts[newest - 1];
      expect(lift(MOTION.early), `${start + 1}번째 음`).toBe(0);
      expect(lift(MOTION.early + 2 * FRAME), `${start + 1}번째 음`).toBeGreaterThan(0);
    });
  });

  test('활은 음이 바뀌는 순간에 방향을 바꾸고, 활털 밖으로 나가지 않는다', () => {
    const place = (t: number) => at(t).bow.place;
    for (let t = 0; t < cues.length * beat; t += 0.005) {
      expect(place(t)).toBeGreaterThan(0);
      expect(place(t)).toBeLessThan(1);
    }
    for (const { note, start, end } of cues) {
      const away = note.bow === 'down' ? 1 : -1; // 내림활은 활끝 쪽으로
      const [from, to] = [start * beat, end * beat];
      for (let t = from; t + 0.005 < to; t += 0.005)
        expect((place(t + 0.005) - place(t)) * away, `${start + 1}번째 음, ${t.toFixed(3)}초`).toBeGreaterThan(0);
    }
  });

  test('현을 바꿀 때 활은 소리가 바뀌는 바로 그 순간 두 현에 함께 닿는다', () => {
    let changes = 0;
    cues.slice(1).forEach(({ note, start }, index) => {
      const before = cues[index].note;
      if (before.info.string.id === note.info.string.id) return;
      changes += 1;
      const { bow, sounding } = at(start * beat);
      expect(bow).toMatchObject({ from: before.info.string.id, to: note.info.string.id, tilt: 0.5 });
      expect(sounding).toBe(note.info.string.id);
    });
    expect(changes).toBe(1);
  });

  test('활은 두 음 가운데 짧은 쪽의 70% 동안(길어도 0.9초) 천천히 옆 현으로 기운다', () => {
    const change = cues.findIndex(({ note }, i) => i > 0 && note.info.string.id !== cues[i - 1].note.info.string.id);
    const half = Math.min(MOTION.tilt.most, MOTION.tilt.share * beat) / 2;
    const tilt = (away: number) => at(change * beat + away).bow.tilt;
    expect([tilt(-half - 0.001), tilt(half + 0.001)]).toEqual([1, 1]); // 앞에서는 앞 현에, 뒤에서는 다음 현에 온전히
    expect(tilt(-half + 0.02)).toBeLessThan(0.05);
    expect(tilt(half - 0.02)).toBeGreaterThan(0.95);
  });

  test('오른팔은 활보다 조금 먼저 간다', () => {
    for (let t = 0; t < cues.length * beat; t += 0.05) {
      const [{ arm }, { bow }] = [at(t), at(t + MOTION.ahead)];
      expect([arm.from, arm.to]).toEqual([bow.from, bow.to]);
      expect(arm.place).toBeCloseTo(bow.place, 9);
      expect(arm.tilt).toBeCloseTo(bow.tilt, 9);
    }
  });

  test('화면 한 장면 사이에 손이 건너뛰지 않는다', () => {
    let previous = at(-0.5);
    for (let t = -0.5; t < cues.length * beat; t += FRAME) {
      const now = at(t);
      now.lifts.forEach((lift, i) => expect(Math.abs(lift - previous.lifts[i]), `${t.toFixed(3)}초`).toBeLessThan(0.3));
      expect(Math.abs(now.bow.place - previous.bow.place), `${t.toFixed(3)}초의 활`).toBeLessThan(0.04);
      previous = now;
    }
  });
});

describe('모션 줄이기', () => {
  const cues = cuesOf(SCALES[0]);
  const at = (beat: number) => handsAt(cues, beat, 0.8, true);

  test('음마다 자세만 바뀌고, 중간 동작이 없다', () => {
    for (const { note, start } of cues)
      for (const part of [0, 0.3, 0.6, 0.99]) {
        const state = at(start + part);
        expect(state.lifts).toEqual([1, 2, 3, 4].map((finger) => Number(finger > note.info.finger)));
        expect(state.grip).toMatchObject({ to: note.grip, travel: 1 });
        expect(state.bow).toEqual({ from: note.info.string.id, to: note.info.string.id, tilt: 1, place: 0.5, hop: 0 });
      }
  });
});

describe('새 음을 켜러 가는 시간', () => {
  const [low, , , , near] = planScale(SCALES[0]); // C현 개방현, G현 개방현. 둘 다 내림활이다
  const [far] = planNote(noteInfoAt('A', 0));
  const { from: heel, to: tip } = strokeOf(low, 0.8);
  const bowAt = (string: 'C' | 'G' | 'D' | 'A', place: number) => ({
    from: string,
    to: string,
    tilt: 1,
    place,
    hop: 0,
  });

  test('활이 이미 그 자리에 있으면 짧고, 옆 현이면 조금 더, 활을 들어 옮겨야 하면 가장 길다', () => {
    const { near: soon, beside, far: long } = MOTION.reach;
    expect(reachSeconds(bowAt('C', heel), low, 0.8)).toBe(soon);
    expect(reachSeconds(bowAt('C', heel), near, 0.8)).toBe(beside);
    expect(reachSeconds(bowAt('C', heel), far, 0.8)).toBe(long); // 세 줄 떨어진 현
    expect(reachSeconds(bowAt('C', tip), low, 0.8)).toBe(long); // 활끝에서 프로그까지
  });
});

describe('음 하나 켜기', () => {
  const [note] = planNote(noteInfoAt('A', 4));
  const cues: Cue[] = [{ note, start: 0, end: 1 }];

  test('시작 전에는 손가락이 들려 있고, 소리가 날 때 닿고, 끝난 뒤에도 그대로 있다', () => {
    expect(handsAt(cues, -1, 1.5).lifts).toEqual([1, 1, 1, 1]);
    expect(
      handsAt(cues, 0, 1.5)
        .lifts.slice(0, note.info.finger)
        .every((lift) => lift === 0),
    ).toBe(true);
    expect(
      handsAt(cues, 1.2, 1.5)
        .lifts.slice(0, note.info.finger)
        .every((lift) => lift === 0),
    ).toBe(true);
  });

  test('울리는 현 표시는 소리가 날 때 켜지고, 켠 뒤 멈춰 있는 동안 남는다', () => {
    expect([-0.5, 0, 0.9, 1.5].map((beat) => handsAt(cues, beat, 1.5).sounding)).toEqual([null, 'A', 'A', 'A']);
    const again: Cue[] = [...cues, { note, start: 2, end: 3 }]; // 한 박 쉬고 되풀이할 때는 쉬는 동안 꺼진다
    expect(handsAt(again, 1.5, 1.5).sounding).toBeNull();
  });

  test('내림활로 프로그 쪽에서 활끝 쪽으로 긋는다', () => {
    const { from, to } = strokeOf(note, 1.5);
    expect(from).toBeLessThan(0.5);
    expect(to).toBeGreaterThan(0.5);
    expect(handsAt(cues, 0, 1.5).bow.place).toBeCloseTo(from);
    expect(handsAt(cues, 1, 1.5).bow.place).toBeCloseTo(to);
  });
});

test('활은 양 끝에서 멈추고 가운데에서 고르게 간다', () => {
  expect(bowing(0)).toBe(0);
  expect(bowing(1)).toBe(1);
  expect(bowing(0.5)).toBeCloseTo(0.5);
  const steps = [0.3, 0.4, 0.5, 0.6].map((x) => bowing(x + 0.1) - bowing(x));
  for (const step of steps) expect(step).toBeCloseTo(steps[0]);
});
