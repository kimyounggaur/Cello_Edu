import { type StringId, midiAt, noteNameOf, stringById } from '../../../lib/celloData';

/**
 * 룰북 삽화의 계산 도구(좌표·이름). 그리는 부품은 svg.tsx에 있고, 여기는 값만 돌려주는 함수만 둔다.
 * (컴포넌트 파일에 함수를 같이 내보내면 개발 중 화면 갱신이 끊기는 경고가 나서 나눴다.)
 */

/** 그림 예시에 쓰는 줄 길이(cm). 앱 손 모양 에셋의 현 길이(695mm, docs/hands-assets.md)와 같다. */
export const STRING_LENGTH_CM = 69.5;

export interface BoardGeo {
  cx: number;
  top: number;
  bottom: number;
  count: number;
  /** 줄 사이 간격(y에서) */
  gap: (y: number) => number;
  /** i번째 줄의 x(y에서) */
  sx: (index: number, y: number) => number;
  left: (y: number) => number;
  right: (y: number) => number;
}

/** 위(너트)는 좁고 아래(몸통 쪽)는 넓은 지판. 줄 개수만큼 줄이 간격을 두고 놓인다. */
export function makeBoard(opts: {
  cx: number;
  top: number;
  bottom: number;
  count: number;
  topGap: number;
  bottomGap: number;
  topPad?: number;
  bottomPad?: number;
}): BoardGeo {
  const { cx, top, bottom, count, topGap, bottomGap, topPad = 9, bottomPad = 12 } = opts;
  const t = (y: number) => Math.min(1, Math.max(0, (y - top) / (bottom - top)));
  const gap = (y: number) => topGap + (bottomGap - topGap) * t(y);
  const pad = (y: number) => topPad + (bottomPad - topPad) * t(y);
  const half = (y: number) => ((count - 1) / 2) * gap(y) + pad(y);
  return {
    cx,
    top,
    bottom,
    count,
    gap,
    sx: (index, y) => cx + (index - (count - 1) / 2) * gap(y),
    left: (y) => cx - half(y),
    right: (y) => cx + half(y),
  };
}

const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
export const isWhite = (midi: number) => WHITE_PCS.includes(((midi % 12) + 12) % 12);

export interface KeyboardLayout {
  /** midi → 흰 건반의 왼쪽 x (검은 건반은 그 왼쪽 흰 건반 기준으로 계산) */
  keyX: (midi: number) => number;
  /** 건반 중심 x */
  centerX: (midi: number) => number;
  whiteW: number;
  whiteCount: number;
}

export function keyboardLayout(x: number, from: number, to: number, whiteW: number): KeyboardLayout {
  const whites: number[] = [];
  for (let midi = from; midi <= to; midi += 1) if (isWhite(midi)) whites.push(midi);
  const index = (midi: number) => {
    // 검은 건반은 바로 왼쪽 흰 건반의 오른쪽 경계에 걸친다.
    let count = 0;
    for (let m = from; m < midi; m += 1) if (isWhite(m)) count += 1;
    return count;
  };
  return {
    whiteW,
    whiteCount: whites.length,
    keyX: (midi) => x + index(midi) * whiteW,
    centerX: (midi) => (isWhite(midi) ? x + index(midi) * whiteW + whiteW / 2 : x + index(midi) * whiteW),
  };
}

/** 현의 y 위치: 너트에서 반음 n칸 아래. 개방현(0)은 너트 바로 아래에 놓는다. */
export function semitoneY(top: number, n: number, step: number, openOffset = 16) {
  return n === 0 ? top + openOffset : top + openOffset + n * step;
}

/** 마커에 쓰는 이름 글자(영문 음이름, ♯ 표기). */
export function enName(midi: number) {
  return noteNameOf(midi).sharp.replace('#', '♯');
}

export const isNatural = (midi: number) => noteNameOf(midi).isNatural;

/** 현과 반음 칸 수에서 MIDI를 구한다. */
export const midiOn = (id: StringId, semitone: number) => midiAt(stringById(id), semitone);
