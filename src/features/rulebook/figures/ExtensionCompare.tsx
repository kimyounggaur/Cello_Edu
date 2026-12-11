import {
  positionById,
  semitoneFor,
  semitoneForBackExt,
  semitoneForExtended,
  type Finger,
} from '../../../lib/celloData';
import { BoardShape, Lines, Marker, Svg, Txt } from './svg';
import { enName, isNatural, makeBoard, midiOn, semitoneY } from './geo';

const COLS = [74, 170, 266];
const TOP = 40;
const STEP = 30;
const FINGERS: Finger[] = [1, 2, 3, 4];
const ROWS = [1, 2, 3, 4, 5, 6];

const KINDS = [
  { title: '닫힌 손', spot: semitoneFor, moved: [] as Finger[] },
  { title: '앞벌림', spot: semitoneForExtended, moved: [2, 3, 4] as Finger[] },
  { title: '뒤벌림', spot: semitoneForBackExt, moved: [1] as Finger[] },
];

/** 같은 1포지션에서 닫힌 손·앞벌림·뒤벌림이 A현 위에 놓이는 자리를 같은 눈금으로 나란히 비교한다. */
export function ExtensionCompare() {
  const p1 = positionById('p1');
  return (
    <Svg h={332}>
      {ROWS.map((n) => (
        <g key={n}>
          <line
            x1={6}
            y1={semitoneY(TOP, n, STEP)}
            x2={314}
            y2={semitoneY(TOP, n, STEP)}
            strokeWidth={1}
            strokeDasharray="3 4"
            opacity={0.3}
            className="ln c-dim"
          />
          <Txt x={6} y={semitoneY(TOP, n, STEP) + 4} size={11} tone="dim" anchor="start">
            {enName(midiOn('A', n))}
          </Txt>
        </g>
      ))}
      {KINDS.map(({ title, spot, moved }, column) => {
        const cx = COLS[column];
        const g = makeBoard({
          cx,
          top: TOP,
          bottom: 262,
          count: 1,
          topGap: 0,
          bottomGap: 0,
          topPad: 20,
          bottomPad: 22,
        });
        const spots = FINGERS.map((finger) => spot(p1, finger));
        const gap12 = spots[1] - spots[0];
        const span = spots[3] - spots[0];
        return (
          <g key={title}>
            <BoardShape g={g} ids={['A']} />
            {FINGERS.map((finger, index) => (
              <Marker
                key={finger}
                cx={cx}
                cy={semitoneY(TOP, spots[index], STEP)}
                r={11.5}
                top={String(finger)}
                natural={isNatural(midiOn('A', spots[index]))}
                ring={moved.includes(finger)}
              />
            ))}
            <Txt x={cx} y={286} size={13.5} tone="acc" weight={800}>
              {title}
            </Txt>
            <Lines
              x={cx}
              y={303}
              lines={[`1→2번 ${gap12 === 1 ? '반음' : '온음'}`, `1→4번 반음 ${span}칸`]}
              size={11.5}
              lh={16}
              tone="dim"
            />
          </g>
        );
      })}
    </Svg>
  );
}
