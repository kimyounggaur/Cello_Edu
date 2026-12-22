import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import App from '../../app/App';
import { useSettings } from '../../store/useSettings';
import type { PlannedNote } from '../performance/score';

// 3D 장면(three.js·WebGL)은 가짜로 바꾸고, 화면이 장면에 무엇을 시키는지만 본다.
const scene = vi.hoisted(() => ({
  create: vi.fn(),
  setPlan: vi.fn(),
  perform: vi.fn(),
  setCamera: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock('../hands3d/handScene', () => ({ createHandScene: scene.create }));
vi.mock('../../data/hands/assetVersion.generated', () => ({ HANDS_IMAGE_VERSION: 'tv', HANDS_MODEL_VERSION: 'tv' }));

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const player = () => screen.getByRole('group', { name: '연주' });
const steps = () => within(screen.getByLabelText('음계 단계')).getAllByRole('button');
const activeStep = () => steps().findIndex((step) => step.getAttribute('aria-current') === 'step') + 1;
/** 지판에서 크게 켜진 동그라미들의 이름 */
const litMarkers = (container: HTMLElement) =>
  [...container.querySelectorAll('g[role="button"]')]
    .filter((marker) => marker.querySelector('.note-dot')?.getAttribute('r') === '17')
    .map((marker) => marker.getAttribute('aria-label'));

/** 시간을 흘린다(화면 그리기와 소리 시계가 함께 나아간다). */
const run = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000));

const openScales = () => {
  const view = render(<App />);
  fireEvent.click(button(/^음계$/));
  return view;
};

beforeEach(() => {
  localStorage.clear();
  useSettings.setState(useSettings.getInitialState(), true);
  scene.create.mockResolvedValue(scene);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('연주', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'setTimeout',
        'setInterval',
        'clearInterval',
      ],
    });
    useSettings.setState({ bpm: 60 });
  });

  test('전체 듣기를 누르면 계이름·단계 칸·지판이 함께 따라간다', async () => {
    const { container } = openScales();
    expect(activeStep()).toBe(0);
    expect(litMarkers(container)).toEqual([]);

    fireEvent.click(button('전체 듣기'));
    await run(2.5);
    expect(player()).toHaveTextContent('미C현 · 3번 손가락(약지)내림활3 / 8');
    expect(activeStep()).toBe(3);
    expect(litMarkers(container)).toEqual(['C현 3번 손가락 · E2 · 미']);

    await run(2);
    expect(player()).toHaveTextContent('솔G현 · 개방현내림활5 / 8');
    expect(activeStep()).toBe(5);
    await run(5);
    expect(button('전체 듣기')).toBeInTheDocument();
    expect(activeStep()).toBe(8);
  });

  test('일시정지하면 멈춘 음을 읽어 주고, 이어 듣기로 거기서부터 간다', async () => {
    openScales();
    const spoken = () => within(player()).getByRole('status').textContent;
    fireEvent.click(button('전체 듣기'));
    await run(3.5);
    expect(spoken()).toBe(''); // 연주 중에는 소리를 가리지 않는다
    fireEvent.click(button('일시정지'));
    expect(spoken()).toBe('4 / 8 파, C현 · 4번 손가락(새끼), 올림활');
    await run(5);
    expect(activeStep()).toBe(4);
    fireEvent.click(button('이어 듣기'));
    await run(1);
    expect(activeStep()).toBe(5);
  });

  test('앞 음·다음 음·단계 칸은 한 음씩 켜고 멈춘다', async () => {
    openScales();
    fireEvent.click(steps()[4]);
    await run(2);
    expect(activeStep()).toBe(5);
    expect(button('이어 듣기')).toBeInTheDocument();
    fireEvent.click(button('다음 음'));
    await run(2);
    expect(activeStep()).toBe(6);
    fireEvent.click(button('앞 음'));
    await run(2);
    expect(activeStep()).toBe(5);
    fireEvent.click(button('처음으로'));
    expect(activeStep()).toBe(0);
    expect(player()).toHaveTextContent('1 / 8');
  });

  test('느리게를 켜면 실제 템포를 적고 그 빠르기로 간다', async () => {
    openScales();
    fireEvent.click(button('느리게 ½'));
    expect(screen.getByText(/템포 30 \(60의 절반\)/)).toBeInTheDocument();
    fireEvent.click(button('전체 듣기'));
    await run(3);
    expect(activeStep()).toBe(2);
  });

  test('반복을 켜면 처음으로 돌아가 계속한다', async () => {
    openScales();
    fireEvent.click(button('반복'));
    fireEvent.click(button('전체 듣기'));
    await run(9.5);
    expect(activeStep()).toBe(1);
    expect(button('일시정지')).toBeInTheDocument();
  });

  test('지판의 동그라미를 누르면 연주를 멈추고, 같은 소리의 단계 칸을 켜고, 음계가 쓰는 운지로 시트를 연다', async () => {
    const { container } = openScales();
    fireEvent.click(button('전체 듣기'));
    await run(1.5);
    fireEvent.click(button('G현 3번 손가락 · B2 · 시'));
    expect(button('이어 듣기')).toBeInTheDocument();
    expect(litMarkers(container)).toEqual(['G현 3번 손가락 · B2 · 시']);
    expect(steps().findIndex((step) => step.classList.contains('active'))).toBe(6);
    expect(screen.getByLabelText('선택한 음 상세 정보')).toHaveTextContent('G현 · 1포지션');

    fireEvent.click(button('이어 듣기'));
    await run(0.2);
    expect(litMarkers(container)).toEqual(['C현 1번 손가락 · D2 · 레']);
  });

  test('음계를 바꾸거나 매뉴얼을 열거나 앱이 뒤로 가면 멈춘다', async () => {
    openScales();
    fireEvent.click(button('전체 듣기'));
    await run(1);
    fireEvent.change(screen.getByLabelText('음계', { selector: 'select' }), { target: { value: 'Dmaj1' } });
    expect(button('전체 듣기')).toBeInTheDocument();
    expect(player()).toHaveTextContent('레D현 · 개방현');

    fireEvent.click(button('전체 듣기'));
    await run(1);
    fireEvent.click(button('매뉴얼 열기'));
    expect(button('이어 듣기')).toBeInTheDocument();

    fireEvent.click(button('이어 듣기'));
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(button('이어 듣기')).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  test('무음이면 소리 없이 움직인다는 것을 알린다', async () => {
    useSettings.setState({ muted: true });
    openScales();
    expect(screen.queryByText(/지금은 무음이에요/)).not.toBeInTheDocument();
    fireEvent.click(button('전체 듣기'));
    await run(1.5);
    expect(screen.getByText(/지금은 무음이에요/)).toBeInTheDocument();
    expect(activeStep()).toBe(2);
  });
});

describe('양손 3D', () => {
  const open3d = async () => {
    fireEvent.click(button(/양손 3D로 보기/));
    await waitFor(() => expect(button('전체')).toBeEnabled());
  };

  test('누를 때에만 만들고, 재생기의 두 손을 그대로 그린다. 음계를 바꿔도 모델을 다시 받지 않는다', async () => {
    openScales();
    expect(scene.create).not.toHaveBeenCalled();
    await open3d();
    expect(scene.create).toHaveBeenCalledTimes(1);
    expect(scene.create.mock.calls[0][0]).toMatchObject({ framing: 'play' });
    expect(button('양손')).toHaveAttribute('aria-pressed', 'true');
    // 누르기 전에는 첫 음을 준비한 자세
    expect(scene.perform.mock.lastCall?.[0]).toMatchObject({ state: { bow: { to: 'C' }, lifts: [1, 1, 1, 1] } });

    fireEvent.click(button('전체 듣기'));
    await waitFor(() => expect(scene.perform.mock.lastCall?.[0].state.sounding).toBe('C'));

    fireEvent.change(screen.getByLabelText('음계', { selector: 'select' }), { target: { value: 'Gmaj1' } });
    expect(scene.create).toHaveBeenCalledTimes(1);
    expect((scene.setPlan.mock.lastCall?.[0] as PlannedNote[]).map((note) => note.assetId)[0]).toBe('G-open-0');
    expect(scene.perform.mock.lastCall?.[0]).toMatchObject({ state: { bow: { to: 'G' }, sounding: null } });

    fireEvent.click(button('3D 접기'));
    expect(scene.dispose).toHaveBeenCalledTimes(1);
  });

  test('모델을 받지 못하면 3D를 접고 이유를 알리며, 소리와 지판은 그대로 쓸 수 있다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    scene.create.mockRejectedValueOnce(new Error('3D 모델을 받지 못했어요 (HTTP 503)'));
    openScales();
    fireEvent.click(button(/양손 3D로 보기/));
    await waitFor(() => expect(screen.getByText(/3D 모델을 불러오지 못했어요/)).toBeInTheDocument());
    fireEvent.click(button('전체 듣기'));
    await waitFor(() => expect(activeStep()).toBe(1));

    await open3d(); // 다시 누르면 다시 받는다
    expect(screen.queryByText(/3D 모델을 불러오지 못했어요/)).not.toBeInTheDocument();
  });

  test('모션 줄이기가 켜져 있으면 자세만 바꾸고, 움직임 보기를 누르면 움직인다', async () => {
    useSettings.setState({ reduceMotion: true });
    openScales();
    await open3d();
    expect(scene.perform.mock.lastCall?.[0]).toMatchObject({ smooth: false });
    fireEvent.click(button('움직임 보기'));
    expect(scene.perform.mock.lastCall?.[0]).toMatchObject({ smooth: true });
  });
});
