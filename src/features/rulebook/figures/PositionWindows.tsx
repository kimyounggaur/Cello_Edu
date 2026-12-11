import { POSITIONS, displayName, scientificPitch, semitoneFor } from '../../../lib/celloData';
import { Marker, Svg, Txt } from './svg';
import { enName, isNatural, midiOn } from './geo';

const FINGERS = [1, 2, 3, 4] as const;
const COL0 = 52;
const COLW = 26;
const NS = Array.from({ length: 10 }, (_, index) => index + 1);
const ROW0 = 80;
const ROWH = 36;

const colX = (n: number) => COL0 + (n - 1) * COLW + COLW / 2;

/**
 * A현을 가로로 펼친 "피아노 롤". 위 숫자는 개방현에서 반음 몇 칸, 아래 글자는 그 자리의 음.
 * 포지션마다 1·2·3·4번 손가락이 놓이는 칸을 보여 주면 "같은 틀이 옆으로 미끄러진다"는 것이 한눈에 보인다.
 *
 * highlight(반음 칸 수)를 주면 그 칸 하나만 강조하고 나머지는 흐리게 둔다.
 * 그러면 같은 자리를 서로 다른 포지션의 서로 다른 손가락이 누른다는 것이 보인다.
 */
export function PositionWindows({ highlight }: { highlight?: number }) {
  const bottom = ROW0 + POSITIONS.length * ROWH - 6;
  const focus = highlight !== undefined;
  const hits = focus
    ? POSITIONS.flatMap((position) =>
        FINGERS.filter((finger) => semitoneFor(position, finger) === highlight).map(
          (finger) => `${position.ko} ${finger}번`,
        ),
      )
    : [];
  const focusMidi = focus ? midiOn('A', highlight) : 0;
  const footnote = focus
    ? `${scientificPitch(focusMidi)} · ${displayName(focusMidi % 12, 'solfegeFixed')} = ${hits.join(' = ')}`
    : `금색 테두리 = 1번 손가락 (예: ${POSITIONS[1].ko}의 1번은 ${displayName(midiOn('A', semitoneFor(POSITIONS[1], 1)) % 12, 'solfegeFixed')})`;
  return (
    <Svg h={bottom + 18}>
      {focus && (
        <rect
          x={colX(highlight) - COLW / 2 - 1}
          y={50}
          width={COLW + 2}
          height={bottom - 50}
          rx={9}
          className="chip-bg c-acc"
        />
      )}
      {NS.map((n) => (
        <g key={n}>
          <Txt x={colX(n)} y={20} size={11.5} tone="dim">
            {n}
          </Txt>
          <Txt x={colX(n)} y={40} size={11.5} tone="ink">
            {enName(midiOn('A', n))}
          </Txt>
          <line x1={colX(n)} y1={50} x2={colX(n)} y2={bottom} strokeWidth={1} opacity={0.22} className="ln c-dim" />
        </g>
      ))}
      <Txt x={22} y={20} size={11} tone="dim">
        칸
      </Txt>
      <Txt x={22} y={40} size={11} tone="dim">
        음
      </Txt>
      <Txt x={22} y={66} size={11} tone="dim">
        포지션
      </Txt>
      {POSITIONS.map((position, row) => {
        const y = ROW0 + row * ROWH;
        return (
          <g key={position.id}>
            {row % 2 === 0 && (
              <rect
                x={4}
                y={y - ROWH / 2 + 2}
                width={312}
                height={ROWH - 4}
                rx={8}
                opacity={0.07}
                className="fl c-dim"
              />
            )}
            <Txt x={22} y={y + 6} size={17} tone="acc" weight={800}>
              {position.label}
            </Txt>
            {FINGERS.map((finger) => {
              const n = semitoneFor(position, finger);
              return (
                <Marker
                  key={finger}
                  cx={colX(n)}
                  cy={y}
                  r={11.5}
                  top={String(finger)}
                  natural={isNatural(midiOn('A', n))}
                  ring={focus ? n === highlight : finger === 1}
                  ghost={focus && n !== highlight}
                />
              );
            })}
          </g>
        );
      })}
      <Txt x={160} y={bottom + 14} size={11} tone={focus ? 'acc' : 'dim'}>
        {footnote}
      </Txt>
    </Svg>
  );
}
