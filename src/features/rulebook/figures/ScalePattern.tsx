import { SCALES, displayName, scaleStepMidi, stringById } from '../../../lib/celloData';
import { Marker, Svg, Txt } from './svg';
import { isNatural } from './geo';

const X0 = 22;
const DX = 39.5;
const Y_BASE = 198;
const UNIT = 10.5;
const R = 14;

/** 다장조 1옥타브를 "한 줄에 0·1·3·4" 규칙으로 올라가는 계단으로 그린다. 높이는 반음 수에 비례한다. */
export function ScalePattern() {
  const scale = SCALES[0];
  const notes = scale.steps.map((step) => ({ step, midi: scaleStepMidi(step) }));
  const base = notes[0].midi;
  const xs = notes.map((_, index) => X0 + index * DX);
  const ys = notes.map(({ midi }) => Y_BASE - (midi - base) * UNIT);
  const groups = [
    { from: 0, to: 3 },
    { from: 4, to: 7 },
  ];
  return (
    <Svg h={262}>
      <Txt x={160} y={18} size={12.5} tone="dim">
        {scale.name}
      </Txt>
      <polyline
        points={xs.map((x, index) => `${x},${ys[index]}`).join(' ')}
        fill="none"
        strokeWidth={2.2}
        className="ln c-acc"
      />

      {notes.slice(0, -1).map(({ midi }, index) => {
        const diff = notes[index + 1].midi - midi;
        const mx = (xs[index] + xs[index + 1]) / 2;
        const my = (ys[index] + ys[index + 1]) / 2;
        return (
          <Txt key={midi} x={mx + 9} y={my + 17} size={12.5} tone={diff === 1 ? 'ok' : 'acc'}>
            {diff === 1 ? '반' : '온'}
          </Txt>
        );
      })}

      {notes.map(({ step, midi }, index) => (
        <Marker
          key={`${step.string}${step.finger}`}
          cx={xs[index]}
          cy={ys[index]}
          r={R}
          top={String(step.finger)}
          bottom={displayName(midi % 12, 'solfegeFixed')}
          natural={isNatural(midi)}
        />
      ))}

      {groups.map(({ from, to }) => {
        const x1 = xs[from] - R;
        const x2 = xs[to] + R;
        const string = stringById(notes[from].step.string);
        return (
          <g key={from}>
            <path d={`M ${x1} 222 v 6 H ${x2} v -6`} strokeWidth={1.6} className="ln c-dim" />
            <Txt x={(x1 + x2) / 2} y={246} size={12.5}>
              {`${string.ko} · ${notes
                .slice(from, to + 1)
                .map(({ step }) => step.finger)
                .join(' ')}`}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}
