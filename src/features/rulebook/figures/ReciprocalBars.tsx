import { scientificPitch } from '../../../lib/celloData';
import { Chip, Svg, Txt } from './svg';
import { midiOn } from './geo';

const STEPS = Array.from({ length: 13 }, (_, index) => index);
const X0 = 30;
const PITCH = 21.5;
const BAR_W = 16;
const FULL = 78;
const FREQ_BASE = 108;
const LEN_BASE = 252;
const RIGHT = 306;

const cx = (n: number) => X0 + n * PITCH + BAR_W / 2;

/**
 * 반음 칸 수(0~12)에 따라 진동수는 2^(n/12)배로 늘고, 줄 길이는 2^(-n/12)배로 줄어든다.
 * 위쪽 막대(진동수)와 아래쪽 막대(길이)가 서로 반대로 움직이는 것이 "줄이 짧을수록 높은 소리"의 정체다.
 */
export function ReciprocalBars() {
  const step = 2 ** (1 / 12);
  return (
    <Svg h={LEN_BASE + 46}>
      <Txt x={X0} y={18} size={12.5} anchor="start">
        진동수
      </Txt>
      <Txt x={RIGHT} y={18} size={12} anchor="end" tone="acc">
        {`×${(step ** 12).toFixed(2)}`}
      </Txt>
      {STEPS.map((n) => (
        <rect
          key={`f${n}`}
          x={cx(n) - BAR_W / 2}
          y={FREQ_BASE - (FULL * 2 ** (n / 12)) / 2}
          width={BAR_W}
          height={(FULL * 2 ** (n / 12)) / 2}
          rx={3}
          opacity={n === 0 || n === 12 ? 1 : 0.62}
          className="fl c-acc"
        />
      ))}
      <Chip x={160} y={129} w={236} tone="dim" size={11.5}>
        {`한 칸마다 진동수 ×${step.toFixed(2)} · 길이 ×${(1 / step).toFixed(2)}`}
      </Chip>
      <Txt x={X0} y={LEN_BASE - FULL - 10} size={12.5} anchor="start">
        울리는 줄 길이
      </Txt>
      <Txt x={RIGHT} y={LEN_BASE - FULL - 10} size={12} anchor="end" tone="dim">
        {`×${(1 / step ** 12).toFixed(2)}`}
      </Txt>
      {STEPS.map((n) => (
        <rect
          key={`l${n}`}
          x={cx(n) - BAR_W / 2}
          y={LEN_BASE - FULL * 2 ** (-n / 12)}
          width={BAR_W}
          height={FULL * 2 ** (-n / 12)}
          rx={3}
          opacity={n === 0 || n === 12 ? 0.95 : 0.5}
          className="fl c-ink"
        />
      ))}
      {[0, 12].map((n) => (
        <g key={n}>
          <Txt x={cx(n)} y={LEN_BASE + 17} size={12}>
            {`${n}칸`}
          </Txt>
          <Txt x={cx(n)} y={LEN_BASE + 33} size={11.5} tone="dim">
            {scientificPitch(midiOn('A', n))}
          </Txt>
        </g>
      ))}
      <Txt x={160} y={LEN_BASE + 17} size={11.5} tone="dim">
        반음 칸 수
      </Txt>
    </Svg>
  );
}
