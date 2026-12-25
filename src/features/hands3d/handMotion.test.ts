/**
 * 두 손의 움직임을 실제 모델로 확인한다: 곡을 켜는 동안의 접촉, 손을 벌리고 포지션을 옮기는 길, 새 음을 켜러 가는 길.
 * 자세 하나하나의 접촉은 handRig.test.ts가 본다.
 */
import type { Vector3 } from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { readNote } from '../../lib/pieces';
import { cuesIn, cuesOf, handsIn, pieceNamed } from '../../test/cues';
import { type HandStage, furthestMove, openHandStage } from '../../test/handStage';
import { sameSpot } from '../performance/grip';
import { type PlannedNote, planPiece } from '../performance/score';
import { type Cue, MOTION, handsAt, soundEnd } from '../performance/timeline';
import { HAIR } from './bowPath';
import { STRING_IDS } from './celloGeometry';
import type { HandRig } from './handRig';

let stage: HandStage;
let rig: HandRig;
beforeAll(async () => {
  stage = await openHandStage();
  ({ rig } = stage);
});

const FRAME = 1 / 60;
const play = (cues: Cue[], seconds: number, beat: number) => {
  const state = handsIn(cues, seconds / beat, beat);
  rig.perform({ state });
  return state;
};
/** 손이 한 틀에서 다른 틀로 옮겨 가는 중인가 */
const moving = ({ travel }: { travel: number }) => travel > 0 && travel < 1;

describe.each(
  ['Cmaj1', 'Dmaj1', 'stretch-forward', 'stretch-back', 'Dmaj2', 'Bbmaj1', 'shift-first-fourth', 'Gmaj2']
    .flatMap((id) => [48, 132].map((bpm) => ({ id, bpm })))
    .concat(['airplane', 'twinkle', 'ode-to-joy', 'arirang'].map((id) => ({ id, bpm: 132 }))),
)('$id 켜기 · 템포 $bpm', ({ id, bpm }) => {
  const beat = 60 / bpm;
  const cues = cuesIn(pieceNamed(id), beat);
  const end = cues[cues.length - 1].end * beat;

  test('소리가 나는 내내 누르는 손끝은 제자리에, 활털은 그 현에만 닿아 있다', () => {
    // 닿는 자리를 정하는 살만 골라 재면 빠르다.
    const pads = stage.tips.map((flesh) => flesh.filter((_, i) => i % 2 === 0));
    cues.forEach(({ note, start }, i) => {
      const string = note.info.string.id;
      const [from, to] = [start * beat, soundEnd(cues[i], cues[i + 1], beat) * beat];
      const count = Math.max(4, Math.round((to - from) / 0.045));
      for (let k = 0; k < count; k += 1) {
        const t = from + ((to - from) * (k + 0.02)) / count;
        const { lifts, grip, bow } = play(cues, t, beat);
        const when = `${t.toFixed(2)}초(${note.info.scientific})`;
        lifts.forEach((lift, f) => {
          if (lift > 0) return;
          const finger = (f + 1) as 1 | 2 | 3 | 4;
          if (moving(grip)) expect(sameSpot(grip.from, grip.to, finger), `${when} ${finger}번`).toBe(true);
          expect(stage.missOf(grip.to, finger, pads[f]), `${when} ${finger}번`).toBeLessThan(0.35);
        });
        const { depth, along } = stage.hairOn(string);
        expect(Math.abs(depth), `${when} 켜는 현`).toBeLessThan(0.5);
        expect(along, when).toBeGreaterThan(HAIR.frog);
        expect(along, when).toBeLessThan(HAIR.tip);
        // 현을 넘어가는 동안은 두 현에 함께 닿는다.
        const crossing = bow.tilt < 1 ? [bow.from, bow.to] : [string];
        for (const other of STRING_IDS)
          if (other !== string)
            expect(stage.hairOn(other).depth, `${when} ${other}현`).toBeLessThan(crossing.includes(other) ? 0.4 : -1);
      }
    });
  });

  test('화면 한 장면(1/60초) 사이에 손과 활이 건너뛰지 않는다', () => {
    let before: Vector3[] | undefined;
    let most = 0;
    for (let t = -0.4; t < end; t += FRAME) {
      play(cues, t, beat);
      const now = stage.watched();
      if (before) most = Math.max(most, furthestMove(before, now));
      before = now;
    }
    // 가장 빠른 것: 포지션을 옮기는 왼손(24mm), 반 박마다 현을 바꾸는 활과 오른손(34mm)
    expect(most).toBeLessThan(cues.some(({ note }) => note.beats < 1) ? 36 : 26);
  });
});

/** from부터 to까지를 count로 나눈 시각들 */
const during = (from: number, to: number, count = 16) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

describe('손을 벌리고 오므리는 동안', () => {
  const beat = 60 / 76;

  test.each(['stretch-forward', 'stretch-back', 'Dmaj2', 'Bbmaj1'])('%s: 엄지는 목 뒤에 닿은 채로 간다', (id) => {
    const cues = cuesIn(pieceNamed(id), beat);
    const [first, last] = [cues[0].start, cues[cues.length - 1].end];
    for (let t = first; t < last; t += 0.07) {
      const { grip } = play(cues, t * beat, beat);
      if (!moving(grip)) continue;
      expect(stage.thumbGap(), `${grip.from} → ${grip.to} ${grip.travel.toFixed(2)}`).toBeGreaterThan(-2);
      expect(stage.thumbGap(), `${grip.from} → ${grip.to} ${grip.travel.toFixed(2)}`).toBeLessThan(1);
    }
  });

  test('앞벌림에서는 엄지가 2번 손가락을 따라가고, 뒤벌림에서는 제자리에 남는다', () => {
    const thumbZ = (grip: string) => {
      rig.show({ ...planPiece(pieceNamed('Cmaj1'))[1], grip });
      return rig.left.where('thumb-tip').y * 1000;
    };
    for (const id of STRING_IDS) {
      expect(thumbZ(`${id}-p1`) - thumbZ(`${id}-p1f`), `${id}현 앞벌림`).toBeGreaterThan(20); // 반음 하나는 35mm쯤이다
      expect(Math.abs(thumbZ(`${id}-p1`) - thumbZ(`${id}-p1b`)), `${id}현 뒤벌림`).toBeLessThan(6);
    }
  });
});

describe('포지션을 옮기는 동안(I ↔ IV)', () => {
  const beat = 60 / 76;
  /** 네 현 모두에서 1번과 4번으로 오간다. */
  const plans = STRING_IDS.flatMap((id) =>
    [1, 4].map((finger) => ({
      id,
      finger,
      cues: cuesOf(
        planPiece({
          ...pieceNamed('shift-first-fourth'),
          bars: [['', '@p4', ''].map((at) => readNote(`${id}${finger}${at}`))],
        }),
        beat,
      ),
    })),
  );

  test.each(plans)('$id현 $finger번: 엄지와 팔이 손과 함께 가고, 손가락은 현을 스친다', ({ id, finger, cues }) => {
    cues.slice(1).forEach(({ start }, i) => {
      const [leave, arrive] = [soundEnd(cues[i], cues[i + 1], beat) * beat, start * beat - MOTION.early];
      const path = during(leave, arrive).map((t) => {
        play(cues, t, beat);
        const when = `${i + 1}번째 이동, ${t.toFixed(2)}초`;
        // 엄지는 목 뒤를 스치고, 손과 아래팔은 몸통을 비켜 간다.
        expect(stage.thumbGap(), when).toBeGreaterThan(-2);
        expect(stage.thumbGap(), when).toBeLessThan(1);
        const [thumb, tip, elbow] = [
          'thumb-tip',
          `${['index', '', '', 'pinky'][finger - 1]}-finger-tip`,
          'forearm',
        ].map((joint) => rig.left.where(joint).y * 1000);
        return { thumb, tip, elbow, ...stage.aboveString(id, finger) };
      });
      // 힘을 뺀 손가락은 현에서 떨어지지도, 현을 누르지도 않는다.
      const skimming = path.slice(3, -2);
      for (const { height, aside } of skimming) {
        expect(height).toBeGreaterThan(-1);
        expect(height).toBeLessThan(1.2);
        expect(aside).toBeLessThan(2.5);
      }
      const way = (key: 'thumb' | 'tip' | 'elbow') => Math.abs(path[path.length - 1][key] - path[0][key]);
      expect(way('tip')).toBeGreaterThan(120);
      expect(way('thumb')).toBeGreaterThan(95); // 4포지션의 엄지는 목이 휘기 시작하는 곳에서 멈춘다
      expect(way('elbow')).toBeGreaterThan(40);
      // 셋이 같은 때에 간다: 손끝이 절반을 갔을 때 엄지와 팔도 절반쯤이다.
      const half = path.findIndex(({ tip }) => Math.abs(tip - path[0].tip) >= way('tip') / 2);
      for (const key of ['thumb', 'elbow'] as const) {
        const share = Math.abs(path[half][key] - path[0][key]) / way(key);
        expect(share, key).toBeGreaterThan(0.3);
        expect(share, key).toBeLessThan(0.75);
      }
    });
  });

  test.each(plans.filter(({ finger }) => finger === 4))('$id현: 손과 소매가 몸통을 뚫지 않는다', ({ cues }) => {
    const [leave, arrive] = [soundEnd(cues[0], cues[1], beat) * beat, cues[1].start * beat - MOTION.early];
    for (const t of during(leave, arrive, 8)) {
      play(cues, t, beat);
      expect(stage.depthInBody('left'), `${t.toFixed(2)}초`).toBeLessThan(0);
    }
  });
});

describe('멈춰 있던 손이 새 음을 켜러 가는 길', () => {
  const beat = 0.8;
  // 단계 칸에서 아무 음이나 누를 때 생기는 이동: 가까운 현, 먼 현, 같은 현, 벌린 손, 다른 포지션
  const pick = (id: string, index: number) => planPiece(pieceNamed(id))[index];
  const notes = [
    pick('Cmaj1', 3),
    pick('Cmaj1', 4),
    pick('Dmaj1', 7),
    pick('Dmaj2', 2),
    pick('Bbmaj1', 7),
    pick('Gmaj2', 12),
  ];
  /** 재생기가 하는 대로: 지금 모습을 붙잡아 두고, 첫 소리가 날 때까지 total초 동안 간다. */
  const reach = (note: PlannedNote, total: number, passed: number) => {
    const cues = cuesOf([note], beat);
    const goal = handsAt(cues, 0, beat);
    return { state: handsAt(cues, (passed - total) / beat, beat), reach: { goal, passed, total } };
  };

  test.each(notes.flatMap((from) => notes.map((to) => ({ name: `${from.assetId} → ${to.assetId}`, from, to }))))(
    '$name: 보이던 자리에서 출발해, 건너뛰지 않고, 첫 소리의 자세로 끝난다',
    ({ from, to }) => {
      rig.show(from);
      const start = stage.watched();
      const total = MOTION.reach.far;
      rig.hold(reach(to, total, 0).reach.goal);
      rig.perform(reach(to, total, 0));
      expect(furthestMove(start, stage.watched())).toBeLessThan(0.01);
      let before = start;
      let most = 0;
      for (let passed = FRAME; passed < total; passed += FRAME) {
        rig.perform(reach(to, total, passed));
        const now = stage.watched();
        most = Math.max(most, furthestMove(before, now));
        before = now;
        expect(stage.thumbGap(), `${passed.toFixed(2)}초의 엄지`).toBeGreaterThan(-3);
      }
      expect(most).toBeLessThan(20);
      rig.perform(reach(to, total, total));
      const arrived = stage.watched();
      rig.perform({ state: handsAt(cuesOf([to], beat), 0, beat) });
      expect(furthestMove(arrived, stage.watched())).toBeLessThan(0.01);
    },
  );

  test('다른 현의 다른 포지션으로 비스듬히 가도 손과 팔이 몸통을 뚫지 않는다', () => {
    for (const [from, to] of [
      ['C-p1b', 'A-p4'],
      ['A-p1f', 'C-p4'],
      ['C-half', 'A-p4'],
    ])
      for (const travel of during(0, 1, 6)) {
        const state = handsAt(cuesOf([notes[0]], beat), 0, beat);
        rig.perform({ state: { ...state, grip: { from, to, travel }, lifts: [1, 1, 1, 1] } });
        expect(stage.depthInBody('left'), `${from} → ${to} ${travel.toFixed(2)}`).toBeLessThan(0);
      }
  });

  test('재생기가 길을 주지 않으면 스스로 이어 가서, 끝나면 그 자세가 된다', () => {
    const [from, to] = [notes[0], notes[5]];
    const goal = handsAt(cuesOf([to], beat), 0.5, beat);
    rig.show(from);
    const start = stage.watched();
    const seconds = rig.hold(goal);
    expect(seconds).toBe(MOTION.reach.far); // 다른 포지션이다
    rig.settle(goal, 0, seconds);
    expect(furthestMove(start, stage.watched())).toBeLessThan(0.01);
    rig.settle(goal, seconds, seconds);
    const arrived = stage.watched();
    rig.perform({ state: goal });
    expect(furthestMove(arrived, stage.watched())).toBeLessThan(0.01);
  });
});
