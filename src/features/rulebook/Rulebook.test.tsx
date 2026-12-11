import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import App from '../../app/App';
import { CHAPTERS } from './chapters';

// 손 모양 사진 주소 뒤의 버전 해시가 바뀌어도 이 테스트가 흔들리지 않게 고정한다.
vi.mock('../../data/hands/assetVersion.generated', () => ({ HANDS_IMAGE_VERSION: 'rb', HANDS_MODEL_VERSION: 'rb' }));

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

let root: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '');
  // 실제 앱은 #root 안에서 돈다. 룰북이 열리는 동안 #root가 잠기는지(inert)도 봐야 해서 같은 자리를 만든다.
  root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
});

afterEach(() => {
  cleanup();
  root.remove();
  window.history.replaceState(null, '');
});

const renderApp = () => render(<App />, { container: root });
const opener = () => screen.getByRole('button', { name: '룰북 열기' });

async function openRulebook() {
  fireEvent.click(opener());
  return screen.findByRole('dialog', { name: '룰북' });
}

const chips = (dialog: HTMLElement) =>
  within(within(dialog).getByRole('navigation', { name: '룰북 목차' })).getAllByRole('button');
const heading = (dialog: HTMLElement) => within(dialog).getByRole('heading', { level: 3 });

describe('룰북 열고 닫기', () => {
  test('상단 헤더에 룰북 버튼이 있고, 누르면 1장이 담긴 대화상자가 열린다', async () => {
    renderApp();
    expect(opener()).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const dialog = await openRulebook();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(heading(dialog)).toHaveTextContent(CHAPTERS[0].title);
    expect(root).toHaveAttribute('inert');
  });

  test('Esc로 닫으면 뒤쪽 앱이 다시 열리고 포커스가 룰북 버튼으로 돌아온다', async () => {
    renderApp();
    opener().focus();
    await openRulebook();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(root).not.toHaveAttribute('inert');
    expect(opener()).toHaveFocus();
  });

  test('닫기 버튼으로도 닫힌다', async () => {
    renderApp();
    const dialog = await openRulebook();

    fireEvent.click(within(dialog).getByRole('button', { name: '룰북 닫기' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(root).not.toHaveAttribute('inert');
  });

  test('폰의 뒤로 가기(popstate)는 룰북만 닫는다', async () => {
    renderApp();
    await openRulebook();
    expect(window.history.state).toEqual({ rulebook: true });

    window.history.back();

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(root).not.toHaveAttribute('inert');
  });

  test('Tab 키로 룰북 밖으로 나가지 않는다(끝에서 처음으로, 처음에서 끝으로)', async () => {
    renderApp();
    const dialog = await openRulebook();
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0];
    const last = items[items.length - 1];
    expect(first).toHaveAccessibleName('룰북 닫기');

    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();

    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });
});

describe('장 이동', () => {
  test('목차에 모든 장이 있고, 하나씩 누르면 그 장이 열리며 삽화에 설명이 달려 있다', async () => {
    renderApp();
    const dialog = await openRulebook();
    const buttons = chips(dialog);
    expect(buttons).toHaveLength(CHAPTERS.length);

    for (const [index, chapter] of CHAPTERS.entries()) {
      fireEvent.click(buttons[index]);
      expect(heading(dialog), chapter.id).toHaveTextContent(chapter.title);
      expect(buttons[index], chapter.id).toHaveAttribute('aria-current', 'true');
      expect(dialog.querySelectorAll('[aria-current="true"]'), chapter.id).toHaveLength(1);

      const pictures = dialog.querySelectorAll('.rb-art, .rb-term svg');
      expect(pictures.length, chapter.id).toBeGreaterThanOrEqual(2);
      for (const art of dialog.querySelectorAll('.rb-art')) {
        expect(art.getAttribute('aria-label') ?? '', chapter.id).not.toBe('');
      }
    }
  });

  test('이전 장 · 다음 장 버튼으로 한 장씩 넘긴다', async () => {
    renderApp();
    const dialog = await openRulebook();
    expect(within(dialog).queryByRole('button', { name: /이전 장/ })).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(`다음 장.*${CHAPTERS[1].title}`) }));
    expect(heading(dialog)).toHaveTextContent(CHAPTERS[1].title);

    fireEvent.click(within(dialog).getByRole('button', { name: /이전 장/ }));
    expect(heading(dialog)).toHaveTextContent(CHAPTERS[0].title);

    fireEvent.click(chips(dialog)[CHAPTERS.length - 1]);
    expect(within(dialog).queryByRole('button', { name: /다음 장/ })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /이전 장/ })).toBeInTheDocument();
  });

  test('"앱에서 해보기" 버튼은 룰북을 닫고 그 탭으로 데려간다', async () => {
    renderApp();
    const dialog = await openRulebook();
    const samePitch = CHAPTERS.findIndex((chapter) => chapter.id === 'same-pitch');
    fireEvent.click(chips(dialog)[samePitch]);

    fireEvent.click(within(dialog).getByRole('button', { name: /찾기에서 모든 자리 보기/ }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: /^찾기$/ })).toHaveAttribute('aria-current', 'page');
    expect(root).not.toHaveAttribute('inert');
  });

  test('장이 없는 "앱에서 해보기"는 보이지 않는다(지판의 원리·용어 사전)', async () => {
    renderApp();
    const dialog = await openRulebook();
    for (const id of ['physics', 'glossary']) {
      fireEvent.click(chips(dialog)[CHAPTERS.findIndex((chapter) => chapter.id === id)]);
      expect(dialog.querySelector('.rb-try'), id).toBeNull();
    }
  });
});
