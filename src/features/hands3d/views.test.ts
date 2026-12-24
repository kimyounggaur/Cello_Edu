import { describe, expect, test } from 'vitest';
import { splitPanes } from './views';

describe('splitPanes', () => {
  test.each([
    [0, 0],
    [1, 1],
    [3, 3],
    [10, 3],
    [3, 10],
  ])('%i×%i처럼 너무 작은 캔버스에서는 빈 배열을 돌려준다', (width, height) => {
    expect(splitPanes(width, height)).toEqual([]);
  });

  test.each([
    [4, 4],
    [360, 420],
    [800, 400],
  ])('%i×%i에서는 두 칸 모두 양수 크기이고 캔버스 경계 안에 있다', (width, height) => {
    const panes = splitPanes(width, height);
    expect(panes).toHaveLength(2);
    for (const [x, y, w, h] of panes) {
      expect(w).toBeGreaterThan(0);
      expect(h).toBeGreaterThan(0);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(width);
      expect(y + h).toBeLessThanOrEqual(height);
    }
  });
});
