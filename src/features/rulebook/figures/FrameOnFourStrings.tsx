import { STRINGS, displayName, positionById, semitoneFor } from '../../../lib/celloData';
import { BoardShape, Chip, Marker, Svg } from './svg';
import { isNatural, makeBoard, midiOn, semitoneY } from './geo';

const CX = 160;
const TOP = 44;
const STEP = 36;
const GAP = 56;
const FINGERS = [1, 2, 3, 4] as const;

/** 1포지션의 네 손가락 틀이 C·G·D·A 네 줄에서 똑같은 모양으로 놓이는 그림. 줄마다 개방현 음이 달라서 음 이름만 바뀐다. */
export function FrameOnFourStrings() {
  const p1 = positionById('p1');
  const spots = FINGERS.map((finger) => semitoneFor(p1, finger));
  const g = makeBoard({
    cx: CX,
    top: TOP,
    bottom: 268,
    count: 4,
    topGap: GAP,
    bottomGap: GAP,
    topPad: 34,
    bottomPad: 34,
  });
  const ids = STRINGS.map((string) => string.id);
  const frameTop = semitoneY(TOP, spots[0], STEP) - 22;
  const frameBottom = semitoneY(TOP, spots[3], STEP) + 22;
  return (
    <Svg h={308}>
      {STRINGS.map((string, index) => (
        <g key={string.id}>
          <circle cx={g.sx(index, TOP)} cy={22} r={11} fill={string.color} stroke="#211a12" strokeWidth={1} />
          <text
            x={g.sx(index, TOP)}
            y={26.6}
            textAnchor="middle"
            fontSize={13}
            fontWeight={800}
            style={{ fill: '#211a12' }}
            className="mk"
          >
            {string.id}
          </text>
        </g>
      ))}
      <BoardShape g={g} ids={ids} />
      <rect
        x={g.left(TOP) + 6}
        y={frameTop}
        width={g.right(TOP) - g.left(TOP) - 12}
        height={frameBottom - frameTop}
        rx={14}
        className="chip-bg c-acc"
      />
      {STRINGS.map((string, index) => (
        <g key={string.id}>
          <Marker
            cx={g.sx(index, TOP)}
            cy={semitoneY(TOP, 0, STEP)}
            r={13}
            top="0"
            bottom={displayName(string.pc, 'solfegeFixed')}
            natural={isNatural(string.midi)}
          />
          {FINGERS.map((finger, row) => {
            const midi = midiOn(string.id, spots[row]);
            return (
              <Marker
                key={finger}
                cx={g.sx(index, TOP)}
                cy={semitoneY(TOP, spots[row], STEP)}
                r={13}
                top={String(finger)}
                bottom={displayName(midi % 12, 'solfegeFixed')}
                natural={isNatural(midi)}
              />
            );
          })}
        </g>
      ))}
      <Chip x={CX} y={290} w={210}>
        1포지션: 네 줄 모두 같은 모양
      </Chip>
    </Svg>
  );
}
