import { describe, expect, test } from 'vitest';
import { CHAPTER_IDS, parseManualHash } from './chapters';
import { BODIES } from './content';
import { anchorId, manualIndex, normalize, searchManual } from './search';

const keyOf = (hit: ReturnType<typeof searchManual>[number]) => `${hit.entry.chapter}#${hit.entry.block}`;

describe('검색용 글 정리', () => {
  test('대소문자·여러 칸 공백·앞뒤 공백을 정리한다', () => {
    expect(normalize('  CDE   표기 ')).toBe('cde 표기');
  });

  test('"메뉴얼"은 "매뉴얼"로 바꿔서 찾는다(화면에는 매뉴얼로 적었다)', () => {
    expect(normalize('온라인 메뉴얼')).toBe('온라인 매뉴얼');
  });
});

describe('색인', () => {
  test('장마다 장 소개 항목 하나와, 본문 블록마다 항목 하나가 있다', () => {
    const blocks = CHAPTER_IDS.reduce((sum, id) => sum + BODIES[id].length, 0);
    expect(manualIndex()).toHaveLength(CHAPTER_IDS.length + blocks);
    for (const id of CHAPTER_IDS) {
      const entries = manualIndex().filter((entry) => entry.chapter === id);
      expect(entries.map((entry) => entry.block)).toEqual([-1, ...BODIES[id].map((_, index) => index)]);
    }
  });

  test('본문 블록의 화면 id는 mn-장-순서 꼴이다', () => {
    expect(anchorId('sound', 3)).toBe('mn-sound-3');
  });

  test('검색용 글은 이미 정리된 글이다', () => {
    for (const entry of manualIndex()) expect(entry.haystack).toBe(normalize(entry.haystack));
  });
});

describe('검색', () => {
  test('빈 글과 공백만 있는 글은 아무것도 찾지 않는다', () => {
    expect(searchManual('')).toEqual([]);
    expect(searchManual('   ')).toEqual([]);
  });

  test('"소리"를 찾으면 소리와 진동 장이 맨 위에 온다', () => {
    const hits = searchManual('소리');
    expect(hits.length).toBeGreaterThan(5);
    expect(hits[0].entry.chapter).toBe('sound');
    expect(hits[0].entry.block).toBe(-1);
    expect(new Set(hits.map((hit) => hit.entry.chapter)).size).toBeGreaterThan(3);
  });

  test('"메뉴얼"로 찾아도 "매뉴얼"로 찾은 것과 같다', () => {
    const wrong = searchManual('메뉴얼').map(keyOf);
    const right = searchManual('매뉴얼').map(keyOf);
    expect(right.length).toBeGreaterThan(0);
    expect(wrong).toEqual(right);
  });

  test('첫 장은 "사용법" 같은 흔한 말로도 찾는다', () => {
    expect(searchManual('사용법').map((hit) => hit.entry.chapter)).toContain('start');
  });

  test('영어 이름과 대소문자: CDE · cde · 3D · 3d가 같은 결과를 준다', () => {
    expect(searchManual('CDE').map(keyOf)).toEqual(searchManual('cde').map(keyOf));
    expect(searchManual('3D').map(keyOf)).toEqual(searchManual('3d').map(keyOf));
    expect(searchManual('3d').some((hit) => hit.entry.chapter === 'viewer3d')).toBe(true);
  });

  test('낱말을 띄어 쓰면 모두 들어 있는 곳만 남는다', () => {
    const one = searchManual('설치');
    const both = searchManual('설치 오프라인');
    expect(both.length).toBeGreaterThan(0);
    expect(both.length).toBeLessThanOrEqual(one.length);
    for (const hit of both) {
      expect(hit.entry.haystack).toContain('설치');
      expect(hit.entry.haystack).toContain('오프라인');
    }
  });

  test('없는 낱말은 빈 목록이다', () => {
    expect(searchManual('zzzzqqqq')).toEqual([]);
  });

  test('아주 흔한 글자를 찾아도 결과는 40개까지만 준다', () => {
    expect(searchManual('요')).toHaveLength(40);
  });

  test('결과마다 강조할 구간이 찾은 낱말과 같고, 가리키는 블록이 실제로 있다', () => {
    for (const hit of searchManual('손가락')) {
      if (hit.match) expect(normalize(hit.match)).toBe('손가락');
      const { chapter, block } = hit.entry;
      if (block >= 0) expect(BODIES[chapter][block]).toBeDefined();
    }
  });
});

describe('주소 읽기', () => {
  test('#manual 은 첫 장, #manual/장 은 그 장을 가리킨다', () => {
    expect(parseManualHash('#manual')).toBe('start');
    expect(parseManualHash('#manual/')).toBe('start');
    expect(parseManualHash('#manual/sound')).toBe('sound');
    expect(parseManualHash('#manual/sound/')).toBe('sound');
    for (const id of CHAPTER_IDS) expect(parseManualHash(`#manual/${id}`)).toBe(id);
  });

  test('없는 장 이름은 첫 장으로 열고, 매뉴얼 주소가 아니면 열지 않는다', () => {
    expect(parseManualHash('#manual/nope')).toBe('start');
    expect(parseManualHash('')).toBeNull();
    expect(parseManualHash('#rulebook')).toBeNull();
    expect(parseManualHash('#manuals')).toBeNull();
    expect(parseManualHash('#manual/sound/extra')).toBeNull();
    expect(parseManualHash('#manual/Sound')).toBeNull();
  });
});
