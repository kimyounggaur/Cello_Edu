import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

/** 모듈이 소리 장치(AudioContext)를 하나만 만들어 계속 쓰므로, 테스트마다 새로 불러온다. */
const load = async () => {
  vi.resetModules();
  return import('./audio');
};

describe('고르게 편 소리 시계', () => {
  test('뚝뚝 끊겨 올라가는 소리 시계를 화면 시계의 고른 흐름으로 바꾸고, 오래 재도 어긋나지 않는다', async () => {
    const { createSmoothClock } = await load();
    const [step, drift] = [0.02, 1.0005]; // 20ms씩 올라가고, 화면 시계보다 0.05% 빠른 소리 장치
    let wall = 0;
    const exact = () => 5 + wall * drift;
    const now = createSmoothClock(
      () => Math.floor(exact() / step) * step,
      () => wall,
    );
    let previous = now();
    for (let frame = 0; frame < 60 * 60; frame += 1) {
      wall += 1 / 60;
      const time = now();
      expect(time - previous).toBeGreaterThan(0.013);
      expect(time - previous).toBeLessThan(0.02);
      expect(Math.abs(time - exact())).toBeLessThan(step);
      previous = time;
    }
  });

  test('소리가 멈췄다 돌아오면 바로 따라간다', async () => {
    const { createSmoothClock } = await load();
    let [audio, wall] = [1, 1];
    const now = createSmoothClock(
      () => audio,
      () => wall,
    );
    now();
    wall += 3; // 앱이 뒤로 가 있는 동안 소리 장치는 멈춰 있었다
    audio += 0.01;
    expect(now()).toBeCloseTo(audio);
  });
});

describe('연주 소리', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] }));
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('소리 장치가 깨어나면 음을 예약할 수 있고, 연주 중에 음소거하면 바로 조용해진다', async () => {
    const { performanceSound, setAudioPreferences } = await load();
    const param = vi.spyOn(Object.getPrototypeOf(new window.AudioContext().createGain().gain), 'setTargetAtTime');
    expect(await performanceSound.start()).toBe(true);
    const tone = performanceSound.tone(65.4, 1, 1.5);
    expect(tone.start).toBe(1);

    setAudioPreferences({ muted: true });
    expect(param).toHaveBeenLastCalledWith(0, expect.any(Number), expect.any(Number));
    setAudioPreferences({ muted: false, volume: 0 });
    expect(param).toHaveBeenLastCalledWith(1, expect.any(Number), expect.any(Number));
  });

  test('소리 장치가 끝내 깨어나지 않으면 잠깐 기다린 뒤 소리 없이 시작하라고 알린다', async () => {
    const { performanceSound } = await load();
    const Awake = window.AudioContext;
    class Asleep {
      state = 'suspended';
      resume = () => new Promise(() => undefined);
    }
    window.AudioContext = Asleep as unknown as typeof AudioContext;
    try {
      const started = performanceSound.start();
      await vi.advanceTimersByTimeAsync(600);
      expect(await started).toBe(false);
    } finally {
      window.AudioContext = Awake;
    }
  });
});
