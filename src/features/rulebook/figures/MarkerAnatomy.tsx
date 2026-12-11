import { noteInfoAt } from '../../../lib/celloData';
import { Ln, Lines, Marker, Svg } from './svg';

const TILE = { fill: '#15110d', stroke: '#5a574f' } as const;

/** 지판 동그라미 한 개를 크게 풀어 읽는 그림. 번호·계이름은 앱과 같은 함수(noteInfoAt)로 구한다. */
export function MarkerAnatomy() {
  const big = noteInfoAt('A', 2);
  const sharp = noteInfoAt('A', 4);
  const picked = noteInfoAt('A', 3);
  return (
    <Svg h={296}>
      <rect x={8} y={8} width={124} height={160} rx={10} fill={TILE.fill} stroke={TILE.stroke} strokeWidth={1.2} />
      <Marker cx={70} cy={88} r={40} top={String(big.finger)} bottom={big.solfege} natural={big.note.isNatural} />

      <circle cx={92} cy={68} r={3} className="fl c-acc" />
      <Ln x1={92} y1={68} x2={146} y2={46} tone="acc" />
      <Lines x={150} y={40} lines={['윗글자: 손가락 번호', '(0은 개방현)']} size={12.5} lh={16} anchor="start" />
      <circle cx={92} cy={112} r={3} className="fl c-acc" />
      <Ln x1={92} y1={112} x2={146} y2={130} tone="acc" />
      <Lines x={150} y={126} lines={['아랫글자: 음 이름', '(도레미·CDE·다라마)']} size={12.5} lh={16} anchor="start" />

      <rect x={8} y={186} width={304} height={62} rx={10} fill={TILE.fill} stroke={TILE.stroke} strokeWidth={1.2} />
      <Marker cx={56} cy={217} r={22} top={String(big.finger)} bottom={big.solfege} natural={big.note.isNatural} />
      <Marker
        cx={160}
        cy={217}
        r={22}
        top={String(sharp.finger)}
        bottom={sharp.solfege}
        natural={sharp.note.isNatural}
      />
      <Marker
        cx={264}
        cy={217}
        r={22}
        top={String(picked.finger)}
        bottom={picked.solfege}
        natural={picked.note.isNatural}
        ring
      />
      <Lines x={56} y={268} lines={['밝은 원', '♯·♭ 없는 음']} size={12} lh={15} />
      <Lines x={160} y={268} lines={['어두운 원', '♯·♭ 붙은 음']} size={12} lh={15} />
      <Lines x={264} y={268} lines={['금색 테두리', '지금 고른 자리']} size={12} lh={15} />
    </Svg>
  );
}
