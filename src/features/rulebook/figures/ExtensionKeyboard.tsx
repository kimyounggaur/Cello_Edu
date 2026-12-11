import {
  positionById,
  semitoneFor,
  semitoneForBackExt,
  semitoneForExtended,
  type Finger,
} from '../../../lib/celloData';
import { Keyboard, Svg, Txt, type KeyMark } from './svg';
import { enName, midiOn } from './geo';

const FROM = midiOn('A', 0);
const TO = FROM + 7;
const WHITE_W = 44;
const X = 82;
const KEY_H = 58;
const ROW_Y = [14, 100, 186];
const FINGERS: Finger[] = [1, 2, 3, 4];

const KINDS = [
  { title: '닫힌 손', spot: semitoneFor },
  { title: '앞벌림', spot: semitoneForExtended },
  { title: '뒤벌림', spot: semitoneForBackExt },
];

/** 같은 세 가지 손 모양을 피아노 건반 위에 올린 그림. 벌림은 건반 한 개를 "건너뛰는" 것으로 보인다. */
export function ExtensionKeyboard() {
  const p1 = positionById('p1');
  return (
    <Svg h={ROW_Y[2] + KEY_H + 40}>
      {KINDS.map(({ title, spot }, row) => {
        const marks: Record<number, KeyMark> = {};
        for (const finger of FINGERS) marks[midiOn('A', spot(p1, finger))] = { text: String(finger) };
        const last = row === KINDS.length - 1;
        return (
          <g key={title}>
            <Txt x={44} y={ROW_Y[row] + KEY_H / 2 + 4.5} size={12.5} tone="acc" weight={800}>
              {title}
            </Txt>
            <Keyboard
              x={X}
              y={ROW_Y[row]}
              whiteW={WHITE_W}
              h={KEY_H}
              from={FROM}
              to={TO}
              marks={marks}
              label={last ? (midi) => enName(midi) : undefined}
            />
          </g>
        );
      })}
    </Svg>
  );
}
