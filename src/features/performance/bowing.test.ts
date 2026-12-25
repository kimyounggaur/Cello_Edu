import { describe, expect, test } from 'vitest';
import { PIECES } from '../../lib/pieces';
import { BOW, shareBow, strokeAlone } from './bowing';
import { planPiece } from './score';

const length = ({ from, to }: { from: number; to: number }) => Math.abs(to - from);

describe('활 나눠 쓰기', () => {
  test('긴 음은 활을 많이, 짧은 음은 적게 쓰고, 활 한가운데를 중심으로 긋는다', () => {
    const lengths = [0.2, 0.6, 1.1, 5].map((seconds) => length(strokeAlone('down', seconds)));
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(lengths[0]).toBeCloseTo(BOW.least);
    expect(lengths[3]).toBeCloseTo(BOW.most);
    const { from, to } = strokeAlone('up', 1);
    expect(from).toBeGreaterThan(to); // 올림활은 활끝에서 프로그로
    expect((from + to) / 2).toBeCloseTo(0.5);
  });

  test('길이가 모두 같으면 하나씩 켤 때와 같다', () => {
    const plan = Array.from({ length: 8 }, (_, i) => ({
      bow: i % 2 ? ('up' as const) : ('down' as const),
      seconds: 0.8,
    }));
    shareBow(plan).forEach((stroke, i) => {
      const alone = strokeAlone(plan[i].bow, 0.8);
      expect(stroke.from).toBeCloseTo(alone.from, 9);
      expect(stroke.to).toBeCloseTo(alone.to, 9);
    });
  });

  test.each(PIECES)(
    '$name: 앞 음이 끝난 자리에서 이어지고, 활 밖으로 나가지 않으며, 방향이 뒤집히지 않는다',
    (piece) => {
      for (const bpm of [48, 76, 132]) {
        const plan = planPiece(piece).map(({ bow, beats }) => ({ bow, seconds: (beats * 60) / bpm }));
        const strokes = shareBow(plan);
        strokes.forEach((stroke, i) => {
          const when = `템포 ${bpm}, ${i + 1}번째 음`;
          if (i > 0) expect(stroke.from, when).toBe(strokes[i - 1].to);
          expect(Math.min(stroke.from, stroke.to), when).toBeGreaterThanOrEqual(BOW.heel);
          expect(Math.max(stroke.from, stroke.to), when).toBeLessThanOrEqual(BOW.tip);
          expect(stroke.to > stroke.from, when).toBe(plan[i].bow === 'down');
          // 바라는 길이의 절반은 넘게 쓴다.
          expect(length(stroke) / length(strokeAlone(plan[i].bow, plan[i].seconds)), when).toBeGreaterThan(0.5);
        });
      }
    },
  );
});
