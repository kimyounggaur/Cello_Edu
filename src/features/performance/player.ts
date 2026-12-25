/**
 * 연주 재생기. 소리 시계 하나가 소리와 두 손과 화면의 표시를 함께 끈다.
 *
 * 위치의 단위는 박이다. 소리는 1초 앞까지 미리 예약하므로 화면이 잠깐 느려져도 박자가 흔들리지 않는다.
 * 화면은 "지금 들리는 소리"의 박(소리 시계 − 출력 지연)을 읽는다. 손이 스스로 시간을 세는 곳은 없다.
 */
import { type Stroke, shareBow } from './bowing';
import type { PlannedNote } from './score';
import { type Cue, type HandsState, handsAt, reachSeconds, soundEnd } from './timeline';

/** 반복할 때 마지막 음 뒤에 쉬는 박. 두 손이 처음 자리로 돌아간다. */
export const REST_BEATS = 1;
/** "느리게"를 켰을 때의 빠르기. 손이 움직이는 빠르기까지 함께 느려진다. */
export const SLOW_RATE = 0.5;
const HORIZON = 1; // 이만큼(초) 앞의 소리까지 예약해 둔다
const START_DELAY = 0.05; // 누르고 나서 소리 시계가 출발하기까지(초). 첫 소리를 제때 예약할 여유

export interface Tone {
  readonly start: number;
  /** 끝나는 시각을 바꾼다(연주 중에 템포가 바뀌었을 때). */
  endAt: (time: number) => void;
  /** 아직 시작하지 않았으면 없애고, 울리는 중이면 짧게 줄인다. */
  cancel: () => void;
}

/** 소리를 내는 시계. 시각의 단위는 초이고 기준은 구현이 정한다. */
export interface SoundClock {
  /** 소리를 깨운다. 사용자가 누른 그 순간에 불러야 한다. 쓸 수 없으면 false. */
  start: () => Promise<boolean>;
  now: () => number;
  /** 예약한 소리가 실제로 들리기까지의 지연 */
  latency: () => number;
  tone: (hz: number, start: number, end: number) => Tone;
}

export type PlayerStatus = 'idle' | 'playing' | 'paused' | 'ended';
/** ready: 켜기 직전 · sounding: 울리는 중 · rest: 반복 사이의 쉼 · done: 끝남 */
export type NotePhase = 'ready' | 'sounding' | 'rest' | 'done';

/** 화면이 그릴 때 쓰는 값. 바뀔 때만 새 객체가 된다. */
export interface PlayerView {
  status: PlayerStatus;
  /** 지금 켜는(또는 곧 켤) 음의 번호 */
  index: number;
  phase: NotePhase;
  /** 기기가 소리를 내주지 않아 화면만 움직이는 중 */
  silent: boolean;
}

export interface Pose {
  state: HandsState;
  epoch: number;
  smooth: boolean;
  /**
   * 첫 소리가 나기 전에만 있다. 두 손은 보이던 자리에서 출발해 total초 뒤에 goal(첫 소리가 나는 순간의 두 손)이 된다.
   * passed는 출발한 뒤 흐른 시간. 느리게 보면 이 시간도 천천히 흐른다.
   */
  reach?: { goal: HandsState; passed: number; total: number };
}

/** 한 번의 재생: first번 음부터, 하나만(single) 또는 끝까지. start는 손이 움직이기 시작하는 박 */
interface Take {
  start: number;
  first: number;
  single: boolean;
}

/** 음마다 시작하는 박과, 모두 켜는 데 드는 박 */
function layOut(plan: PlannedNote[]) {
  let total = 0;
  const starts = plan.map(({ beats }) => {
    total += beats;
    return total - beats;
  });
  return { starts, total };
}

const wallClock = { now: () => performance.now() / 1000, latency: () => 0 };
const IDLE: PlayerView = { status: 'idle', index: 0, phase: 'ready', silent: false };

export class Player {
  private lead = 0;
  private reduce = false;
  private epoch = 0;

  private plan: PlannedNote[];
  private score: ReturnType<typeof layOut>;
  /** 음마다 활의 어디를 쓰는지. 템포에 따라 달라진다. */
  private strokes: Stroke[] = [];
  private bpm = 76;
  private slow = false;
  private loop = false;

  private view = IDLE;
  private take: Take = { start: 0, first: 0, single: false };
  private beat = -1;
  private cycles = 1; // 몇 바퀴째까지 연주하는지
  private anchor = { beat: 0, time: 0 };
  private clock: Pick<SoundClock, 'now' | 'latency'> = wallClock;
  private silent = false;
  private tones: Array<{ order: number; end: number; tone: Tone }> = [];
  private nextTone = 0;
  private running = false;
  private turn = 0; // 늦게 깨어난 소리가 그 사이의 조작을 덮어쓰지 않게 한다
  private frame = 0;
  private timer = 0;
  private readonly viewListeners = new Set<() => void>();
  private readonly frameListeners = new Set<() => void>();

  constructor(
    plan: PlannedNote[],
    private readonly sound: SoundClock,
  ) {
    this.plan = plan;
    this.score = layOut(plan);
    this.shareBow();
  }

  // ── 조작 ──────────────────────────────────────────────

  /** 재생 ↔ 일시정지. 멈춘 자리에서 이어 가고, 한 음씩 보던 중이면 다음 음부터, 끝났으면 처음부터. */
  toggle = () => {
    const { status, index } = this.view;
    if (status === 'playing') this.pause();
    else if (status === 'paused' && !this.take.single) void this.run(this.beat);
    else if (status === 'paused' && index + 1 < this.plan.length) this.begin(index + 1, false);
    else this.begin(0, false);
  };

  pause = () => {
    if (this.view.status !== 'playing') return;
    this.halt();
    this.update('paused');
  };

  /** 음 하나만: 손이 준비하고, 활을 한 번 긋고, 그 자세로 멈춘다. */
  step = (index: number) => this.begin(Math.min(Math.max(index, 0), this.plan.length - 1), true);

  next = () => this.step(this.view.phase === 'ready' ? this.view.index : this.view.index + 1);
  previous = () => this.step(this.view.index - 1);

  /** 처음 자세로. 소리는 나지 않는다. */
  reset = () => {
    this.halt();
    this.take = { start: 0, first: 0, single: false };
    this.beat = -1;
    this.epoch += 1;
    this.update('idle');
  };

  setPlan(plan: PlannedNote[]) {
    if (plan === this.plan) return;
    this.plan = plan;
    this.score = layOut(plan);
    this.shareBow();
    this.reset();
  }

  /**
   * 두 손을 어떻게 보여 줄지.
   * @param lead 소리보다 손이 먼저 준비하는 시간(초). 손이 멀리 가야 하면 더 기다린다. 3D가 없으면 0으로 두어 누르자마자 소리가 난다.
   * @param reduce 모션 줄이기
   */
  setHands({ lead, reduce }: { lead: number; reduce: boolean }) {
    this.lead = lead;
    if (reduce === this.reduce) return;
    this.reduce = reduce;
    this.epoch += 1;
    this.update(this.view.status);
  }

  setTempo(bpm: number, slow: boolean) {
    if (bpm === this.bpm && slow === this.slow) return;
    const beat = this.running ? this.scheduledBeat() : 0;
    this.bpm = bpm;
    this.slow = slow;
    this.shareBow();
    if (!this.running) return;
    this.anchor = { beat, time: this.clock.now() };
    this.reschedule();
  }

  setLoop(loop: boolean) {
    if (loop === this.loop) return;
    this.loop = loop;
    this.countCycles();
    this.reschedule();
  }

  dispose() {
    this.halt();
    this.viewListeners.clear();
    this.frameListeners.clear();
  }

  // ── 읽기 ──────────────────────────────────────────────

  getView = () => this.view;

  /**
   * 지금 두 손의 모습.
   * epoch는 자세가 이어지지 않고 건너뛸 때마다 커진다. 3D는 이 숫자가 바뀌면 지금 모습에서 새 모습으로 이어 붙인다(smooth일 때).
   */
  hands(): Pose {
    const idle = this.view.status === 'idle';
    const cues = idle ? [this.cueOf(0)] : this.cuesNear(this.beat);
    const seconds = this.motionBeat();
    const pose = { state: handsAt(cues, this.beat, seconds, this.reduce), epoch: this.epoch, smooth: !this.reduce };
    const { start } = this.take;
    const sounds = this.score.starts[this.take.first]; // 첫 소리가 나는 박
    if (idle || this.reduce || this.beat >= sounds || start >= sounds) return pose;
    const goal = handsAt(cues, sounds, seconds);
    return { ...pose, reach: { goal, passed: (this.beat - start) * seconds, total: (sounds - start) * seconds } };
  }

  /** 화면에 보일 값(view)이 바뀔 때마다 */
  subscribe = (listener: () => void) => {
    this.viewListeners.add(listener);
    return () => void this.viewListeners.delete(listener);
  };

  /** 재생 중에는 화면을 그릴 때마다, 멈춰 있을 때는 자세가 바뀔 때마다 */
  onFrame(listener: () => void) {
    this.frameListeners.add(listener);
    return () => void this.frameListeners.delete(listener);
  }

  // ── 재생 ──────────────────────────────────────────────

  private begin(first: number, single: boolean) {
    const reach = reachSeconds(this.hands().state, this.plan[first], this.strokes[first].from);
    const lead = this.lead > 0 && !this.reduce ? Math.max(this.lead, reach) : this.lead;
    const start = this.score.starts[first] - lead / this.motionBeat();
    this.take = { start, first, single };
    this.epoch += 1;
    void this.run(start);
  }

  private async run(beat: number) {
    this.halt();
    const { turn } = this;
    this.beat = beat;
    this.countCycles();
    this.update('playing');
    const audible = await this.sound.start().catch(() => false);
    if (turn !== this.turn) return;

    this.silent = !audible;
    this.clock = audible ? this.sound : wallClock;
    this.anchor = { beat, time: this.clock.now() + START_DELAY };
    this.nextTone = Math.max(0, this.orderAt(beat));
    this.running = true;
    this.pump();
    this.timer = window.setInterval(this.pump, 200); // 화면 그리기가 밀려도 소리 예약은 이어지게
    this.frame = requestAnimationFrame(this.tick);
  }

  private halt() {
    this.turn += 1;
    this.running = false;
    cancelAnimationFrame(this.frame);
    window.clearInterval(this.timer);
    for (const { tone } of this.tones) tone.cancel();
    this.tones = [];
  }

  private tick = () => {
    this.frame = requestAnimationFrame(this.tick);
    this.pump();
    const heard = this.scheduledBeat(this.clock.now() - this.clock.latency());
    this.beat = Math.max(this.beat, heard); // 출발 직후에는 아직 들리는 것이 없으므로 제자리에서 기다린다
    if (this.beat < this.endBeat()) return this.update('playing');
    this.beat = this.endBeat();
    this.running = false;
    cancelAnimationFrame(this.frame);
    window.clearInterval(this.timer);
    this.tones = [];
    this.update(this.take.single ? 'paused' : 'ended');
  };

  /** 곧 울릴 음을 소리 시계에 예약한다. */
  private pump = () => {
    if (!this.running || this.clock !== this.sound) return;
    const now = this.clock.now();
    if (this.tones.length > 0) this.tones = this.tones.filter(({ end }) => end > now);
    for (let cue = this.cueAt(this.nextTone); cue; cue = this.cueAt(this.nextTone)) {
      const [start, end] = [this.timeOf(cue.start), this.endOf(this.nextTone)];
      if (start > now + HORIZON) return;
      const tone = end > now + 0.05 && this.sound.tone(cue.note.info.frequencyHz, Math.max(start, now), end);
      if (tone) this.tones.push({ order: this.nextTone, end, tone });
      this.nextTone += 1;
    }
  };

  /** 템포나 반복이 바뀌었을 때: 울리는 음은 끝나는 시각만 고치고, 아직 시작하지 않은 음은 다시 예약한다. */
  private reschedule() {
    if (!this.running) return;
    const now = this.clock.now();
    const kept: Array<{ order: number; end: number; tone: Tone }> = [];
    for (const { order, end, tone } of this.tones) {
      if (end <= now) continue;
      const cue = this.cueAt(order);
      if (cue && tone.start <= now) {
        const nextEnd = this.endOf(order);
        tone.endAt(nextEnd);
        if (nextEnd > now) kept.push({ order, end: nextEnd, tone });
      } else {
        tone.cancel();
        this.nextTone = Math.min(this.nextTone, order);
      }
    }
    this.tones = kept;
    this.pump();
  }

  // ── 박과 시각 ──────────────────────────────────────────

  /** 손의 움직임을 셈하는 한 박(초). 느리게 보면 이 움직임이 통째로 느려진다. */
  private motionBeat = () => 60 / this.bpm;
  private secondsPerBeat = () => this.motionBeat() / (this.slow ? SLOW_RATE : 1);
  private timeOf = (beat: number) => this.anchor.time + (beat - this.anchor.beat) * this.secondsPerBeat();
  private scheduledBeat = (time = this.clock.now()) =>
    this.anchor.beat + (time - this.anchor.time) / this.secondsPerBeat();

  private shareBow() {
    const beat = this.motionBeat();
    const cues = this.plan.map((note, i) => ({
      note,
      start: this.score.starts[i],
      end: this.score.starts[i] + note.beats,
    }));
    this.strokes = shareBow(
      cues.map((cue, i) => ({ bow: cue.note.bow, seconds: (soundEnd(cue, cues[i + 1], beat) - cue.start) * beat })),
    );
  }

  private cycleBeats = () => this.score.total + REST_BEATS;
  private countCycles() {
    this.cycles =
      this.loop && !this.take.single ? Infinity : Math.floor(Math.max(this.beat, 0) / this.cycleBeats()) + 1;
  }
  private endBeat() {
    const { starts, total } = this.score;
    const { first, single } = this.take;
    return single ? starts[first] + this.plan[first].beats : (this.cycles - 1) * this.cycleBeats() + total;
  }

  /** 처음부터 센 음의 번호 → 음과 박. 여러 바퀴를 돌면 번호가 계속 커진다. */
  private cueOf(count: number): Cue {
    const index = count % this.plan.length;
    const start = Math.floor(count / this.plan.length) * this.cycleBeats() + this.score.starts[index];
    const note = this.plan[index];
    return { note, start, end: start + note.beats, stroke: this.strokes[index] };
  }
  /** 이번 재생의 order번째 음(0부터). 재생할 음이 더 없으면 undefined. */
  private cueAt(order: number): Cue | undefined {
    if (order < 0) return undefined;
    if (this.take.single && order > 0) return undefined;
    const count = this.take.first + order;
    return count < this.cycles * this.plan.length ? this.cueOf(count) : undefined;
  }
  /** order번째 음의 소리가 멈추는 시각 */
  private endOf(order: number) {
    return this.timeOf(soundEnd(this.cueAt(order) as Cue, this.cueAt(order + 1), this.motionBeat()));
  }
  /** 그 박까지 시작한 마지막 음의 순서. 첫 음 전이면 -1. */
  private orderAt(beat: number) {
    const cycle = Math.floor(Math.max(beat, 0) / this.cycleBeats());
    const passed = beat - cycle * this.cycleBeats() + 1e-9; // 박을 시각으로 옮겼다 되돌리며 생기는 오차는 넘어간다
    const index = this.score.starts.filter((start) => start <= passed).length - 1;
    const order = cycle * this.plan.length + index - this.take.first;
    return Math.max(-1, this.take.single ? Math.min(order, 0) : order);
  }
  private cuesNear(beat: number): Cue[] {
    const order = this.orderAt(beat);
    return [order - 1, order, order + 1, order + 2].map((k) => this.cueAt(k)).filter((cue) => cue !== undefined);
  }

  // ── 알리기 ─────────────────────────────────────────────

  private viewAt(status: PlayerStatus): PlayerView {
    if (status === 'idle') return IDLE;
    const { silent } = this;
    const order = this.orderAt(this.beat);
    if (order < 0) return { status, index: this.take.first, phase: 'ready', silent };
    const index = (this.take.first + order) % this.plan.length;
    const { end } = this.cueOf(this.take.first + order);
    return { status, index, phase: this.beat < end ? 'sounding' : this.cueAt(order + 1) ? 'rest' : 'done', silent };
  }

  private update(status: PlayerStatus) {
    const next = this.viewAt(status);
    const { view } = this;
    if ((Object.keys(next) as (keyof PlayerView)[]).some((key) => next[key] !== view[key])) {
      this.view = next;
      for (const listener of this.viewListeners) listener();
    }
    for (const listener of this.frameListeners) listener();
  }
}
