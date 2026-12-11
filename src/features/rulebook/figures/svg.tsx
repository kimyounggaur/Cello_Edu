import type { ReactNode } from 'react';
import { type StringId, stringById } from '../../../lib/celloData';
import { type BoardGeo, isWhite, keyboardLayout } from './geo';

/**
 * 룰북 삽화를 그리는 작은 도구 모음.
 *
 * - 모든 삽화는 가로 320 단위 캔버스에 그린다. 폰(360px)에서 거의 1:1로 보이므로 글자는 11 이상으로 쓴다.
 * - 색은 CSS 클래스(`c-ink` `c-dim` `c-acc` …)로 줘서 다크/라이트 테마를 따라가게 한다.
 *   지판·건반·마커처럼 "물건" 색은 앱 지판과 같은 고정색을 쓴다(라이트 테마에서도 검은 지판이 그대로 보이게).
 * - 음 자리·음 이름은 celloData에서 계산한다. 숫자를 그림 안에 직접 적지 않는다.
 */
export const W = 320;

export function Svg({ h, children }: { h: number; children: ReactNode }) {
  return (
    <svg className="rb-svg" viewBox={`0 0 ${W} ${h}`} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export type Tone = 'ink' | 'dim' | 'acc' | 'bg' | 'ok';

export function Txt({
  x,
  y,
  size = 12,
  tone = 'ink',
  anchor = 'middle',
  weight = 700,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  tone?: Tone;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
  children: ReactNode;
}) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} textAnchor={anchor} className={`tx c-${tone}`}>
      {children}
    </text>
  );
}

/** 줄바꿈이 필요한 짧은 글. 첫 줄의 y가 기준이고 줄 사이는 lh. */
export function Lines({
  x,
  y,
  lines,
  size = 12,
  lh = 15,
  tone = 'ink',
  anchor = 'middle',
  weight = 700,
}: {
  x: number;
  y: number;
  lines: string[];
  size?: number;
  lh?: number;
  tone?: Tone;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
}) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} textAnchor={anchor} className={`tx c-${tone}`}>
      {lines.map((line, index) => (
        <tspan key={index} x={x} dy={index === 0 ? 0 : lh}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

export function Ln({
  x1,
  y1,
  x2,
  y2,
  tone = 'dim',
  w = 1.5,
  dash,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tone?: Tone;
  w?: number;
  dash?: string;
}) {
  return <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={w} strokeDasharray={dash} className={`ln c-${tone}`} />;
}

/** 끝에 화살촉이 있는 선. 화살촉은 선과 같은 색으로 채운 삼각형이다. */
export function Arrow({
  x1,
  y1,
  x2,
  y2,
  tone = 'dim',
  w = 1.6,
  head = 7,
  dash,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tone?: Tone;
  w?: number;
  head?: number;
  dash?: string;
}) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const spread = 0.46;
  const bx = x2 - head * 0.55 * Math.cos(angle);
  const by = y2 - head * 0.55 * Math.sin(angle);
  const p1 = `${x2 - head * Math.cos(angle - spread)} ${y2 - head * Math.sin(angle - spread)}`;
  const p2 = `${x2 - head * Math.cos(angle + spread)} ${y2 - head * Math.sin(angle + spread)}`;
  return (
    <g className={`c-${tone}`}>
      <line x1={x1} y1={y1} x2={bx} y2={by} strokeWidth={w} strokeDasharray={dash} className="ln" />
      <path d={`M ${x2} ${y2} L ${p1} L ${p2} Z`} className="fl" />
    </g>
  );
}

/** 번호표(①②③). 안쪽 글자는 배경색으로 뒤집어 어떤 테마에서도 읽히게 한다. */
export function Badge({
  cx,
  cy,
  n,
  r = 10,
  size = 12,
}: {
  cx: number;
  cy: number;
  n: number | string;
  r?: number;
  size?: number;
}) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} className="fl c-acc" />
      <Txt x={cx} y={cy + size * 0.36} size={size} tone="bg">
        {n}
      </Txt>
    </g>
  );
}

/** 글자를 담은 둥근 라벨. width는 글자 수에 맞춰 직접 준다. */
export function Chip({
  x,
  y,
  w,
  h = 20,
  children,
  tone = 'acc',
  size = 12,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  children: ReactNode;
  tone?: 'acc' | 'dim' | 'ink';
  size?: number;
}) {
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={h / 2} className={`chip-bg c-${tone}`} />
      <Txt x={x} y={y + size * 0.36} size={size} tone={tone}>
        {children}
      </Txt>
    </g>
  );
}

/** 앱 지판의 동그라미 마커. top=손가락 번호(0은 개방현), bottom=음 이름. 흰 건반 음은 밝게, ♯·♭ 음은 어둡게. */
export function Marker({
  cx,
  cy,
  r = 14,
  top,
  bottom,
  natural = true,
  ring = false,
  ghost = false,
}: {
  cx: number;
  cy: number;
  r?: number;
  top: string;
  bottom?: string;
  natural?: boolean;
  ring?: boolean;
  ghost?: boolean;
}) {
  const fill = natural ? '#f4ecd8' : '#17120d';
  const ink = natural ? '#211a12' : '#f4ecd8';
  return (
    <g opacity={ghost ? 0.4 : 1}>
      {ring && <circle cx={cx} cy={cy} r={r + 5} fill="none" stroke="#e6cb7e" strokeWidth={2} opacity={0.55} />}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={fill}
        stroke={ring ? '#e6cb7e' : '#b7ac92'}
        strokeWidth={ring ? 3 : 1.4}
        strokeDasharray={ghost ? '3 3' : undefined}
      />
      <text
        x={cx}
        y={bottom ? cy - r * 0.1 : cy + r * 0.34}
        textAnchor="middle"
        fontSize={bottom ? r * 0.86 : r * 0.95}
        fontWeight={800}
        style={{ fill: ink }}
        className="mk"
      >
        {top}
      </text>
      {bottom && (
        <text
          x={cx}
          y={cy + r * 0.74}
          textAnchor="middle"
          fontSize={Math.max(9.5, r * 0.7)}
          fontWeight={800}
          style={{ fill: ink }}
          className="mk"
        >
          {bottom}
        </text>
      )}
    </g>
  );
}

/* ───────────── 지판 ───────────── */

/** 흑단 지판 + 너트 + 현. 현 색은 앱 지판과 같다. */
export function BoardShape({ g, ids }: { g: BoardGeo; ids: StringId[] }) {
  const { top, bottom } = g;
  const points = `${g.left(top)},${top} ${g.right(top)},${top} ${g.right(bottom)},${bottom} ${g.left(bottom)},${bottom}`;
  return (
    <g>
      <polygon points={points} fill="#15110d" stroke="#5a574f" strokeWidth={1.2} strokeLinejoin="round" />
      <polygon
        points={`${g.left(top)},${top} ${g.left(top) + 4},${top} ${g.left(bottom) + 5},${bottom} ${g.left(bottom)},${bottom}`}
        fill="#ffffff"
        opacity={0.08}
      />
      <rect
        x={g.left(top) - 3}
        y={top - 6}
        width={g.right(top) - g.left(top) + 6}
        height={7}
        rx={2}
        fill="#3a3935"
        stroke="#070707"
      />
      {ids.map((id, index) => {
        const string = stringById(id);
        return (
          <line
            key={id}
            x1={g.sx(index, top)}
            y1={top}
            x2={g.sx(index, bottom)}
            y2={bottom}
            stroke={string.color}
            strokeWidth={Math.max(1.3, string.gauge * 0.48)}
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

/* ───────────── 건반 ───────────── */

export interface KeyMark {
  /** 건반 위에 얹을 동그라미 안의 글자(손가락 번호 등) */
  text?: string;
  /** 동그라미 색. 생략하면 금색 */
  color?: string;
  /** 건반 자체를 칠하는 색 */
  fill?: string;
}

/** 피아노 건반 띠. from~to(MIDI)를 그린다. from은 흰 건반이어야 한다. */
export function Keyboard({
  x,
  y,
  whiteW,
  h,
  from,
  to,
  marks = {},
  label,
  labelSize = 11,
}: {
  x: number;
  y: number;
  whiteW: number;
  h: number;
  from: number;
  to: number;
  marks?: Record<number, KeyMark>;
  /** 흰 건반 아래에 쓸 글자. null이면 쓰지 않는다. */
  label?: (midi: number) => string | null;
  labelSize?: number;
}) {
  const layout = keyboardLayout(x, from, to, whiteW);
  const whites: number[] = [];
  const blacks: number[] = [];
  for (let midi = from; midi <= to; midi += 1) (isWhite(midi) ? whites : blacks).push(midi);
  const blackW = whiteW * 0.6;
  const blackH = h * 0.62;
  return (
    <g>
      {whites.map((midi) => (
        <rect
          key={`w${midi}`}
          x={layout.keyX(midi)}
          y={y}
          width={whiteW}
          height={h}
          rx={2.5}
          fill={marks[midi]?.fill ?? '#f4ecd8'}
          stroke="#8a7a55"
          strokeWidth={1}
        />
      ))}
      {blacks.map((midi) => {
        // 검은 건반은 왼쪽 흰 건반이 범위 안에 있을 때만 그린다.
        if (midi - 1 < from) return null;
        return (
          <rect
            key={`b${midi}`}
            x={layout.keyX(midi) - blackW / 2}
            y={y}
            width={blackW}
            height={blackH}
            rx={2}
            fill={marks[midi]?.fill ?? '#17120d'}
            stroke="#050403"
            strokeWidth={1}
          />
        );
      })}
      {Object.entries(marks).map(([key, mark]) => {
        const midi = Number(key);
        if (midi < from || midi > to || (mark.text === undefined && mark.color === undefined)) return null;
        const white = isWhite(midi);
        const cx = layout.centerX(midi);
        const cy = white ? y + h - 15 : y + blackH - 14;
        return (
          <g key={`m${midi}`}>
            <circle
              cx={cx}
              cy={cy}
              r={Math.min(10, whiteW * 0.42)}
              fill={mark.color ?? '#c9a24b'}
              stroke="#211a12"
              strokeWidth={1}
            />
            {mark.text && (
              <text
                x={cx}
                y={cy + 4.2}
                textAnchor="middle"
                fontSize={11.5}
                fontWeight={800}
                style={{ fill: '#211a12' }}
                className="mk"
              >
                {mark.text}
              </text>
            )}
          </g>
        );
      })}
      {label &&
        whites.map((midi) => {
          const text = label(midi);
          return text === null ? null : (
            <Txt key={`l${midi}`} x={layout.centerX(midi)} y={y + h + labelSize + 4} size={labelSize} tone="dim">
              {text}
            </Txt>
          );
        })}
    </g>
  );
}
