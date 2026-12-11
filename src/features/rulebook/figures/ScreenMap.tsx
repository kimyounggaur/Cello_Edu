import { tabs } from '../../../app/tabs';
import { STRINGS, displayName, noteInfoAt } from '../../../lib/celloData';
import { Badge, BoardShape, Ln, Lines, Svg, Txt } from './svg';
import { makeBoard, semitoneY } from './geo';

const TOP = 80;
const BOTTOM = 232;
const STEP = 22;

/** 앱 화면 지도: 폰 모양 와이어프레임에 번호를 붙이고, 오른쪽에 번호별 설명을 단다. */
export function ScreenMap() {
  const g = makeBoard({ cx: 92, top: TOP, bottom: BOTTOM, count: 4, topGap: 11, bottomGap: 22 });
  const info = noteInfoAt('A', 2);
  const solfege = displayName(info.pc, 'solfegeFixed');
  const selected = { index: STRINGS.findIndex((string) => string.id === 'A'), n: 2 };

  return (
    <Svg h={392}>
      {/* 폰 */}
      <rect x={10} y={6} width={164} height={380} rx={20} className="panel" strokeWidth={2} />

      {/* ① 맨 위 줄 */}
      <Txt x={24} y={36} size={14} anchor="start" weight={800}>
        지판온
      </Txt>
      <rect x={72} y={22} width={38} height={18} rx={9} className="chip-bg c-dim" />
      <path d="M 99 29 l 3 3 l 3 -3" className="ln c-dim" strokeWidth={1.4} />
      <circle cx={122} cy={31} r={9} className="chip-bg c-dim" />
      <rect x={135} y={22} width={31} height={18} rx={9} className="chip-bg c-acc" />
      <path
        d="M 150.5 27.5 L 143.5 28.5 L 143.5 35.5 L 150.5 34.5 Z M 150.5 27.5 L 157.5 28.5 L 157.5 35.5 L 150.5 34.5 Z"
        className="ln c-acc"
        strokeWidth={1.3}
      />

      {/* ② 지판 */}
      <BoardShape g={g} ids={STRINGS.map((string) => string.id)} />
      {STRINGS.map((string, index) =>
        [0, 2, 3, 4, 5].map((n) => {
          const y = semitoneY(TOP, n, STEP, 12);
          const isSelected = index === selected.index && n === selected.n;
          return (
            <circle
              key={`${string.id}${n}`}
              cx={g.sx(index, y)}
              cy={y}
              r={isSelected ? 6.5 : 4.6}
              fill={n === 0 ? '#f4ecd8' : '#d9cfb4'}
              stroke={isSelected ? '#e6cb7e' : '#7a6e58'}
              strokeWidth={isSelected ? 2.4 : 1}
            />
          );
        }),
      )}

      {/* ③ 음 카드(탭하면 아래에서 올라온다) */}
      <rect x={20} y={246} width={144} height={84} rx={12} className="chip-bg c-acc" />
      <rect x={80} y={252} width={24} height={4} rx={2} className="fl c-dim" />
      <Txt x={32} y={279} size={18} anchor="start" weight={800}>
        {`${info.noteName} · ${solfege}`}
      </Txt>
      <Txt x={32} y={298} size={11.5} anchor="start" tone="dim">
        {`${info.string.ko} ${info.finger}번 손가락`}
      </Txt>
      <Txt x={32} y={314} size={11.5} anchor="start" tone="dim">
        {info.position.ko}
      </Txt>
      <rect x={122} y={264} width={34} height={54} rx={6} className="chip-bg c-dim" />
      <Txt x={139} y={296} size={11} tone="dim">
        손
      </Txt>

      {/* ④ 아래 탭 */}
      <rect x={18} y={340} width={148} height={38} rx={10} className="panel" />
      {tabs.map((tab, index) => (
        <circle
          key={tab.id}
          cx={34 + index * 30}
          cy={359}
          r={6}
          className={index === 0 ? 'fl c-acc' : 'chip-bg c-dim'}
        />
      ))}

      {/* 번호 설명 */}
      {[
        { n: 1, y: 31, lines: ['맨 위 줄', '표기·테마·룰북'] },
        { n: 2, y: 150, lines: ['지판', '눌러서 소리 듣기'] },
        { n: 3, y: 282, lines: ['음 카드', '이름과 손 모양'] },
        { n: 4, y: 359, lines: ['아래 탭', '다섯 화면 이동'] },
      ].map((item) => (
        <g key={item.n}>
          <Ln x1={174} y1={item.y} x2={196} y2={item.y} tone="acc" dash="3 4" />
          <Badge cx={206} cy={item.y} n={item.n} />
          <Lines x={222} y={item.y - 3} lines={item.lines} size={12} lh={15} anchor="start" />
        </g>
      ))}
    </Svg>
  );
}
