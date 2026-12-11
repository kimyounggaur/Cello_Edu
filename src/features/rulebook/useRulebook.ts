import { useCallback, useEffect, useState } from 'react';
import { CHAPTERS, type ChapterId } from './chapters';

/**
 * 룰북을 열고 닫는 상태.
 *
 * 폰에서는 "뒤로 가기"(안드로이드 버튼·iOS 스와이프)가 룰북만 닫아야 하고 앱을 떠나면 안 된다.
 * 그래서 열 때 history 항목을 하나 쌓고, 뒤로 가기(popstate)가 오면 닫는다.
 * 쌓는 일은 이벤트 핸들러에서만 한다. 효과(effect)에서 쌓으면 StrictMode가 효과를 두 번 돌려 항목이 두 개 쌓인다.
 */
export function useRulebook() {
  const [open, setOpen] = useState(false);
  const [chapter, setChapter] = useState<ChapterId>(CHAPTERS[0].id);

  const openRulebook = useCallback(
    (id?: ChapterId) => {
      if (id) setChapter(id);
      if (open) return;
      window.history.pushState({ rulebook: true }, '');
      setOpen(true);
    },
    [open],
  );

  const closeRulebook = useCallback(() => {
    if (!open) return;
    // 우리가 쌓은 항목 위에 있으면 되돌아가고, 닫는 일은 popstate가 맡는다.
    if (window.history.state?.rulebook) window.history.back();
    else setOpen(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPop = () => setOpen(false);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open]);

  return { open, chapter, setChapter, openRulebook, closeRulebook };
}
