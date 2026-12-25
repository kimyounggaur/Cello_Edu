import { STRINGS } from '../../../lib/celloData';
import { Arrow, BoardShape, Chip, Ln, Lines, Svg, Txt } from './svg';
import { makeBoard } from './geo';

const TOP = 80;
const BOTTOM = 268;

/** 앞에서 마주 본 지판: 왼쪽부터 C·G·D·A(연주자가 내려다보면 거꾸로 A·D·G·C), 위가 너트(낮은 음), 아래로 갈수록 높은 소리. */
export function BoardOrientation() {
  const g = makeBoard({
    cx: 168,
    top: TOP,
    bottom: BOTTOM,
    count: 4,
    topGap: 24,
    bottomGap: 42,
    topPad: 12,
    bottomPad: 15,
  });
  return (
    <Svg h={292}>
      <Chip x={168} y={14} w={132} tone="dim">
        정면에서 본 지판
      </Chip>

      {STRINGS.map((string, index) => (
        <g key={string.id}>
          <circle cx={g.sx(index, TOP)} cy={52} r={10.5} fill={string.color} stroke="#211a12" strokeWidth={1} />
          <text
            x={g.sx(index, TOP)}
            y={56.6}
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
      <BoardShape g={g} ids={STRINGS.map((string) => string.id)} />

      {/* 왼쪽: 소리 높낮이 */}
      <Txt x={42} y={104} size={12} tone="dim">
        낮은 음
      </Txt>
      <Arrow x1={42} y1={114} x2={42} y2={246} tone="acc" w={2.2} head={9} />
      <Txt x={42} y={268} size={12} tone="acc">
        높은 음
      </Txt>

      {/* 오른쪽: 부위 */}
      <Ln x1={g.right(TOP) + 8} y1={TOP} x2={246} y2={TOP} tone="dim" dash="3 4" />
      <Lines x={252} y={TOP - 3} lines={['너트', '(지판 윗끝)']} size={12} anchor="start" />
      <Ln x1={g.right(BOTTOM - 20) + 8} y1={BOTTOM - 20} x2={246} y2={BOTTOM - 20} tone="dim" dash="3 4" />
      <Lines x={252} y={BOTTOM - 23} lines={['몸통 쪽', '(브리지)']} size={12} anchor="start" />
    </Svg>
  );
}
