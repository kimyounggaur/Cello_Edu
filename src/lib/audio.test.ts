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

  test('AudioContext가 없거나 resume이 거부되면 playMidi가 실패하지 않고 start는 false를 돌려준다', async () => {
    const Awake = window.AudioContext;
    const prevWebkit = window.webkitAudioContext;
    window.AudioContext = undefined as unknown as typeof AudioContext;
    window.webkitAudioContext = undefined;
    try {
      const { performanceSound, playMidi } = await load();
      await expect(playMidi(57)).resolves.toBeUndefined();
      expect(await performanceSound.start()).toBe(false);
    } finally {
      window.AudioContext = Awake;
      window.webkitAudioContext = prevWebkit;
    }

    class Rejected {
      state = 'suspended';
      resume = () => Promise.reject(new Error('blocked'));
    }
    window.AudioContext = Rejected as unknown as typeof AudioContext;
    try {
      const { performanceSound, playMidi } = await load();
      await expect(playMidi(57)).resolves.toBeUndefined();
      expect(await performanceSound.start()).toBe(false);
    } finally {
      window.AudioContext = Awake;
    }
  });

  test('bowedTone은 onended에서 모든 노드를 끊고, 종료 뒤에는 endAt·cancel을 무시한다', async () => {
    const Awake = window.AudioContext;
    const createdNodes: Array<{ disconnect: ReturnType<typeof vi.fn> }> = [];
    const oscillators: Array<{ stop: ReturnType<typeof vi.fn>; onended: (() => void) | null }> = [];
    const gains: Array<{ gain: { setTargetAtTime: ReturnType<typeof vi.fn> } }> = [];

    class TrackingContext extends Awake {
      override createOscillator() {
        const osc = super.createOscillator();
        vi.spyOn(osc, 'stop');
        const disconnect = vi.spyOn(osc, 'disconnect');
        oscillators.push(osc as unknown as { stop: ReturnType<typeof vi.fn>; onended: (() => void) | null });
        createdNodes.push({ disconnect });
        return osc;
      }
      override createBiquadFilter() {
        const filter = super.createBiquadFilter();
        createdNodes.push({ disconnect: vi.spyOn(filter, 'disconnect') });
        return filter;
      }
      override createGain() {
        const gain = super.createGain();
        const setTargetAtTime = vi.spyOn(gain.gain, 'setTargetAtTime');
        const disconnect = vi.spyOn(gain, 'disconnect');
        gains.push({ gain: { setTargetAtTime } });
        createdNodes.push({ disconnect });
        return gain;
      }
    }

    window.AudioContext = TrackingContext as unknown as typeof AudioContext;
    try {
      const { performanceSound } = await load();
      expect(await performanceSound.start()).toBe(true);
      const busGain = gains[0];
      const toneNodes = createdNodes.slice(1);
      const tone = performanceSound.tone(220, 0, 1);
      const osc = oscillators[0];
      const toneGain = gains[1].gain.setTargetAtTime;

      expect(typeof osc.onended).toBe('function');
      osc.onended?.();

      // 버스 게인을 제외한 음 노드(oscillator + lowpass + 3 peaking + gain = 6개)가 모두 disconnect된다.
      expect(toneNodes.length).toBe(0); // start 시점에는 버스 게인만 생성됨
      expect(createdNodes.slice(1)).toHaveLength(6);
      for (const node of createdNodes.slice(1)) {
        expect(node.disconnect).toHaveBeenCalledTimes(1);
      }

      osc.stop.mockClear();
      toneGain.mockClear();
      busGain.gain.setTargetAtTime.mockClear();
      tone.endAt(0.5);
      tone.cancel();
      expect(osc.stop).not.toHaveBeenCalled();
      expect(toneGain).not.toHaveBeenCalled();
    } finally {
      window.AudioContext = Awake;
    }
  });

  test('endAt(time)에서 페이드 시각이 현재 시각 이하이면 BOW_LEVEL을 중복 예약하지 않는다', async () => {
    const Awake = window.AudioContext;
    const setTargetCalls: Array<[number, number, number]> = [];
    class SpyGainContext extends Awake {
      override createGain() {
        const gain = super.createGain();
        const original = gain.gain.setTargetAtTime.bind(gain.gain);
        gain.gain.setTargetAtTime = (target: number, startTime: number, timeConstant: number) => {
          setTargetCalls.push([target, startTime, timeConstant]);
          return original(target, startTime, timeConstant);
        };
        return gain;
      }
    }

    window.AudioContext = SpyGainContext as unknown as typeof AudioContext;
    try {
      const { performanceSound } = await load();
      expect(await performanceSound.start()).toBe(true);
      const tone = performanceSound.tone(220, 0, 1);
      setTargetCalls.length = 0;
      tone.endAt(0.01); // now=0, edge=0.08 -> fade = max(0.01 - 0.08, 0) = 0 === now
      expect(setTargetCalls).toHaveLength(1);
      expect(setTargetCalls[0][0]).toBe(0);
      expect(setTargetCalls[0][1]).toBe(0);
    } finally {
      window.AudioContext = Awake;
    }
  });
});
