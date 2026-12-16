import { type ReactNode, useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Lines, Ln, Svg, Txt, type Tone } from '../../rulebook/figures/svg';
import { type Crop, FIG_W, type Theme, type Tx, panelHeight, wrapText } from './layout';
import '../../rulebook/rulebook.css';
import '../manual.css';

/**
 * 매뉴얼 삽화의 기본 부품.
 *
 * - Panel: 앱 화면(360×740 좌표)의 한 부분을 잘라 (x, y, w) 자리에 맞춰 보여 준다. 여러 장을 한 삽화에 나란히 놓을 수 있다.
 * - Shot: Panel 하나로 삽화 한 장을 만든다.
 * - Pin: 화면 위에 올리는 번호표. 본문의 번호 목록과 짝을 이룬다.
 * - Ico: 앱이 실제로 쓰는 lucide 아이콘을 SVG 안에 그린다(앱과 같은 모양).
 */

export function Panel({
  x = 0,
  y = 0,
  w = FIG_W,
  crop,
  theme,
  radius = 10,
  frame = true,
  children,
  over,
}: {
  x?: number;
  y?: number;
  w?: number;
  crop: Crop;
  /** 이 패널만 어두운/밝은 테마로 그린다. 생략하면 지금 앱 테마를 따른다. */
  theme?: Theme;
  radius?: number;
  frame?: boolean;
  children: ReactNode;
  /** 삽화 좌표로 그리는 덧그림(번호표·화살표). t로 화면 좌표를 바꾼다. */
  over?: (t: Tx) => ReactNode;
}) {
  const uid = useId().replace(/:/g, '');
  const s = w / crop.w;
  const h = crop.h * s;
  const t: Tx = { s, x: (v) => x + (v - crop.x) * s, y: (v) => y + (v - crop.y) * s };
  return (
    <g className={theme ? `m-${theme}` : undefined}>
      <defs>
        <clipPath id={`p${uid}`}>
          <rect x={x} y={y} width={w} height={h} rx={radius} />
        </clipPath>
      </defs>
      <g clipPath={`url(#p${uid})`}>
        <rect x={x} y={y} width={w} height={h} className="m-screen" />
        <g transform={`translate(${x} ${y}) scale(${s}) translate(${-crop.x} ${-crop.y})`}>{children}</g>
      </g>
      {frame && <rect x={x + 0.75} y={y + 0.75} width={w - 1.5} height={h - 1.5} rx={radius} className="m-frame" />}
      {over?.(t)}
    </g>
  );
}

export function Shot({
  crop,
  theme,
  over,
  children,
}: {
  crop: Crop;
  theme?: Theme;
  over?: (t: Tx) => ReactNode;
  children: ReactNode;
}) {
  return (
    <Svg h={Math.ceil(panelHeight(crop))}>
      <Panel crop={crop} theme={theme} over={over}>
        {children}
      </Panel>
    </Svg>
  );
}

export function Pin({ t, n, x, y, r = 10 }: { t: Tx; n: number | string; x: number; y: number; r?: number }) {
  const cx = t.x(x);
  const cy = t.y(y);
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} className="m-pin" />
      <Txt x={cx} y={cy + 4.3} size={12} tone="bg">
        {n}
      </Txt>
    </g>
  );
}

/** 화면의 한 구역을 둘러싸는 테두리(화면 좌표). Pin과 함께 구역을 가리킬 때 쓴다. */
export function Zone({ t, x, y, w, h, r = 12 }: { t: Tx; x: number; y: number; w: number; h: number; r?: number }) {
  return <rect x={t.x(x)} y={t.y(y)} width={w * t.s} height={h * t.s} rx={r * t.s} className="m-hl" />;
}

/** 번호표 여러 개: [번호, x, y] 목록 (모두 화면 좌표) */
export function Pins({ t, items, r }: { t: Tx; items: Array<[number | string, number, number]>; r?: number }) {
  return (
    <>
      {items.map(([n, x, y]) => (
        <Pin key={n} t={t} n={n} x={x} y={y} r={r} />
      ))}
    </>
  );
}

/** 앱에서 쓰는 lucide 아이콘. size는 그리는 좌표계의 단위다. */
export function Ico({
  icon: Icon,
  x,
  y,
  size = 18,
  tone = 'ink',
  sw = 2,
  color,
}: {
  icon: LucideIcon;
  x: number;
  y: number;
  size?: number;
  tone?: Tone | 'bad';
  sw?: number;
  /** 테마와 상관없이 쓸 고정색(금색 버튼 위의 어두운 아이콘 등) */
  color?: string;
}) {
  return (
    <g className={color ? undefined : `c-${tone}`} style={color ? { color } : undefined}>
      <Icon x={x} y={y} size={size} strokeWidth={sw} aria-hidden />
    </g>
  );
}

/** 아이콘을 가운데 놓는 편의 버전 */
export function IcoC({
  icon,
  cx,
  cy,
  size = 18,
  tone = 'ink',
  sw = 2,
  color,
}: {
  icon: LucideIcon;
  cx: number;
  cy: number;
  size?: number;
  tone?: Tone | 'bad';
  sw?: number;
  color?: string;
}) {
  return <Ico icon={icon} x={cx - size / 2} y={cy - size / 2} size={size} tone={tone} sw={sw} color={color} />;
}

/** Txt와 같지만 '주의' 빨강(bad) 톤도 쓸 수 있다. */
export function TxtB({
  x,
  y,
  size = 12,
  tone = 'ink',
  anchor = 'middle',
  weight = 700,
  color,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  tone?: Tone | 'bad';
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
  /** 테마와 상관없이 쓸 고정색(금색 바탕 위의 어두운 글자 등) */
  color?: string;
  children: ReactNode;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontWeight={weight}
      textAnchor={anchor}
      className={color ? 'tx' : `tx c-${tone}`}
      style={color ? { fill: color } : undefined}
    >
      {children}
    </text>
  );
}

/** 둥근 알약 버튼 모양(글자만). 화면 좌표든 삽화 좌표든 호출하는 쪽 좌표계를 그대로 쓴다. */
export function PillBtn({
  x,
  y,
  w,
  h = 40,
  label,
  size = 13,
  kind = 'btn',
  tone = 'ink',
  dim = false,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  label: string;
  size?: number;
  kind?: 'btn' | 'active' | 'gold' | 'card';
  tone?: Tone;
  dim?: boolean;
}) {
  return (
    <g opacity={dim ? 0.45 : 1}>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} className={`m-${kind}`} />
      <TxtB
        x={x + w / 2}
        y={y + h / 2 + size * 0.36}
        size={size}
        tone={tone}
        color={kind === 'gold' ? '#21170e' : undefined}
      >
        {label}
      </TxtB>
    </g>
  );
}

/** 번호표와 짝을 이루는 설명 한 줄(삽화 안에 직접 글을 쓰고 싶을 때) */
export function Legend({
  x,
  y,
  n,
  children,
  size = 12.5,
}: {
  x: number;
  y: number;
  n: number | string;
  children: ReactNode;
  size?: number;
}) {
  return (
    <g>
      <circle cx={x + 9} cy={y} r={9} className="m-pin" />
      <Txt x={x + 9} y={y + 4.1} size={11.5} tone="bg">
        {n}
      </Txt>
      <Txt x={x + 24} y={y + size * 0.36} size={size} anchor="start" weight={600}>
        {children}
      </Txt>
    </g>
  );
}

/**
 * 세로로 쌓는 단계 그림. 왼쪽에 번호, 가운데에 그림 한 칸(130×70), 오른쪽에 짧은 설명.
 * art는 (x, y)를 그림 칸의 왼쪽 위로 받아 삽화 좌표로 그린다.
 */
export function StepRows({
  rows,
  rowH = 86,
}: {
  rows: Array<{ title: string; art: (x: number, y: number) => ReactNode }>;
  rowH?: number;
}) {
  return (
    <Svg h={rows.length * rowH + 4}>
      {rows.map((row, index) => {
        const y = 4 + index * rowH;
        const lines = wrapText(row.title, 11);
        return (
          <g key={row.title}>
            {index > 0 && <Ln x1={10} y1={y - 3} x2={FIG_W - 10} y2={y - 3} tone="dim" w={1} dash="2 5" />}
            <circle cx={14} cy={y + rowH / 2 - 3} r={11} className="m-pin" />
            <Txt x={14} y={y + rowH / 2 + 1.4} size={12.5} tone="bg">
              {index + 1}
            </Txt>
            <g>{row.art(32, y + 8)}</g>
            <Lines
              x={176}
              y={y + rowH / 2 - 3 - (lines.length - 1) * 8 + 4}
              lines={lines}
              size={13}
              lh={17}
              anchor="start"
            />
          </g>
        );
      })}
    </Svg>
  );
}
