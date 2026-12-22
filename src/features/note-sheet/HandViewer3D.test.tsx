import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { noteInfoAt } from '../../lib/celloData';
import { NoteSheet } from './NoteSheet';

// 3D 장면(three.js·WebGL)은 가짜로 바꾸고, 화면이 장면을 언제 만들고 무엇을 시키는지만 본다.
const scene = vi.hoisted(() => ({
  create: vi.fn(),
  setPose: vi.fn(),
  setCamera: vi.fn(),
  setSoundingHighlight: vi.fn(),
  setRightHandVisible: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock('./handScene', () => ({
  HAND_CAMERAS: { left: { label: '왼손' }, right: { label: '오른손' }, overview: { label: '전체' } },
  createHandScene: scene.create,
}));
vi.mock('../../data/hands/assetVersion.generated', () => ({ HANDS_IMAGE_VERSION: 'tv', HANDS_MODEL_VERSION: 'tv' }));

/** C4: 추천 운지는 A현 하프 포지션 3번이고, 같은 소리의 다른 운지가 세 가지 있다. */
const open3d = () => {
  render(<NoteSheet info={noteInfoAt('A', 3)} onClose={() => undefined} />);
  fireEvent.click(screen.getByRole('button', { name: /크게 보기/ }));
  fireEvent.click(screen.getByRole('button', { name: /3D로 보기/ }));
};
const chip = (name: string | RegExp) => screen.getByRole('button', { name });
const ready = () => waitFor(() => expect(chip('전체')).toBeEnabled());

beforeEach(() => {
  scene.create.mockResolvedValue(scene);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('3D로 보다가 다른 운지를 고르면', () => {
  test('모델을 다시 받지 않고 손만 그 운지로 바뀌며, 보는 위치와 스위치는 그대로다', async () => {
    open3d();
    await ready();
    expect(scene.create).toHaveBeenCalledTimes(1);
    expect(scene.create.mock.calls[0][0]).toMatchObject({
      modelUrl: '/models/hands/cello-hands.glb?v=tv',
      assetId: 'A-half-3',
    });

    fireEvent.click(chip('전체'));
    fireEvent.click(screen.getByRole('checkbox', { name: '오른손·활' }));
    vi.clearAllMocks();
    fireEvent.click(chip('D현 4포지션 4번'));

    expect(scene.setPose.mock.calls).toEqual([['D-p4-4']]);
    for (const untouched of ['create', 'dispose', 'setCamera', 'setRightHandVisible'] as const) {
      expect(scene[untouched], untouched).not.toHaveBeenCalled();
    }
    expect(chip('전체')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('checkbox', { name: '오른손·활' })).not.toBeChecked();
    expect(screen.getByRole('img', { name: /^D현 4포지션 4번 손가락\(새끼\) 자리의 3D 모델/ })).toBeInTheDocument();
  });

  test('모델을 받는 동안 고른 운지도 다 받은 뒤에 반영된다', async () => {
    let finish: (value: typeof scene) => void = () => undefined;
    scene.create.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    open3d();
    await waitFor(() => expect(scene.create).toHaveBeenCalledTimes(1));
    fireEvent.click(chip('A현 1포지션 2번'));
    expect(scene.setPose).not.toHaveBeenCalled();

    finish(scene);
    await ready();
    expect(scene.create).toHaveBeenCalledTimes(1);
    expect(scene.setPose).toHaveBeenLastCalledWith('A-p1-2');
  });
});

test('그림으로 돌아가면 3D 장면을 치운다', async () => {
  open3d();
  await ready();
  fireEvent.click(chip('그림으로 보기'));
  expect(scene.dispose).toHaveBeenCalledTimes(1);
});
