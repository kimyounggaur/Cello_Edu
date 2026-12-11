import { FINGER_NAMES } from '../../../lib/hands';
import { Badge, Lines, Svg, Txt } from './svg';

const SKIN = '#d9a98a';
const EDGE = '#5b3a28';
const FINGER_W = 27;
const FINGER_BOTTOM = 216;

const FINGERS = [
  { n: 1 as const, cx: 118, top: 98 },
  { n: 2 as const, cx: 148, top: 84 },
  { n: 3 as const, cx: 178, top: 96 },
  { n: 4 as const, cx: 208, top: 124 },
];

/** 손바닥 쪽에서 본 왼손. 윤곽은 "겹친 도형 테두리를 지우는" 방식으로 하나의 실루엣처럼 보이게 한다. */
function Shapes({ paint }: { paint: 'edge' | 'skin' }) {
  const style =
    paint === 'edge'
      ? { fill: EDGE, stroke: EDGE, strokeWidth: 3.6, strokeLinejoin: 'round' as const }
      : { fill: SKIN, stroke: 'none' };
  return (
    <g style={style}>
      <rect x={45} y={204} width={78} height={28} rx={14} transform="rotate(45 84 218)" />
      <rect x={100} y={176} width={132} height={96} rx={30} />
      {FINGERS.map((finger) => (
        <rect
          key={finger.n}
          x={finger.cx - FINGER_W / 2}
          y={finger.top}
          width={FINGER_W}
          height={FINGER_BOTTOM - finger.top}
          rx={FINGER_W / 2}
        />
      ))}
    </g>
  );
}

/** 왼손 손가락 번호: 검지 1 · 중지 2 · 약지 3 · 새끼 4. 엄지는 번호가 없다. */
export function HandDiagram() {
  return (
    <Svg h={306}>
      <Shapes paint="edge" />
      <Shapes paint="skin" />
      {/* 손가락 마디 선 */}
      <g strokeWidth={1.3} strokeLinecap="round" stroke={EDGE} strokeOpacity={0.45} fill="none">
        {FINGERS.map((finger) => (
          <g key={finger.n}>
            <path d={`M ${finger.cx - 8} ${finger.top + 40} h 16`} />
            <path d={`M ${finger.cx - 8} ${finger.top + 62} h 16`} />
          </g>
        ))}
      </g>
      {FINGERS.map((finger) => (
        <g key={finger.n}>
          <Txt x={finger.cx} y={finger.top - 36} size={12.5}>
            {FINGER_NAMES[finger.n]}
          </Txt>
          <Badge cx={finger.cx} cy={finger.top - 15} n={finger.n} r={11} size={13} />
        </g>
      ))}
      <Lines x={46} y={264} lines={['엄지', '(번호 없음)']} size={12} lh={15} />
      <Txt x={166} y={296} size={12} tone="dim">
        왼손 · 손바닥 쪽에서 본 모습
      </Txt>
    </Svg>
  );
}
