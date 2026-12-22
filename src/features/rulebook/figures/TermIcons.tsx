import type { ReactNode } from 'react';
import { type StringId, noteNameOf, positionById, stringById } from '../../../lib/celloData';
import { FINGER_NAMES } from '../../../lib/hands';
import { BoardShape, Chip, Keyboard, Ln, Marker, Txt } from './svg';
import { enName, keyboardLayout, makeBoard } from './geo';

/**
 * 용어 사전의 작은 그림(96×72). 한 용어에 하나씩 붙는다.
 * 장식이라 스크린리더에서는 숨기고, 옆의 용어 이름과 설명이 뜻을 전한다.
 * 점·건반처럼 "물건" 색은 앱 지판과 같은 고정색이라 어떤 테마에서도 같게 보인다.
 */
const GOLD = '#e6cb7e';
const WOOD = '#d9b27a';
const FINGERS = [1, 2, 3, 4] as const;

function Mini({ children }: { children: ReactNode }) {
  return (
    <svg className="rb-svg" viewBox="0 0 96 72" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/** 어두운 지판 바탕 */
function Backdrop({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={7} fill="#15110d" stroke="#5a574f" strokeWidth={1.2} />;
}

/** 작은 손가락 점. 어두운 바탕 위에서만 쓴다. */
function Dot({
  cx,
  cy,
  n,
  r = 6.5,
  fs = 9.5,
  ring = false,
  ghost = false,
}: {
  cx: number;
  cy: number;
  n?: number;
  r?: number;
  fs?: number;
  ring?: boolean;
  ghost?: boolean;
}) {
  if (ghost) {
    return <circle cx={cx} cy={cy} r={r} fill="#15110d" stroke="#b7ac92" strokeWidth={1.3} strokeDasharray="2.5 2" />;
  }
  return (
    <g>
      {ring && <circle cx={cx} cy={cy} r={r + 3.2} fill="none" stroke={GOLD} strokeWidth={1.6} opacity={0.65} />}
      <circle cx={cx} cy={cy} r={r} fill="#f4ecd8" stroke={ring ? GOLD : '#b7ac92'} strokeWidth={ring ? 2 : 1.2} />
      {n !== undefined && (
        <text
          x={cx}
          y={cy + fs * 0.36}
          textAnchor="middle"
          fontSize={fs}
          fontWeight={800}
          style={{ fill: '#211a12' }}
          className="mk"
        >
          {n}
        </text>
      )}
    </g>
  );
}

/** 어두운 바탕 위에서 보이는 금색 화살표 */
function GoldArrow({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 7;
  const p1 = `${x2 - head * Math.cos(angle - 0.5)} ${y2 - head * Math.sin(angle - 0.5)}`;
  const p2 = `${x2 - head * Math.cos(angle + 0.5)} ${y2 - head * Math.sin(angle + 0.5)}`;
  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2 - 4 * Math.cos(angle)}
        y2={y2 - 4 * Math.sin(angle)}
        stroke={GOLD}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <path d={`M ${x2} ${y2} L ${p1} L ${p2} Z`} fill={GOLD} />
    </g>
  );
}

const stringLine = (x: number, y1: number, y2: number) => (
  <line x1={x} y1={y1} x2={x} y2={y2} stroke={stringById('A').color} strokeWidth={1.6} />
);

/* ───────────── 악기와 손 ───────────── */

export function OpenStringIcon() {
  return (
    <Mini>
      <Backdrop x={6} y={2} w={60} h={68} />
      <rect x={14} y={8} width={44} height={6} rx={2} fill="#3a3935" stroke="#070707" />
      <path d="M 36 14 Q 52 37 36 60" fill="none" stroke={GOLD} strokeWidth={1.4} opacity={0.8} />
      <path d="M 36 14 Q 20 37 36 60" fill="none" stroke={GOLD} strokeWidth={1.4} opacity={0.8} />
      <line x1={36} y1={14} x2={36} y2={60} stroke={stringById('A').color} strokeWidth={2.4} strokeLinecap="round" />
      <rect x={14} y={60} width={44} height={6} rx={2} fill={WOOD} stroke="#6b4a22" />
      <Marker cx={81} cy={36} r={10} top="0" />
    </Mini>
  );
}

export function NutIcon() {
  const board = makeBoard({ cx: 48, top: 26, bottom: 70, count: 4, topGap: 7, bottomGap: 10, topPad: 7, bottomPad: 9 });
  return (
    <Mini>
      <BoardShape g={board} ids={['C', 'G', 'D', 'A']} />
      <rect
        x={board.left(26) - 7}
        y={17}
        width={board.right(26) - board.left(26) + 14}
        height={13}
        rx={4}
        fill="none"
        strokeWidth={1.8}
        className="ln c-acc"
      />
      <Txt x={48} y={11} size={11.5} tone="acc">
        너트
      </Txt>
    </Mini>
  );
}

export function BridgeIcon() {
  const ids: StringId[] = ['C', 'G', 'D', 'A'];
  /** 브리지 윗선(활처럼 휜 선)의 높이. 줄이 이 선에 닿아서 끝난다. */
  const archY = (x: number) => {
    const t = (x - 30) / 36;
    return 47 - 20 * t * (1 - t);
  };
  return (
    <Mini>
      <rect x={8} y={29} width={80} height={42} rx={14} fill="#6b4423" stroke="#2a180a" strokeWidth={1.2} />
      <rect x={26} y={1} width={44} height={33} rx={3} fill="#15110d" stroke="#5a574f" strokeWidth={1.2} />
      {ids.map((id, index) => {
        const x = 36 + index * 8;
        const string = stringById(id);
        return (
          <line
            key={id}
            x1={x}
            y1={1}
            x2={x}
            y2={archY(x)}
            stroke={string.color}
            strokeWidth={Math.max(1.2, string.gauge * 0.4)}
          />
        );
      })}
      <path d="M 30 47 Q 48 37 66 47 L 66 52 L 30 52 Z" fill={WOOD} stroke="#6b4a22" strokeWidth={1.2} />
      <rect x={24} y={35} width={48} height={20} rx={6} fill="none" stroke={GOLD} strokeWidth={1.6} />
      <text x={48} y={67} textAnchor="middle" fontSize={11} fontWeight={800} style={{ fill: '#f4ecd8' }} className="mk">
        브리지
      </text>
    </Mini>
  );
}

export function FingerNumbersIcon() {
  return (
    <Mini>
      <Backdrop x={2} y={10} w={92} h={32} />
      {FINGERS.map((finger, index) => (
        <Marker key={finger} cx={15 + index * 22} cy={26} r={10} top={String(finger)} />
      ))}
      {FINGERS.map((finger, index) => (
        <Txt key={finger} x={15 + index * 22} y={58} size={11.5} tone="dim">
          {FINGER_NAMES[finger].slice(0, 1)}
        </Txt>
      ))}
    </Mini>
  );
}

/* ───────────── 거리와 손 자리 ───────────── */

export function SemitoneIcon() {
  return (
    <Mini>
      <Keyboard x={4} y={6} whiteW={22} h={44} from={60} to={65} marks={{ 64: { fill: GOLD }, 65: { fill: GOLD } }} />
      <Txt x={48} y={66} size={11.5}>
        반음 1칸
      </Txt>
    </Mini>
  );
}

export function WholeToneIcon() {
  return (
    <Mini>
      <Keyboard x={9} y={6} whiteW={26} h={44} from={60} to={64} marks={{ 60: { fill: GOLD }, 62: { fill: GOLD } }} />
      <Txt x={48} y={66} size={11.5}>
        반음 2칸
      </Txt>
    </Mini>
  );
}

export function ClosedHandIcon() {
  const ys = [14, 29, 44, 59];
  return (
    <Mini>
      <Backdrop x={14} y={2} w={44} h={68} />
      {stringLine(36, 2, 70)}
      {ys.map((y, index) => (
        <Dot key={y} cx={36} cy={y} r={7} fs={10} n={index + 1} />
      ))}
      {[21.5, 36.5, 51.5].map((y) => (
        <g key={y}>
          <Ln x1={60} y1={y} x2={68} y2={y} tone="dim" />
          <Txt x={81} y={y + 4} size={11.5} tone="acc">
            +1
          </Txt>
        </g>
      ))}
    </Mini>
  );
}

export function PositionIcon() {
  const ys = [16, 29.5, 43, 56.5];
  return (
    <Mini>
      <Backdrop x={14} y={1} w={44} h={70} />
      {stringLine(36, 1, 71)}
      <rect x={21} y={6} width={30} height={60} rx={8} fill="none" stroke={GOLD} strokeWidth={2} />
      {ys.map((y, index) => (
        <Dot key={y} cx={36} cy={y} r={6} fs={9} n={index + 1} />
      ))}
      <MoveArrows />
    </Mini>
  );
}

/** 포지션 상자가 위아래로 움직인다는 뜻의 두 화살표(바탕 밖이라 테마 색을 따른다) */
function MoveArrows() {
  return (
    <g className="c-acc">
      <line x1={78} y1={36} x2={78} y2={17} strokeWidth={2} strokeLinecap="round" className="ln" />
      <path d="M 78 11 L 73.5 19 L 82.5 19 Z" className="fl" />
      <line x1={78} y1={36} x2={78} y2={55} strokeWidth={2} strokeLinecap="round" className="ln" />
      <path d="M 78 61 L 73.5 53 L 82.5 53 Z" className="fl" />
    </g>
  );
}

export function HalfPositionIcon() {
  const ys = [20, 33, 46, 59];
  return (
    <Mini>
      <Backdrop x={14} y={1} w={44} h={70} />
      {stringLine(36, 8, 71)}
      <rect x={18} y={3} width={36} height={5} rx={2} fill="#3a3935" stroke="#070707" />
      <rect x={21} y={11} width={30} height={58} rx={8} fill="none" stroke={GOLD} strokeWidth={2} />
      {ys.map((y, index) => (
        <Dot key={y} cx={36} cy={y} r={6} fs={9} n={index + 1} />
      ))}
      <Chip x={78} y={36} w={30} h={20} size={13}>
        {positionById('half').label}
      </Chip>
    </Mini>
  );
}

const SLOT = (k: number) => 9.5 + 13.2 * k;

/** 앞벌림·뒤벌림이 같이 쓰는 그림: 1번과 2번 사이가 한 칸 비어 있다. */
function GapStrip({ children }: { children: ReactNode }) {
  return (
    <>
      <Backdrop x={14} y={1} w={44} h={70} />
      {stringLine(36, 1, 71)}
      <Dot cx={36} cy={SLOT(0)} n={1} r={5.5} fs={8.5} />
      <Dot cx={36} cy={SLOT(1)} r={5.5} ghost />
      <Dot cx={36} cy={SLOT(2)} n={2} r={5.5} fs={8.5} />
      <Dot cx={36} cy={SLOT(3)} n={3} r={5.5} fs={8.5} />
      <Dot cx={36} cy={SLOT(4)} n={4} r={5.5} fs={8.5} />
      <Ln x1={44} y1={SLOT(1)} x2={62} y2={SLOT(1)} tone="dim" dash="2 3" />
      <text x={65} y={SLOT(1) - 1} fontSize={11} fontWeight={700} className="tx c-dim">
        <tspan x={65}>한 칸</tspan>
        <tspan x={65} dy={12}>
          비움
        </tspan>
      </text>
      {children}
    </>
  );
}

export function FrontExtensionIcon() {
  return (
    <Mini>
      <GapStrip>
        <GoldArrow x1={23} y1={SLOT(2) - 4} x2={23} y2={SLOT(4) + 6} />
      </GapStrip>
    </Mini>
  );
}

export function BackExtensionIcon() {
  return (
    <Mini>
      <GapStrip>
        <GoldArrow x1={23} y1={SLOT(1) + 2} x2={23} y2={SLOT(0) - 6} />
      </GapStrip>
    </Mini>
  );
}

export function RecommendedIcon() {
  const items = [
    { finger: 2, label: positionById('half').label },
    { finger: 1, label: positionById('p1').label },
    { finger: 3, label: positionById('p4').label },
  ];
  return (
    <Mini>
      <Backdrop x={2} y={20} w={92} h={34} />
      {items.map(({ finger, label }, index) => (
        <g key={label}>
          <Dot cx={18 + index * 30} cy={37} r={10} fs={12} n={finger} ring={index === 0} />
          <Txt x={18 + index * 30} y={68} size={12} tone="dim">
            {label}
          </Txt>
        </g>
      ))}
      <Chip x={18} y={8} w={36} h={16} size={11}>
        추천
      </Chip>
    </Mini>
  );
}

/* ───────────── 소리의 관계 ───────────── */

/** 건반 위 두 키(from, to)를 금색으로 칠하고 위에 괄호와 이름표를 얹는다. */
function KeyPair({
  low,
  high,
  whiteW,
  x,
  chip,
  caption,
}: {
  low: number;
  high: number;
  whiteW: number;
  x: number;
  chip: string;
  caption: string;
}) {
  const layout = keyboardLayout(x, low, high, whiteW);
  const x1 = layout.centerX(low);
  const x2 = layout.centerX(high);
  return (
    <Mini>
      <Keyboard
        x={x}
        y={18}
        whiteW={whiteW}
        h={34}
        from={low}
        to={high}
        marks={{ [low]: { fill: GOLD }, [high]: { fill: GOLD } }}
      />
      <path d={`M ${x1} 17 V 10 H ${x2} V 17`} fill="none" strokeWidth={1.6} className="ln c-acc" />
      <Chip x={(x1 + x2) / 2} y={10} w={38} h={16} size={11}>
        {chip}
      </Chip>
      <Txt x={48} y={67} size={11.5}>
        {caption}
      </Txt>
    </Mini>
  );
}

export function FifthIcon() {
  return <KeyPair low={60} high={67} whiteW={17} x={5} chip="×1.5" caption="반음 7칸" />;
}

export function OctaveIcon() {
  return <KeyPair low={60} high={72} whiteW={11} x={4} chip="×2" caption="반음 12칸" />;
}

export function EnharmonicIcon() {
  const x = 20;
  const bx = keyboardLayout(x, 60, 64, 24).centerX(61);
  const flat = noteNameOf(61).flat.replace('b', '♭');
  return (
    <Mini>
      <Keyboard x={x} y={26} whiteW={24} h={42} from={60} to={64} marks={{ 61: { fill: GOLD } }} />
      <Chip x={bx - 20} y={11} w={30} h={18} size={12}>
        {enName(61)}
      </Chip>
      <Chip x={bx + 20} y={11} w={30} h={18} size={12}>
        {flat}
      </Chip>
      <Txt x={bx} y={16} size={14}>
        =
      </Txt>
      <Ln x1={bx - 20} y1={20} x2={bx - 3} y2={27} tone="dim" />
      <Ln x1={bx + 20} y1={20} x2={bx + 3} y2={27} tone="dim" />
    </Mini>
  );
}

export function FrequencyIcon() {
  const points = Array.from({ length: 57 }, (_, index) => {
    const x = 6 + index * 1.5;
    const y = 24 - 13 * Math.sin(((x - 6) / 21) * 2 * Math.PI);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <Mini>
      <Ln x1={6} y1={24} x2={90} y2={24} tone="dim" w={1} dash="2 4" />
      <polyline points={points} fill="none" strokeWidth={2.2} strokeLinejoin="round" className="ln c-acc" />
      <Ln x1={6} y1={50} x2={90} y2={50} tone="ink" />
      <Ln x1={6} y1={45} x2={6} y2={55} tone="ink" />
      <Ln x1={90} y1={45} x2={90} y2={55} tone="ink" />
      <Txt x={48} y={68} size={11.5}>
        1초 동안 4번
      </Txt>
    </Mini>
  );
}

/** 악보의 활 기호: 내림활 ⊓, 올림활 V */
export function BowMarksIcon() {
  return (
    <Mini>
      <path d="M 14 50 V 24 H 38 V 50" fill="none" strokeWidth={4.5} className="ln c-acc" />
      <path d="M 58 24 L 70 50 L 82 24" fill="none" strokeWidth={4} className="ln c-acc" />
    </Mini>
  );
}
