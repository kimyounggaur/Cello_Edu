import { STRINGS, freqOfMidi, midiAt } from '../../../lib/celloData';
import { Arrow, Svg, Txt } from './svg';

const COLS = [38, 122, 206, 290];
const BASE = 236;
const SCALE = 0.52;
const BAR_W = 46;

/** 네 줄의 소리 높이: 이웃한 줄은 +7칸이고 진동수는 약 1.5배씩 커진다. 숫자는 모두 celloData에서 계산한다. */
export function FifthsLadder() {
  const opens = STRINGS.map((string) => ({ string, midi: midiAt(string, 0), hz: freqOfMidi(midiAt(string, 0)) }));
  return (
    <Svg h={292}>
      {opens.map(({ string, hz }, index) => {
        const cx = COLS[index];
        const barH = hz * SCALE;
        return (
          <g key={string.id}>
            <circle cx={cx} cy={26} r={14} fill={string.color} stroke="#211a12" strokeWidth={1} />
            <text
              x={cx}
              y={31.4}
              textAnchor="middle"
              fontSize={15}
              fontWeight={800}
              style={{ fill: '#211a12' }}
              className="mk"
            >
              {string.id}
            </text>
            <rect
              x={cx - BAR_W / 2}
              y={BASE - barH}
              width={BAR_W}
              height={barH}
              rx={4}
              fill={string.color}
              opacity={0.9}
            />
            <line
              x1={cx - BAR_W / 2 - 4}
              y1={BASE}
              x2={cx + BAR_W / 2 + 4}
              y2={BASE}
              strokeWidth={1.5}
              className="ln c-dim"
            />
            <Txt x={cx} y={BASE + 20} size={15} weight={800}>
              {string.sci}
            </Txt>
            <Txt x={cx} y={BASE + 38} size={11.5} tone="dim">
              {`${hz.toFixed(2)} Hz`}
            </Txt>
          </g>
        );
      })}
      {opens.slice(0, -1).map(({ midi }, index) => {
        const next = opens[index + 1];
        const mid = (COLS[index] + COLS[index + 1]) / 2;
        const ratio = next.hz / opens[index].hz;
        return (
          <g key={midi}>
            <Txt x={mid} y={16} size={12} tone="acc">
              {`+${next.midi - midi}칸`}
            </Txt>
            <Arrow x1={COLS[index] + 20} y1={26} x2={COLS[index + 1] - 20} y2={26} tone="acc" w={2} head={8} />
            <Txt x={mid} y={46} size={12} tone="acc">
              {`×${ratio.toFixed(1)}`}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}
