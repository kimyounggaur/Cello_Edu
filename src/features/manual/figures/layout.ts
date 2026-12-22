import { type NoteInfo, noteInfoAt } from '../../../lib/celloData';
import type { MarkerOptions } from '../../fingerboard/types';

/**
 * 매뉴얼 삽화의 좌표 약속. 그리는 부품은 kit.tsx·screens.tsx에 있고, 여기는 값과 타입만 둔다.
 * (컴포넌트 파일에 상수를 같이 내보내면 개발 중 화면 갱신이 끊기는 경고가 나서 나눴다.)
 *
 * 앱 화면은 폰 너비 360 × 높이 740 "화면 좌표"로 그린다. 삽화는 이 화면의 한 부분(crop)을 가로 320 캔버스에 맞춰 보여 준다.
 * 그래서 같은 화면 그림 하나를 크게도, 작게도, 일부만도 보여 줄 수 있다.
 */
export const FIG_W = 320;

/** 화면 좌표에서 잘라 볼 영역 */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 화면 좌표 → 삽화 좌표 변환 */
export interface Tx {
  s: number;
  x: (v: number) => number;
  y: (v: number) => number;
}

export type Theme = 'dark' | 'light';

/** 시트·마커 예시에 쓰는 음: A현 하프 포지션 2번 손가락 = B3(시) */
export const B3_INFO: NoteInfo = noteInfoAt('A', 2);

export const panelHeight = (crop: Crop, w = FIG_W) => (crop.h * w) / crop.w;

/** 앱 기본 설정(도레미 · 올림표 · 으뜸음 C)과 같은 표기 옵션 */
export const DEFAULT_OPTIONS: MarkerOptions = { labelSystem: 'solfegeFixed', prefer: 'sharp', tonicPc: 0 };

/**
 * 실제 앱 화면(360×740)을 재서 맞춘 값. 지판 SVG는 360×680(compact는 360×520)을 이 배율로 줄여 그린다.
 * cx는 현 네 줄의 가운데가 화면에서 놓이는 x다.
 */
export const BOARD = {
  full: { scale: 0.784, cx: 186.5 },
  compact: { scale: 0.922, cx: 186.5 },
} as const;

/** 음계 탭에서 작은 지판의 윗변이 놓이는 화면 y */
export const SCALES_BOARD_Y = 790;

/** 공백 기준으로 글을 max 글자 안쪽 줄로 나눈다(삽화 안의 짧은 글 줄바꿈용). */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}
