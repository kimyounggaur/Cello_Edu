import { SCALES, displayName, scaleStepMidi } from '../../../lib/celloData';
import { Chip, Lines, Svg, Txt } from './svg';
import { enName } from './geo';

const SCALE = SCALES[1]; // 사장조(G Major) 1옥타브
const MIDIS = SCALE.steps.map(scaleStepMidi);
const X0 = 68;
const CELL = 31;
const ROWS = [
  { title: '영문', y: 52, text: (midi: number) => enName(midi) },
  { title: '고정도', y: 94, text: (midi: number) => displayName(midi % 12, 'solfegeFixed') },
  {
    title: '이동도',
    y: 136,
    text: (midi: number) => displayName(midi % 12, 'solfegeMovable', { tonicPc: SCALE.tonicPc }),
  },
];
const DO = '도';

/**
 * 같은 음계를 고정도와 이동도로 읽으면 "도"가 어디에 오는지가 달라진다.
 * 음은 앱의 사장조 음계(SCALES)에서 가져오고, 글자는 앱의 displayName이 만든다.
 */
export function FixedVsMovable() {
  return (
    <Svg h={218}>
      <Chip x={160} y={16} w={210} tone="dim" size={11.5}>
        {SCALE.name.split(' · ')[0]} 음계로 읽기
      </Chip>
      {ROWS.map((row) => (
        <g key={row.title}>
          <Txt x={34} y={row.y + 5} size={12.5}>
            {row.title}
          </Txt>
          {MIDIS.map((midi, index) => {
            const text = row.text(midi);
            const isDo = row.title !== '영문' && text === DO;
            const cx = X0 + CELL * index + CELL / 2;
            return (
              <g key={`${midi}-${index}`}>
                <rect
                  x={cx - 13.5}
                  y={row.y - 16}
                  width={27}
                  height={32}
                  rx={8}
                  className={isDo ? 'fl c-acc' : 'chip-bg c-dim'}
                />
                <Txt x={cx} y={row.y + 5} size={text.length > 1 ? 11 : 13} tone={isDo ? 'bg' : 'ink'} weight={800}>
                  {text}
                </Txt>
              </g>
            );
          })}
        </g>
      ))}
      <Lines
        x={160}
        y={180}
        lines={['고정도: 도는 언제나 C예요.', `이동도: 도가 그 조의 으뜸음(여기서는 ${enName(MIDIS[0])})이에요.`]}
        size={12.5}
        lh={20}
      />
    </Svg>
  );
}
