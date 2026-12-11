import type { ReactNode } from 'react';

/**
 * 룰북의 삽화 한 장. 그림(SVG·사진)과 설명 글을 한 덩어리로 묶는다.
 *
 * `alt`는 그림이 보여 주는 것을 말로 풀어 쓴 글이다(스크린리더가 읽는다).
 * 안쪽 SVG와 사진은 장식으로 숨기고, 이 이름 하나만 읽히게 해서 같은 말이 두 번 읽히지 않게 한다.
 */
export function Figure({ alt, caption, children }: { alt: string; caption: ReactNode; children: ReactNode }) {
  return (
    <figure className="rb-figure">
      <div className="rb-art" role="img" aria-label={alt}>
        {children}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
