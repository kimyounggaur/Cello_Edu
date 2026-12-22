import type { StringId } from '../../../lib/celloData';
import { createFingerboardGeometry, placeMarkers } from '../../fingerboard/geometry';
import { BOARD, DEFAULT_OPTIONS } from './layout';

/**
 * 지판 위 한 칸(현, 반음 위치)의 동그라미가 화면 좌표(360×740)에서 놓이는 자리.
 * BoardMock과 같은 지오메트리를 써서 삽화의 번호표·확대 위치가 그림과 어긋나지 않게 한다.
 * top은 지판 SVG의 윗변이 놓이는 화면 y(지판 탭 210, 찾기 탭의 작은 지판 457, 음계 탭 SCALES_BOARD_Y).
 */
export function boardPoint(string: StringId, semitone: number, options: { compact?: boolean; top?: number } = {}) {
  const compact = options.compact ?? false;
  const top = options.top ?? (compact ? 457 : 210);
  const geometry = createFingerboardGeometry(compact);
  // 마커의 stringId·semitone은 지판 위의 실제 자리다. (info는 그 소리의 추천 운지라, 다른 현의 마커가 같은 info를 가질 수 있다.)
  const marker = placeMarkers(geometry, DEFAULT_OPTIONS).find(
    (item) => item.stringId === string && item.semitone === semitone,
  );
  if (!marker) throw new Error(`지판에 ${string}현 ${semitone}반음 자리가 없어요.`);
  const { scale, cx } = compact ? BOARD.compact : BOARD.full;
  return { x: cx + (marker.x - geometry.centerX) * scale, y: top + marker.y * scale };
}

/** 현 이름 글자(C G D A)가 놓이는 자리. index는 0(C)~3(A). */
export function stringTop(index: number, options: { compact?: boolean; top?: number } = {}) {
  const compact = options.compact ?? false;
  const top = options.top ?? (compact ? 457 : 210);
  const geometry = createFingerboardGeometry(compact);
  const { scale, cx } = compact ? BOARD.compact : BOARD.full;
  return {
    x: cx + (geometry.stringX(index, geometry.nutY - 36) - geometry.centerX) * scale,
    y: top + (geometry.nutY - 50) * scale,
  };
}

/** 포지션 안내 글자(½ I II III IV)가 놓이는 자리 */
export function guidePoint(id: string, options: { compact?: boolean; top?: number } = {}) {
  const compact = options.compact ?? false;
  const top = options.top ?? (compact ? 457 : 210);
  const geometry = createFingerboardGeometry(compact);
  const { scale, cx } = compact ? BOARD.compact : BOARD.full;
  const position = geometry.guideLabels.find((item) => item.id === id);
  if (!position) throw new Error(`포지션 ${id}가 없어요.`);
  const y = geometry.yFor(position.firstFingerSemitone);
  return { x: cx + (geometry.boardLeftAt(y) - 18 - geometry.centerX) * scale, y: top + y * scale };
}
