import type { Finger } from '../../../lib/celloData';
import { FINGER_NAMES, handFingerStates } from '../../../lib/hands';
import { Marker, Svg, Txt } from './svg';

const FINGERS: Finger[] = [1, 2, 3, 4];
const COL_X = [112, 160, 208, 256];
const ROW0 = 66;
const ROW_H = 40;
const ROWS = [
  { finger: 0 as const, title: '개방현' },
  { finger: 1 as const, title: '1번 자리' },
  { finger: 2 as const, title: '2번 자리' },
  { finger: 3 as const, title: '3번 자리' },
  { finger: 4 as const, title: '4번 자리' },
];

/**
 * 손 사진에서 N번 손가락 자리를 보여 줄 때 어느 손가락이 줄 위에 놓이고 어느 손가락이 떠 있는지.
 * 규칙은 앱의 handFingerStates(손 사진 설명 글이 쓰는 같은 함수)에서 가져온다.
 */
export function PressingRule() {
  const bottom = ROW0 + ROWS.length * ROW_H;
  return (
    <Svg h={bottom + 30}>
      {FINGERS.map((finger, column) => (
        <g key={finger}>
          <Txt x={COL_X[column]} y={20} size={12.5}>
            {FINGER_NAMES[finger]}
          </Txt>
          <Txt x={COL_X[column]} y={38} size={11.5} tone="dim">
            {`${finger}번`}
          </Txt>
        </g>
      ))}
      {ROWS.map((row, index) => {
        const y = ROW0 + index * ROW_H;
        const { pressing } = handFingerStates(row.finger);
        return (
          <g key={row.title}>
            {index % 2 === 0 && (
              <rect x={4} y={y - 19} width={312} height={ROW_H - 2} rx={9} opacity={0.07} className="fl c-dim" />
            )}
            <Txt x={44} y={y + 5} size={12.5}>
              {row.title}
            </Txt>
            {FINGERS.map((finger, column) => {
              const down = pressing.includes(finger);
              return (
                <Marker
                  key={finger}
                  cx={COL_X[column]}
                  cy={y}
                  r={13}
                  top={String(finger)}
                  ring={row.finger === finger}
                  ghost={!down}
                />
              );
            })}
          </g>
        );
      })}
      <g>
        <Marker cx={76} cy={bottom + 12} r={8} top="" />
        <Txt x={90} y={bottom + 17} size={11.5} anchor="start" tone="dim">
          줄 위에 놓임
        </Txt>
        <Marker cx={196} cy={bottom + 12} r={8} top="" ghost />
        <Txt x={210} y={bottom + 17} size={11.5} anchor="start" tone="dim">
          떠 있음
        </Txt>
      </g>
    </Svg>
  );
}
