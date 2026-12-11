/**
 * 골든 DOM 테스트 — 구조를 바꾸는 리팩토링의 안전망.
 *
 * 화면별 초기 DOM과 마커 탭 뒤의 DOM을 파일로 박제해 둔다. 코드를 옮기거나 쪼갠 뒤에도
 * 이 파일들과 한 글자도 달라지면 안 된다. 화면을 의도적으로 바꿀 때만
 * `npx vitest run -u`로 갱신하고, 그 diff를 리뷰한다.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import App from './App';

// 손 모양 에셋 파일이 바뀌면 주소 뒤 ?v=해시가 바뀐다. 에셋을 다시 만들 때마다 골든이 깨지지 않게 값을 고정한다.
vi.mock('../data/hands/assetVersion.generated', () => ({
  HANDS_IMAGE_VERSION: 'golden',
  HANDS_MODEL_VERSION: 'golden',
}));

const TABS = [
  { label: '지판', slug: 'fingerboard' },
  { label: '찾기', slug: 'finder' },
  { label: '연습', slug: 'practice' },
  { label: '음계', slug: 'scales' },
  { label: '더보기', slug: 'more' },
] as const;

beforeEach(() => {
  localStorage.clear();
});

afterEach(cleanup);

describe('golden DOM', () => {
  for (const tab of TABS) {
    test(`${tab.label} 탭 초기 화면`, async () => {
      const { container } = render(<App />);
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${tab.label}$`) }));
      await expectGolden(container.innerHTML, `tab-${tab.slug}.html`);
    });
  }

  test('A현 개방현 마커를 누르면 음 상세 시트가 열린다', async () => {
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'A현 개방현 · A3 · 라' }));
    await screen.findByLabelText('선택한 음 상세 정보');
    await expectGolden(container.innerHTML, 'sheet-a-open.html');
  });

  test('A현 2번 손가락(B3, 앱의 추천 운지는 하프 포지션)을 누르면 음 상세 시트가 열린다', async () => {
    const { container } = render(<App />);
    // 같은 음높이의 마커(D현 쪽 B3와 A현 쪽 B3)는 둘 다 '추천 운지'인 A현 2번 손가락 라벨을 가진다. 첫 번째를 누른다.
    fireEvent.click(screen.getAllByRole('button', { name: 'A현 2번 손가락 · B3 · 시' })[0]);
    await screen.findByLabelText('선택한 음 상세 정보');
    await expectGolden(container.innerHTML, 'sheet-a-half-2.html');
  });
});

async function expectGolden(html: string, file: string) {
  await expect(html).toMatchFileSnapshot(`./__golden__/${file}`);
}
