import {
  displayName,
  freqOfMidi,
  placementsForMidi,
  positionById,
  scientificPitch,
  stringById,
} from '../../../lib/celloData';
import { BoardShape, Chip, Ln, Lines, Marker, Svg } from './svg';
import { isNatural, makeBoard, midiOn, semitoneY } from './geo';

const TOP = 40;
const STEP = 22;
const R = 12.5;
const LEFT_X = 66;
const RIGHT_X = 214;

/**
 * 같은 소리가 두 군데에서 나는 경우: A현 개방현 A3 = D현에서 반음 7칸 위.
 * 이웃한 줄이 5도(반음 7칸) 간격이라서, 낮은 줄의 높은 자리가 높은 줄의 개방현과 만난다.
 */
export function SamePitchAcrossStrings() {
  const midi = midiOn('A', 0);
  const dSemitone = midi - stringById('D').midi;
  const fingerings = placementsForMidi(midi).filter((placement) => placement.string === 'D');
  const first = fingerings[0];
  const label = displayName(midi % 12, 'solfegeFixed');
  const aY = semitoneY(TOP, 0, STEP);
  const dY = semitoneY(TOP, dSemitone, STEP);
  const boardBottom = dY + 28;
  // 점선은 두 마커의 테두리(반지름 + 링 + 여유)에서 시작해서 끝나고, 가운데 "=" 라벨 둘레만큼 비운다.
  const edge = R + 8;
  const length = Math.hypot(RIGHT_X - LEFT_X, dY - aY);
  const unit = { x: (RIGHT_X - LEFT_X) / length, y: (dY - aY) / length };
  const from = { x: LEFT_X + unit.x * edge, y: aY + unit.y * edge };
  const to = { x: RIGHT_X - unit.x * edge, y: dY - unit.y * edge };
  const join = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const gap = { x: unit.x * 22, y: unit.y * 22 };
  const alsoText = fingerings
    .map((placement) => `${positionById(placement.position).ko} ${placement.finger}번`)
    .join(' 또는 ');
  const boards = [
    { cx: LEFT_X, id: 'A' as const, cy: aY, finger: '0', caption: ['A현', '개방현'] },
    { cx: RIGHT_X, id: 'D' as const, cy: dY, finger: String(first.finger), caption: ['D현', `반음 ${dSemitone}칸`] },
  ];
  return (
    <Svg h={boardBottom + 62}>
      <Chip x={160} y={14} w={252}>
        {`같은 소리: ${scientificPitch(midi)} · ${label} · ${freqOfMidi(midi).toFixed(2)} Hz`}
      </Chip>
      {boards.map(({ cx, id, cy, finger, caption }) => {
        const g = makeBoard({
          cx,
          top: TOP,
          bottom: boardBottom,
          count: 1,
          topGap: 0,
          bottomGap: 0,
          topPad: 22,
          bottomPad: 24,
        });
        return (
          <g key={id}>
            <BoardShape g={g} ids={[id]} />
            <Marker cx={cx} cy={cy} r={R} top={finger} bottom={label} natural={isNatural(midi)} ring />
            <Lines x={cx} y={boardBottom + 20} lines={caption} size={12.5} lh={16} />
          </g>
        );
      })}
      {/* 마커에서 마커로 잇는 점선. "=" 라벨 자리는 비워 둬서 선이 글자를 가로지르지 않게 한다. */}
      {[0, 1].map((part) => (
        <Ln
          key={part}
          x1={part === 0 ? from.x : join.x + gap.x}
          y1={part === 0 ? from.y : join.y + gap.y}
          x2={part === 0 ? join.x - gap.x : to.x}
          y2={part === 0 ? join.y - gap.y : to.y}
          tone="acc"
          w={1.6}
          dash="4 4"
        />
      ))}
      <Chip x={join.x} y={join.y} w={34} h={30} size={20}>
        =
      </Chip>
      <Lines x={RIGHT_X} y={boardBottom + 52} lines={[`(${alsoText})`]} size={11} tone="dim" weight={600} />
    </Svg>
  );
}
