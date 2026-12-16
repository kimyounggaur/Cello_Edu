import { CHAPTER_IDS, CHAPTER_META, type ChapterId } from './chapters';
import { BODIES } from './content';
import { FIGURES } from './figures/registry';
import { plainText } from './inline';
import type { Block } from './types';

/** 검색에 걸리는 한 덩어리: 장 안의 블록 하나 */
export interface IndexEntry {
  chapter: ChapterId;
  /** 장 안에서 블록의 순서. 화면의 id(`mn-장-순서`)와 같다. */
  block: number;
  /** 결과 목록에서 제목으로 보여 줄 말(가장 가까운 소제목, 없으면 장 제목) */
  heading: string;
  /** 보여 줄 글 */
  text: string;
  /** 대소문자·철자 정리를 마친 검색용 글 */
  haystack: string;
  /** 제목에 걸리면 위로 올린다 */
  weight: number;
}

export const anchorId = (chapter: ChapterId, block: number) => `mn-${chapter}-${block}`;

/** 검색용 정리: 소문자, 메뉴얼 → 매뉴얼, 여러 칸 공백 하나로 */
export function normalize(value: string): string {
  return value
    .normalize('NFC')
    .toLowerCase()
    .replace(/메뉴얼/g, '매뉴얼')
    .replace(/\s+/g, ' ')
    .trim();
}

function blockText(block: Block): string {
  switch (block.t) {
    case 'sec':
      return block.title;
    case 'p':
      return plainText(block.text);
    case 'ul':
    case 'ol':
    case 'callouts':
      return block.items.map(plainText).join(' ');
    case 'fig': {
      const figure = FIGURES[block.id];
      return `${figure.alt} ${plainText(figure.caption)}`;
    }
    case 'note':
      return [block.title, block.text, ...(block.items ?? [])]
        .filter(Boolean)
        .map((part) => plainText(part ?? ''))
        .join(' ');
    case 'table':
      return [block.caption, ...block.head, ...block.rows.flat()].map(plainText).join(' ');
    case 'qa':
      return block.items.map((item) => `${item.q} ${plainText(item.a)}`).join(' ');
  }
}

let cache: IndexEntry[] | null = null;

export function manualIndex(): IndexEntry[] {
  if (cache) return cache;
  const entries: IndexEntry[] = [];
  for (const id of CHAPTER_IDS) {
    const meta = CHAPTER_META.find((chapter) => chapter.id === id);
    if (!meta) continue;
    entries.push({
      chapter: id,
      block: -1,
      heading: meta.title,
      text: meta.lead,
      haystack: normalize(`${meta.title} ${meta.lead} ${meta.keywords ?? ''}`),
      weight: 3,
    });
    let heading = meta.title;
    BODIES[id].forEach((block, index) => {
      if (block.t === 'sec') heading = block.title;
      const text = blockText(block);
      entries.push({
        chapter: id,
        block: index,
        heading: block.t === 'sec' ? `${meta.title} · ${block.title}` : `${meta.title} · ${heading}`,
        text,
        haystack: normalize(text),
        weight: block.t === 'sec' ? 2 : block.t === 'fig' ? 1.5 : 1,
      });
    });
  }
  cache = entries;
  return entries;
}

export interface SearchHit {
  entry: IndexEntry;
  /** 결과에 보여 줄 짧은 글과, 그 안에서 강조할 구간 */
  before: string;
  match: string;
  after: string;
}

const MAX_HITS = 40;

/** 띄어쓰기로 나눈 낱말이 모두 들어 있는 블록을 찾는다. */
export function searchManual(query: string): SearchHit[] {
  const terms = normalize(query).split(' ').filter(Boolean);
  if (terms.length === 0) return [];
  const hits: Array<{ entry: IndexEntry; score: number; order: number }> = [];
  manualIndex().forEach((entry, order) => {
    if (!terms.every((term) => entry.haystack.includes(term))) return;
    const headingHit = terms.every((term) => normalize(entry.heading).includes(term));
    hits.push({ entry, score: entry.weight + (headingHit ? 2 : 0), order });
  });
  hits.sort((a, b) => b.score - a.score || a.order - b.order);
  return hits.slice(0, MAX_HITS).map(({ entry }) => snippet(entry, terms[0]));
}

function snippet(entry: IndexEntry, term: string): SearchHit {
  const text = entry.text;
  // 원문에서의 위치는 정리한 글과 길이가 같다고 보기 어렵다(메뉴얼→매뉴얼은 같은 길이라 괜찮다). 못 찾으면 앞부분만 보여 준다.
  const at = normalize(text).indexOf(term);
  const radius = 34;
  if (at < 0 || normalize(text).length !== text.replace(/\s+/g, ' ').trim().length) {
    return { entry, before: text.slice(0, radius * 2), match: '', after: '' };
  }
  const start = Math.max(0, at - radius);
  const end = Math.min(text.length, at + term.length + radius);
  return {
    entry,
    before: `${start > 0 ? '…' : ''}${text.slice(start, at)}`,
    match: text.slice(at, at + term.length),
    after: `${text.slice(at + term.length, end)}${end < text.length ? '…' : ''}`,
  };
}
