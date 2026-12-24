import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { noteInfoAt } from '../../lib/celloData';
import { NoteSheet } from './NoteSheet';

// 3D 보기 조각(three.js가 든 지연 로딩 파일)을 받지 못하는 상황 — 한 번도 3D를 안 연 채 오프라인이 된 경우 등.
vi.mock('../hands3d/screens3D', () => ({
  // import()는 성공하지만 꺼내 쓰는 순간 던진다 — React.lazy가 받는 실패와 같은 모양이다.
  get HandViewer3D(): never {
    throw new Error('Failed to fetch dynamically imported module: /assets/screens3D-test.js');
  },
}));
vi.mock('../../data/hands/assetVersion.generated', () => ({ HANDS_IMAGE_VERSION: 'tv', HANDS_MODEL_VERSION: 'tv' }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('3D 보기 조각을 받지 못했을 때', () => {
  test('화면이 무너지지 않고 안내 문구와 함께 그림 보기로 돌아온다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    // React 개발 모드는 경계에서 잡은 오류를 console.error로 알리고, jsdom도 같은 오류를 stderr에 한 번 더 찍는다(테스트 출력에 보이는 스택은 정상).
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<NoteSheet info={noteInfoAt('A', 3)} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: /크게 보기/ }));
    fireEvent.click(screen.getByRole('button', { name: /3D로 보기/ }));

    await waitFor(() => expect(screen.getByText(/3D 보기를 불러오지 못했어요/)).toBeInTheDocument());
    // 그림으로 물러났고, 시트의 다른 기능은 그대로다
    expect(screen.getByRole('img', { name: /모양/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /3D로 보기/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /소리 듣기/ })).toBeEnabled();
    expect(warn).toHaveBeenCalled();
  });
});
