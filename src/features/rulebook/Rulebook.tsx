import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, X } from 'lucide-react';
import type { TabId } from '../../app/tabs';
import { CHAPTERS, type ChapterId, chapterIndex } from './chapters';
import { BODIES } from './bodies';
import './rulebook.css';

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * 룰북 — 전체 화면 안내서. 장을 하나씩 보여 주고, 장마다 삽화가 들어 있다.
 * 뜨는 동안 뒤쪽 앱은 잠그고(inert) 포커스가 룰북 밖으로 나가지 않게 한다. 닫으면 열었던 버튼으로 포커스가 돌아간다.
 */
export function Rulebook({
  chapter,
  onChapter,
  onClose,
  onGoTab,
}: {
  chapter: ChapterId;
  onChapter: (id: ChapterId) => void;
  onClose: () => void;
  onGoTab: (tab: TabId) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const index = chapterIndex(chapter);
  const meta = CHAPTERS[index];
  const Body = BODIES[chapter];
  const previous = index > 0 ? CHAPTERS[index - 1] : null;
  const next = index < CHAPTERS.length - 1 ? CHAPTERS[index + 1] : null;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const app = document.getElementById('root');
    app?.setAttribute('inert', '');
    rootRef.current?.focus();
    return () => {
      app?.removeAttribute('inert');
      opener?.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const root = rootRef.current;
      if (!root) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!root.contains(active) || active === root) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // 장을 바꾸면 맨 위부터 읽게 하고, 목차 칩이 보이는 자리로 오게 한다.
  useEffect(() => {
    scrollRef.current?.scrollTo?.({ top: 0 });
    rootRef.current?.querySelector<HTMLElement>('.rb-chip[aria-current="true"]')?.scrollIntoView?.({
      inline: 'center',
      block: 'nearest',
    });
  }, [chapter]);

  return createPortal(
    <div ref={rootRef} className="rb-overlay" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
      <div className="rb-top">
        <div>
          <h2 id={titleId}>룰북</h2>
          <p>첼로 운지 규칙을 그림으로 보는 안내서</p>
        </div>
        <button type="button" className="rb-close" aria-label="룰북 닫기" onClick={onClose}>
          <X size={22} aria-hidden />
        </button>
      </div>

      <nav className="rb-chapters" aria-label="룰북 목차">
        <ul>
          {CHAPTERS.map((item, position) => (
            <li key={item.id}>
              <button
                type="button"
                className="rb-chip"
                aria-current={item.id === chapter ? 'true' : undefined}
                onClick={() => onChapter(item.id)}
              >
                <b aria-hidden>{position + 1}</b>
                {item.title}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div ref={scrollRef} className="rb-scroll">
        <article className="rb-article" aria-label={`${index + 1}장 ${meta.title}`}>
          <p className="rb-eyebrow">
            {index + 1} / {CHAPTERS.length}
          </p>
          <h3>{meta.title}</h3>
          <p className="rb-lead">{meta.lead}</p>
          <div className="rb-body">
            <Body />
          </div>

          {meta.tryIt && (
            <button type="button" className="rb-try" onClick={() => onGoTab(meta.tryIt!.tab)}>
              {meta.tryIt.label}
              <ArrowRight size={18} aria-hidden />
            </button>
          )}

          <div className="rb-pager">
            {previous ? (
              <button type="button" onClick={() => onChapter(previous.id)}>
                <small>이전 장</small>
                <span>{previous.title}</span>
              </button>
            ) : (
              <span />
            )}
            {next ? (
              <button type="button" onClick={() => onChapter(next.id)}>
                <small>다음 장</small>
                <span>{next.title}</span>
              </button>
            ) : (
              <span />
            )}
          </div>
        </article>
      </div>
    </div>,
    document.body,
  );
}
