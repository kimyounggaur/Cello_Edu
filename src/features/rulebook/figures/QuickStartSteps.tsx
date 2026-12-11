import { noteInfoAt } from '../../../lib/celloData';
import { Arrow, Badge, BoardShape, Lines, Marker, Svg } from './svg';
import { makeBoard, semitoneY } from './geo';

const TOP = 44;
const STEP = 28;
const R = 12.5;

/** 패널마다 누르는 자리(A현에서 개방현으로부터 반음 몇 칸 아래인지). ring은 "지금 누르는 자리"를 금색으로 둘러싼다. */
const PANELS: Array<{ cx: number; spots: number[]; ring: number[]; text: string[] }> = [
  { cx: 56, spots: [0], ring: [0], text: ['A현 개방현', '→ 라(A)'] },
  { cx: 160, spots: [2], ring: [2], text: ['2가 적힌 자리', '→ 시(B)'] },
  { cx: 264, spots: [0, 2, 3], ring: [], text: ['차례로 눌러요', '라 · 시 · 도'] },
];

/**
 * 처음 1분: A현을 세 번 눌러 보는 그림.
 * 동그라미의 번호와 계이름은 앱 지판과 같은 함수(noteInfoAt)로 구하므로, 앱이 보여 주는 것과 어긋나지 않는다.
 */
export function QuickStartSteps() {
  return (
    <Svg h={276}>
      {PANELS.map((panel, index) => {
        const g = makeBoard({
          cx: panel.cx,
          top: TOP,
          bottom: 226,
          count: 1,
          topGap: 0,
          bottomGap: 0,
          topPad: 21,
          bottomPad: 23,
        });
        return (
          <g key={panel.cx}>
            <Badge cx={panel.cx} cy={18} n={index + 1} />
            <BoardShape g={g} ids={['A']} />
            {panel.spots.map((n) => {
              const info = noteInfoAt('A', n);
              return (
                <Marker
                  key={n}
                  cx={panel.cx}
                  cy={semitoneY(TOP, n, STEP)}
                  r={R}
                  top={String(info.finger)}
                  bottom={info.solfege}
                  natural={info.note.isNatural}
                  ring={panel.ring.includes(n)}
                />
              );
            })}
            {panel.ring.length > 0 && (
              <g className="ln c-acc" strokeWidth={2}>
                <path d={`M ${panel.cx + 30} ${semitoneY(TOP, panel.ring[0], STEP) - 7} q 6 7 0 14`} />
                <path d={`M ${panel.cx + 36} ${semitoneY(TOP, panel.ring[0], STEP) - 13} q 11 13 0 26`} />
              </g>
            )}
            {panel.spots.slice(0, -1).map((n, i) => (
              <Arrow
                key={n}
                x1={panel.cx + 28}
                y1={semitoneY(TOP, n, STEP) + 8}
                x2={panel.cx + 28}
                y2={semitoneY(TOP, panel.spots[i + 1], STEP) - 8}
                tone="acc"
              />
            ))}
            <Lines x={panel.cx} y={248} lines={panel.text} size={12.5} lh={17} tone="ink" />
          </g>
        );
      })}
    </Svg>
  );
}
