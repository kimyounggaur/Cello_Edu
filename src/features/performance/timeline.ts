/**
 * 시각 → 두 손의 상태. 화면·소리·3D와 무관한 순수 계산이다.
 *
 * 규칙(강사 연주로 고칠 때는 MOTION의 숫자를 바꾼다)
 *  - 왼손이 활보다 조금 먼저다. 새로 누를 손가락은 소리가 나기 직전에 닿고, 뗄 손가락은 그 음이 끝날 때까지 누르고 있다.
 *  - 한 현 안에서는 손 틀이 움직이지 않는다. 현이 바뀔 때만 손 전체가 옆으로 옮겨 간다.
 *  - 활은 한 음에 한 번 긋고, 소리가 바뀌는 순간에 방향이 바뀐다.
 *  - 현을 바꿀 때는 오른팔이 소리보다 먼저 기울기 시작해서, 소리가 바뀌는 순간 활이 두 현에 함께 닿는다.
 *  - 활이 방향을 바꿀 때는 팔이 손보다 조금 먼저 돌아서고, 손목이 그 차이를 받아 준다.
 */
import type { StringId } from '../../lib/celloData';
import type { PlannedNote } from './score';

/** 시간은 모두 초. 템포가 바뀌어도 손가락이 내려오는 빠르기는 같다. */
export const MOTION = {
  /** 손가락이 현까지 내려오는 시간 */
  drop: 0.2,
  /** 소리보다 먼저 닿는 시간 */
  early: 0.04,
  /** 함께 내려오는 손가락들의 간격(낮은 번호가 먼저 닿는다) */
  stagger: 0.02,
  /** 손가락을 떼는 시간 */
  raise: 0.15,
  /** 손 틀을 옆 현으로 옮기는 시간 */
  travel: 0.28,
  /** 활을 옆 현으로 기울이는 시간: 두 음 가운데 짧은 쪽 길이의 share배, 길어도 most초. 가운데가 소리가 바뀌는 순간이다. */
  tilt: { share: 0.7, most: 0.9 },
  /** 활을 떨어진 현으로 들어서 옮기는 시간 */
  leap: 0.24,
  /** 팔이 활보다 먼저 가는 시간 */
  ahead: 0.07,
  /** 활 빠르기: 1초에 활털 길이의 몇 배를 긋는지 */
  bowSpeed: 0.68,
  /** 한 음에 쓰는 활의 길이(활털 길이 = 1) */
  minStroke: 0.24,
  maxStroke: 0.76,
  /** 활이 속도를 올리고 내리는 구간(음 길이 = 1) */
  ramp: 0.12,
  /** 누른 손가락 옆의 뜬 손가락이 딸려 내려오는 정도 */
  drag: 0.2,
  /** 음을 새로 켤 때 두 손이 그 자리로 가는 시간: 제자리에서 바로 · 옆 현으로 · 활을 들어 멀리 */
  reach: { near: 0.4, beside: 0.65, far: 0.95 },
} as const;

/** 연주 순서에 놓인 음 하나. 시각의 단위는 박이다. */
export interface Cue {
  note: PlannedNote;
  start: number;
  end: number;
}

export type Lifts = [number, number, number, number];

/**
 * 활: from 현에서 to 현으로 tilt(0~1)만큼 기운 상태. 0.5에서 두 현에 함께 닿는다.
 * place는 활털의 어디가 현에 닿는지(0 = 프로그 쪽 끝, 1 = 활끝 쪽 끝), hop은 현에서 떠오른 정도(0~1).
 */
export interface BowState {
  from: StringId;
  to: StringId;
  tilt: number;
  place: number;
  hop: number;
}

export interface HandsState {
  /** 왼손 손 틀: from에서 to로 travel(0~1)만큼 옮겨 간 자리 */
  grip: { from: string; to: string; travel: number };
  /** 손가락 1~4번이 들린 정도. 0 = 현을 누름, 1 = 제자리 위에 떠 있음 */
  lifts: Lifts;
  bow: BowState;
  /** 조금 뒤(MOTION.ahead)의 활. 오른팔과 손목은 이것을 따라가서 손보다 먼저 돌아선다. */
  arm: BowState;
  /** 지금 울리는 현. 켜고 나서 멈춰 있으면 마지막으로 켠 현이다(어느 현의 음인지 알아볼 수 있게). */
  sounding: StringId | null;
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** 느리게 – 빠르게 – 느리게. 손 전체나 활이 자리를 옮길 때 쓴다. */
export const glide = (x: number) => {
  const t = clamp01(x);
  return clamp01(t * t * t * (10 - 15 * t + 6 * t * t));
};
/** 손가락이 내려올 때: 점점 빨라져 현에 톡 닿는다. */
const fall = (x: number) => clamp01(x) ** 2.4;
/** 손가락을 뗄 때: 빠르게 떨어져 위에서 멈춘다. */
const rise = (x: number) => 1 - (1 - clamp01(x)) ** 2.4;

/** 활: 음 길이 동안 거의 같은 빠르기로 가고 양 끝에서만 줄어든다. */
export function bowing(x: number, ramp: number = MOTION.ramp) {
  const t = clamp01(x);
  const k = 1 / (2 * ramp * (1 - ramp));
  if (t < ramp) return k * t * t;
  if (t > 1 - ramp) return 1 - k * (1 - t) * (1 - t);
  return (t - ramp / 2) / (1 - ramp);
}

/** 한 음에서 활털의 어디부터 어디까지 쓰는지. 활 한가운데를 중심으로 긋는다. */
export function strokeOf(note: PlannedNote, seconds: number) {
  const half = Math.min(MOTION.maxStroke, Math.max(MOTION.minStroke, MOTION.bowSpeed * seconds)) / 2;
  return note.bow === 'down' ? { from: 0.5 - half, to: 0.5 + half } : { from: 0.5 + half, to: 0.5 - half };
}

const ORDER: StringId[] = ['C', 'G', 'D', 'A'];
/** 두 현이 몇 줄 떨어져 있는지 */
export const stringsApart = (a: StringId, b: StringId) => Math.abs(ORDER.indexOf(a) - ORDER.indexOf(b));

/**
 * 멈춰 있던 두 손이 음 하나를 새로 켜러 갈 때, 소리가 나기 전에 드는 시간(초).
 * @param now 지금 활의 상태
 * @param seconds 켤 음의 길이
 */
export function reachSeconds(now: BowState, note: PlannedNote, seconds: number) {
  const { near, beside, far } = MOTION.reach;
  const apart = stringsApart(now.to, note.info.string.id);
  if (apart > 1 || Math.abs(now.place - strokeOf(note, seconds).from) > 0.12) return far;
  return apart > 0 ? beside : near;
}

/** 초로 바꾼 순서. 아래 계산은 모두 이것을 쓴다. */
interface Beat {
  note: PlannedNote;
  start: number;
  end: number;
}

/** 시각 t까지 시작한 마지막 음의 번호. 아직 시작 전이면 0. */
function indexAt(beats: Beat[], t: number) {
  let index = 0;
  while (index + 1 < beats.length && beats[index + 1].start <= t) index += 1;
  return index;
}

const presses = (beat: Beat | undefined, finger: number) => beat !== undefined && finger <= beat.note.info.finger;
const ease = (from: number, to: number, t: number) => (to > from ? (t - from) / (to - from) : t >= to ? 1 : 0);

/** 손 틀을 옮기는 동안. 누를 손가락이 있으면 그 손가락이 내려오기 전에 도착한다. */
function travelWindow(previous: Beat, next: Beat): [number, number] {
  if (next.note.info.finger === 0) return [previous.end, previous.end + MOTION.travel];
  const arrive = next.start - MOTION.early - MOTION.drop / 2;
  return [arrive - MOTION.travel, arrive];
}

function gripAt(beats: Beat[], t: number, reduce: boolean): HandsState['grip'] {
  let grip = { from: beats[0].note.grip, to: beats[0].note.grip, travel: 1 };
  for (let i = 1; i < beats.length; i += 1) {
    const [previous, next] = [beats[i - 1], beats[i]];
    if (previous.note.grip === next.note.grip) continue;
    const [from, to] = travelWindow(previous, next);
    const x = reduce ? Number(t >= next.start) : glide(ease(from, to, t));
    if (x > 0) grip = { from: previous.note.grip, to: next.note.grip, travel: x };
  }
  return grip;
}

/** 손가락 하나가 들린 정도. 이어진 음들에서 계속 누르고 있으면 그동안은 한 번 누른 것이다. */
function liftAt(finger: number, beats: Beat[], t: number): number {
  let lift = 1;
  for (let i = 0; i < beats.length; i += 1) {
    const first = beats[i];
    if (!presses(first, finger)) continue;
    while (presses(beats[i + 1], finger) && beats[i + 1].note.grip === first.note.grip) i += 1;
    const [last, next] = [beats[i], beats[i + 1]];

    const landed = first.start - MOTION.early - MOTION.stagger * (first.note.info.finger - finger);
    let up = 1 - fall(ease(landed - MOTION.drop, landed, t));
    if (next) {
      // 다음 음을 다른 틀에서 누르려고 손이 먼저 떠나야 하면, 그때는 음이 끝나기 전에 뗀다.
      const moves = next.note.grip !== last.note.grip && next.note.info.finger > 0;
      const leaves = moves ? Math.min(last.end, travelWindow(last, next)[0]) : last.end;
      up = Math.max(up, rise(ease(leaves, leaves + MOTION.raise, t)));
    }
    lift = Math.min(lift, up);
  }
  return lift;
}

function liftsAt(beats: Beat[], t: number, reduce: boolean): Lifts {
  if (reduce) {
    const now = beats[indexAt(beats, t)];
    return [1, 2, 3, 4].map((finger) => Number(!presses(now, finger))) as Lifts;
  }
  const lifts = [1, 2, 3, 4].map((finger) => liftAt(finger, beats, t));
  return lifts.map((lift, i) => (i === 0 ? lift : Math.min(lift, 1 - MOTION.drag * (1 - lifts[i - 1])))) as Lifts;
}

/** 두 음 사이에서 활이 다른 현으로 넘어가는 동안. 음과 음 사이가 비었으면 그 사이에, 이어졌으면 소리가 바뀌는 순간을 가운데에 두고 옮긴다. */
function tiltWindow(previous: Beat, next: Beat): [number, number] {
  if (next.start - previous.end > 1e-6) return [previous.end, next.start];
  const { share, most } = MOTION.tilt;
  const shorter = Math.min(previous.end - previous.start, next.end - next.start);
  const neighbours = stringsApart(previous.note.info.string.id, next.note.info.string.id) === 1;
  const half = (neighbours ? Math.min(most, share * shorter) : MOTION.leap) / 2;
  return [next.start - half, next.start + half];
}

function bowAt(beats: Beat[], t: number, reduce: boolean): BowState {
  const index = indexAt(beats, t);
  const [beat, next] = [beats[index], beats[index + 1]];
  const string = beat.note.info.string.id;
  if (reduce) return { from: string, to: string, tilt: 1, place: 0.5, hop: 0 };

  const stroke = strokeOf(beat.note, beat.end - beat.start);
  let place = stroke.from + (stroke.to - stroke.from) * bowing(ease(beat.start, beat.end, t));
  let hop = 0;
  if (next && t > beat.end) {
    // 음과 음 사이가 비었을 때: 다음 음을 시작할 자리로 간다. 멀면 현에서 살짝 떼어 옮긴다.
    const x = ease(beat.end, next.start, t);
    const goal = strokeOf(next.note, next.end - next.start).from;
    if (Math.abs(goal - place) > 0.02) hop = Math.sin(Math.PI * clamp01(x)) ** 2;
    place += (goal - place) * glide(x);
  }

  for (const [previous, following] of [
    [beats[index - 1], beat],
    [beat, next],
  ]) {
    if (!previous || !following || previous.note.info.string.id === following.note.info.string.id) continue;
    const [from, to] = tiltWindow(previous, following);
    if (t <= from || t >= to) continue;
    return {
      from: previous.note.info.string.id,
      to: following.note.info.string.id,
      tilt: glide(ease(from, to, t)),
      place,
      hop,
    };
  }
  return { from: string, to: string, tilt: 1, place, hop };
}

/**
 * 그 순간의 두 손.
 * @param cues 지금 박 앞뒤의 음들(시간순, 적어도 하나). 첫 음 전에는 그 음을 준비하는 모습이다.
 * @param secondsPerBeat 화면에 적힌 템포로 센 한 박(느리게 보기의 배율은 넣지 않는다)
 * @param reduce 모션 줄이기: 중간 동작 없이 음마다 자세만 바뀐다
 */
export function handsAt(cues: readonly Cue[], beat: number, secondsPerBeat: number, reduce = false): HandsState {
  const beats = cues.map(({ note, start, end }) => ({
    note,
    start: start * secondsPerBeat,
    end: end * secondsPerBeat,
  }));
  const t = beat * secondsPerBeat;
  const last = cues[cues.length - 1];
  const now = beat >= last.end ? last : cues.find((cue) => cue.start <= beat && beat < cue.end);
  return {
    grip: gripAt(beats, t, reduce),
    lifts: liftsAt(beats, t, reduce),
    bow: bowAt(beats, t, reduce),
    arm: bowAt(beats, t + (reduce ? 0 : MOTION.ahead), reduce),
    sounding: now ? now.note.info.string.id : null,
  };
}
