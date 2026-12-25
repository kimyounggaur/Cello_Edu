import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { PIECES } from '../../lib/pieces';
import { pieceNamed } from '../../test/cues';
import { Player, REST_BEATS, SLOW_RATE, type SoundClock } from './player';
import { planNote, planPiece } from './score';
import { MOTION } from './timeline';

const plan = planPiece(PIECES[0]);
const hz = plan.map((note) => note.info.frequencyHz);

interface Played {
  hz: number;
  start: number;
  end: number;
  canceledAt: number;
  endAtCalls: number;
}

/** 시각을 스스로 세는 가짜 소리. 예약된 음을 모두 적어 둔다. */
function fakeSound(options: { works?: boolean; latency?: number } = {}) {
  const played: Played[] = [];
  const sound: SoundClock = {
    start: vi.fn(async () => options.works ?? true),
    now: () => performance.now() / 1000,
    latency: () => options.latency ?? 0,
    tone: (frequency, start, end) => {
      const tone: Played = { hz: frequency, start, end, canceledAt: Infinity, endAtCalls: 0 };
      played.push(tone);
      return {
        start,
        endAt: (time) => {
          tone.endAtCalls += 1;
          tone.end = time;
        },
        cancel: () => (tone.canceledAt = sound.now()),
      };
    },
  };
  /** 실제로 소리가 난 음들(시작하기 전에 취소된 것은 뺀다) */
  const heard = () => played.filter(({ canceledAt, start }) => start < canceledAt);
  return { sound, played, heard };
}

/** 시간을 흘린다. 화면은 한 장면(16ms)씩 그려진다. */
const run = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);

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
});
afterEach(() => {
  vi.useRealTimers();
});

describe('전체 듣기', () => {
  test('화면에 적힌 템포 그대로 여덟 음을 같은 간격으로 예약하고, 끝나면 멈춘다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(90, false);
    player.toggle();
    await run(7);
    expect(played.map((tone) => tone.hz)).toEqual(hz);
    played.forEach((tone, i) => {
      expect(tone.start - played[0].start).toBeCloseTo((i * 60) / 90, 6);
      expect(tone.end - tone.start).toBeCloseTo(60 / 90, 6);
    });
    expect(player.getView()).toMatchObject({ status: 'ended', index: 7, phase: 'done' });
  });

  test('화면의 음과 손은 들리는 소리를 따라간다(출력 지연까지)', async () => {
    const { sound, played } = fakeSound({ latency: 0.2 });
    const player = new Player(plan, sound);
    player.setTempo(60, false);
    player.toggle();
    await run(0.1);
    for (let i = 1; i < plan.length; i += 1) {
      const change = played[i]?.start ?? played[0].start + i; // i번째 음이 예약된 시각
      await run(change + 0.2 - 0.03 - performance.now() / 1000);
      expect(player.getView().index, `${i + 1}번째 음 직전`).toBe(i - 1);
      await run(0.05);
      expect(player.getView().index, `${i + 1}번째 음 직후`).toBe(i);
      expect(player.hands().state.sounding).toBe(plan[i].info.string.id);
    }
  });

  test('두 번 눌러도 소리가 겹치지 않는다: 누르면 멈추고, 다시 누르면 멈춘 자리에서 이어진다', async () => {
    const { sound, heard } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(60, false);
    player.toggle();
    await run(2.5);
    player.toggle();
    expect(player.getView()).toMatchObject({ status: 'paused', index: 2 });
    await run(5);
    expect(heard()).toHaveLength(3);
    expect(player.getView()).toMatchObject({ status: 'paused', index: 2 });

    player.toggle();
    await run(7);
    expect(player.getView().status).toBe('ended');
    // 멈췄던 음의 남은 부분부터 이어진다
    expect(heard().map((tone) => tone.hz)).toEqual([...hz.slice(0, 3), ...hz.slice(2)]);
  });

  test('3D를 켜 두면 손이 준비한 뒤에 소리가 난다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(plan, sound);
    player.setHands({ lead: 0.45, reduce: false });
    const pressed = performance.now() / 1000;
    player.toggle();
    await run(0.2);
    expect(player.getView()).toMatchObject({ status: 'playing', index: 0, phase: 'ready' });
    await run(0.5);
    expect(played[0].start - pressed).toBeGreaterThan(0.45);
    expect(played[0].start - pressed).toBeLessThan(0.55);
    expect(player.getView().phase).toBe('sounding');
  });

  test('느리게는 소리와 손을 함께 절반 빠르기로 만든다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(120, true);
    player.toggle();
    await run(3.3);
    expect(played[1].start - played[0].start).toBeCloseTo(0.5 / SLOW_RATE, 6);
    expect(player.getView().index).toBe(3);
  });

  test('연주 중에 템포를 바꾸면 울리던 음은 이어지고 다음 음부터 새 간격이 된다', async () => {
    const { sound, played, heard } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(60, false);
    player.toggle();
    await run(1.55); // 둘째 음의 가운데
    const second = played[1];
    player.setTempo(120, false);
    await run(4);
    const starts = heard().map((tone) => tone.start);
    expect(second.canceledAt).toBe(Infinity);
    expect(second.end).toBeCloseTo(starts[2], 3);
    expect(starts[2] - starts[1]).toBeCloseTo(0.75, 1);
    expect(starts[3] - starts[2]).toBeCloseTo(0.5, 6);
    expect(heard().map((tone) => tone.hz)).toEqual(hz);
  });

  test('반복·진행 중 템포를 바꿔도 이미 끝난 음에는 endAt을 다시 부르지 않는다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(120, false);
    player.setLoop(true);
    player.toggle();
    await run(5.25); // 2바퀴째 첫 음 근처 — 앞선 1바퀴 음들은 이미 끝났다
    player.setTempo(90, false);
    const endedBefore = played.filter((tone) => tone.end <= performance.now() / 1000);
    const active = played.filter(
      (tone) => tone.start <= performance.now() / 1000 && tone.end > performance.now() / 1000,
    );
    expect(endedBefore.length).toBeGreaterThanOrEqual(8);
    for (const tone of endedBefore) expect(tone.endAtCalls).toBe(0);
    expect(active).toHaveLength(1);
    expect(active[0].endAtCalls).toBe(1);
  });

  test('두 번째 재생에서 sound.start가 대기 중일 때 템포·반복을 바꿔도 이전 앵커로 중복 예약하지 않는다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(60, false);
    player.toggle();
    await run(1.5);
    player.pause();
    const countAfterFirst = played.length;

    let wake: (works: boolean) => void = () => undefined;
    vi.mocked(sound.start).mockReturnValueOnce(new Promise((resolve) => (wake = resolve)));
    player.toggle(); // 두 번째 재생 시작(아직 start 대기 중)
    player.setTempo(120, false);
    player.setLoop(true);
    expect(played).toHaveLength(countAfterFirst);

    wake(true);
    await run(0.1);
    const secondRun = played.slice(countAfterFirst);
    expect(secondRun.length).toBeGreaterThan(0);
    // 대기 중 바뀐 템포(120)로 새 음이 예약되고, 중복된 시작 시각이 없어야 한다.
    const starts = secondRun.map((tone) => tone.start.toFixed(3));
    expect(new Set(starts).size).toBe(starts.length);
  });

  test('반복은 한 박 쉬고 처음으로 돌아가고, 끄면 그 바퀴까지만 연주한다', async () => {
    const { sound, played, heard } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(120, false);
    player.setLoop(true);
    player.toggle();
    await run(4.3);
    expect(player.getView()).toMatchObject({ status: 'playing', index: 7, phase: 'rest' });
    await run(0.6);
    expect(player.getView()).toMatchObject({ status: 'playing', index: 0, phase: 'sounding' });
    expect(played[8].start - played[7].start).toBeCloseTo((1 + REST_BEATS) * 0.5, 6);

    player.setLoop(false);
    await run(6);
    expect(player.getView().status).toBe('ended');
    expect(heard()).toHaveLength(16);
  });
});

describe('음마다 길이가 다른 곡', () => {
  const song = planPiece(pieceNamed('ode-to-joy'));
  const starts = song.map((_, i) => song.slice(0, i).reduce((sum, { beats }) => sum + beats, 0));

  test('적힌 박자대로 예약하고, 소리와 화면이 함께 간다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(song, sound);
    player.setTempo(120, false);
    player.toggle();
    await run(0.1);
    for (const i of [12, 13, 14, 15]) {
      // 넷째 마디(한 박 반 · 반 박 · 두 박)와 그다음 음이 바뀌는 순간의 앞뒤
      await run(played[0].start + starts[i] / 2 - 0.03 - performance.now() / 1000);
      expect(player.getView().index).toBe(i - 1);
      await run(0.06);
      expect(player.getView()).toMatchObject({ index: i, phase: 'sounding' });
    }
    played.slice(0, 16).forEach((tone, i) => {
      expect(tone.start - played[0].start, `${i + 1}번째 음`).toBeCloseTo(starts[i] / 2, 6);
      expect(tone.end - tone.start, `${i + 1}번째 음`).toBeCloseTo(song[i].beats / 2, 6);
    });
  });

  test('한 음씩 볼 때도 그 음의 길이만큼 켜고, 활은 곡에서 쓰는 자리를 쓴다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(song, sound);
    player.setTempo(120, false);
    const placeOf = async (index: number) => {
      player.step(index);
      await run(2);
      const tone = played[played.length - 1];
      expect(tone.end - tone.start).toBeCloseTo(song[index].beats / 2, 6);
      return player.hands().state.bow.place;
    };
    const long = await placeOf(12); // 한 박 반, 내림활
    const short = await placeOf(13); // 반 박, 올림활
    expect(long).toBeGreaterThan(short);
    expect(short).toBeGreaterThan(0.08);
  });

  test('끝까지 켜면 모든 박을 지나고 멈춘다. 되풀이는 한 박 쉬고 시작한다', async () => {
    const short = planPiece(pieceNamed('airplane'));
    const total = short.reduce((sum, { beats }) => sum + beats, 0);
    const { sound, played } = fakeSound();
    const player = new Player(short, sound);
    player.setTempo(120, false);
    player.setLoop(true);
    player.toggle();
    await run((total + REST_BEATS) / 2 + 0.4);
    expect(played[short.length].start - played[0].start).toBeCloseTo((total + REST_BEATS) / 2, 6);
    expect(player.getView()).toMatchObject({ status: 'playing', index: 0, phase: 'sounding' });
    player.setLoop(false);
    await run(total / 2 + 1);
    expect(player.getView()).toMatchObject({ status: 'ended', index: short.length - 1, phase: 'done' });
  });
});

test('포지션을 옮길 때는 소리를 먼저 멈추고, 다음 음은 제때 시작한다', async () => {
  const shift = planPiece(pieceNamed('shift-first-fourth'));
  const { sound, played } = fakeSound();
  const player = new Player(shift, sound);
  player.setTempo(60, false);
  player.toggle();
  await run(9);
  expect(played).toHaveLength(8);
  played.slice(1).forEach((tone, i) => {
    expect(tone.start - played[i].start).toBeCloseTo(1, 6);
    const silence = tone.start - played[i].end;
    const same = shift[i].grip === shift[i + 1].grip;
    if (same) expect(silence).toBeCloseTo(0, 6);
    else expect(silence).toBeCloseTo(MOTION.shift + 5 * MOTION.semitone + MOTION.early, 6);
  });
});

describe('한 음씩', () => {
  test('다음 음은 그 음 하나만 켜고 멈춘다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(60, false);
    player.next();
    await run(3);
    expect(player.getView()).toMatchObject({ status: 'paused', index: 0, phase: 'done' });
    player.next();
    await run(3);
    expect(player.getView()).toMatchObject({ status: 'paused', index: 1, phase: 'done' });
    player.previous();
    await run(3);
    expect(player.getView()).toMatchObject({ status: 'paused', index: 0 });
    expect(played.map((tone) => tone.hz)).toEqual([hz[0], hz[1], hz[0]]);
  });

  test('이어 듣기를 누르면 보던 음의 다음 음부터 끝까지 간다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(120, false);
    player.step(4);
    await run(2);
    player.toggle();
    await run(4);
    expect(player.getView().status).toBe('ended');
    expect(played.map((tone) => tone.hz)).toEqual(hz.slice(4));
  });

  test('처음과 끝을 넘어가지 않는다', async () => {
    const { sound } = fakeSound();
    const player = new Player(plan, sound);
    player.previous();
    await run(2);
    expect(player.getView().index).toBe(0);
    player.step(7);
    await run(2);
    player.next();
    await run(2);
    expect(player.getView().index).toBe(7);
  });

  test('소리가 나기 전에는 첫 음의 자리로 가는 길을 알려 주고, 소리가 나면 거둔다', async () => {
    const { sound } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(60, false);
    player.setHands({ lead: 0.45, reduce: false });
    player.step(3); // C현 4번
    await run(3);
    expect(player.hands().reach).toBeUndefined();
    player.step(4); // G현 개방현
    const { reach, epoch } = player.hands();
    expect(reach?.passed).toBeCloseTo(0);
    expect(reach?.goal).toMatchObject({ sounding: 'G', bow: { to: 'G' }, lifts: [1, 1, 1, 1] });
    await run(0.4);
    expect(player.hands().reach?.passed).toBeGreaterThan(0.2);
    expect(player.hands().reach?.total).toBe(reach?.total);
    await run(1);
    expect(player.hands()).toMatchObject({ epoch, state: { sounding: 'G' } });
    expect(player.hands().reach).toBeUndefined();
  });

  test('손이 멀리 가야 하면 그만큼 기다렸다가 소리를 낸다', async () => {
    const { sound, played } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(60, false);
    /** 누르고 나서 소리가 나기까지 */
    const waitFor = async (index: number) => {
      const pressed = performance.now() / 1000;
      player.step(index);
      await run(3);
      return played[played.length - 1].start - pressed;
    };
    player.setHands({ lead: 0.45, reduce: false });
    expect(await waitFor(0)).toBeCloseTo(0.5, 1); // 처음 자세가 곧 첫 음의 자리다
    expect(await waitFor(0)).toBeCloseTo(1, 1); // 활끝까지 그은 활을 프로그 쪽으로 도로 가져간다
    expect(await waitFor(7)).toBeCloseTo(0.7, 1); // 활은 그 자리에서 옆 현으로 기울기만 한다
    player.setHands({ lead: 0, reduce: false }); // 3D를 닫으면
    expect(await waitFor(0)).toBeCloseTo(0.05, 1);
    player.setHands({ lead: 0.45, reduce: true }); // 모션 줄이기: 움직임이 없으니 더 기다릴 까닭도 없다
    expect(await waitFor(7)).toBeCloseTo(0.5, 1);
    expect(player.hands().reach).toBeUndefined();
  });
});

describe('멈추기와 바꾸기', () => {
  test('처음으로는 소리를 끊고 첫 음을 준비한 자세로 돌아간다', async () => {
    const { sound, heard } = fakeSound();
    const player = new Player(plan, sound);
    player.setTempo(60, false);
    player.toggle();
    await run(3.2);
    player.reset();
    await run(3);
    expect(player.getView()).toEqual({ status: 'idle', index: 0, phase: 'ready', silent: false });
    expect(heard()).toHaveLength(4);
    expect(player.hands().state.sounding).toBeNull();
  });

  test('음계를 바꾸면 멈추고 처음으로 돌아간다', async () => {
    const { sound } = fakeSound();
    const player = new Player(plan, sound);
    player.toggle();
    await run(1);
    player.setPlan(planPiece(PIECES[2]));
    expect(player.getView().status).toBe('idle');
    expect(player.hands().state.bow.to).toBe('D');
  });

  test('자세가 건너뛸 때만 epoch가 커진다', async () => {
    const { sound } = fakeSound();
    const player = new Player(plan, sound);
    const start = player.hands().epoch;
    player.toggle();
    const playing = player.hands().epoch;
    expect(playing).toBeGreaterThan(start);
    await run(2);
    player.toggle();
    player.toggle(); // 멈췄다가 이어 가는 것은 건너뛰는 것이 아니다
    await run(0.2);
    expect(player.hands().epoch).toBe(playing);
    player.step(0);
    expect(player.hands().epoch).toBeGreaterThan(playing);
  });

  test('치운 뒤에는 소리도 화면도 움직이지 않는다', async () => {
    const { sound, heard } = fakeSound();
    const player = new Player(plan, sound);
    const drawn = vi.fn();
    player.onFrame(drawn);
    player.setTempo(60, false);
    player.toggle();
    await run(1.5);
    player.dispose();
    drawn.mockClear();
    await run(5);
    expect(drawn).not.toHaveBeenCalled();
    expect(heard()).toHaveLength(2);
  });
});

describe('소리를 낼 수 없는 기기', () => {
  test('화면 시계로 끝까지 연주하고, 소리가 없다는 것을 알린다', async () => {
    const { sound, played } = fakeSound({ works: false });
    const player = new Player(plan, sound);
    player.setTempo(120, false);
    player.toggle();
    await run(1.3);
    expect(player.getView()).toMatchObject({ status: 'playing', index: 2, silent: true });
    await run(4);
    expect(player.getView().status).toBe('ended');
    expect(played).toHaveLength(0);
  });

  test('늦게 깨어난 소리가 그 사이의 멈춤을 덮어쓰지 않는다', async () => {
    const { sound, played } = fakeSound();
    let wake: (works: boolean) => void = () => undefined;
    vi.mocked(sound.start).mockReturnValueOnce(new Promise((resolve) => (wake = resolve)));
    const player = new Player(plan, sound);
    player.toggle();
    player.pause();
    wake(true);
    await run(2);
    expect(player.getView().status).toBe('paused');
    expect(played).toHaveLength(0);
  });
});

test('음 하나짜리도 같은 재생기로 켠다', async () => {
  const { sound, played } = fakeSound();
  const player = new Player(planNote(plan[2].info), sound);
  player.setTempo(40, false);
  player.toggle();
  await run(2);
  expect(played).toHaveLength(1);
  expect(player.getView()).toMatchObject({ status: 'ended', index: 0 });
  player.toggle();
  await run(2);
  expect(played).toHaveLength(2);
});
