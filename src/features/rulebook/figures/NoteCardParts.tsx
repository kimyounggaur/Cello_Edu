import { noteInfoAt } from '../../../lib/celloData';
import { handAssetId, handImageUrl } from '../../../lib/hands';
import { Badge, Svg, Txt } from './svg';

const INFO = noteInfoAt('A', 2);

/** 앱의 음 카드(NoteSheet)를 그대로 본떠 그리고 번호를 붙인 그림. 글자는 모두 noteInfoAt 값이다. */
export function NoteCardParts() {
  const finger = INFO.finger === 0 ? '개방현' : `${INFO.finger}번 손가락`;
  const facts: Array<[string, string]> = [
    ['주파수', `${INFO.frequencyHz.toFixed(2)} Hz`],
    ['반음 위치', `+${INFO.semitone}`],
    ['계이름', INFO.solfege],
  ];
  const cellX = [24, 118, 212];
  return (
    <Svg h={358}>
      <rect x={8} y={8} width={304} height={342} rx={16} className="panel" strokeWidth={1.2} />
      <rect x={145} y={15} width={30} height={4} rx={2} className="fl c-dim" />

      <Txt x={44} y={48} size={12.5} tone="acc" anchor="start" weight={800}>
        {`${INFO.string.ko} · ${INFO.position.ko}`}
      </Txt>
      <Txt x={44} y={76} size={22} anchor="start" weight={800}>
        {finger}
      </Txt>
      <Txt x={44} y={102} size={17} tone="acc" anchor="start" weight={800}>
        {`${INFO.scientific} / ${INFO.solfege}`}
      </Txt>

      <circle cx={270} cy={72} r={21} className="fl c-acc" />
      <path d="M 264 61 L 264 83 L 282 72 Z" className="fl c-bg" />

      <rect x={24} y={114} width={272} height={140} rx={12} fill="#17120d" stroke="#e6cb7e" strokeOpacity={0.25} />
      <image
        href={handImageUrl('left', handAssetId(INFO))}
        x={100}
        y={118}
        width={132}
        height={132}
        preserveAspectRatio="xMidYMid meet"
      />

      {facts.map(([label, value], index) => (
        <g key={label}>
          <rect x={cellX[index]} y={266} width={84} height={64} rx={10} className="chip-bg c-dim" />
          <Txt x={cellX[index] + 42} y={288} size={11.5} tone="dim">
            {label}
          </Txt>
          <Txt x={cellX[index] + 42} y={314} size={15} weight={800}>
            {value}
          </Txt>
        </g>
      ))}

      <Badge cx={26} cy={44} n={1} r={9} size={11} />
      <Badge cx={26} cy={70} n={2} r={9} size={11} />
      <Badge cx={26} cy={96} n={3} r={9} size={11} />
      <Badge cx={292} cy={50} n={4} r={9} size={11} />
      <Badge cx={34} cy={128} n={5} r={9} size={11} />
      <Badge cx={cellX[0] + 2} cy={266} n={6} r={9} size={11} />
      <Badge cx={cellX[1] + 2} cy={266} n={7} r={9} size={11} />
      <Badge cx={cellX[2] + 2} cy={266} n={8} r={9} size={11} />
    </Svg>
  );
}
