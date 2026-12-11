import { describe, expect, test } from 'vitest';
import { STRINGS } from '../../lib/celloData';
import { createFingerboardGeometry, placeMarkers } from './geometry';
import type { MarkerOptions } from './types';

const options: MarkerOptions = { labelSystem: 'solfegeFixed', prefer: 'sharp', tonicPc: 0 };

describe.each([
  { name: '기본', compact: false },
  { name: 'compact', compact: true },
])('지판 기하 — $name', ({ compact }) => {
  const g = createFingerboardGeometry(compact);

  test('반음이 늘수록 y가 아래로 내려간다', () => {
    for (let semitone = 1; semitone <= g.maxSemitone; semitone += 1) {
      expect(g.yFor(semitone)).toBeGreaterThan(g.yFor(semitone - 1));
    }
  });

  test('현은 왼쪽부터 C·G·D·A 순서이고 중심선을 기준으로 좌우 대칭이다', () => {
    for (const y of [g.nutY, g.yFor(0), g.yFor(g.maxSemitone), g.boardBottomY]) {
      const xs = STRINGS.map((_, index) => g.stringX(index, y));
      expect([...xs].sort((a, b) => a - b)).toEqual(xs);
      expect(xs[0] + xs[3]).toBeCloseTo(2 * g.centerX, 9);
      expect(xs[1] + xs[2]).toBeCloseTo(2 * g.centerX, 9);
    }
  });

  test('stringXById는 STRINGS 인덱스 기반 stringX와 같다', () => {
    const y = g.yFor(3);
    STRINGS.forEach((string, index) => {
      expect(g.stringXById(string.id, y)).toBe(g.stringX(index, y));
    });
  });

  test('모든 마커가 지판(검은 판) 폭 안에 놓인다', () => {
    const markers = placeMarkers(g, options);
    expect(markers.length).toBeGreaterThan(0);
    for (const marker of markers) {
      expect(marker.y).toBeGreaterThanOrEqual(g.nutY);
      expect(marker.y).toBeLessThanOrEqual(g.boardBottomY);
      expect(marker.x).toBeGreaterThan(g.boardLeftAt(marker.y));
      expect(marker.x).toBeLessThan(g.boardRightAt(marker.y));
    }
  });

  test('경로 문자열에 NaN이 섞이지 않는다', () => {
    for (const path of [g.boardPath, g.neckPath, g.bodyPath]) {
      expect(path).not.toMatch(/NaN|undefined/);
      expect(path.endsWith('Z')).toBe(true);
    }
  });
});

describe('placeMarkers', () => {
  test('같은 입력이면 같은 결과를 돌려준다(순수 함수)', () => {
    const g = createFingerboardGeometry(false);
    expect(placeMarkers(g, options)).toEqual(placeMarkers(g, { ...options }));
  });
});
