import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { tabs } from '../../app/tabs';
import { CHAPTER_IDS as RULEBOOK_CHAPTER_IDS } from '../rulebook/chapters';
import { CHAPTER_FOR_TAB, CHAPTER_IDS, CHAPTER_META, isChapterId } from './chapters';
import { BODIES } from './content';
import { FIGURES, FIGURE_IDS, type FigureId } from './figures/registry';
import { inlineLinks, plainText } from './inline';
import type { Block } from './types';

/** 블록이 담고 있는 글을 모두 모은다(표시가 붙은 채로). */
function stringsOf(block: Block): string[] {
  switch (block.t) {
    case 'sec':
      return [block.title];
    case 'p':
      return [block.text];
    case 'ul':
    case 'ol':
    case 'callouts':
      return block.items;
    case 'fig':
      return [FIGURES[block.id].alt, FIGURES[block.id].caption];
    case 'note':
      return [block.title, ...(block.text ? [block.text] : []), ...(block.items ?? [])];
    case 'table':
      return [block.caption, ...block.head, ...block.rows.flat()];
    case 'qa':
      return block.items.flatMap((item) => [item.q, item.a]);
  }
}

const allBlocks = CHAPTER_IDS.flatMap((id) => BODIES[id].map((block) => ({ id, block })));
const allStrings = allBlocks.flatMap(({ id, block }) => stringsOf(block).map((text) => ({ id, text })));

/** 삽화(SVG)를 HTML 글자로 그려서 안의 글자까지 살핀다. */
const markupOf = (id: FigureId) => {
  const { Art } = FIGURES[id];
  return renderToStaticMarkup(<Art />);
};

describe('장 목록', () => {
  test('CHAPTER_IDS · CHAPTER_META · BODIES가 같은 장을 같은 순서로 가리킨다', () => {
    expect(CHAPTER_META.map((chapter) => chapter.id)).toEqual([...CHAPTER_IDS]);
    expect(Object.keys(BODIES)).toEqual([...CHAPTER_IDS]);
  });

  test('본문이 빈 장이 없고, 장마다 소제목이 둘 이상 있다', () => {
    for (const id of CHAPTER_IDS) {
      expect(BODIES[id].length, id).toBeGreaterThan(6);
      expect(BODIES[id].filter((block) => block.t === 'sec').length, id).toBeGreaterThanOrEqual(3);
    }
  });

  test('모든 장에 서로 다른 제목과 한 줄 설명이 있다', () => {
    expect(new Set(CHAPTER_META.map((chapter) => chapter.title)).size).toBe(CHAPTER_IDS.length);
    for (const chapter of CHAPTER_META) {
      expect(chapter.title.length, chapter.id).toBeGreaterThan(1);
      expect(chapter.lead.length, chapter.id).toBeGreaterThan(15);
    }
  });

  test('"앱에서 해보기"가 가는 탭과 헤더 버튼의 탭별 장이 실제로 있다', () => {
    const tabIds = tabs.map((tab) => tab.id);
    expect(Object.keys(CHAPTER_FOR_TAB).sort()).toEqual([...tabIds].sort());
    for (const chapter of Object.values(CHAPTER_FOR_TAB)) expect(isChapterId(chapter)).toBe(true);
    for (const chapter of CHAPTER_META) if (chapter.tryIt) expect(tabIds, chapter.id).toContain(chapter.tryIt.tab);
  });
});

describe('삽화', () => {
  test('등록된 삽화가 본문에 빠짐없이, 정확히 한 번씩 쓰였다', () => {
    const used = new Map<FigureId, number>();
    for (const { block } of allBlocks) if (block.t === 'fig') used.set(block.id, (used.get(block.id) ?? 0) + 1);

    const unused = FIGURE_IDS.filter((id) => !used.has(id));
    const repeated = [...used].filter(([, times]) => times > 1).map(([id]) => id);
    expect(unused, '본문에 안 쓰인 삽화').toEqual([]);
    expect(repeated, '두 번 이상 쓰인 삽화').toEqual([]);
  });

  test('삽화는 장마다 세 개 이상이고, 매뉴얼 전체로는 80개를 넘는다', () => {
    let total = 0;
    for (const id of CHAPTER_IDS) {
      const count = BODIES[id].filter((block) => block.t === 'fig').length;
      expect(count, id).toBeGreaterThanOrEqual(3);
      total += count;
    }
    expect(total).toBe(FIGURE_IDS.length);
    expect(total).toBeGreaterThanOrEqual(80);
  });

  test('모든 삽화에 화면 낭독용 설명(alt)과 그림 아래 설명(caption)이 있고, 서로 다르다', () => {
    const alts = new Set<string>();
    for (const id of FIGURE_IDS) {
      const { alt, caption } = FIGURES[id];
      expect(alt.length, `${id} alt`).toBeGreaterThanOrEqual(30);
      expect(caption.length, `${id} caption`).toBeGreaterThanOrEqual(8);
      expect(alt, id).not.toBe(plainText(caption));
      alts.add(alt);
    }
    expect(alts.size, '같은 alt를 두 삽화가 쓰고 있다').toBe(FIGURE_IDS.length);
  });

  test('삽화의 SVG(아이콘 포함)와 그림 파일은 모두 장식으로 숨겨져 있다(같은 말이 두 번 읽히지 않게)', () => {
    for (const id of FIGURE_IDS) {
      const html = markupOf(id);
      const svgs = html.match(/<svg\b[^>]*>/g) ?? [];
      const imgs = html.match(/<img\b[^>]*>/g) ?? [];
      expect(svgs.length + imgs.length, id).toBeGreaterThanOrEqual(1);
      for (const tag of svgs) expect(tag, id).toContain('aria-hidden="true"');
      for (const tag of imgs) {
        expect(tag, id).toContain('alt=""');
        expect(tag, id).toContain('aria-hidden="true"');
      }
    }
  });

  test('그림 파일(손 모양 그림)을 쓰는 삽화는 둘뿐이고, 나머지는 모두 SVG로 그린 것이다', () => {
    // 용량과 오프라인 동작에 영향을 주므로, 늘릴 때는 이 목록을 일부러 고친다.
    const withImages = FIGURE_IDS.filter((id) => /<img\b/.test(markupOf(id)));
    expect(withImages).toEqual(['hands-photo', 'hands-photo-both']);
    for (const id of FIGURE_IDS) {
      if (!withImages.includes(id)) expect(markupOf(id), id).toMatch(/<svg\b[^>]*viewBox=/);
    }
  });

  test('번호표가 있는 삽화는 바로 뒤에 같은 번호의 설명 목록이 붙는다', () => {
    for (const id of CHAPTER_IDS) {
      BODIES[id].forEach((block, index) => {
        if (block.t === 'callouts') expect(BODIES[id][index - 1]?.t, `${id} #${index}`).toBe('fig');
      });
    }
  });
});

describe('글', () => {
  const FORBIDDEN = ['프렛', '유일한 정답', '틀렸습니다'];

  test('쓰지 않기로 한 말이 본문·제목·삽화 글자에 없다', () => {
    const texts = [
      ...CHAPTER_META.flatMap((chapter) => [chapter.title, chapter.lead, chapter.tryIt?.label ?? '']),
      ...allStrings.map(({ text }) => text),
      ...FIGURE_IDS.map(markupOf),
    ];
    for (const text of texts) for (const word of FORBIDDEN) expect(text, word).not.toContain(word);
  });

  test('손 모양은 3D로 그린 그림이라 "사진"이라 쓰지 않고, 화면에는 "매뉴얼"로 적는다', () => {
    // 검색어(keywords)에는 사진·메뉴얼이 들어 있어도 된다. 사람이 읽는 글만 본다.
    const visible = [
      ...CHAPTER_META.flatMap((chapter) => [chapter.title, chapter.lead, chapter.tryIt?.label ?? '']),
      ...allStrings.map(({ text }) => text),
      ...FIGURE_IDS.map(markupOf),
    ];
    for (const text of visible) {
      expect(text).not.toContain('사진');
      expect(text).not.toContain('메뉴얼');
    }
  });

  test('글 속 표시(굵게·키·링크)가 짝이 맞고, 링크가 가리키는 장이 실제로 있다', () => {
    for (const { id, text } of allStrings) {
      const plain = plainText(text);
      for (const stray of ['**', '`', '[[', ']]']) expect(plain, `${id}: ${text}`).not.toContain(stray);
      for (const link of inlineLinks(text)) {
        if (link.k === 'ch') expect(isChapterId(link.id), `${id}: ch:${link.id}`).toBe(true);
        else expect(RULEBOOK_CHAPTER_IDS as readonly string[], `${id}: rb:${link.id}`).toContain(link.id);
      }
    }
  });

  test('목록의 항목이 서로 겹치지 않는다(React key가 글 자체라서 겹치면 경고가 난다)', () => {
    for (const { id, block } of allBlocks) {
      if (block.t === 'ul' || block.t === 'ol' || block.t === 'callouts' || block.t === 'note') {
        const items = block.t === 'note' ? (block.items ?? []) : block.items;
        expect(new Set(items).size, `${id}: ${items[0]}`).toBe(items.length);
      }
    }
  });

  test('표: 머리와 칸 수가 같고, 한 줄 안의 칸과 줄 전체가 겹치지 않는다', () => {
    // blocks.tsx가 줄의 key를 칸들을 이은 글로, 칸의 key를 칸 글자로 쓴다.
    for (const { id, block } of allBlocks) {
      if (block.t !== 'table') continue;
      expect(block.head.length, `${id}: ${block.caption}`).toBeGreaterThanOrEqual(2);
      for (const row of block.rows) {
        expect(row.length, `${id}: ${row[0]}`).toBe(block.head.length);
        expect(new Set(row).size, `${id}: ${row.join(' | ')}`).toBe(row.length);
      }
      const keys = block.rows.map((row) => row.join('|'));
      expect(new Set(keys).size, `${id}: ${block.caption}`).toBe(keys.length);
    }
  });

  test('문답: 질문이 겹치지 않고 답이 비어 있지 않다', () => {
    for (const { id, block } of allBlocks) {
      if (block.t !== 'qa') continue;
      expect(new Set(block.items.map((item) => item.q)).size, id).toBe(block.items.length);
      for (const item of block.items) expect(item.a.length, `${id}: ${item.q}`).toBeGreaterThan(10);
    }
  });
});

describe('번들', () => {
  test('매뉴얼은 three.js와 3D 화면 코드를 직접 가져오지 않는다(메인 번들에 3D 코드가 들어가지 않게)', () => {
    const sources = import.meta.glob('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<
      string,
      string
    >;
    const names = Object.keys(sources).filter((name) => !/\.test\.tsx?$/.test(name));
    expect(names.length).toBeGreaterThan(20);
    for (const name of names) {
      // 주석에 이름이 나올 수는 있으니, 실제로 가져오는 곳(from '…')만 본다.
      const imported = [...sources[name].matchAll(/from\s+['"]([^'"]+)['"]/g)].map((match) => match[1]);
      for (const specifier of imported)
        expect(specifier, name).not.toMatch(/^three|handScene|HandViewer3D|ScaleStage|screens3D|lazy3D/);
    }
  });
});
