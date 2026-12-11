import { STRINGS } from '../../../lib/celloData';
import { Svg, Txt } from './svg';

const CX = 150;
const NUT_Y = 64;
const BRIDGE_Y = 268;
const WOOD = '#8c4d25';
const WOOD_DARK = '#4a2410';

/** 현이 지판 위(너트)와 브리지에서 놓이는 가로 위치(가운데 기준). */
const AT_NUT = [-4.5, -1.5, 1.5, 4.5];
const AT_BRIDGE = [-13, -4.3, 4.3, 13];
const AT_TAIL = [-8, -2.7, 2.7, 8];

type Label = { y: number; text: string; side: 'l' | 'r'; from: [number, number]; accent?: boolean };

const LABELS: Label[] = [
  { y: 22, text: '스크롤', side: 'r', from: [CX + 11, 20] },
  { y: 62, text: '너트', side: 'r', from: [CX + 9, 63] },
  { y: 150, text: '지판', side: 'r', from: [CX + 10, 150], accent: true },
  { y: 262, text: '브리지', side: 'r', from: [CX + 23, 262] },
  { y: 304, text: '몸통', side: 'r', from: [CX + 48, 300] },
  { y: 372, text: '엔드핀', side: 'r', from: [CX + 4, 366] },
  { y: 40, text: '줄감개', side: 'l', from: [CX - 25, 36] },
  { y: 268, text: 'f자 구멍', side: 'l', from: [CX - 36, 266] },
  { y: 316, text: '테일피스', side: 'l', from: [CX - 10, 312] },
];

/** 첼로 각 부분의 이름. 지판(왼손이 닿는 곳)을 금색으로 강조한다. */
export function CelloAnatomy() {
  const stringX = (index: number, y: number) => {
    const t = (y - NUT_Y) / (BRIDGE_Y - NUT_Y);
    return CX + AT_NUT[index] + (AT_BRIDGE[index] - AT_NUT[index]) * t;
  };
  const body = [
    `M ${CX} 152`,
    `C ${CX + 22} 152 ${CX + 44} 160 ${CX + 44} 182`,
    `C ${CX + 44} 200 ${CX + 30} 208 ${CX + 30} 224`,
    `C ${CX + 30} 240 ${CX + 58} 246 ${CX + 58} 282`,
    `C ${CX + 58} 312 ${CX + 30} 328 ${CX} 328`,
    `C ${CX - 30} 328 ${CX - 58} 312 ${CX - 58} 282`,
    `C ${CX - 58} 246 ${CX - 30} 240 ${CX - 30} 224`,
    `C ${CX - 30} 208 ${CX - 44} 200 ${CX - 44} 182`,
    `C ${CX - 44} 160 ${CX - 22} 152 ${CX} 152 Z`,
  ].join(' ');
  return (
    <Svg h={392}>
      {/* 줄감개 상자와 스크롤 */}
      <polygon
        points={`${CX - 8},${NUT_Y} ${CX + 8},${NUT_Y} ${CX + 10},28 ${CX - 10},28`}
        fill="#6b3a1c"
        stroke={WOOD_DARK}
        strokeWidth={1.2}
      />
      <circle cx={CX} cy={19} r={11} fill={WOOD} stroke={WOOD_DARK} strokeWidth={1.2} />
      <circle cx={CX} cy={19} r={4.5} fill="none" stroke={WOOD_DARK} strokeWidth={1.4} />
      {[36, 50].map((y) => (
        <g key={y}>
          <rect
            x={CX - 25}
            y={y - 2.5}
            width={16}
            height={5}
            rx={2.5}
            fill="#2c2018"
            stroke="#0d0906"
            strokeWidth={0.8}
          />
          <rect
            x={CX + 9}
            y={y - 2.5}
            width={16}
            height={5}
            rx={2.5}
            fill="#2c2018"
            stroke="#0d0906"
            strokeWidth={0.8}
          />
        </g>
      ))}

      {/* 몸통 */}
      <path d={body} fill={WOOD} stroke={WOOD_DARK} strokeWidth={1.6} strokeLinejoin="round" />
      <path
        d={body}
        fill="none"
        stroke="#d89a5e"
        strokeOpacity={0.45}
        strokeWidth={1.2}
        transform={`translate(${CX} 240) scale(0.93) translate(${-CX} -240)`}
      />
      {/* f자 구멍 */}
      {[-1, 1].map((dir) => (
        <g key={dir}>
          <path
            d={`M ${CX + dir * 34} 244 C ${CX + dir * 26} 252 ${CX + dir * 27} 262 ${CX + dir * 31} 272 C ${CX + dir * 34} 280 ${CX + dir * 32} 288 ${CX + dir * 27} 292`}
            fill="none"
            stroke="#24100a"
            strokeWidth={2.8}
            strokeLinecap="round"
          />
          <circle cx={CX + dir * 34} cy={243} r={2.8} fill="#24100a" />
          <circle cx={CX + dir * 27} cy={293} r={2.8} fill="#24100a" />
        </g>
      ))}

      {/* 지판과 너트 */}
      <polygon
        points={`${CX - 6.5},${NUT_Y} ${CX + 6.5},${NUT_Y} ${CX + 15},246 ${CX - 15},246`}
        fill="#15110d"
        stroke="#e6cb7e"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <rect x={CX - 8} y={NUT_Y - 4} width={16} height={5} rx={1.5} fill="#3a3935" stroke="#070707" />

      {/* 테일피스, 브리지, 엔드핀 */}
      <polygon points={`${CX - 10},296 ${CX + 10},296 ${CX + 6},324 ${CX - 6},324`} fill="#1d1510" stroke="#070504" />
      <line x1={CX} y1={328} x2={CX} y2={370} stroke="#a3a3a3" strokeWidth={3.4} strokeLinecap="round" />
      <path
        d={`M ${CX - 23} 273 L ${CX - 23} 267 C ${CX - 23} 257 ${CX - 10} 252 ${CX} 252 C ${CX + 10} 252 ${CX + 23} 257 ${CX + 23} 267 L ${CX + 23} 273 L ${CX + 15} 273 L ${CX + 15} 268 C ${CX + 9} 264 ${CX - 9} 264 ${CX - 15} 268 L ${CX - 15} 273 Z`}
        fill="#d8c28a"
        stroke="#6b5a30"
        strokeWidth={1}
      />

      {/* 현 */}
      {STRINGS.map((string, index) => (
        <g key={string.id}>
          <line
            x1={stringX(index, NUT_Y)}
            y1={NUT_Y}
            x2={stringX(index, 262)}
            y2={262}
            stroke={string.color}
            strokeWidth={Math.max(1, string.gauge * 0.34)}
            strokeLinecap="round"
          />
          <line
            x1={stringX(index, 262)}
            y1={262}
            x2={CX + AT_TAIL[index]}
            y2={298}
            stroke={string.color}
            strokeWidth={Math.max(1, string.gauge * 0.34)}
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* 이름표 */}
      {LABELS.map((label) => {
        const right = label.side === 'r';
        const edge = right ? 222 : 78;
        const tone = label.accent ? 'acc' : 'ink';
        return (
          <g key={label.text}>
            <line
              x1={label.from[0]}
              y1={label.from[1]}
              x2={edge}
              y2={label.y - 4}
              strokeWidth={1.2}
              className={`ln c-${label.accent ? 'acc' : 'dim'}`}
            />
            <circle cx={label.from[0]} cy={label.from[1]} r={2.4} className={`fl c-${label.accent ? 'acc' : 'dim'}`} />
            <Txt x={right ? edge + 5 : edge - 5} y={label.y} size={13} anchor={right ? 'start' : 'end'} tone={tone}>
              {label.text}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}
