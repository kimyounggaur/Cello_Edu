import { displayName } from '../../../lib/celloData';
import { Chip, Keyboard, Svg, Txt } from './svg';
import { keyboardLayout, enName } from './geo';

const FROM = 60; // C4
const TO = 71; // B4
const X0 = 52;
const KEY_W = 37;
const KEY_Y = 32;
const KEY_H = 64;
const WHITE_MIDIS = Array.from({ length: TO - FROM + 1 }, (_, index) => FROM + index).filter((midi) =>
  [0, 2, 4, 5, 7, 9, 11].includes(midi % 12),
);

const ROWS = [
  { title: '영문', tone: 'ink' as const, size: 17, text: (midi: number) => enName(midi) },
  { title: '한글', tone: 'ink' as const, size: 17, text: (midi: number) => displayName(midi % 12, 'koLetter') },
  { title: '계이름', tone: 'acc' as const, size: 17, text: (midi: number) => displayName(midi % 12, 'solfegeFixed') },
];

/**
 * 흰 건반 7개가 가진 세 가지 이름: 영문 음이름, 한글 음이름, 계이름.
 * 글자는 모두 앱의 displayName이 만든다(앱 지판에 보이는 글자와 같다).
 */
export function NameTable() {
  const layout = keyboardLayout(X0, FROM, TO, KEY_W);
  const firstRow = KEY_Y + KEY_H + 28;
  const rowGap = 30;
  return (
    <Svg h={firstRow + ROWS.length * rowGap - 6}>
      <Keyboard x={X0} y={KEY_Y} whiteW={KEY_W} h={KEY_H} from={FROM} to={TO} />
      <Txt x={160} y={16} size={12.5}>
        흰 건반 일곱 개 = 기본 이름 일곱 개
      </Txt>
      {ROWS.map((row, index) => {
        const y = firstRow + index * rowGap;
        return (
          <g key={row.title}>
            {index % 2 === 0 && (
              <rect x={4} y={y - 15} width={312} height={rowGap - 2} rx={9} opacity={0.07} className="fl c-dim" />
            )}
            <Chip x={27} y={y} w={46} tone="dim" size={11.5}>
              {row.title}
            </Chip>
            {WHITE_MIDIS.map((midi) => (
              <Txt
                key={midi}
                x={layout.centerX(midi)}
                y={y + row.size * 0.36}
                size={row.size}
                tone={row.tone}
                weight={800}
              >
                {row.text(midi)}
              </Txt>
            ))}
          </g>
        );
      })}
    </Svg>
  );
}
