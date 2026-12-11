import { STRINGS, SOLFEGE_FIXED, midiAt, noteNameOf, scientificPitch } from '../../../lib/celloData';
import { Keyboard, Txt, Svg, type KeyMark } from './svg';
import { keyboardLayout } from './geo';

const FROM = 36;
const TO = 57;
const WHITE_W = 24;
const X = 4;
const KEY_Y = 62;
const KEY_H = 84;

/** 피아노 건반 위에 네 개방현을 올린 그림. 건반은 C2~A3, 이웃한 현 사이는 반음 7칸(흰 건반 다섯 개)이다. */
export function PitchOnKeyboard() {
  const layout = keyboardLayout(X, FROM, TO, WHITE_W);
  const opens = STRINGS.map((string) => ({ string, midi: midiAt(string, 0) }));
  const marks: Record<number, KeyMark> = {};
  for (const { string, midi } of opens) marks[midi] = { text: string.id, color: string.color };
  return (
    <Svg h={190}>
      {opens.slice(0, -1).map(({ midi }, index) => {
        const next = opens[index + 1].midi;
        const x1 = layout.centerX(midi);
        const x2 = layout.centerX(next);
        const mid = (x1 + x2) / 2;
        return (
          <g key={midi}>
            <path
              d={`M ${x1} ${KEY_Y - 6} Q ${mid} ${KEY_Y - 34} ${x2} ${KEY_Y - 6}`}
              strokeWidth={1.8}
              className="ln c-acc"
            />
            <Txt x={mid} y={KEY_Y - 24} size={12} tone="acc">
              {`+${next - midi}칸`}
            </Txt>
          </g>
        );
      })}
      <Keyboard
        x={X}
        y={KEY_Y}
        whiteW={WHITE_W}
        h={KEY_H}
        from={FROM}
        to={TO}
        marks={marks}
        label={(midi) => {
          const name = noteNameOf(midi);
          return name.pc === 0 ? scientificPitch(midi) : name.sharp;
        }}
      />
      {opens.map(({ string, midi }) => (
        <Txt key={string.id} x={layout.centerX(midi)} y={KEY_Y + KEY_H + 36} size={12.5} tone="ink">
          {SOLFEGE_FIXED[noteNameOf(midi).sharp]}
        </Txt>
      ))}
    </Svg>
  );
}
