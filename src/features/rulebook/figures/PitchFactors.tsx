import { Chip, Ln, Svg, Txt } from './svg';

const COLS = [56, 160, 264];
const TITLES = ['길이', '팽팽함', '굵기'];
const LOW = 64;
const HIGH = 122;

/** 줄의 양 끝을 잡아 주는 작은 세로 막대. */
function End({ x, y }: { x: number; y: number }) {
  return <Ln x1={x} y1={y - 7} x2={x} y2={y + 7} tone="dim" w={2.5} />;
}

/**
 * 줄이 내는 소리의 높이를 정하는 세 가지(길이 · 팽팽함 · 굵기)를 "낮은 소리 / 높은 소리" 두 줄씩 비교한다.
 * 맨 아래 칩은 첼로에서 각각을 어떻게 쓰는지.
 */
export function PitchFactors() {
  return (
    <Svg h={206}>
      {TITLES.map((title, index) => (
        <Txt key={title} x={COLS[index]} y={22} size={14} weight={800}>
          {title}
        </Txt>
      ))}

      {/* 길이: 긴 줄과 짧은 줄 */}
      <End x={12} y={LOW} />
      <End x={100} y={LOW} />
      <Ln x1={12} y1={LOW} x2={100} y2={LOW} tone="ink" w={3} />
      <Txt x={COLS[0]} y={LOW + 26} size={12} tone="dim">
        길면 낮은 소리
      </Txt>
      <End x={12} y={HIGH} />
      <End x={56} y={HIGH} />
      <Ln x1={12} y1={HIGH} x2={56} y2={HIGH} tone="ink" w={3} />
      <Txt x={COLS[0]} y={HIGH + 26} size={12} tone="acc">
        짧으면 높은 소리
      </Txt>

      {/* 팽팽함: 느슨한 줄은 처지고 팽팽한 줄은 곧다 */}
      <path d={`M 112 ${LOW} Q 160 ${LOW + 14} 208 ${LOW}`} fill="none" strokeWidth={3} className="ln c-ink" />
      <End x={112} y={LOW} />
      <End x={208} y={LOW} />
      <Txt x={COLS[1]} y={LOW + 26} size={12} tone="dim">
        느슨하면 낮은 소리
      </Txt>
      <End x={112} y={HIGH} />
      <End x={208} y={HIGH} />
      <Ln x1={112} y1={HIGH} x2={208} y2={HIGH} tone="ink" w={3} />
      <Txt x={COLS[1]} y={HIGH + 26} size={12} tone="acc">
        팽팽하면 높은 소리
      </Txt>

      {/* 굵기: 굵은 줄과 가는 줄 */}
      <End x={220} y={LOW} />
      <End x={308} y={LOW} />
      <Ln x1={220} y1={LOW} x2={308} y2={LOW} tone="ink" w={8} />
      <Txt x={COLS[2]} y={LOW + 26} size={12} tone="dim">
        굵으면 낮은 소리
      </Txt>
      <End x={220} y={HIGH} />
      <End x={308} y={HIGH} />
      <Ln x1={220} y1={HIGH} x2={308} y2={HIGH} tone="ink" w={2} />
      <Txt x={COLS[2]} y={HIGH + 26} size={12} tone="acc">
        가늘면 높은 소리
      </Txt>

      {['손가락으로 누르기', '줄감개로 조율', '네 줄의 굵기'].map((text, index) => (
        <Chip key={text} x={COLS[index]} y={186} w={98} h={22} tone="dim" size={11}>
          {text}
        </Chip>
      ))}
    </Svg>
  );
}
