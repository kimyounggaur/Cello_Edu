import { POSITIONS, STRINGS, fingerboardMarkers, type FingerboardMarker } from '../../lib/celloData';
import type { MarkerOptions } from './types';

/**
 * 지판 SVG의 순수 기하 계산. React에 의존하지 않아 단위 테스트가 가능하다.
 * `compact`(찾기·음계 탭)와 기본(지판·연습 탭) 두 가지 크기만 존재한다.
 */
export function createFingerboardGeometry(compact: boolean) {
  const width = 360;
  const height = compact ? 520 : 680;
  const maxSemitone = compact ? 7 : 10;
  const centerX = width / 2;
  const nutY = compact ? 70 : 82;
  const boardTopY = nutY + 10;
  const boardBottomY = height - 56;
  const noteTopY = boardTopY + 26;
  const noteBottomY = boardBottomY - 52;
  const boardTopWidth = compact ? 118 : 122;
  const boardBottomWidth = compact ? 204 : 220;
  const stringTopGap = compact ? 22 : 24;
  const stringBottomGap = compact ? 33 : 37;
  const stringOffsets = [-1.5, -0.5, 0.5, 1.5];
  const guideLabels = POSITIONS.filter((position) => position.firstFingerSemitone <= maxSemitone);
  const yFor = (semitone: number) => noteTopY + (noteBottomY - noteTopY) * (semitone / maxSemitone);
  const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
  const boardT = (y: number) => clamp01((y - boardTopY) / (boardBottomY - boardTopY));
  const boardWidthAt = (y: number) => boardTopWidth + (boardBottomWidth - boardTopWidth) * Math.pow(boardT(y), 0.9);
  const boardLeftAt = (y: number) => centerX - boardWidthAt(y) / 2;
  const boardRightAt = (y: number) => centerX + boardWidthAt(y) / 2;
  const stringGapAt = (y: number) => stringTopGap + (stringBottomGap - stringTopGap) * Math.pow(boardT(y), 0.82);
  const stringX = (stringIndex: number, y: number) => centerX + stringOffsets[stringIndex] * stringGapAt(y);
  const stringXById = (stringId: FingerboardMarker['stringId'], y: number) => {
    const stringIndex = STRINGS.findIndex((string) => string.id === stringId);
    return stringX(stringIndex, y);
  };
  const boardPath = [
    `M ${centerX - boardTopWidth / 2} ${boardTopY}`,
    `Q ${centerX} ${boardTopY - 8} ${centerX + boardTopWidth / 2} ${boardTopY}`,
    `C ${centerX + boardTopWidth / 2 + 8} ${boardTopY + 150} ${centerX + boardBottomWidth / 2 + 3} ${boardBottomY - 110} ${centerX + boardBottomWidth / 2} ${boardBottomY - 24}`,
    `Q ${centerX} ${boardBottomY + 18} ${centerX - boardBottomWidth / 2} ${boardBottomY - 24}`,
    `C ${centerX - boardBottomWidth / 2 - 3} ${boardBottomY - 110} ${centerX - boardTopWidth / 2 - 8} ${boardTopY + 150} ${centerX - boardTopWidth / 2} ${boardTopY}`,
    'Z',
  ].join(' ');
  const neckPath = [
    `M ${centerX - 54} 20`,
    `C ${centerX - 48} 46 ${centerX - 58} 72 ${centerX - 74} 100`,
    `L ${centerX - 54} ${boardTopY + 22}`,
    `C ${centerX - 36} ${boardTopY + 6} ${centerX + 36} ${boardTopY + 6} ${centerX + 54} ${boardTopY + 22}`,
    `L ${centerX + 74} 100`,
    `C ${centerX + 58} 72 ${centerX + 48} 46 ${centerX + 54} 20`,
    `Q ${centerX} 6 ${centerX - 54} 20`,
    'Z',
  ].join(' ');
  const bodyPath = [
    `M ${centerX - 172} ${height - 140}`,
    `C ${centerX - 170} ${height - 214} ${centerX - 95} ${height - 246} ${centerX - 34} ${height - 222}`,
    `C ${centerX - 17} ${height - 214} ${centerX - 8} ${height - 208} ${centerX} ${height - 208}`,
    `C ${centerX + 8} ${height - 208} ${centerX + 17} ${height - 214} ${centerX + 34} ${height - 222}`,
    `C ${centerX + 95} ${height - 246} ${centerX + 170} ${height - 214} ${centerX + 172} ${height - 140}`,
    `L ${width + 22} ${height + 26} L -22 ${height + 26} Z`,
  ].join(' ');

  return {
    width,
    height,
    maxSemitone,
    centerX,
    nutY,
    boardTopY,
    boardBottomY,
    guideLabels,
    yFor,
    boardLeftAt,
    boardRightAt,
    stringX,
    stringXById,
    boardPath,
    neckPath,
    bodyPath,
  };
}

export type FingerboardGeometry = ReturnType<typeof createFingerboardGeometry>;

export type PlacedMarker = FingerboardMarker & { x: number; y: number };

/** 데이터 계층의 마커에 SVG 좌표(x, y)를 입힌다. */
export function placeMarkers(geometry: FingerboardGeometry, markerOptions: MarkerOptions): PlacedMarker[] {
  const { maxSemitone, width, height, yFor, stringXById } = geometry;
  return fingerboardMarkers({ ...markerOptions, maxSemitone, width, height }).map((marker) => {
    const y = yFor(marker.semitone);
    return { ...marker, x: stringXById(marker.stringId, y), y };
  });
}
