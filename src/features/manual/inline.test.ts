import { describe, expect, test } from 'vitest';
import { inlineLinks, parseInline, plainText } from './inline';

describe('글 속 표시 읽기', () => {
  test('표시가 없는 글은 한 조각이다', () => {
    expect(parseInline('그냥 글이에요.')).toEqual([{ k: 'text', text: '그냥 글이에요.' }]);
    expect(parseInline('')).toEqual([]);
  });

  test('굵게, 키, 매뉴얼 링크, 룰북 링크를 앞뒤 글과 함께 나눈다', () => {
    expect(parseInline('앞 **굵게** 중간 `Tab` 뒤 [[ch:sound|소리]]와 [[rb:fingers|손가락 규칙]] 끝')).toEqual([
      { k: 'text', text: '앞 ' },
      { k: 'b', text: '굵게' },
      { k: 'text', text: ' 중간 ' },
      { k: 'key', text: 'Tab' },
      { k: 'text', text: ' 뒤 ' },
      { k: 'ch', id: 'sound', text: '소리' },
      { k: 'text', text: '와 ' },
      { k: 'rb', id: 'fingers', text: '손가락 규칙' },
      { k: 'text', text: ' 끝' },
    ]);
  });

  test('표시가 연달아 붙어도 글자를 잃지 않는다', () => {
    const source = '**A**`B`[[ch:start|C]]';
    expect(parseInline(source).map((part) => part.k)).toEqual(['b', 'key', 'ch']);
    expect(plainText(source)).toBe('ABC');
  });

  test('짝이 맞지 않는 표시는 그냥 글자로 남는다', () => {
    expect(plainText('별 두 개 ** 만 있어요')).toBe('별 두 개 ** 만 있어요');
    expect(plainText('[[ch:start 글자]]')).toBe('[[ch:start 글자]]');
    expect(inlineLinks('[[ch:start 글자]]')).toEqual([]);
  });

  test('plainText는 표시를 걷어낸 글을 준다(검색 색인과 삽화 설명에 쓴다)', () => {
    expect(plainText('**지판** 탭에서 `Enter`를 누르고 [[ch:sheet|시트]]를 봐요.')).toBe(
      '지판 탭에서 Enter를 누르고 시트를 봐요.',
    );
  });

  test('inlineLinks는 링크의 종류와 대상만 돌려준다', () => {
    expect(inlineLinks('[[ch:hands|손]] 그리고 [[rb:glossary|용어]] 그리고 **굵게**')).toEqual([
      { k: 'ch', id: 'hands' },
      { k: 'rb', id: 'glossary' },
    ]);
  });
});
