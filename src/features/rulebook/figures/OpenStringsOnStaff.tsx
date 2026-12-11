import { STRINGS, SOLFEGE_FIXED, midiAt, noteNameOf } from '../../../lib/celloData';
import { Ln, Svg, Txt } from './svg';

const Y0 = 36;
const STEP = 10;
const XS = [118, 172, 226, 280];
/**
 * 낮은음자리표 오선: 아래서부터 G2 B2 D3 F3 A3.
 * 값은 맨 위줄(A3)에서 아래로 센 "반 칸" 수다. 줄과 칸을 번갈아 세므로 한 줄 간격이 2다.
 * G2=맨 아래줄(8), D3=가운데줄(4), A3=맨 위줄(0), C2=아래 덧줄 둘째(12).
 */
const STAFF_STEP: Record<number, number> = { 36: 12, 43: 8, 50: 4, 57: 0 };

/** 네 개방현을 낮은음자리표 오선에 적은 그림. C2는 오선 아래 덧줄 두 개 위에 놓인다. */
export function OpenStringsOnStaff() {
  return (
    <Svg h={176}>
      {[0, 1, 2, 3, 4].map((line) => (
        <Ln key={line} x1={12} y1={Y0 + line * STEP} x2={308} y2={Y0 + line * STEP} tone="dim" w={1.2} />
      ))}

      {/* 낮은음자리표: 점 하나가 F(4번째 줄)에 놓이고, 오른쪽에 점 둘 */}
      <path
        d={`M 36 ${Y0 + STEP} C 48 ${Y0 + STEP - 8} 58 ${Y0 + STEP + 4} 52 ${Y0 + STEP * 2 + 4} C 48 ${Y0 + STEP * 3 + 4} 38 ${Y0 + STEP * 3 + 8} 28 ${Y0 + STEP * 4 + 2}`}
        strokeWidth={3.6}
        className="ln c-ink"
      />
      <circle cx={36} cy={Y0 + STEP} r={4.6} className="fl c-ink" />
      <circle cx={64} cy={Y0 + STEP * 0.5} r={2.2} className="fl c-ink" />
      <circle cx={64} cy={Y0 + STEP * 1.5} r={2.2} className="fl c-ink" />

      {STRINGS.map((string, index) => {
        const midi = midiAt(string, 0);
        const y = Y0 + STAFF_STEP[midi] * (STEP / 2);
        const x = XS[index];
        const stemUp = y > Y0 + STEP * 2;
        const ledger = midi === 36 ? [Y0 + STEP * 5, Y0 + STEP * 6] : [];
        return (
          <g key={string.id}>
            {ledger.map((ly) => (
              <Ln key={ly} x1={x - 12} y1={ly} x2={x + 12} y2={ly} tone="dim" w={1.2} />
            ))}
            <ellipse cx={x} cy={y} rx={6.6} ry={4.8} transform={`rotate(-20 ${x} ${y})`} className="fl c-ink" />
            <line
              x1={stemUp ? x + 6 : x - 6}
              y1={y}
              x2={stemUp ? x + 6 : x - 6}
              y2={stemUp ? y - 32 : y + 32}
              strokeWidth={1.6}
              className="ln c-ink"
            />
            <circle cx={x} cy={134} r={11} fill={string.color} stroke="#211a12" strokeWidth={1} />
            <text
              x={x}
              y={138.4}
              textAnchor="middle"
              fontSize={12.5}
              fontWeight={800}
              style={{ fill: '#211a12' }}
              className="mk"
            >
              {string.id}
            </text>
            <Txt x={x} y={162} size={13} weight={800}>
              {`${string.sci} · ${SOLFEGE_FIXED[noteNameOf(midi).sharp]}`}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}
