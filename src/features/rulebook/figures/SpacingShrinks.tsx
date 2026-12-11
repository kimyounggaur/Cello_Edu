import { positionById } from '../../../lib/celloData';
import { STRING_LENGTH_CM } from './geo';
import { Arrow, Lines, Svg, Txt } from './svg';

const X0 = 18;
const AXIS_W = 284;
const NECK_TOP = 112;
const NECK_H = 44;

/** 너트에서 반음 n칸 떨어진 곳까지의 거리(cm). 줄이 반음마다 2^(−1/12)배로 짧아지기 때문이다. */
const distanceCm = (n: number) => STRING_LENGTH_CM * (1 - Math.pow(2, -n / 12));

const SHOWN = ['p1', 'p4'] as const;

/** 반음 눈금이 위로 갈수록 촘촘해지는 그림. 1번→4번 손가락이 차지하는 폭(cm)은 같은 식으로 계산한다. */
export function SpacingShrinks() {
  const scale = AXIS_W / distanceCm(12);
  const x = (n: number) => X0 + distanceCm(n) * scale;
  return (
    <Svg h={236}>
      <rect x={X0 - 4} y={NECK_TOP} width={AXIS_W + 8} height={NECK_H} rx={4} fill="#15110d" stroke="#5a574f" />
      <rect x={X0 - 6} y={NECK_TOP - 3} width={5} height={NECK_H + 6} rx={1.5} fill="#3a3935" stroke="#070707" />
      <line x1={X0} y1={NECK_TOP + 15} x2={X0 + AXIS_W} y2={NECK_TOP + 15} stroke="#E0D8C6" strokeWidth={1.6} />
      <line x1={X0} y1={NECK_TOP + 29} x2={X0 + AXIS_W} y2={NECK_TOP + 29} stroke="#D6CDBA" strokeWidth={2} />
      {Array.from({ length: 13 }, (_, n) => n).map((n) => (
        <g key={n}>
          <line
            x1={x(n)}
            y1={NECK_TOP - 6}
            x2={x(n)}
            y2={NECK_TOP + NECK_H + 6}
            strokeWidth={n === 0 ? 0 : 1.4}
            opacity={0.85}
            className="ln c-acc"
          />
          <Txt x={x(n)} y={NECK_TOP + NECK_H + 24} size={11} tone="dim">
            {n}
          </Txt>
        </g>
      ))}
      <Txt x={X0} y={NECK_TOP + NECK_H + 42} size={11.5} anchor="start" tone="dim">
        숫자 = 너트에서 반음 몇 칸
      </Txt>

      {SHOWN.map((id) => {
        const position = positionById(id);
        const from = position.firstFingerSemitone;
        const to = from + 3;
        const x1 = x(from);
        const x2 = x(to);
        const cm = distanceCm(to) - distanceCm(from);
        return (
          <g key={id}>
            <path d={`M ${x1} ${NECK_TOP - 12} v -8 H ${x2} v 8`} strokeWidth={1.8} className="ln c-ink" />
            <Lines
              x={(x1 + x2) / 2}
              y={NECK_TOP - 52}
              lines={[position.ko, `1→4번 약 ${cm.toFixed(1)}cm`]}
              size={12}
              lh={16}
            />
          </g>
        );
      })}

      <Arrow
        x1={X0 + 12}
        y1={NECK_TOP + NECK_H + 64}
        x2={X0 + AXIS_W - 6}
        y2={NECK_TOP + NECK_H + 64}
        tone="acc"
        w={2}
        head={8}
      />
      <Txt x={X0 + AXIS_W / 2} y={NECK_TOP + NECK_H + 84} size={12} tone="acc">
        몸통 쪽으로 갈수록 눈금 간격이 좁아져요
      </Txt>
    </Svg>
  );
}
