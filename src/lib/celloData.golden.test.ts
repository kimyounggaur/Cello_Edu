/**
 * 골든 데이터 테스트 — 지판 마커와 음별 운지 목록을 JSON으로 박제한다.
 * 손 모양 에셋의 id(`현-포지션-손가락`)가 이 목록과 어긋나지 않는지도 같은 값으로 검증한다.
 */
import { describe, expect, test } from 'vitest';
import { allPlacementsForPc, fingerboardMarkers, type FingerboardMarker } from './celloData';

const summarize = (markers: FingerboardMarker[]) =>
  markers.map((marker) => ({
    id: marker.id,
    x: Number(marker.x.toFixed(3)),
    y: Number(marker.y.toFixed(3)),
    label: marker.info.label,
    midi: marker.info.midi,
    pc: marker.info.pc,
    natural: marker.isNatural,
    placements: marker.placements.map((p) => `${p.string}-${p.position}-${p.finger}`),
  }));

describe('golden data', () => {
  test('기본 지판 마커 44개', async () => {
    const markers = fingerboardMarkers();
    expect(markers).toHaveLength(44);
    await expect(JSON.stringify(summarize(markers), null, 2) + '\n').toMatchFileSnapshot(
      './__golden__/markers-default.json',
    );
  });

  test('내림표·영문 표기 마커', async () => {
    const markers = fingerboardMarkers({ labelSystem: 'en', prefer: 'flat', maxSemitone: 7, width: 360, height: 520 });
    await expect(JSON.stringify(summarize(markers), null, 2) + '\n').toMatchFileSnapshot(
      './__golden__/markers-flat-en.json',
    );
  });

  test('12개 음이름별 가능한 운지 목록', async () => {
    const byPc = Object.fromEntries(
      Array.from({ length: 12 }, (_, pc) => [
        pc,
        allPlacementsForPc(pc).map((p) => `${p.string}-${p.position}-${p.finger}`),
      ]),
    );
    await expect(JSON.stringify(byPc, null, 2) + '\n').toMatchFileSnapshot('./__golden__/placements-by-pc.json');
  });
});
