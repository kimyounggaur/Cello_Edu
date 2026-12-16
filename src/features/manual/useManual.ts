import { useCallback, useEffect, useRef, useState } from 'react';
import type { TabId } from '../../app/tabs';
import { CHAPTER_IDS, type ChapterId, parseManualHash } from './chapters';

/**
 * 매뉴얼을 열고 닫는 상태. useRulebook과 같은 방식이다.
 *
 * 폰의 "뒤로 가기"는 매뉴얼만 닫아야 하고 앱을 떠나면 안 된다. 그래서 열 때 history 항목을 하나 쌓고, popstate가 오면 닫는다.
 * 쌓는 일은 이벤트 핸들러에서만 한다. 효과(effect)에서 쌓으면 StrictMode가 효과를 두 번 돌려 항목이 두 개 쌓인다.
 * 단 하나, 주소에 #manual이 붙어 열린 경우만 처음 한 번 효과에서 쌓는다(ref로 한 번만).
 *
 * 닫은 뒤에 할 일(룰북 열기, 탭 바꾸기)은 closeManual(then)으로 맡긴다. 닫는 일이 popstate로 끝나므로, 그때 실행한다.
 */
export function useManual() {
  const initial = typeof window === 'undefined' ? null : parseManualHash(window.location.hash);
  const [open, setOpen] = useState(initial !== null);
  const [chapter, setChapter] = useState<ChapterId>(initial ?? CHAPTER_IDS[0]);
  /** 헤더 버튼으로 열었을 때, 그때 보고 있던 탭(맥락 안내용) */
  const [contextTab, setContextTab] = useState<TabId | null>(null);
  const after = useRef<(() => void) | null>(null);
  const pushedFromHash = useRef(false);

  // 주소로 바로 열린 경우: 주소의 해시를 지우고, 뒤로 가기가 매뉴얼만 닫도록 항목을 한 번 쌓는다.
  useEffect(() => {
    if (initial === null || pushedFromHash.current) return;
    pushedFromHash.current = true;
    const clean = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(null, '', clean);
    window.history.pushState({ manual: true }, '', clean);
  }, [initial]);

  // 이미 열려 있는 앱의 주소창에 #manual/장 주소를 붙여 넣으면 새로 불러오지 않고 해시만 바뀐다(hashchange). 그때도 연다.
  // 브라우저는 이런 이동에도 항목을 하나 새로 만들므로, 그 항목을 그대로 "매뉴얼이 열린 항목"으로 바꿔 쓴다(따로 쌓지 않는다).
  useEffect(() => {
    const onHashChange = () => {
      const id = parseManualHash(window.location.hash);
      if (id === null) return;
      window.history.replaceState({ manual: true }, '', `${window.location.pathname}${window.location.search}`);
      setChapter(id);
      setContextTab(null);
      setOpen(true);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openManual = useCallback(
    (id?: ChapterId, tab?: TabId) => {
      if (id) setChapter(id);
      setContextTab(tab ?? null);
      if (open) return;
      window.history.pushState({ manual: true }, '');
      setOpen(true);
    },
    [open],
  );

  const finish = useCallback(() => {
    setOpen(false);
    const task = after.current;
    after.current = null;
    task?.();
  }, []);

  const closeManual = useCallback(
    (then?: () => void) => {
      if (!open) return;
      // onClick={closeManual}처럼 클릭 이벤트가 넘어와도 "닫은 뒤에 할 일"로 오해하지 않게, 함수일 때만 받는다.
      after.current = typeof then === 'function' ? then : null;
      // 우리가 쌓은 항목 위에 있으면 되돌아가고, 닫는 일은 popstate가 맡는다.
      if (window.history.state?.manual) window.history.back();
      else finish();
    },
    [open, finish],
  );

  useEffect(() => {
    if (!open) return;
    const onPopState = () => {
      // 주소창에서 해시만 #manual/장 으로 바뀔 때도 브라우저는 popstate를 보내지만, 그건 뒤로 가기가 아니다. hashchange가 맡는다.
      if (parseManualHash(window.location.hash) !== null) return;
      finish();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [open, finish]);

  const showChapter = useCallback((id: ChapterId) => {
    setChapter(id);
    setContextTab(null);
  }, []);

  return { open, chapter, contextTab, showChapter, openManual, closeManual };
}
