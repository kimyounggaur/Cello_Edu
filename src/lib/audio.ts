import { freqOfMidi } from './celloData';

let audioContext: AudioContext | null = null;
let muted = false;
let volume = -12;

const linearVolume = () => Math.pow(10, volume / 20);

export function setAudioPreferences(next: { muted?: boolean; volume?: number }) {
  if (typeof next.muted === 'boolean') muted = next.muted;
  if (typeof next.volume === 'number') volume = next.volume;
  followPreferences();
}

export async function ensureStarted() {
  if (typeof window === 'undefined') return null;
  if (!audioContext) {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return null;
    try {
      audioContext = new AudioContextCtor();
    } catch {
      return null;
    }
  }
  // 처음에는 suspended, 아이폰에서 전화를 받고 나면 interrupted다. 어느 쪽이든 깨운다.
  if (audioContext.state !== 'running') {
    try {
      await audioContext.resume();
    } catch {
      return null;
    }
  }
  return audioContext;
}

export async function playFreq(frequencyHz: number, duration = 0.62) {
  if (muted) return;
  const context = await ensureStarted();
  if (!context || context.state !== 'running') return;

  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const filter = context.createBiquadFilter();
  const loudness = linearVolume();

  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(frequencyHz, now);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1200, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, loudness * 0.42), now + 0.03);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, loudness * 0.2), now + 0.18);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.04);
}

export async function playMidi(midi: number, duration = 0.62) {
  await playFreq(freqOfMidi(midi), duration);
}

// ───────────────────────── 연주(음계 · 이 음 연주 보기) ─────────────────────────

/** 연주 소리가 모두 지나는 길. 음소거와 볼륨이 울리고 있는 음에도 바로 먹힌다. */
let performanceBus: GainNode | null = null;

function followPreferences() {
  if (!performanceBus || !audioContext) return;
  performanceBus.gain.setTargetAtTime(muted ? 0 : linearVolume(), audioContext.currentTime, 0.015);
}

/** 활 소리의 울림통: [주파수, 폭, 세기(dB)] */
const BODY = [
  [220, 1.4, 3],
  [480, 1.6, 4],
  [1100, 1.2, 2],
] as const;
/** 누를 때 나는 소리와 크기가 비슷하게 들리는 값 */
const BOW_LEVEL = 0.26;

function holdOrCancel(param: AudioParam, now: number) {
  const hold = param.cancelAndHoldAtTime as ((time: number) => AudioParam) | undefined;
  if (typeof hold === 'function') hold.call(param, now);
  else param.cancelScheduledValues(now);
}

/**
 * 활로 긋는 소리: start부터 end까지 이어진다.
 * 배음이 많은 톱니파를 쓴다. 누를 때의 소리(삼각파)는 낮은 현에서 폰 스피커로 거의 들리지 않는다.
 */
function bowedTone(context: AudioContext, bus: AudioNode, frequencyHz: number, start: number, end: number) {
  const oscillator = context.createOscillator();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const nodes: AudioNode[] = [oscillator, filter, gain];
  oscillator.type = 'sawtooth';
  oscillator.frequency.value = frequencyHz;
  filter.type = 'lowpass';
  filter.frequency.value = Math.min(2600, Math.max(900, frequencyHz * 9));
  filter.Q.value = 0.5;
  let last: AudioNode = oscillator.connect(filter);
  for (const [frequency, width, decibels] of BODY) {
    const resonance = context.createBiquadFilter();
    resonance.type = 'peaking';
    resonance.frequency.value = frequency;
    resonance.Q.value = width;
    resonance.gain.value = decibels;
    nodes.push(resonance);
    last = last.connect(resonance);
  }
  last.connect(gain).connect(bus);

  let ended = false;
  let disconnected = false;
  const disconnectAll = () => {
    ended = true;
    if (disconnected) return;
    disconnected = true;
    for (const node of nodes) {
      try {
        node.disconnect();
      } catch {
        /* 이미 해제된 노드는 무시한다. */
      }
    }
  };
  const stopSafely = (when: number) => {
    try {
      oscillator.stop(when);
    } catch {
      disconnectAll();
    }
  };
  oscillator.onended = disconnectAll;

  // 활이 방향을 바꾸는 양 끝에서 소리가 짧게 줄어든다.
  const edge = Math.min(0.08, Math.max(0.005, (end - start) * 0.25));
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(BOW_LEVEL, start + edge);
  gain.gain.setValueAtTime(BOW_LEVEL, Math.max(start + edge, end - edge));
  gain.gain.linearRampToValueAtTime(0, end);
  oscillator.start(start);
  stopSafely(end + 0.02);

  /** 지금 크기에서 time까지 줄여 끝낸다. */
  const endAt = (time: number) => {
    if (ended) return;
    const now = context.currentTime;
    const fade = Math.max(time - edge, now);
    holdOrCancel(gain.gain, now);
    if (fade > now) gain.gain.setTargetAtTime(BOW_LEVEL, now, 0.01);
    gain.gain.setTargetAtTime(0, fade, edge / 3);
    stopSafely(Math.max(time, fade) + 0.05);
  };
  const cancel = () => {
    if (ended) return;
    ended = true;
    const now = context.currentTime;
    holdOrCancel(gain.gain, now);
    gain.gain.setTargetAtTime(0, now, 0.012);
    stopSafely(now + 0.08);
  };
  return { start, endAt, cancel };
}

/**
 * 소리 시계를 고르게 편 시각(초). AudioContext.currentTime은 소리 묶음 단위로 뚝뚝 끊겨 올라가서(기기에 따라 3~20ms)
 * 그대로 쓰면 손의 움직임이 떨린다. 화면 시계로 흐르게 하고, 두 시계의 차이만 천천히 따라간다.
 */
export function createSmoothClock(audioNow: () => number, wallNow: () => number) {
  let offset: number | undefined;
  return () => {
    const wall = wallNow();
    const measured = audioNow() - wall;
    if (offset === undefined || Math.abs(measured - offset) > 0.1) offset = measured;
    else offset += (measured - offset) * 0.05;
    return wall + offset;
  };
}

let smoothNow = () => 0;

/** 연주 재생기(features/performance/player.ts)가 쓰는 소리와 시계 */
export const performanceSound = {
  async start() {
    // 어떤 기기는 소리를 깨우는 약속(resume)을 끝내 주지 않는다. 그때는 소리 없이 화면 시계로 연주한다.
    const context = await Promise.race([
      ensureStarted(),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 500)),
    ]);
    if (context?.state !== 'running') return false;
    if (!performanceBus) {
      performanceBus = context.createGain();
      performanceBus.gain.value = muted ? 0 : linearVolume();
      performanceBus.connect(context.destination);
      smoothNow = createSmoothClock(
        () => context.currentTime,
        () => performance.now() / 1000,
      );
    }
    return true;
  },
  now: () => smoothNow(),
  /** 예약한 소리가 실제로 들리기까지의 시간. 무선 이어폰에서는 0.2초 안팎이 된다. */
  latency: () => audioContext?.outputLatency || audioContext?.baseLatency || 0,
  tone(frequencyHz: number, start: number, end: number) {
    if (!audioContext || !performanceBus) throw new Error('소리를 켜기 전에 음을 예약할 수 없어요');
    return bowedTone(audioContext, performanceBus, frequencyHz, start, end);
  },
};
