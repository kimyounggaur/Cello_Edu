import { freqOfMidi, scientificPitch } from '../../../lib/celloData';
import { Ln, Svg, Txt } from './svg';
import { midiOn } from './geo';

const NUT = 26;
const BRIDGE = 294;
const ROW_H = 74;
const AMP = 17;
const CASES = [
  { semitone: 0, name: '개방현' },
  { semitone: 2, name: '반음 2칸' },
  { semitone: 12, name: '반음 12칸' },
];

/**
 * 손가락이 줄을 눌러 짧게 만들면 그만큼 높은 소리가 난다. 울리는 부분(손가락 ~ 브리지)을 진하게 그리고
 * 그 위아래로 진동의 모양(한 덩어리의 파도)을 그렸다. 줄이 반으로 줄면 정확히 한 옥타브(진동수 2배)다.
 */
export function StringLength() {
  return (
    <Svg h={CASES.length * ROW_H + 18}>
      {CASES.map(({ semitone, name }, index) => {
        const midi = midiOn('A', semitone);
        const ratio = 2 ** (-semitone / 12);
        const y = 52 + index * ROW_H;
        const finger = NUT + (BRIDGE - NUT) * (1 - ratio);
        const mid = (finger + BRIDGE) / 2;
        return (
          <g key={semitone}>
            <Txt x={NUT} y={y - 34} size={12.5} anchor="start" weight={800}>
              {`${name} · ${scientificPitch(midi)} · ${freqOfMidi(midi).toFixed(2)} Hz`}
            </Txt>
            <Txt x={BRIDGE} y={y - 34} size={12} anchor="end" tone="acc">
              {`울리는 길이 ×${ratio.toFixed(2)}`}
            </Txt>
            {semitone > 0 && <Ln x1={NUT} y1={y} x2={finger} y2={y} tone="dim" w={2} dash="3 4" />}
            <path
              d={`M ${finger} ${y} Q ${mid} ${y - AMP * 2} ${BRIDGE} ${y}`}
              fill="none"
              strokeWidth={1.6}
              opacity={0.7}
              className="ln c-acc"
            />
            <path
              d={`M ${finger} ${y} Q ${mid} ${y + AMP * 2} ${BRIDGE} ${y}`}
              fill="none"
              strokeWidth={1.6}
              opacity={0.7}
              className="ln c-acc"
            />
            <Ln x1={finger} y1={y} x2={BRIDGE} y2={y} tone="ink" w={3.2} />
            <Ln x1={NUT} y1={y - 8} x2={NUT} y2={y + 8} tone="dim" w={3} />
            <Ln x1={BRIDGE} y1={y - 8} x2={BRIDGE} y2={y + 8} tone="dim" w={3} />
            {semitone > 0 && <circle cx={finger} cy={y} r={6.5} fill="#e6cb7e" stroke="#211a12" strokeWidth={1.2} />}
            {index === CASES.length - 1 && (
              <>
                <Txt x={NUT} y={y + 26} size={11} tone="dim">
                  너트
                </Txt>
                <Txt x={BRIDGE} y={y + 26} size={11} tone="dim">
                  브리지
                </Txt>
              </>
            )}
          </g>
        );
      })}
    </Svg>
  );
}
