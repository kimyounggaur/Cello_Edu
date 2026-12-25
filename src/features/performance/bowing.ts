/**
 * 활 나눠 쓰기: 음마다 활의 어디부터 어디까지 긋는지.
 *
 * 긴 음은 활을 많이, 짧은 음은 적게 쓴다. 이어진 음에서는 앞 음이 끝난 자리에서 다음 음이 시작하므로,
 * 길이가 다른 음이 섞이면 원하는 만큼을 모두 지킬 수 없다. 그때는 활 밖으로 나가지 않게 조금씩 양보해서 나눈다.
 */
import type { BowDirection } from './score';

/** 활털의 자리 둘(0 = 프로그 쪽 끝, 1 = 활끝 쪽 끝) */
export interface Stroke {
  from: number;
  to: number;
}

export const BOW = {
  /** 활 빠르기: 1초에 활털 길이의 몇 배를 긋는지 */
  speed: 0.68,
  /** 한 음에 쓰는 활의 길이(활털 길이 = 1) */
  least: 0.24,
  most: 0.76,
  /** 활이 넘지 않는 두 끝 */
  heel: 0.08,
  tip: 0.92,
} as const;

/** 그 시간 동안 긋고 싶은 활의 길이 */
const wanted = (seconds: number) => Math.min(BOW.most, Math.max(BOW.least, BOW.speed * seconds));

/** 음 하나만 켤 때: 활 한가운데를 중심으로 긋는다. */
export function strokeAlone(bow: BowDirection, seconds: number): Stroke {
  const half = wanted(seconds) / 2;
  return bow === 'down' ? { from: 0.5 - half, to: 0.5 + half } : { from: 0.5 + half, to: 0.5 - half };
}

/** 활 가운데로 돌아오려는 힘. 길이를 지키는 것보다 훨씬 약하다. */
const HOMING = 0.05;
const ROUNDS = 80;

/**
 * 차례로 켜는 음들의 활. 음이 바뀌는 자리(활이 돌아서는 곳)들을 하나씩 가장 좋은 곳으로 옮기기를 되풀이한다.
 * 길이가 모두 같으면 strokeAlone과 같다.
 * @param plan 음마다 활의 방향과 소리가 나는 시간(초). 방향은 번갈아 나온다.
 */
export function shareBow(plan: readonly { bow: BowDirection; seconds: number }[]): Stroke[] {
  const notes = plan.map(({ bow, seconds }) => ({ way: bow === 'down' ? 1 : -1, length: wanted(seconds) }));
  const turns = notes.map(({ way, length }) => 0.5 - (way * length) / 2);
  const end = notes[notes.length - 1];
  turns.push(0.5 + (end.way * end.length) / 2);

  for (let round = 0; round < ROUNDS; round += 1)
    for (let i = 0; i < turns.length; i += 1) {
      // 이 자리를 함께 쓰는 두 음(앞 음의 끝, 다음 음의 시작)이 바라는 자리의 무게 평균
      let [sum, weight] = [0, 0];
      const add = (goal: number, strength: number) => {
        sum += goal * strength;
        weight += strength;
      };
      const [before, after] = [notes[i - 1], notes[i]];
      if (before) {
        add(turns[i - 1] + before.way * before.length, 1 / before.length ** 2);
        add(1 - turns[i - 1], HOMING);
      }
      if (after) {
        add(turns[i + 1] - after.way * after.length, 1 / after.length ** 2);
        add(1 - turns[i + 1], HOMING);
      }
      turns[i] = Math.min(BOW.tip, Math.max(BOW.heel, sum / weight));
    }
  return notes.map((_, i) => ({ from: turns[i], to: turns[i + 1] }));
}
