import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { noteInfoAt, placementToNoteInfo } from '../../lib/celloData';
import { readNote } from '../../lib/pieces';
import type { PlannedNote } from '../performance/score';
import { NoteSheet } from './NoteSheet';

// 3D 장면(three.js·WebGL)은 가짜로 바꾸고, 화면이 장면을 언제 만들고 무엇을 시키는지만 본다.
const scene = vi.hoisted(() => ({
  create: vi.fn(),
  setPlan: vi.fn(),
  perform: vi.fn(),
  setCamera: vi.fn(),
  setSoundingHighlight: vi.fn(),
  setRightHandVisible: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock('../hands3d/handScene', () => ({ createHandScene: scene.create }));
vi.mock('../../data/hands/assetVersion.generated', () => ({ HANDS_IMAGE_VERSION: 'tv', HANDS_MODEL_VERSION: 'tv' }));

/** C4: 추천 운지는 A현 하프 포지션 3번이고, 같은 소리의 다른 운지가 세 가지 있다. */
const open3d = () => {
  render(<NoteSheet info={noteInfoAt('A', 3)} onClose={() => undefined} />);
  fireEvent.click(screen.getByRole('button', { name: /크게 보기/ }));
  fireEvent.click(screen.getByRole('button', { name: /3D로 보기/ }));
};
const chip = (name: string | RegExp) => screen.getByRole('button', { name });
const ready = () => waitFor(() => expect(chip('전체')).toBeEnabled());
const shownIds = () => scene.setPlan.mock.calls.map(([plan]) => (plan as PlannedNote[]).map((note) => note.assetId));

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
      plan: [{ assetId: 'A-half-3' }],
      framing: 'still',
    });

    fireEvent.click(chip('전체'));
    fireEvent.click(screen.getByRole('checkbox', { name: '오른손·활' }));
    expect(scene.setCamera).toHaveBeenLastCalledWith('overview');
    expect(scene.setRightHandVisible).toHaveBeenLastCalledWith(false);
    vi.clearAllMocks();
    fireEvent.click(chip('D현 4포지션 4번'));

    expect(shownIds()).toEqual([['D-p4-4']]);
    for (const untouched of ['create', 'dispose', 'setCamera', 'setRightHandVisible', 'perform'] as const) {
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
    expect(scene.setPlan).not.toHaveBeenCalled();

    finish(scene);
    await ready();
    expect(scene.create).toHaveBeenCalledTimes(1);
    expect(shownIds()).toEqual([['A-p1-2']]);
  });
});

test('벌린 손은 그림이 없어, 작은 시트에서 바로 3D로 펼친다', async () => {
  render(<NoteSheet info={placementToNoteInfo(readNote('C2f'))} onClose={() => undefined} />);
  expect(screen.getByText('벌린 손은 3D로만 볼 수 있어요.')).toBeInTheDocument();
  expect(scene.create).not.toHaveBeenCalled();
  fireEvent.click(chip('3D로 보기 · 약 2MB'));
  await ready();
  expect(scene.create.mock.calls[0][0]).toMatchObject({ plan: [{ assetId: 'C-p1f-2', grip: 'C-p1f' }] });
  expect(
    screen.getByRole('img', { name: /^C현 1포지션 앞벌림 2번 손가락\(중지\) 자리의 3D 모델/ }),
  ).toBeInTheDocument();
  expect(screen.queryByText('추천')).not.toBeInTheDocument();

  // 같은 소리를 내는 닫힌 손의 운지로 바꾸면 그림으로도 볼 수 있다.
  fireEvent.click(chip('C현 1포지션 3번'));
  fireEvent.click(chip('그림으로 보기'));
  expect(screen.getByRole('img', { name: 'C현 1포지션 3번 손가락(약지) 자리의 왼손 모양' })).toBeInTheDocument();
  fireEvent.click(chip('C현 1포지션 앞벌림 2번'));
  expect(screen.getByText('벌린 손은 3D로만 볼 수 있어요.')).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: '그림 종류' })).not.toBeInTheDocument();
});

test('3D를 쓸 수 없는 기기에서는 그 운지에 맞는 말로 알려 준다: 벌린 손은 그림으로 보여 준다고 하지 않는다', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  scene.create.mockRejectedValue(new Error('WebGL을 쓸 수 없음'));
  open3d();
  expect(await screen.findByText(/3D 보기를 쓸 수 없어요\. 그림으로 보여 드릴게요\./)).toBeInTheDocument();
  cleanup();

  render(<NoteSheet info={placementToNoteInfo(readNote('C2f'))} onClose={() => undefined} />);
  fireEvent.click(chip('3D로 보기 · 약 2MB'));
  expect(await screen.findByText(/3D 보기를 쓸 수 없어요\. 누르는 손가락을 글로 확인해 주세요\./)).toBeInTheDocument();
  expect(screen.getByText('1번 검지·2번 중지')).toBeInTheDocument();
});

test('보던 중에 3D가 끊기면 지금 고른 운지에 맞는 말로 알려 준다', async () => {
  render(<NoteSheet info={placementToNoteInfo(readNote('C2f'))} onClose={() => undefined} />);
  fireEvent.click(chip('3D로 보기 · 약 2MB'));
  await ready();
  fireEvent.click(chip('C현 1포지션 3번'));
  expect(scene.create).toHaveBeenCalledTimes(1);
  act(() => scene.create.mock.calls[0][0].onContextLost());
  expect(screen.getByText(/그림으로 보여 드릴게요\./)).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'C현 1포지션 3번 손가락(약지) 자리의 왼손 모양' })).toBeInTheDocument();
});

test('같은 보는 위치를 다시 누르면 처음 각도로 돌아간다', async () => {
  open3d();
  await ready();
  fireEvent.click(chip('왼손'));
  expect(scene.setCamera.mock.calls).toEqual([['left']]);
});

describe('이 음 연주 보기', () => {
  test('누르면 양손이 보이는 위치로 바뀌고 두 손이 움직인다. 다시 누르면 멈춘다', async () => {
    open3d();
    await ready();
    expect(scene.perform).not.toHaveBeenCalled(); // 누르기 전에는 정지 자세 그대로

    fireEvent.click(chip('이 음 연주 보기'));
    expect(scene.setCamera).toHaveBeenLastCalledWith('both');
    expect(chip('양손')).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(scene.perform.mock.calls.length).toBeGreaterThan(3));
    expect(scene.perform.mock.lastCall?.[0]).toMatchObject({ state: { bow: { to: 'A' } }, smooth: true });

    fireEvent.click(chip('멈추기'));
    expect(chip('이어 보기')).toBeInTheDocument();
  });

  test('전체로 보던 중이면 보는 위치를 바꾸지 않는다', async () => {
    open3d();
    await ready();
    fireEvent.click(chip('전체'));
    scene.setCamera.mockClear();
    fireEvent.click(chip('이 음 연주 보기'));
    expect(scene.setCamera).not.toHaveBeenCalled();
  });

  test('연주하다가 다른 운지를 고르면 멈추고 그 운지의 정지 자세가 된다', async () => {
    open3d();
    await ready();
    fireEvent.click(chip('이 음 연주 보기'));
    await waitFor(() => expect(scene.perform).toHaveBeenCalled());
    fireEvent.click(chip('A현 1포지션 2번'));
    scene.perform.mockClear();
    expect(chip('이 음 연주 보기')).toBeInTheDocument();
    expect(shownIds()).toEqual([['A-p1-2']]);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(scene.perform).not.toHaveBeenCalled();
  });
});

test('그림으로 돌아가면 3D 장면을 치운다', async () => {
  open3d();
  await ready();
  fireEvent.click(chip('그림으로 보기'));
  expect(scene.dispose).toHaveBeenCalledTimes(1);
});
