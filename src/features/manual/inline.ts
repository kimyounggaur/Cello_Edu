/**
 * 글 속 가벼운 표시를 조각으로 나눈다. (types.ts 위쪽 설명 참고)
 * 화면으로 바꾸는 일은 blocks.tsx가 하고, 검색 색인은 plainText로 표시를 걷어낸 글을 쓴다.
 */
export type Inline =
  | { k: 'text'; text: string }
  | { k: 'b'; text: string }
  | { k: 'key'; text: string }
  | { k: 'ch'; id: string; text: string }
  | { k: 'rb'; id: string; text: string };

const PATTERN = /\*\*(.+?)\*\*|`([^`]+)`|\[\[(ch|rb):([a-z0-9-]+)\|([^\]]+)\]\]/g;

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const match of source.matchAll(PATTERN)) {
    const at = match.index ?? 0;
    if (at > last) out.push({ k: 'text', text: source.slice(last, at) });
    if (match[1] !== undefined) out.push({ k: 'b', text: match[1] });
    else if (match[2] !== undefined) out.push({ k: 'key', text: match[2] });
    else out.push({ k: match[3] === 'ch' ? 'ch' : 'rb', id: match[4], text: match[5] });
    last = at + match[0].length;
  }
  if (last < source.length) out.push({ k: 'text', text: source.slice(last) });
  return out;
}

/** 표시를 걷어낸 글 (검색 색인·삽화 접근성 이름용) */
export function plainText(source: string): string {
  return parseInline(source)
    .map((part) => part.text)
    .join('');
}

/** 본문에 걸린 링크 대상(검사용) */
export function inlineLinks(source: string): Array<{ k: 'ch' | 'rb'; id: string }> {
  return parseInline(source).flatMap((part) =>
    part.k === 'ch' || part.k === 'rb' ? [{ k: part.k, id: part.id }] : [],
  );
}
