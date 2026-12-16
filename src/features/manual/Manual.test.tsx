import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import App from '../../app/App';
import { tabs } from '../../app/tabs';
import { CHAPTERS as RULEBOOK_CHAPTERS } from '../rulebook/chapters';
import { CHAPTER_FOR_TAB, CHAPTER_IDS, CHAPTER_META, type ChapterId } from './chapters';
import { BODIES } from './content';
import { parseInline } from './inline';
import { anchorId } from './search';

// 손 모양 그림 주소 뒤의 버전 해시가 바뀌어도 이 테스트가 흔들리지 않게 고정한다.
vi.mock('../../data/hands/assetVersion.generated', () => ({ HANDS_IMAGE_VERSION: 'mn', HANDS_MODEL_VERSION: 'mn' }));

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

let root: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', window.location.pathname);
  // 실제 앱은 #root 안에서 돈다. 매뉴얼이 열리는 동안 #root가 잠기는지(inert)도 봐야 해서 같은 자리를 만든다.
  root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
});

afterEach(() => {
  cleanup();
  root.remove();
  window.history.replaceState(null, '', window.location.pathname);
});

const renderApp = () => render(<App />, { container: root });
const opener = () => screen.getByRole('button', { name: '매뉴얼 열기' });
const titleOf = (id: ChapterId) => CHAPTER_META.find((chapter) => chapter.id === id)!.title;

async function openManual() {
  fireEvent.click(opener());
  return screen.findByRole('dialog', { name: '매뉴얼' });
}

const chips = (dialog: HTMLElement) =>
  within(within(dialog).getByRole('navigation', { name: '매뉴얼 목차' })).getAllByRole('button');
const heading = (dialog: HTMLElement) => within(dialog).getByRole('heading', { level: 3 });
const gone = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

/** 문단 속에서 처음 나오는 링크(매뉴얼 장 링크는 자기 장이 아닌 것). 어느 장 몇 번째 블록인지도 돌려준다. */
function firstLink(kind: 'ch' | 'rb') {
  for (const chapter of CHAPTER_IDS) {
    for (const [block, item] of BODIES[chapter].entries()) {
      if (item.t !== 'p') continue;
      for (const part of parseInline(item.text)) {
        if (part.k === 'ch' && kind === 'ch' && part.id !== chapter)
          return { chapter, block, id: part.id, text: part.text };
        if (part.k === 'rb' && kind === 'rb') return { chapter, block, id: part.id, text: part.text };
      }
    }
  }
  throw new Error(`문단에 ${kind} 링크가 하나도 없어요`);
}

describe('매뉴얼 열고 닫기', () => {
  test('상단 헤더에 매뉴얼 버튼이 있고, 누르면 지금 보던 탭의 장이 담긴 대화상자가 열린다', async () => {
    renderApp();
    expect(opener()).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const dialog = await openManual();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(heading(dialog)).toHaveTextContent(titleOf(CHAPTER_FOR_TAB.fingerboard));
    expect(within(dialog).getByRole('note')).toHaveTextContent('지판 탭');
    expect(root).toHaveAttribute('inert');
  });

  test('룰북 버튼은 그대로 있고 룰북은 따로 열린다', async () => {
    renderApp();
    expect(screen.getByRole('button', { name: '룰북 열기' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '룰북 열기' }));
    expect(await screen.findByRole('dialog', { name: '룰북' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '매뉴얼' })).not.toBeInTheDocument();
  });

  test('Esc로 닫으면 뒤쪽 앱이 다시 열리고 포커스가 매뉴얼 버튼으로 돌아온다', async () => {
    renderApp();
    opener().focus();
    await openManual();

    fireEvent.keyDown(document, { key: 'Escape' });

    await gone();
    expect(root).not.toHaveAttribute('inert');
    expect(opener()).toHaveFocus();
  });

  test('닫기 버튼으로도 닫힌다', async () => {
    renderApp();
    const dialog = await openManual();

    fireEvent.click(within(dialog).getByRole('button', { name: '매뉴얼 닫기' }));

    await gone();
    expect(root).not.toHaveAttribute('inert');
  });

  test('폰의 뒤로 가기(popstate)는 매뉴얼만 닫는다', async () => {
    renderApp();
    await openManual();
    expect(window.history.state).toEqual({ manual: true });

    window.history.back();

    await gone();
    expect(root).not.toHaveAttribute('inert');
    expect(screen.getByRole('heading', { name: /지판온/ })).toBeInTheDocument();
  });

  test('Tab 키로 매뉴얼 밖으로 나가지 않는다(끝에서 처음으로, 처음에서 끝으로)', async () => {
    renderApp();
    const dialog = await openManual();
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0];
    const last = items[items.length - 1];
    expect(first).toHaveAccessibleName('매뉴얼에서 찾기');

    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();

    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });
});

describe('탭에 맞는 장', () => {
  test('어느 탭에서 열든 그 탭의 장이 열리고, 다른 장으로 옮기면 "지금 보던 탭" 안내가 사라진다', async () => {
    renderApp();
    for (const tab of tabs) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${tab.label}$`) }));
      const dialog = await openManual();
      expect(heading(dialog), tab.id).toHaveTextContent(titleOf(CHAPTER_FOR_TAB[tab.id]));
      expect(within(dialog).getByRole('note'), tab.id).toHaveTextContent(`${tab.label} 탭`);

      fireEvent.click(chips(dialog)[0]);
      expect(within(dialog).queryByRole('note'), tab.id).not.toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });
      await gone();
    }
  });
});

describe('장 이동', () => {
  test('목차에 모든 장이 있고, 하나씩 누르면 그 장이 열린다. 삽화에는 설명이 달려 있고 블록마다 찾아갈 자리가 있다', async () => {
    renderApp();
    const dialog = await openManual();
    const buttons = chips(dialog);
    expect(buttons).toHaveLength(CHAPTER_IDS.length);

    for (const [index, id] of CHAPTER_IDS.entries()) {
      fireEvent.click(buttons[index]);
      expect(heading(dialog), id).toHaveTextContent(titleOf(id));
      expect(buttons[index], id).toHaveAttribute('aria-current', 'true');
      expect(dialog.querySelectorAll('[aria-current="true"]'), id).toHaveLength(1);

      const figures = BODIES[id].filter((block) => block.t === 'fig').length;
      const arts = dialog.querySelectorAll<HTMLElement>('.rb-art');
      expect(arts, id).toHaveLength(figures);
      for (const art of arts) {
        expect(art, id).toHaveAttribute('role', 'img');
        expect(art.getAttribute('aria-label') ?? '', id).not.toBe('');
      }
      for (let block = 0; block < BODIES[id].length; block += 1) {
        expect(document.getElementById(anchorId(id, block)), `${id} #${block}`).not.toBeNull();
      }
    }
  });

  test('이전 장 · 다음 장 버튼으로 한 장씩 넘긴다', async () => {
    renderApp();
    const dialog = await openManual();
    fireEvent.click(chips(dialog)[0]);
    expect(within(dialog).queryByRole('button', { name: /이전 장/ })).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(`다음 장.*${CHAPTER_META[1].title}`) }));
    expect(heading(dialog)).toHaveTextContent(CHAPTER_META[1].title);

    fireEvent.click(within(dialog).getByRole('button', { name: /이전 장/ }));
    expect(heading(dialog)).toHaveTextContent(CHAPTER_META[0].title);

    fireEvent.click(chips(dialog)[CHAPTER_IDS.length - 1]);
    expect(within(dialog).queryByRole('button', { name: /다음 장/ })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /이전 장/ })).toBeInTheDocument();
  });

  test('"앱에서 열어 보기" 버튼은 매뉴얼을 닫고 그 탭으로 데려간다', async () => {
    renderApp();
    const dialog = await openManual();
    const target = CHAPTER_META.find((chapter) => chapter.tryIt && chapter.tryIt.tab !== 'fingerboard')!;
    const tryIt = target.tryIt!;
    fireEvent.click(chips(dialog)[CHAPTER_IDS.indexOf(target.id)]);

    fireEvent.click(within(dialog).getByRole('button', { name: tryIt.label }));

    await gone();
    const label = tabs.find((tab) => tab.id === tryIt.tab)!.label;
    expect(screen.getByRole('button', { name: new RegExp(`^${label}$`) })).toHaveAttribute('aria-current', 'page');
    expect(root).not.toHaveAttribute('inert');
  });

  test('본문 속 장 링크는 그 장으로 옮겨 가고, 안내 글은 맨 위부터 다시 보인다', async () => {
    renderApp();
    const dialog = await openManual();
    const { chapter, block, id, text } = firstLink('ch');
    fireEvent.click(chips(dialog)[CHAPTER_IDS.indexOf(chapter)]);

    fireEvent.click(
      within(document.getElementById(anchorId(chapter, block))!).getAllByRole('button', { name: text })[0],
    );

    expect(heading(dialog)).toHaveTextContent(titleOf(id as ChapterId));
  });

  test('본문 속 룰북 링크는 매뉴얼을 닫고 그 룰북 장을 연다', async () => {
    renderApp();
    const dialog = await openManual();
    const { chapter, block, id, text } = firstLink('rb');
    fireEvent.click(chips(dialog)[CHAPTER_IDS.indexOf(chapter)]);

    fireEvent.click(
      within(document.getElementById(anchorId(chapter, block))!).getAllByRole('button', { name: text })[0],
    );

    const rulebook = await screen.findByRole('dialog', { name: '룰북' });
    expect(screen.queryByRole('dialog', { name: '매뉴얼' })).not.toBeInTheDocument();
    const title = RULEBOOK_CHAPTERS.find((item) => item.id === id)!.title;
    expect(within(rulebook).getByRole('heading', { level: 3 })).toHaveTextContent(title);
  });
});

describe('매뉴얼에서 찾기', () => {
  const openSearch = (dialog: HTMLElement) => {
    const button = within(dialog).getByRole('button', { name: '매뉴얼에서 찾기' });
    fireEvent.click(button);
    return { button, input: within(dialog).getByRole('searchbox', { name: '매뉴얼에서 찾을 낱말' }) };
  };
  const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });

  test('돋보기를 누르면 찾기 칸이 열리고 글자가 바로 들어간다', async () => {
    renderApp();
    const dialog = await openManual();
    expect(within(dialog).queryByRole('search')).not.toBeInTheDocument();

    const { button, input } = openSearch(dialog);

    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveFocus();
  });

  test('낱말을 쓰면 결과가 몇 개인지와 함께 나오고, 결과를 누르면 그 장의 그 자리로 간다', async () => {
    renderApp();
    const dialog = await openManual();
    const { button, input } = openSearch(dialog);

    type(input, '소리');

    const results = within(dialog).getByRole('region', { name: '검색 결과' });
    expect(within(dialog).getByRole('status')).toHaveTextContent(/"소리" 결과 \d+개/);
    const hits = within(results).getAllByRole('button');
    expect(hits.length).toBeGreaterThan(3);

    fireEvent.click(hits[0]);

    expect(within(dialog).queryByRole('region', { name: '검색 결과' })).not.toBeInTheDocument();
    expect(heading(dialog)).toHaveTextContent(titleOf('sound'));
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test('Enter(제출)는 첫 번째 결과로 간다', async () => {
    renderApp();
    const dialog = await openManual();
    const { input } = openSearch(dialog);
    type(input, '설치');

    fireEvent.submit(within(dialog).getByRole('search'));

    expect(heading(dialog)).toHaveTextContent(titleOf('install'));
    expect(within(dialog).queryByRole('search')).not.toBeInTheDocument();
  });

  test('맞는 내용이 없으면 그렇게 알려 준다', async () => {
    renderApp();
    const dialog = await openManual();
    const { input } = openSearch(dialog);

    type(input, 'zzzzqqqq');

    expect(within(dialog).getByRole('status')).toHaveTextContent('에 맞는 내용이 없어요');
    expect(within(dialog).getByText(/낱말을 줄이거나/)).toBeInTheDocument();
  });

  test('"메뉴얼"로 써도 "매뉴얼"로 쓴 것과 같은 결과가 나온다', async () => {
    renderApp();
    const dialog = await openManual();
    const { input } = openSearch(dialog);

    type(input, '매뉴얼');
    const right = within(dialog)
      .getByRole('status')
      .textContent?.replace(/"[^"]*"/, '');
    type(input, '메뉴얼');
    const wrong = within(dialog)
      .getByRole('status')
      .textContent?.replace(/"[^"]*"/, '');

    expect(right).toMatch(/결과 \d+개/);
    expect(wrong).toBe(right);
  });

  test('Esc는 찾기 칸만 먼저 닫고, 한 번 더 누르면 매뉴얼이 닫힌다', async () => {
    renderApp();
    const dialog = await openManual();
    const { button, input } = openSearch(dialog);
    type(input, '소리');

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.getByRole('dialog', { name: '매뉴얼' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('search')).not.toBeInTheDocument();
    expect(button).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    await gone();
  });

  test('찾는 동안 목차의 현재 장 표시는 꺼진다', async () => {
    renderApp();
    const dialog = await openManual();
    const { input } = openSearch(dialog);
    expect(dialog.querySelectorAll('[aria-current="true"]')).toHaveLength(1);

    type(input, '소리');

    expect(dialog.querySelectorAll('[aria-current="true"]')).toHaveLength(0);
  });
});

describe('주소로 바로 열기', () => {
  test('#manual/장 주소로 들어오면 그 장이 열리고, 주소의 해시는 지워지며, 뒤로 가기가 매뉴얼만 닫는다', async () => {
    window.history.replaceState(null, '', '#manual/sound');
    renderApp();

    const dialog = await screen.findByRole('dialog', { name: '매뉴얼' });
    expect(heading(dialog)).toHaveTextContent(titleOf('sound'));
    expect(window.location.hash).toBe('');
    expect(window.history.state).toEqual({ manual: true });
    expect(within(dialog).queryByRole('note')).not.toBeInTheDocument();

    window.history.back();
    await gone();
    expect(screen.getByRole('heading', { name: /지판온/ })).toBeInTheDocument();
  });

  test.each(['#manual', '#manual/', '#manual/nope'])('%s 주소는 첫 장을 연다', async (hash) => {
    window.history.replaceState(null, '', hash);
    renderApp();
    const dialog = await screen.findByRole('dialog', { name: '매뉴얼' });
    expect(heading(dialog)).toHaveTextContent(CHAPTER_META[0].title);
  });

  test('관계없는 주소에서는 열리지 않는다', () => {
    window.history.replaceState(null, '', '#rulebook');
    renderApp();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('이미 열려 있는 앱의 주소창에 #manual/장 주소를 붙여 넣어도(해시만 바뀌어도) 그 장이 열린다', async () => {
    renderApp();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    window.history.pushState(null, '', '#manual/sound');
    window.dispatchEvent(new HashChangeEvent('hashchange'));

    const dialog = await screen.findByRole('dialog', { name: '매뉴얼' });
    expect(heading(dialog)).toHaveTextContent(titleOf('sound'));
    expect(window.location.hash).toBe('');
    expect(window.history.state).toEqual({ manual: true });

    window.history.back();
    await gone();
  });

  test('매뉴얼이 열려 있는 중에 해시만 바뀌면 같은 창에서 그 장으로 옮겨 간다', async () => {
    renderApp();
    const dialog = await openManual();
    expect(heading(dialog)).not.toHaveTextContent(titleOf('cheat'));

    window.history.pushState(null, '', '#manual/cheat');
    // 실제 브라우저는 해시만 바뀌어도 popstate를 먼저 보낸다. 그건 뒤로 가기가 아니므로 닫히면 안 된다.
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.dispatchEvent(new HashChangeEvent('hashchange'));

    await waitFor(() => expect(heading(dialog)).toHaveTextContent(titleOf('cheat')));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(window.location.hash).toBe('');
    expect(window.history.state).toEqual({ manual: true });

    fireEvent.keyDown(document, { key: 'Escape' });
    await gone();
  });

  test('#manual이 아닌 해시가 바뀌어도 아무 일도 없다', async () => {
    renderApp();
    window.history.pushState(null, '', '#rulebook');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.hash).toBe('#rulebook');
  });
});

describe('손 모양 그림을 받지 못할 때', () => {
  test('오프라인 등으로 못 받으면 매뉴얼의 낱말(손 모양 그림)로 안내한다', async () => {
    renderApp();
    const dialog = await openManual();
    fireEvent.click(chips(dialog)[CHAPTER_IDS.indexOf('hands')]);

    const images = Array.from(dialog.querySelectorAll('.rb-art img'));
    expect(images.length).toBeGreaterThanOrEqual(2);
    images.forEach((image) => fireEvent.error(image));

    // 본문 안내문이 앱의 실제 문구를 따옴표로 옮겨 적기도 하므로, 삽화 자리(.rb-photo-error)만 센다.
    await waitFor(() => expect(dialog.querySelectorAll('.rb-photo-error')).toHaveLength(images.length));
    for (const message of Array.from(dialog.querySelectorAll('.rb-photo-error'))) {
      expect(message).toHaveTextContent('손 모양 그림을 불러오지 못했어요');
    }
    expect(dialog.querySelectorAll('.rb-art img')).toHaveLength(0);
    expect(within(dialog).queryByText(/사진을 불러오지/)).not.toBeInTheDocument();
  });
});
