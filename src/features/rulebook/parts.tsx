import type { ReactNode } from 'react';

/** 장 안의 작은 제목 + 내용 */
export function Sec({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <h4>{title}</h4>
      {children}
    </>
  );
}

/** 눈에 띄게 묶는 상자. "핵심", "알아두기" 같은 말을 title로 준다. */
export function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="rb-note">
      <h5>{title}</h5>
      {children}
    </aside>
  );
}
