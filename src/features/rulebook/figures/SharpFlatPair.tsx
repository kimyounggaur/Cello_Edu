import { displayName, noteNameOf } from '../../../lib/celloData';
import { Arrow, Chip, Keyboard, Svg, Txt } from './svg';
import { enName, keyboardLayout } from './geo';

const FROM = 60; // C4
const TO = 64; // E4
const X0 = 55;
const WHITE_W = 70;
const KEY_Y = 64;
const KEY_H = 96;
const BLACK_W = WHITE_W * 0.6;
const BLACK_MIDIS = [61, 63];

const flatName = (midi: number) => noteNameOf(midi).flat.replace('b', '♭');

/** 검은 건반 위의 글자는 어느 테마에서도 읽히게 건반처럼 고정색으로 쓴다. */
function BlackLabel({ x, y, children }: { x: number; y: number; children: string }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={13} fontWeight={800} style={{ fill: '#f4ecd8' }} className="mk">
      {children}
    </text>
  );
}

/**
 * 검은 건반 하나가 두 이름을 갖는 까닭. 왼쪽 흰 건반에서 반음 올리면 ♯, 오른쪽 흰 건반에서 반음 내리면 ♭.
 * 화살표와 이름은 첫 번째 검은 건반(C♯ = D♭)에만 달았다.
 */
export function SharpFlatPair() {
  const layout = keyboardLayout(X0, FROM, TO, WHITE_W);
  const [first] = BLACK_MIDIS;
  const blackX = layout.keyX(first);
  const labelY = KEY_Y + KEY_H + 20;
  return (
    <Svg h={labelY + 42}>
      <Keyboard x={X0} y={KEY_Y} whiteW={WHITE_W} h={KEY_H} from={FROM} to={TO} />
      <Chip x={66} y={20} w={116} size={11.5}>
        {`${enName(FROM)}에서 ♯ · 반음 올림`}
      </Chip>
      <Chip x={192} y={20} w={120} size={11.5}>
        {`${enName(FROM + 2)}에서 ♭ · 반음 내림`}
      </Chip>
      <Arrow x1={96} y1={32} x2={blackX - 6} y2={KEY_Y - 4} tone="acc" />
      <Arrow x1={166} y1={32} x2={blackX + 6} y2={KEY_Y - 4} tone="acc" />
      {BLACK_MIDIS.map((midi) => (
        <g key={midi}>
          <BlackLabel x={layout.keyX(midi)} y={KEY_Y + 24}>
            {enName(midi)}
          </BlackLabel>
          <BlackLabel x={layout.keyX(midi)} y={KEY_Y + 42}>
            {flatName(midi)}
          </BlackLabel>
        </g>
      ))}
      {[FROM, FROM + 2, FROM + 4].map((midi) => (
        <g key={midi}>
          <Txt x={layout.centerX(midi)} y={labelY} size={16} weight={800}>
            {enName(midi)}
          </Txt>
          <Txt x={layout.centerX(midi)} y={labelY + 20} size={12.5} tone="dim">
            {displayName(midi % 12, 'solfegeFixed')}
          </Txt>
        </g>
      ))}
      <rect
        x={blackX - BLACK_W / 2 - 3}
        y={KEY_Y - 3}
        width={BLACK_W + 6}
        height={KEY_H * 0.62 + 6}
        rx={5}
        fill="none"
        strokeWidth={2}
        className="ln c-acc"
      />
    </Svg>
  );
}
