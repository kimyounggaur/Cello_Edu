import { displayName, positionById, semitoneFor } from '../../../lib/celloData';
import { BoardShape, Chip, Lines, Marker, Svg, Txt } from './svg';
import { enName, isNatural, makeBoard, midiOn, semitoneY } from './geo';

const CX = 96;
const TOP = 38;
const STEP = 34;
const R = 14;
const FINGERS = [1, 2, 3, 4] as const;

/** A현 1포지션에서 닫힌 손: 개방현 → 1번은 온음(반음 2칸), 1·2·3·4번 사이는 모두 반음 한 칸. */
export function ClosedHandSemitones() {
  const p1 = positionById('p1');
  const spots = [0, ...FINGERS.map((finger) => semitoneFor(p1, finger))];
  const g = makeBoard({ cx: CX, top: TOP, bottom: 252, count: 1, topGap: 0, bottomGap: 0, topPad: 22, bottomPad: 24 });
  const ys = spots.map((n) => semitoneY(TOP, n, STEP));
  return (
    <Svg h={266}>
      <Chip x={160} y={14} w={128} tone="dim">
        A현 · 1포지션
      </Chip>
      <BoardShape g={g} ids={['A']} />
      {spots.map((n, index) => {
        const midi = midiOn('A', n);
        return (
          <g key={n}>
            <Marker
              cx={CX}
              cy={ys[index]}
              r={R}
              top={index === 0 ? '0' : String(FINGERS[index - 1])}
              bottom={displayName(midi % 12, 'solfegeFixed')}
              natural={isNatural(midi)}
            />
            <Txt x={CX - 30} y={ys[index] + 4.5} size={12.5} anchor="end">
              {`${enName(midi)} · ${displayName(midi % 12, 'solfegeFixed')}`}
            </Txt>
          </g>
        );
      })}

      {/* 사이 간격: 마커 중심끼리 ] 괄호 */}
      {spots.slice(0, -1).map((n, index) => {
        const y1 = ys[index];
        const y2 = ys[index + 1];
        const diff = spots[index + 1] - n;
        return (
          <g key={n}>
            <path d={`M ${CX + 24} ${y1} h 8 V ${y2} h -8`} strokeWidth={1.6} className="ln c-acc" />
            <Txt x={CX + 40} y={(y1 + y2) / 2 + 4.5} size={12.5} anchor="start" tone="acc">
              {diff === 1 ? '반음' : `온음 (반음 ${diff}칸)`}
            </Txt>
          </g>
        );
      })}

      {/* 닫힌 손 묶음 괄호: 1·2·3·4번 */}
      <path d={`M 252 ${ys[1] - 10} h 6 V ${ys[4] + 10} h -6`} strokeWidth={1.8} className="ln c-ink" />
      <Lines x={266} y={(ys[1] + ys[4]) / 2 - 4} lines={['닫힌 손', FINGERS.join('·')]} size={12} anchor="start" />
    </Svg>
  );
}
