import type { FigureId } from './figures/registry';

/**
 * 장 본문을 이루는 블록. 본문은 JSX가 아니라 이 데이터로 쓰고, blocks.tsx가 화면으로 바꾼다.
 * 그래서 검색 색인과 "삽화가 빠짐없이 한 번씩 쓰였는지" 검사를 같은 데이터로 할 수 있다.
 *
 * 글 속 표시(inline.ts)
 *   **굵게**           강조
 *   `키`                키보드 키 모양 (예: `Tab`)
 *   [[ch:장|글자]]      매뉴얼의 다른 장으로 가는 링크
 *   [[rb:장|글자]]      룰북의 장으로 가는 링크
 */
export type NoteKind = 'tip' | 'warn' | 'info';

export type Block =
  | { t: 'sec'; title: string }
  | { t: 'p'; text: string }
  | { t: 'ul'; items: string[] }
  | { t: 'ol'; items: string[] }
  /** 삽화 속 번호표(1, 2, 3…)와 짝을 이루는 설명 목록 */
  | { t: 'callouts'; items: string[] }
  | { t: 'fig'; id: FigureId }
  | { t: 'note'; kind?: NoteKind; title: string; text?: string; items?: string[] }
  | { t: 'table'; head: string[]; rows: string[][]; caption: string }
  | { t: 'qa'; items: Array<{ q: string; a: string }> };
