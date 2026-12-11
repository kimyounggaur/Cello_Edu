import {
  POSITIONS,
  displayName,
  placementsForMidi,
  positionById,
  scientificPitch,
  stringById,
} from '../../../lib/celloData';
import { Badge, Chip, Svg, Txt } from './svg';
import { midiOn } from './geo';

const ROW_H = 50;
const ROW_Y0 = 38;
const ROW_INNER = ROW_H - 8;

/**
 * 같은 음을 낼 수 있는 자리가 여러 곳일 때, 앱이 어느 자리를 대표로 보여 주는지.
 * 목록과 순서는 앱과 같은 함수(placementsForMidi)가 정한 그대로고, 줄마다 적은 글은 앱의 "다른 운지" 칩과 같은 모양이다.
 * 예시는 A현 반음 2칸 자리의 음(B3).
 */
export function DefaultFingeringRule() {
  const midi = midiOn('A', 2);
  const list = placementsForMidi(midi);
  const bottom = ROW_Y0 + list.length * ROW_H;
  const order = POSITIONS.map((position) => (position.id === 'half' ? '하프' : position.ko.replace('포지션', ''))).join(
    ' → ',
  );
  return (
    <Svg h={bottom + 30}>
      <Txt x={160} y={20} size={13.5} weight={800}>
        {`${scientificPitch(midi)} · ${displayName(midi % 12, 'solfegeFixed')}를 낼 수 있는 자리 ${list.length}곳`}
      </Txt>
      {list.map((placement, index) => {
        const string = stringById(placement.string);
        const y = ROW_Y0 + index * ROW_H;
        const cy = y + ROW_INNER / 2;
        const chosen = index === 0;
        return (
          <g key={`${placement.string}${placement.position}${placement.finger}`}>
            <rect
              x={6}
              y={y}
              width={308}
              height={ROW_INNER}
              rx={12}
              className={`chip-bg ${chosen ? 'c-acc' : 'c-dim'}`}
            />
            <Badge cx={28} cy={cy} n={index + 1} r={11} size={13} />
            <Txt x={50} y={cy + 5} size={14} anchor="start" weight={800}>
              {`${string.ko} ${positionById(placement.position).ko} ${placement.finger}번`}
            </Txt>
            <Chip x={268} y={cy} w={84} tone={chosen ? 'acc' : 'dim'} size={12}>
              {chosen ? '추천' : '다른 운지'}
            </Chip>
          </g>
        );
      })}
      <Chip x={160} y={bottom + 14} w={296} tone="dim" size={11.5}>
        {`포지션이 낮은 순서: ${order}`}
      </Chip>
    </Svg>
  );
}
