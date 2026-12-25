import { describe, expect, test } from 'vitest';
import { type Finger, noteInfoAt } from '../../lib/celloData';
import { PIECES } from '../../lib/pieces';
import { cuesIn, cuesOf, handsIn, pieceNamed } from '../../test/cues';
import { strokeAlone } from './bowing';
import { parseGrip, sameSpot, shiftBetween } from './grip';
import { planNote, planPiece } from './score';
import { type Cue, MOTION, TOUCH, bowing, handsAt, reachSeconds, soundEnd } from './timeline';

const FRAME = 1 / 60; // 화면 한 장면(초)
const FINGERS: Finger[] = [1, 2, 3, 4];

/** 앞 음에서도 다음 음에서도 같은 자리를 누르고 있는 손가락들 */
const heldBetween = ({ note: from }: Cue, { note: to }: Cue) =>
  FINGERS.filter((f) => f <= from.pressed && f <= to.pressed && sameSpot(from.grip, to.grip, f));

/** 따라 켜는 것마다, 빠르기마다 */
const cases = PIECES.flatMap((piece) =>
  [48, 76, 132].map((bpm) => {
    const beat = 60 / bpm;
    return { name: `${piece.name} · 템포 ${bpm}`, cues: cuesIn(piece, beat), beat };
  }),
);

describe.each(cases)('$name', ({ cues, beat }) => {
  const at = (seconds: number) => handsIn(cues, seconds / beat, beat);
  const end = cues[cues.length - 1].end * beat;
  /** 음마다 소리가 나는 동안(초) */
  const sounds = cues.map((cue, i) => [cue.start * beat, soundEnd(cue, cues[i + 1], beat) * beat]);
  const seconds = ({ start, end: last }: Cue) => (last - start) * beat;

  test('소리를 정하는 손가락은 그 음이 울리는 내내 제자리를 누르고 있다', () => {
    cues.forEach(({ note }, i) => {
      const { finger } = note.info;
      if (finger === 0) return;
      for (let t = sounds[i][0] + 1e-6; t < sounds[i][1] - 1e-6; t += 0.01) {
        const { lifts, grip } = at(t);
        // 손이 움직이는 동안이라면, 그 손가락의 자리는 두 틀에서 같다.
        const still = grip.travel === 1 || sameSpot(grip.from, grip.to, finger);
        if (lifts[finger - 1] !== 0 || !still || !sameSpot(grip.to, note.grip, finger))
          throw new Error(`${i + 1}번째 음, ${t.toFixed(3)}초: 들림 ${lifts[finger - 1]}, ${grip.from} → ${grip.to}`);
      }
    });
  });

  test('소리는 음 길이의 절반이 넘게 울리고, 손이 떠나야 할 때만 음보다 먼저 끝난다', () => {
    cues.forEach((cue, i) => {
      const next = cues[i + 1];
      const { finger } = cue.note.info;
      const lands = next && heldBetween(cue, next).length < next.note.pressed;
      const leaves = lands && finger !== 0 && !sameSpot(cue.note.grip, next.note.grip, finger);
      const silence = cue.end * beat - sounds[i][1];
      if (!leaves) expect(silence, `${i + 1}번째 음`).toBeCloseTo(0, 9);
      else {
        expect(silence, `${i + 1}번째 음`).toBeGreaterThan(0.1);
        expect(silence / seconds(cue), `${i + 1}번째 음`).toBeLessThan(0.55);
      }
    });
  });

  test('쓰지 않는 손가락은 음이 울리는 가운데에 현에서 떨어져 있다', () => {
    cues.forEach(({ note, start, end: last }, i) => {
      const { lifts } = at(((start + last) / 2) * beat);
      expect(Math.min(1, ...lifts.slice(note.pressed)), `${i + 1}번째 음`).toBeGreaterThan(0.5);
    });
  });

  test('새로 짚는 손가락은 소리보다 조금 먼저 닿는다', () => {
    cues.slice(1).forEach(({ note, start }, i) => {
      const before = cues[i];
      const newest = note.info.finger;
      if (newest === 0 || heldBetween(before, cues[i + 1]).includes(newest)) return;
      const quick = Math.min(1, seconds(before) / MOTION.brisk);
      const lift = (early: number) => at(start * beat - early).lifts[newest - 1];
      expect(lift(MOTION.early * quick - 1e-6), `${i + 2}번째 음`).toBe(0);
      expect(lift(MOTION.early * quick + 2 * FRAME), `${i + 2}번째 음`).toBeGreaterThan(0);
    });
  });

  test('손을 벌리거나 오므릴 때, 두 음에서 같은 자리를 누르는 손가락은 떼지 않는다', () => {
    cues.slice(1).forEach((cue, i) => {
      const held = heldBetween(cues[i], cue);
      let highest = 0;
      for (let t = cues[i].start * beat; t <= cue.start * beat; t += FRAME)
        highest = Math.max(highest, ...held.map((finger) => at(t).lifts[finger - 1]));
      expect(highest, `${i + 2}번째 음, ${held.join('·')}번`).toBe(0);
    });
  });

  test('활은 음이 바뀌는 순간에 방향을 바꾸고, 활털 밖으로 나가지 않는다', () => {
    const place = (t: number) => at(t).bow.place;
    cues.forEach(({ note }, i) => {
      const away = note.bow === 'down' ? 1 : -1; // 내림활은 활끝 쪽으로
      const [from, to] = [sounds[i][0] + 1e-6, sounds[i][1]];
      const places = Array.from({ length: 40 }, (_, k) => place(from + ((to - from) * k) / 40));
      const steps = places.slice(1).map((value, k) => (value - places[k]) * away);
      expect(Math.min(...steps), `${i + 1}번째 음`).toBeGreaterThan(0);
      expect(Math.min(...places), `${i + 1}번째 음`).toBeGreaterThan(0.05);
      expect(Math.max(...places), `${i + 1}번째 음`).toBeLessThan(0.95);
      // 소리를 쉬는 동안에는 활도 서 있다.
      expect(place(to + 1e-6)).toBeCloseTo(place(cues[i].end * beat - 1e-6), 6);
    });
  });

  test('현을 바꿀 때 활은 소리가 바뀌는 바로 그 순간 두 현에 함께 닿는다', () => {
    cues.slice(1).forEach(({ note, start }, i) => {
      const [from, to] = [cues[i].note.info.string.id, note.info.string.id];
      if (from === to) return;
      const { bow, sounding } = handsAt(cues, start, beat);
      expect(bow, `${i + 2}번째 음`).toMatchObject({ from, to });
      expect(bow.tilt).toBeCloseTo(0.5, 9);
      expect(sounding).toBe(to);
      // 두 음 가운데 짧은 쪽의 70% 동안(길어도 0.9초) 천천히 기운다.
      const half = Math.min(MOTION.tilt.most, MOTION.tilt.share * Math.min(seconds(cues[i]), seconds(cues[i + 1]))) / 2;
      const tilt = (away: number) => at(start * beat + away).bow;
      expect(tilt(-half - 1e-4)).toMatchObject({ to: from, tilt: 1 });
      expect(tilt(half + 1e-4)).toMatchObject({ to, tilt: 1 });
      expect(tilt(-half + 0.1 * half).tilt).toBeLessThan(0.05);
      expect(tilt(half - 0.1 * half).tilt).toBeGreaterThan(0.95);
    });
  });

  test('오른팔은 활보다 조금 먼저 간다', () => {
    for (let t = 0.02; t < end; t += 0.17) {
      const [{ arm }, { bow }] = [at(t), handsAt(cues, (t + MOTION.ahead) / beat, beat)];
      expect([arm.from, arm.to]).toEqual([bow.from, bow.to]);
      expect(arm.place).toBeCloseTo(bow.place, 9);
      expect(arm.tilt).toBeCloseTo(bow.tilt, 9);
    }
  });

  test('화면 한 장면 사이에 손이 건너뛰지 않는다', () => {
    let previous = at(-0.5);
    const most = { finger: 0, bow: 0, grip: 0 };
    for (let t = -0.5; t < end + 0.5; t += FRAME) {
      const now = at(t);
      most.finger = Math.max(most.finger, ...now.lifts.map((lift, i) => Math.abs(lift - previous.lifts[i])));
      most.bow = Math.max(most.bow, Math.abs(now.bow.place - previous.bow.place));
      if (now.grip.from === previous.grip.from && now.grip.to === previous.grip.to)
        most.grip = Math.max(most.grip, Math.abs(now.grip.travel - previous.grip.travel));
      else if (now.grip.travel < 1 || now.grip.to !== previous.grip.to)
        expect(now.grip.travel, `${t.toFixed(3)}초: 새 이동의 첫 장면`).toBeLessThan(0.05);
      previous = now;
    }
    // 가장 짧은 음(템포 132의 반 박, 0.23초)에서는 손가락이 네 장면 만에 내려온다.
    const short = Math.min(...cues.map(seconds)) < MOTION.brisk;
    expect(most.finger).toBeLessThan(short ? 0.45 : 0.28);
    expect(most.bow).toBeLessThan(0.03);
    expect(most.grip).toBeLessThan(short ? 0.25 : 0.2);
  });
});

describe('벌림과 자리 옮기기', () => {
  const beat = 60 / 76;
  const cuesFor = (id: string) => cuesIn(pieceNamed(id), beat);
  const during = (from: number, to: number) => Array.from({ length: 21 }, (_, i) => from + ((to - from) * i) / 20);

  test('앞벌림은 1번이 소리를 내는 동안에 열린다: 1번은 누른 채로, 나머지는 뜬 채로', () => {
    const cues = cuesFor('stretch-forward');
    const opening = cues.findIndex(({ note }) => note.info.stretch === 'forward'); // D2f. 앞 음은 D1이다
    expect(cues[opening - 1].note).toMatchObject({ grip: 'D-p1', pressed: 1 });
    const moving = during(cues[opening - 1].start, cues[opening].start)
      .map((t) => handsAt(cues, t, beat))
      .filter(({ grip }) => grip.travel > 0 && grip.travel < 1);
    expect(moving.length).toBeGreaterThan(3);
    for (const { grip, lifts } of moving) {
      expect(grip).toMatchObject({ from: 'D-p1', to: 'D-p1f' });
      expect(lifts[0]).toBe(0);
      expect(lifts[1]).toBeGreaterThan(TOUCH);
    }
  });

  test('뒤벌림은 2번이 소리를 내는 동안에 1번만 떼어 뒤로 보낸다', () => {
    const cues = cuesFor('stretch-back');
    const reaching = cues.findIndex(({ note }) => note.info.stretch === 'back'); // D1b. 앞 음은 D2다
    expect(cues[reaching - 1].note).toMatchObject({ grip: 'D-p1', pressed: 2 });
    const states = during(cues[reaching - 1].start, cues[reaching].start - 1e-6).map((t) => handsAt(cues, t, beat));
    for (const { lifts } of states) expect(lifts[1]).toBe(0);
    const [first, last] = [states[0], states[states.length - 1]];
    expect([first.lifts[0], last.lifts[0]]).toEqual([0, 0]);
    expect(Math.max(...states.map(({ lifts }) => lifts[0]))).toBeGreaterThan(0.6);
    expect(last.grip).toMatchObject({ to: 'D-p1b', travel: 1 });
  });

  test('포지션을 옮길 때는 누르던 손가락이 힘만 빼고 현을 스치며 간다', () => {
    const cues = cuesFor('shift-first-fourth');
    let shifts = 0;
    cues.slice(1).forEach(({ note, start }, i) => {
      const before = cues[i].note;
      if (shiftBetween(before.grip, note.grip) === 0) return;
      shifts += 1;
      const leave = soundEnd(cues[i], cues[i + 1], beat);
      const arrive = start - MOTION.early / beat;
      expect((arrive - leave) * beat).toBeCloseTo(MOTION.shift + 5 * MOTION.semitone, 6);
      for (const t of during(leave, arrive)) {
        const { lifts, grip } = handsAt(cues, t, beat);
        lifts.slice(0, before.pressed).forEach((lift) => expect(lift).toBeLessThanOrEqual(TOUCH));
        lifts.slice(Math.max(before.pressed, note.pressed)).forEach((lift) => expect(lift).toBeGreaterThan(0.5));
        expect([before.grip, note.grip]).toContain(grip.from);
      }
      // 손이 빠르게 지나가는 가운데에는 어느 손가락도 현을 누르고 있지 않다.
      const middle = handsAt(cues, (leave + arrive) / 2, beat);
      expect(middle.grip.travel).toBeCloseTo(0.5, 6);
      middle.lifts.slice(0, before.pressed).forEach((lift) => expect(lift).toBeCloseTo(TOUCH, 9));
    });
    expect(shifts).toBe(7);
  });
});

describe('모션 줄이기', () => {
  test.each(['Cmaj1', 'Dmaj2', 'Gmaj2', 'arirang'])('%s: 음마다 자세만 바뀌고, 중간 동작이 없다', (id) => {
    const cues = cuesIn(pieceNamed(id), 0.8);
    for (const { note, start, end } of cues)
      for (const part of [0, 0.3, 0.6, 0.99]) {
        const state = handsAt(cues, start + part * (end - start), 0.8, true);
        expect(state.lifts).toEqual(FINGERS.map((finger) => Number(finger > note.pressed)));
        expect(state.grip).toMatchObject({ to: note.grip, travel: 1 });
        expect(state.bow).toEqual({ from: note.info.string.id, to: note.info.string.id, tilt: 1, place: 0.5, hop: 0 });
      }
  });
});

describe('새 음을 켜러 가는 시간', () => {
  const [low, , , , near] = planPiece(pieceNamed('Cmaj1')); // C현 개방현, G현 개방현. 둘 다 내림활이다
  const [far] = planNote(noteInfoAt('A', 0));
  const [high] = planPiece(pieceNamed('Gmaj2')).filter(({ info }) => info.position.id === 'p4');
  const { from: heel, to: tip } = strokeAlone('down', 0.8);
  const standing = (string: 'C' | 'A', place: number, grip = `${string}-p1`) => ({
    bow: { from: string, to: string, tilt: 1, place, hop: 0 },
    grip: { from: grip, to: grip, travel: 1 },
  });

  test('활이 이미 그 자리에 있으면 짧고, 옆 현이면 조금 더, 활을 들거나 포지션을 옮겨야 하면 가장 길다', () => {
    const { near: soon, beside, far: long } = MOTION.reach;
    expect(reachSeconds(standing('C', heel), low, heel)).toBe(soon);
    expect(reachSeconds(standing('C', heel), near, heel)).toBe(beside);
    expect(reachSeconds(standing('C', heel), far, heel)).toBe(long); // 세 줄 떨어진 현
    expect(reachSeconds(standing('C', tip), low, heel)).toBe(long); // 활끝에서 프로그까지
    expect(reachSeconds(standing('A', heel), high, heel)).toBe(long); // I포지션에서 IV포지션으로
    expect(reachSeconds(standing('A', heel, 'A-p4'), high, heel)).toBe(soon);
  });
});

describe('음 하나 켜기', () => {
  const [note] = planNote(noteInfoAt('A', 4));
  const cues = cuesOf([note], 1.5);

  test('시작 전에는 손가락이 들려 있고, 소리가 날 때 닿고, 끝난 뒤에도 그대로 있다', () => {
    const pressing = (beat: number) => handsAt(cues, beat, 1.5).lifts.slice(0, note.info.finger);
    expect(handsAt(cues, -1, 1.5).lifts).toEqual([1, 1, 1, 1]);
    for (const beat of [0, 1.2]) expect(pressing(beat).every((lift) => lift === 0)).toBe(true);
  });

  test('울리는 현 표시는 소리가 날 때 켜지고, 켠 뒤 멈춰 있는 동안 남는다', () => {
    expect([-0.5, 0, 0.9, 1.5].map((beat) => handsAt(cues, beat, 1.5).sounding)).toEqual([null, 'A', 'A', 'A']);
    const again: Cue[] = [...cues, { note, start: 2, end: 3 }]; // 한 박 쉬고 되풀이할 때는 쉬는 동안 꺼진다
    expect(handsAt(again, 1.5, 1.5).sounding).toBeNull();
  });

  test('내림활로 프로그 쪽에서 활끝 쪽으로 긋는다', () => {
    const { from, to } = strokeAlone('down', 1.5);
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

test('손 틀 이름을 읽는다. 없는 틀은 조용히 넘어가지 않는다', () => {
  expect(parseGrip('A-half')).toEqual({ string: 'A', position: 'half' });
  expect(parseGrip('D-p1f')).toEqual({ string: 'D', position: 'p1', stretch: 'forward' });
  expect(parseGrip('C-p1b')).toEqual({ string: 'C', position: 'p1', stretch: 'back' });
  for (const name of ['A-p9', 'A-p4f', 'E-p1', 'A-halff']) expect(() => parseGrip(name)).toThrow(name);
});
