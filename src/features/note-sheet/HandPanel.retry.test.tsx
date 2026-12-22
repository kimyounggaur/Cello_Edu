import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { noteInfoAt } from '../../lib/celloData';
import { NoteSheet } from './NoteSheet';

// 3D 조각을 한 번 못 받았다가 연결이 돌아온 뒤 다시 눌렀을 때, 다시 받아서 열리는지 확인한다.
// React.lazy는 실패를 계속 들고 있어서, 아무 처리가 없으면 연결이 돌아와도 같은 실패만 되풀이한다
// (실제 크롬에서 연결을 끊었다가 복구하며 확인한 문제).
const viewer = vi.hoisted(() => ({ loads: 0 }));

vi.mock('../hands3d/screens3D', async () => {
  viewer.loads += 1;
  // 첫 번째 import()는 실패하고 두 번째부터 성공한다. 던진 factory는 vitest가 캐시하지 않아 다음 import에서 다시 실행된다.
  if (viewer.loads === 1) throw new Error('Failed to fetch dynamically imported module: /assets/screens3D-test.js');
  const { createElement } = await import('react');
  return { HandViewer3D: () => createElement('div', { 'data-testid': 'viewer-stub' }, '3D 장면') };
});
vi.mock('../../data/hands/assetVersion.generated', () => ({ HANDS_IMAGE_VERSION: 'tv', HANDS_MODEL_VERSION: 'tv' }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('3D 조각 받기에 한 번 실패한 뒤', () => {
  test('연결이 돌아와 다시 누르면 다시 받아서 3D가 열린다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    // React 개발 모드가 경계에서 잡은 오류를 console.error로 알린다(jsdom이 stderr에 찍는 스택도 정상).
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<NoteSheet info={noteInfoAt('A', 3)} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: /크게 보기/ }));

    fireEvent.click(screen.getByRole('button', { name: /3D로 보기/ }));
    await waitFor(() => expect(screen.getByText(/3D 보기를 불러오지 못했어요/)).toBeInTheDocument());
    expect(viewer.loads).toBe(1);

    // 연결이 돌아온 뒤 다시 누른다
    fireEvent.click(screen.getByRole('button', { name: /3D로 보기/ }));
    await waitFor(() => expect(screen.getByTestId('viewer-stub')).toBeInTheDocument());
    expect(viewer.loads).toBe(2);
    expect(screen.queryByText(/3D 보기를 불러오지 못했어요/)).not.toBeInTheDocument();
  });
});
