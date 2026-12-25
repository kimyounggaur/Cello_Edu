/** 1초에 이보다 적게 그리는 채로 WATCH장이 이어지면 한 단계 줄인다. */
const SLOW = 1 / 38;
const WATCH = 45;
/** 이보다 길게 쉬었으면 멈췄다 다시 그린 것이라 세지 않는다(초). */
const PAUSE = 0.4;

/**
 * 버거워하는 기기에서 화질을 줄인다: 먼저 화소를, 그다음 그림자를 한 장 걸러 그린다.
 * 줄여도 빨라지지 않으면(절전 모드처럼 기기가 정한 빠르기면) 되돌리고 더 건드리지 않는다.
 */
export function createQuality(deviceRatio: number, apply: () => void) {
  const steps: { ratio: number; shadowEvery: number }[] = [];
  for (let ratio = Math.min(2, deviceRatio); ; ratio -= 0.5) {
    steps.push({ ratio: Math.max(1, ratio), shadowEvery: 1 });
    if (ratio <= 1) break;
  }
  steps.push({ ratio: 1, shadowEvery: 2 });

  let [level, mean, count, before, last] = [0, 0, 0, 0, 0];
  let settled = false;
  return {
    get ratio() {
      return steps[level].ratio;
    },
    get shadowEvery() {
      return steps[level].shadowEvery;
    },
    /** 연주 중에 한 장면을 그릴 때마다 부른다. now = performance.now() */
    beat(now: number) {
      const gap = (now - last) / 1000;
      last = now;
      if (settled || gap <= 0 || gap > PAUSE) return;
      mean = count > 0 ? mean + (Math.min(gap, 0.2) - mean) * 0.1 : gap;
      count += 1;
      if (count < WATCH) return;
      count = 0;
      if (before > 0 && mean > before * 0.9) {
        level -= 1;
        settled = true;
        apply();
      } else if (mean > SLOW && level < steps.length - 1) {
        before = mean;
        level += 1;
        apply();
      } else before = 0;
    },
  };
}
