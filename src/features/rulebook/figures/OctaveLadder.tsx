import { freqOfMidi, scientificPitch } from '../../../lib/celloData';
import { Chip, Svg, Txt } from './svg';

const MIDIS = [36, 48, 60]; // C2 · C3 · C4
const X0 = 18;
const X_RIGHT = 302;
const MAX_W = 268;
const BAR_H = 24;
const BLOCK = 70;
const TOP = 16;
const NOTES = ['첼로 C현 개방현', '한 옥타브 위', '피아노의 가운데 도'];

/**
 * 한 옥타브 위로 갈 때마다 진동수가 두 배가 된다. 막대 길이는 진동수에 비례하게 그렸다.
 */
export function OctaveLadder() {
  const top = freqOfMidi(MIDIS[MIDIS.length - 1]);
  return (
    <Svg h={TOP + (MIDIS.length - 1) * BLOCK + 20 + BAR_H + 10}>
      {MIDIS.map((midi, index) => {
        const y = TOP + index * BLOCK;
        const hz = freqOfMidi(midi);
        return (
          <g key={midi}>
            <Txt x={X0} y={y + 12} size={13.5} anchor="start" weight={800}>
              {`${scientificPitch(midi)} · ${hz.toFixed(2)} Hz`}
            </Txt>
            <Txt x={X_RIGHT} y={y + 12} size={11.5} anchor="end" tone="dim">
              {NOTES[index]}
            </Txt>
            <rect
              x={X0}
              y={y + 20}
              width={(hz / top) * MAX_W}
              height={BAR_H}
              rx={8}
              opacity={0.85}
              className="fl c-acc"
            />
            {index > 0 && (
              <Chip x={X0 + 22} y={y - 13} w={44} h={16} tone="dim" size={11.5}>
                ×2
              </Chip>
            )}
          </g>
        );
      })}
    </Svg>
  );
}
