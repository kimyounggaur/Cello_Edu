import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import { type TabId, tabs } from '../../app/tabs';
import type { ChapterId as RulebookChapterId } from '../rulebook/chapters';
import { Blocks, type ManualLinks } from './blocks';
import { CHAPTER_FOR_TAB, CHAPTER_META, type ChapterId, chapterIndex } from './chapters';
import { BODIES } from './content';
import { anchorId, searchManual } from './search';
import './manual.css';

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * 매뉴얼 — 전체 화면 사용 설명서. 룰북과 같은 틀(전체 화면, 장 목차, 장마다 삽화)을 쓰고 검색이 더해졌다.
 * 뜨는 동안 뒤쪽 앱은 잠그고(inert) 포커스가 밖으로 나가지 않게 한다. 닫으면 열었던 버튼으로 포커스가 돌아간다.
 */
export function Manual({
  chapter,
  contextTab,
  onChapter,
  onClose,
  onGoTab,
  onRulebook,
}: {
  chapter: ChapterId;
  /** 헤더 버튼으로 열었을 때 보고 있던 탭. 있으면 "지금 화면의 설명" 안내를 보여 준다. */
  contextTab: TabId | null;
  onChapter: (id: ChapterId) => void;
  onClose: () => void;
  onGoTab: (tab: TabId) => void;
  onRulebook: (id: RulebookChapterId) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const searchId = useId();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [anchor, setAnchor] = useState<string | null>(null);

  const index = chapterIndex(chapter);
  const meta = CHAPTER_META[index];
  const previous = index > 0 ? CHAPTER_META[index - 1] : null;
  const next = index < CHAPTER_META.length - 1 ? CHAPTER_META[index + 1] : null;
  const searching = searchOpen && query.trim().length > 0;
  const hits = useMemo(() => (searching ? searchManual(query) : []), [searching, query]);
  const contextLabel =
    contextTab && chapter === CHAPTER_FOR_TAB[contextTab] ? tabs.find((tab) => tab.id === contextTab)?.label : null;

  const links: ManualLinks = { onChapter, onRulebook };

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

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
    searchButtonRef.current?.focus();
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        // 찾기 창이 열려 있으면 먼저 그것만 닫는다.
        if (searchOpen) closeSearch();
        else onClose();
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
  }, [onClose, searchOpen]);

  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  // 장을 바꾸면 맨 위부터(또는 찾은 자리부터) 읽게 하고, 목차 칩이 보이는 자리로 오게 한다.
  useEffect(() => {
    rootRef.current?.querySelector<HTMLElement>('.rb-chip[aria-current="true"]')?.scrollIntoView?.({
      inline: 'center',
      block: 'nearest',
    });
    if (searching) return;
    const target = anchor ? document.getElementById(anchor) : null;
    if (!target) {
      scrollRef.current?.scrollTo?.({ top: 0 });
      return;
    }
    target.scrollIntoView?.({ block: 'start' });
    target.classList.add('mn-flash');
    const timer = window.setTimeout(() => target.classList.remove('mn-flash'), 1800);
    return () => {
      window.clearTimeout(timer);
      target.classList.remove('mn-flash');
    };
  }, [chapter, anchor, searching]);

  const goChapter = (id: ChapterId) => {
    setAnchor(null);
    onChapter(id);
  };

  const pickHit = (id: ChapterId, block: number) => {
    setAnchor(block >= 0 ? anchorId(id, block) : null);
    onChapter(id);
    setSearchOpen(false);
    setQuery('');
  };

  const bodyLinks: ManualLinks = { onChapter: goChapter, onRulebook: links.onRulebook };

  return createPortal(
    <div
      ref={rootRef}
      className="rb-overlay mn-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <div className="rb-top">
        <div>
          <h2 id={titleId}>매뉴얼</h2>
          <p>화면마다 어떻게 쓰는지 그림으로 보는 설명서</p>
        </div>
        <button
          ref={searchButtonRef}
          type="button"
          className="rb-close"
          aria-label="매뉴얼에서 찾기"
          aria-expanded={searchOpen}
          aria-controls={searchId}
          onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
        >
          <Search size={20} aria-hidden />
        </button>
        <button type="button" className="rb-close" aria-label="매뉴얼 닫기" onClick={() => onClose()}>
          <X size={22} aria-hidden />
        </button>
      </div>

      {searchOpen && (
        <form
          id={searchId}
          className="mn-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (hits[0]) pickHit(hits[0].entry.chapter, hits[0].entry.block);
          }}
        >
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder="찾을 낱말 (예: 소리, 3D, 설치)"
            aria-label="매뉴얼에서 찾을 낱말"
            autoComplete="off"
            enterKeyHint="search"
            onChange={(event) => setQuery(event.target.value)}
          />
        </form>
      )}

      <nav className="rb-chapters" aria-label="매뉴얼 목차">
        <ul>
          {CHAPTER_META.map((item, position) => (
            <li key={item.id}>
              <button
                type="button"
                className="rb-chip"
                aria-current={item.id === chapter && !searching ? 'true' : undefined}
                onClick={() => {
                  setSearchOpen(false);
                  setQuery('');
                  goChapter(item.id);
                }}
              >
                <b aria-hidden>{position + 1}</b>
                {item.title}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div ref={scrollRef} className="rb-scroll">
        {searching ? (
          <section className="rb-article mn-results" aria-label="검색 결과">
            <p className="mn-count" role="status">
              {hits.length > 0 ? `"${query.trim()}" 결과 ${hits.length}개` : `"${query.trim()}"에 맞는 내용이 없어요.`}
            </p>
            {hits.length === 0 && (
              <p className="mn-empty">낱말을 줄이거나 다른 말로 찾아보세요. 목차에서 장을 골라도 돼요.</p>
            )}
            <ul>
              {hits.map((hit) => (
                <li key={`${hit.entry.chapter}-${hit.entry.block}`}>
                  <button type="button" className="mn-hit" onClick={() => pickHit(hit.entry.chapter, hit.entry.block)}>
                    <small>{hit.entry.heading}</small>
                    <span>
                      {hit.before}
                      {hit.match && <mark>{hit.match}</mark>}
                      {hit.after}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <article className="rb-article" aria-label={`${index + 1}장 ${meta.title}`}>
            <p className="rb-eyebrow">
              {index + 1} / {CHAPTER_META.length}
            </p>
            <h3>{meta.title}</h3>
            <p className="rb-lead">{meta.lead}</p>
            {contextLabel && (
              <p className="mn-context" role="note">
                지금 보던 <b>{contextLabel} 탭</b>의 설명을 열었어요. 처음부터 보려면 목차에서 1장을 눌러 주세요.
              </p>
            )}
            <div className="rb-body">
              <Blocks chapter={chapter} blocks={BODIES[chapter]} links={bodyLinks} />
            </div>

            {meta.tryIt && (
              <button type="button" className="rb-try" onClick={() => onGoTab(meta.tryIt!.tab)}>
                {meta.tryIt.label}
                <ArrowRight size={18} aria-hidden />
              </button>
            )}

            <div className="rb-pager">
              {previous ? (
                <button type="button" onClick={() => goChapter(previous.id)}>
                  <small>이전 장</small>
                  <span>{previous.title}</span>
                </button>
              ) : (
                <span />
              )}
              {next ? (
                <button type="button" onClick={() => goChapter(next.id)}>
                  <small>다음 장</small>
                  <span>{next.title}</span>
                </button>
              ) : (
                <span />
              )}
            </div>
          </article>
        )}
      </div>
    </div>,
    document.body,
  );
}
