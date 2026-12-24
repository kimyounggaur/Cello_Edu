import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { useSettings } from '../store/useSettings';
import App from './App';

beforeEach(() => {
  localStorage.clear();
  useSettings.setState(useSettings.getInitialState(), true);
});
afterEach(cleanup);

describe('mobile app shell', () => {
  test('renders the core mobile navigation and first-tap prompt', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /지판온/ })).toBeInTheDocument();
    expect(screen.getByText(/먼저 A현 개방현/)).toBeInTheDocument();
    for (const tab of ['지판', '찾기', '연습', '음계', '더보기']) {
      expect(screen.getByRole('button', { name: new RegExp(tab) })).toBeInTheDocument();
    }
  });

  test('테마 버튼의 라벨과 아이콘이 현재 테마에 맞춰 바뀐다', () => {
    render(<App />);
    const toLight = screen.getByRole('button', { name: '밝은 테마로 전환' });
    expect(toLight.querySelector('.lucide-moon')).not.toBeNull();

    fireEvent.click(toLight);
    const toDark = screen.getByRole('button', { name: '어두운 테마로 전환' });
    expect(toDark.querySelector('.lucide-sun')).not.toBeNull();
  });

  test('찾기 탭의 12음 버튼은 group으로 묶이고 선택한 음만 aria-pressed=true가 된다', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /^찾기$/ }));
    const group = screen.getByRole('group', { name: '찾을 음 선택' });
    const cButton = group.querySelector('button')!;
    expect(cButton).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(cButton);
    expect(cButton).toHaveAttribute('aria-pressed', 'true');
  });

  test('지판 마커에서 스페이스 키는 기본 스크롤을 막고, AudioContext가 없어도 시트가 열린다', () => {
    const Awake = window.AudioContext;
    window.AudioContext = undefined as unknown as typeof AudioContext;
    try {
      render(<App />);
      const marker = screen.getByRole('button', { name: 'A현 개방현 · A3 · 라' });
      const space = createEvent.keyDown(marker, { key: ' ' });
      fireEvent(marker, space);
      expect(space.defaultPrevented).toBe(true);
      expect(screen.getByLabelText('선택한 음 상세 정보')).toBeInTheDocument();
    } finally {
      window.AudioContext = Awake;
    }
  });
});
