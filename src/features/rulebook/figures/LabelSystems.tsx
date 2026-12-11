import { type LabelSystem, displayName, noteNameOf } from '../../../lib/celloData';
import { Chip, Marker, Svg, Txt } from './svg';
import { midiOn } from './geo';

/** 앱 헤더 선택 상자의 네 가지 방식(App.tsx의 option과 같은 순서·같은 글자). */
const OPTIONS: { system: LabelSystem; label: string }[] = [
  { system: 'solfegeFixed', label: '도레미' },
  { system: 'en', label: 'CDE' },
  { system: 'koLetter', label: '다라마' },
  { system: 'solfegeMovable', label: '이동도' },
];

const COL_X = [100, 156, 212, 268];
const ROWS = [
  { y: 100, semitone: 0, finger: '0', title: '개방현' },
  { y: 156, semitone: 1, finger: '1', title: '반음 1칸' },
];

/**
 * 같은 자리의 동그라미가 선택 상자 방식에 따라 어떤 글자로 바뀌는지.
 * 글자는 앱이 마커에 적는 것과 같은 함수(displayName)가 만든다.
 * 으뜸음(tonicPc)은 앱 설정 기본값인 C(0)이다.
 */
export function LabelSystems() {
  return (
    <Svg h={192}>
      <Chip x={160} y={14} w={190} tone="dim" size={11.5}>
        상단 헤더의 선택 상자
      </Chip>
      {OPTIONS.map((option, column) => (
        <Chip key={option.system} x={COL_X[column]} y={48} w={54} tone="ink" size={12.5}>
          {option.label}
        </Chip>
      ))}
      {ROWS.map((row) => {
        const midi = midiOn('A', row.semitone);
        return (
          <g key={row.title}>
            <Txt x={34} y={row.y + 4} size={11.5} tone="dim">
              {row.title}
            </Txt>
            {OPTIONS.map((option, column) => (
              <Marker
                key={option.system}
                cx={COL_X[column]}
                cy={row.y}
                r={17}
                top={row.finger}
                bottom={displayName(midi % 12, option.system, { prefer: 'sharp', tonicPc: 0 })}
                natural={noteNameOf(midi).isNatural}
              />
            ))}
          </g>
        );
      })}
    </Svg>
  );
}
