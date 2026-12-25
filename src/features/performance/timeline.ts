/**
 * 시각 → 두 손의 상태. 화면·소리·3D와 무관한 순수 계산이다.
 *
 * 규칙(강사 연주로 고칠 때는 MOTION의 숫자를 바꾼다)
 *  - 왼손이 활보다 조금 먼저다. 새로 누를 손가락은 소리가 나기 직전에 닿고, 뗄 손가락은 그 음이 끝날 때까지 누르고 있다.
 *  - 한 손 틀 안에서는 손바닥이 움직이지 않고 손가락만 오르내린다.
 *  - 손을 벌리거나 오므릴 때, 자리가 그대로인 손가락은 떼지 않는다. 그 손가락이 소리를 내는 동안에 손이 움직인다.
 *  - 포지션을 옮길 때는 누르던 손가락들이 힘만 빼고 현을 스치며 손과 함께 간다.
 *  - 소리 내던 손가락이 먼저 떠나야 하면 소리와 활도 그때 멈추고, 다음 음에서 다시 시작한다.
 *  - 활은 한 음에 한 번 긋고, 소리가 바뀌는 순간에 방향이 바뀐다.
 *  - 현을 바꿀 때는 오른팔이 소리보다 먼저 기울기 시작해서, 소리가 바뀌는 순간 활이 두 현에 함께 닿는다.
 *  - 활이 방향을 바꿀 때는 팔이 손보다 조금 먼저 돌아서고, 손목이 그 차이를 받아 준다.
 */
import type { Finger, StringId } from '../../lib/celloData';
import { type Stroke, strokeAlone } from './bowing';
import { parseGrip, sameSpot, shiftBetween } from './grip';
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
  /** 손 틀을 옆 현으로 옮기는 시간, 한 현에서 벌리거나 오므리는 시간, 포지션을 옮기는 시간(반음 하나마다 semitone씩 더) */
  travel: 0.28,
  open: 0.3,
  shift: 0.16,
  semitone: 0.024,
  /** 손을 옮기는 시간은 그동안 켜는 음의 이만큼을 넘지 않는다. */
  share: 0.62,
  /** 소리 내던 손가락까지 떠나야 할 때: 소리가 끊기는 동안이 짧게 서둘러 간다(시간의 비율, 앞 음에서 쓰는 몫). */
  hurry: { pace: 0.65, share: 0.45 },
  /** 활을 옆 현으로 기울이는 시간: 두 음 가운데 짧은 쪽 길이의 share배, 길어도 most초. 가운데가 소리가 바뀌는 순간이다. */
  tilt: { share: 0.7, most: 0.9 },
  /** 활을 떨어진 현으로 들어서 옮기는 시간 */
  leap: 0.24,
  /** 팔이 활보다 먼저 가는 시간 */
  ahead: 0.07,
  /** 활이 속도를 올리고 내리는 구간(음 길이 = 1) */
  ramp: 0.12,
  /** 누른 손가락 옆의 뜬 손가락이 딸려 내려오는 정도 */
  drag: 0.2,
  /** 이보다 짧은 음에서는 손가락도 그만큼 빨리 움직인다. */
  brisk: 0.42,
  /** 음을 새로 켤 때 두 손이 그 자리로 가는 시간: 제자리에서 바로 · 옆 현으로 · 활을 들어 멀리, 또는 다른 포지션으로 */
  reach: { near: 0.4, beside: 0.65, far: 0.95 },
} as const;

/** 손가락이 이만큼 들렸을 때 누르지 않은 현에 막 닿는다. */
export const TOUCH = 0.25;

/** 연주 순서에 놓인 음 하나. 시각의 단위는 박이다. */
export interface Cue {
  note: PlannedNote;
  start: number;
  end: number;
  /** 활의 어디부터 어디까지 쓰는지. 없으면 활 한가운데를 중심으로 긋는다. */
  stroke?: Stroke;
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
  /** 손가락 1~4번이 들린 정도. 0 = 현을 누름, TOUCH = 현에 닿음, 1 = 제자리 위에 떠 있음 */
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

const ORDER: StringId[] = ['C', 'G', 'D', 'A'];
/** 두 현이 몇 줄 떨어져 있는지 */
export const stringsApart = (a: StringId, b: StringId) => Math.abs(ORDER.indexOf(a) - ORDER.indexOf(b));

/**
 * 멈춰 있던 두 손이 음 하나를 새로 켜러 갈 때, 소리가 나기 전에 드는 시간(초).
 * @param now 지금 두 손의 상태
 * @param place 새 음을 활의 어디에서 시작하는지
 */
export function reachSeconds(now: Pick<HandsState, 'bow' | 'grip'>, note: PlannedNote, place: number) {
  const { near, beside, far } = MOTION.reach;
  const apart = stringsApart(now.bow.to, note.info.string.id);
  if (apart > 1 || Math.abs(now.bow.place - place) > 0.12 || shiftBetween(now.grip.to, note.grip) > 0) return far;
  return apart > 0 || now.grip.to !== note.grip ? beside : near;
}

/** 초로 바꾼 순서. 아래 계산은 모두 이것을 쓴다. */
interface Beat {
  note: PlannedNote;
  start: number;
  end: number;
  stroke?: Stroke;
}

const toBeats = (cues: readonly Cue[], secondsPerBeat: number) =>
  cues.map(({ start, end, ...cue }): Beat => ({ ...cue, start: start * secondsPerBeat, end: end * secondsPerBeat }));

/** 시각 t까지 시작한 마지막 음의 번호. 아직 시작 전이면 0. */
function indexAt(beats: Beat[], t: number) {
  let index = 0;
  while (index + 1 < beats.length && beats[index + 1].start <= t) index += 1;
  return index;
}

const presses = (beat: Beat | undefined, finger: number) => beat !== undefined && finger <= beat.note.pressed;
const ease = (from: number, to: number, t: number) => (to > from ? (t - from) / (to - from) : t >= to ? 1 : 0);
/** 짧은 음 앞뒤에서 손가락이 빨라지는 비율 */
const briskness = (beat: Beat | undefined) => (beat ? Math.min(1, (beat.end - beat.start) / MOTION.brisk) : 1);

/** 한 현 위에서 포지션을 옮기는가. 이때는 누르던 손가락이 현을 스치며 간다. */
const slides = (from: PlannedNote, to: PlannedNote) =>
  from.pressed > 0 && parseGrip(from.grip).string === parseGrip(to.grip).string && shiftBetween(from.grip, to.grip) > 0;

/** 다음 음에서 새로 짚는(앞 음에서 그 자리를 누르고 있지 않던) 손가락이 있는가 */
function lands(from: PlannedNote, to: PlannedNote) {
  for (let finger = 1; finger <= to.pressed; finger += 1)
    if (finger > from.pressed || !sameSpot(from.grip, to.grip, finger as Finger)) return true;
  return false;
}

/** 손 틀을 바꾸려면 소리 내던 손가락도 그 자리를 떠나야 하는가 */
const letsGo = ({ info: { finger }, grip }: PlannedNote, to: PlannedNote) =>
  finger !== 0 && !sameSpot(grip, to.grip, finger);

/**
 * 손 틀을 바꾸는 동안.
 *  - 새로 짚을 손가락이 없으면 음이 바뀐 뒤에 천천히 간다.
 *  - 있으면 그 손가락이 닿기 전에 도착한다. 소리 내던 손가락까지 떠나야 하면 늦게 떠나 닿는 순간에 도착한다.
 */
function moveWindow(previous: Beat, next: Beat): [number, number] {
  const [from, to] = [previous.note, next.note];
  const { travel, open, shift, semitone, share, hurry, early, drop } = MOTION;
  const semitones = shiftBetween(from.grip, to.grip);
  const across = parseGrip(from.grip).string !== parseGrip(to.grip).string;
  const usual = semitones > 0 ? shift + semitone * semitones : across ? travel : open;
  if (!lands(from, to)) return [previous.end, previous.end + Math.min(usual, share * (next.end - next.start))];

  const length = next.start - previous.start;
  if (slides(from, to) || letsGo(from, to)) {
    const arrive = next.start - briskness(previous) * early;
    return [arrive - Math.min(semitones > 0 ? usual : hurry.pace * usual, hurry.share * length), arrive];
  }
  const arrive = next.start - briskness(previous) * (early + drop / 2);
  return [arrive - Math.min(usual, share * length), arrive];
}

/** 소리 내던 손가락이 그 자리를 떠나는 때. 음이 끝날 때까지 누르고 있으면 음이 끝나는 때다. */
const releaseOf = (beat: Beat, next: Beat | undefined) =>
  next && letsGo(beat.note, next.note) ? Math.min(beat.end, moveWindow(beat, next)[0]) : beat.end;

/** 소리가 멈추는 박. 손이 다음 자리로 떠나야 하면 음이 끝나기 전이다. */
export function soundEnd(cue: Cue, next: Cue | undefined, secondsPerBeat: number) {
  const [beat, following] = toBeats(next ? [cue, next] : [cue], secondsPerBeat);
  return releaseOf(beat, following) / secondsPerBeat;
}

function gripAt(beats: Beat[], t: number, reduce: boolean): HandsState['grip'] {
  let grip = { from: beats[0].note.grip, to: beats[0].note.grip, travel: 1 };
  let free = -Infinity; // 앞의 이동이 끝나는 때. 이동끼리 겹치지 않게 한다.
  for (let i = 1; i < beats.length; i += 1) {
    const [previous, next] = [beats[i - 1], beats[i]];
    if (previous.note.grip === next.note.grip) continue;
    const [from, to] = moveWindow(previous, next);
    const x = reduce ? Number(t >= next.start) : glide(ease(Math.max(from, free), to, t));
    if (x > 0) grip = { from: previous.note.grip, to: next.note.grip, travel: x };
    free = to;
  }
  return grip;
}

/** 손가락 하나가 들린 정도. 이어진 음들에서 같은 자리를 계속 누르고 있으면 그동안은 한 번 누른 것이다. */
function liftAt(finger: Finger, beats: Beat[], t: number): number {
  let lift = 1;
  for (let i = 0; i < beats.length; i += 1) {
    const [before, first] = [beats[i - 1], beats[i]];
    if (!presses(first, finger)) continue;
    while (presses(beats[i + 1], finger) && sameSpot(beats[i].note.grip, beats[i + 1].note.grip, finger)) i += 1;
    const [last, next] = [beats[i], beats[i + 1]];

    // 닿기: 낮은 번호가 먼저 닿는다. 포지션을 옮겨 왔으면 도착하는 순간 함께 누른다.
    const quick = briskness(before);
    const order = before && slides(before.note, first.note) ? 0 : first.note.pressed - finger;
    const landed = first.start - quick * (MOTION.early + MOTION.stagger * order);
    let up = 1 - fall(ease(landed - quick * MOTION.drop, landed, t));

    // 떼기: 음이 끝날 때. 다음 자리로 손이 먼저 떠나야 하면 그때다.
    if (next) {
      const [leave, arrive] = next.note.grip === last.note.grip ? [last.end, last.end] : moveWindow(last, next);
      const from = sameSpot(last.note.grip, next.note.grip, finger) ? last.end : Math.min(last.end, leave);
      const raise = briskness(next) * MOTION.raise;
      if (slides(last.note, next.note))
        up = Math.max(
          up,
          TOUCH * rise(ease(from, from + raise / 2, t)) + (1 - TOUCH) * rise(ease(arrive, arrive + raise, t)),
        );
      else up = Math.max(up, rise(ease(from, from + raise, t)));
    }
    lift = Math.min(lift, up);
  }
  return lift;
}

const FINGERS: Finger[] = [1, 2, 3, 4];

function liftsAt(beats: Beat[], t: number, reduce: boolean): Lifts {
  if (reduce) {
    const now = beats[indexAt(beats, t)];
    return FINGERS.map((finger) => Number(!presses(now, finger))) as Lifts;
  }
  const lifts = FINGERS.map((finger) => liftAt(finger, beats, t));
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

const strokeOf = ({ note, start, end, stroke }: Beat) => stroke ?? strokeAlone(note.bow, end - start);

function bowAt(beats: Beat[], t: number, reduce: boolean): BowState {
  const index = indexAt(beats, t);
  const [beat, next] = [beats[index], beats[index + 1]];
  const string = beat.note.info.string.id;
  if (reduce) return { from: string, to: string, tilt: 1, place: 0.5, hop: 0 };

  const stroke = strokeOf(beat);
  let place = stroke.from + (stroke.to - stroke.from) * bowing(ease(beat.start, releaseOf(beat, next), t));
  let hop = 0;
  if (next && t > beat.end) {
    // 음과 음 사이가 비었을 때: 다음 음을 시작할 자리로 간다. 멀면 현에서 살짝 떼어 옮긴다.
    const x = ease(beat.end, next.start, t);
    const goal = strokeOf(next).from;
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
  const beats = toBeats(cues, secondsPerBeat);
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
