import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import handSceneSource from '../note-sheet/handScene.ts?raw';
import { BODIES } from './bodies';
import { CHAPTERS, CHAPTER_IDS, type ChapterId, chapterIndex } from './chapters';
import { Viewer3DControls } from './figures/Viewer3DControls';

/** 장 본문을 HTML 글자로 그려서 살펴본다. 삽화(SVG)와 사진 태그, 설명(aria-label)이 모두 들어 있다. */
const markupOf = (id: ChapterId) => {
  const Body = BODIES[id];
  return renderToStaticMarkup(<Body />);
};

const count = (html: string, pattern: RegExp) => (html.match(pattern) ?? []).length;
const figuresIn = (html: string) => count(html, /<figure class="rb-figure">/g);
const termsIn = (html: string) => count(html, /<li class="rb-term">/g);

describe('장 목록', () => {
  test('CHAPTERS · CHAPTER_IDS · BODIES가 같은 장을 같은 순서로 가리킨다', () => {
    expect(CHAPTERS.map((chapter) => chapter.id)).toEqual([...CHAPTER_IDS]);
    expect(Object.keys(BODIES).sort()).toEqual([...CHAPTER_IDS].sort());
  });

  test('장마다 서로 다른 본문을 쓴다(자리만 잡아 둔 본문이 남지 않았는지)', () => {
    expect(new Set(Object.values(BODIES)).size).toBe(CHAPTER_IDS.length);
  });

  test('본문의 "N장" 안내가 장 순서와 맞는다', () => {
    // 본문 글에 "5장" 같은 번호가 적혀 있다. 장 순서를 바꾸면 이 표와 본문을 함께 고쳐야 한다.
    const expected: Record<ChapterId, number> = {
      quickstart: 1,
      reading: 2,
      strings: 3,
      fingers: 4,
      positions: 5,
      extensions: 6,
      'same-pitch': 7,
      names: 8,
      'hand-views': 9,
      physics: 10,
      glossary: 11,
    };
    for (const id of CHAPTER_IDS) expect(chapterIndex(id) + 1, id).toBe(expected[id]);
  });

  test('모든 장에 제목과 한 줄 설명이 있다', () => {
    for (const chapter of CHAPTERS) {
      expect(chapter.title.length, chapter.id).toBeGreaterThan(1);
      expect(chapter.lead.length, chapter.id).toBeGreaterThan(10);
    }
  });
});

describe('삽화', () => {
  test('모든 장이 삽화를 가지고 있다(그림이 한 장도 없는 장이 없다)', () => {
    for (const id of CHAPTER_IDS) {
      const html = markupOf(id);
      expect(figuresIn(html) + termsIn(html), id).toBeGreaterThanOrEqual(2);
    }
  });

  test('삽화는 장마다 아무리 적어도 2개이고, 룰북 전체로는 40개를 넘는다', () => {
    let figures = 0;
    let terms = 0;
    for (const id of CHAPTER_IDS) {
      const html = markupOf(id);
      figures += figuresIn(html);
      terms += termsIn(html);
    }
    expect(figures + terms).toBeGreaterThanOrEqual(40);
    expect(terms).toBe(16);
  });

  test('모든 삽화에 화면 낭독용 설명(aria-label)이 충분히 길게 달려 있다', () => {
    for (const id of CHAPTER_IDS) {
      const html = markupOf(id);
      const labelled = count(html, /<div class="rb-art" role="img" aria-label="[^"]{20,}">/g);
      expect(labelled, id).toBe(figuresIn(html));
    }
  });

  test('SVG와 사진은 장식으로 숨겨져 있다(같은 말이 두 번 읽히지 않게)', () => {
    for (const id of CHAPTER_IDS) {
      const html = markupOf(id);
      for (const tag of html.match(/<svg\b[^>]*>/g) ?? []) expect(tag, id).toContain('aria-hidden="true"');
      for (const tag of html.match(/<img\b[^>]*>/g) ?? []) {
        expect(tag, id).toContain('alt=""');
        expect(tag, id).toContain('aria-hidden="true"');
      }
    }
  });

  test('용어 사전의 용어마다 그림과 이름과 설명이 한 줄씩 있다', () => {
    const html = markupOf('glossary');
    const items = html.match(/<li class="rb-term">.*?<\/li>/g) ?? [];
    expect(items).toHaveLength(16);
    for (const item of items) {
      expect(item).toMatch(/<svg\b/);
      expect(item).toMatch(/<h5>[^<]+<\/h5>/);
      expect(item).toMatch(/<span class="rb-term-ref">\d+장<\/span>/);
    }
  });

  test('글자 안에 앱 데이터에서 나온 값이 들어 있다(그림 글자를 손으로 적지 않았는지 대표 값만 확인)', () => {
    expect(markupOf('strings')).toContain('65.41');
    expect(markupOf('physics')).toContain('220.00 Hz');
    expect(markupOf('glossary')).toContain('½ · I · II · III · IV');
  });
});

describe('글', () => {
  const FORBIDDEN = ['프렛', '유일한 정답', '틀렸습니다'];

  test('쓰지 않기로 한 말이 본문과 제목에 없다', () => {
    const texts = [
      ...CHAPTERS.flatMap((chapter) => [chapter.title, chapter.lead, chapter.tryIt?.label ?? '']),
      ...CHAPTER_IDS.map(markupOf),
    ];
    for (const text of texts) for (const word of FORBIDDEN) expect(text).not.toContain(word);
  });

  test('3D 화면 설명의 카메라 이름이 앱의 3D 화면과 같다', () => {
    const block = handSceneSource.slice(handSceneSource.indexOf('export const HAND_CAMERAS'));
    const labels = [...block.slice(0, 500).matchAll(/label: '([^']+)'/g)].map((match) => match[1]);
    expect(labels).toEqual(['왼손', '오른손', '전체']);
    const html = renderToStaticMarkup(<Viewer3DControls />);
    for (const label of labels) expect(html).toContain(`>${label}<`);
  });
});

describe('번들', () => {
  test('룰북은 three.js를 직접 가져오지 않는다(메인 번들에 3D 코드가 들어가지 않게)', () => {
    const sources = import.meta.glob('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<
      string,
      string
    >;
    const names = Object.keys(sources).filter((name) => !name.endsWith('.test.tsx'));
    expect(names.length).toBeGreaterThan(30);
    for (const name of names) {
      // 주석에 이름이 나올 수는 있으니, 실제로 가져오는 곳(from '…')만 본다.
      const imported = [...sources[name].matchAll(/from\s+['"]([^'"]+)['"]/g)].map((match) => match[1]);
      for (const specifier of imported) expect(specifier, name).not.toMatch(/^three|handScene|HandViewer3D/);
    }
  });
});
