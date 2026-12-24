import { describe, expect, test, vi } from 'vitest';
import { createQuality } from './quality';

/** 1초에 fps장씩 count장을 그린다. 그리는 사이에 화질이 바뀌면 fpsAt이 새 빠르기를 정한다. */
function play(quality: ReturnType<typeof createQuality>, count: number, fpsAt: () => number) {
  let now = 1000;
  quality.beat(now);
  for (let i = 0; i < count; i += 1) {
    now += 1000 / fpsAt();
    quality.beat(now);
  }
}

describe('createQuality', () => {
  test('화소 배율은 기기를 따르되 2를 넘지 않는다', () => {
    expect(createQuality(3, vi.fn()).ratio).toBe(2);
    expect(createQuality(1, vi.fn()).ratio).toBe(1);
  });

  test('넉넉한 기기에서는 화질을 건드리지 않는다', () => {
    const apply = vi.fn();
    const quality = createQuality(2, apply);
    play(quality, 600, () => 60);
    expect(apply).not.toHaveBeenCalled();
    expect([quality.ratio, quality.shadowEvery]).toEqual([2, 1]);
  });

  test('버거워하면 화소를 줄이고, 그래도 느리면 더 줄이다가 그림자를 한 장 걸러 그린다', () => {
    const quality = createQuality(2, vi.fn());
    const speeds: Record<string, number> = { '2-1': 16, '1.5-1': 22, '1-1': 30, '1-2': 50 };
    play(quality, 600, () => speeds[`${quality.ratio}-${quality.shadowEvery}`]);
    expect([quality.ratio, quality.shadowEvery]).toEqual([1, 2]);
  });

  test('줄여도 빨라지지 않으면(절전 모드) 되돌리고 더 건드리지 않는다', () => {
    const apply = vi.fn();
    const quality = createQuality(2, apply);
    play(quality, 600, () => 30);
    expect(quality.ratio).toBe(2);
    expect(apply).toHaveBeenCalledTimes(2);
  });

  test('멈췄다 다시 연주한 사이는 느린 것으로 세지 않는다', () => {
    const apply = vi.fn();
    const quality = createQuality(2, apply);
    for (let i = 0; i < 100; i += 1) quality.beat(1000 + i * 2000);
    expect(apply).not.toHaveBeenCalled();
  });
});
