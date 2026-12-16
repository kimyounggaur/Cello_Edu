import {
  AudioWaveform,
  Check,
  ChevronDown,
  Filter,
  Hand,
  Lock,
  Repeat,
  TriangleAlert,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { POSITIONS, displayName, noteFor, noteInfoAt, stringById } from '../../../lib/celloData';
import { Arrow, Badge, Chip, Lines, Ln, Marker, Svg, Txt } from '../../rulebook/figures/svg';
import { BOARD_MARKER_COUNT, HAPTICS, LABEL_SYSTEMS, TONE, VOLUME } from './appFacts';
import { Ico, IcoC, Legend, StepRows, TxtB } from './kit';
import { B3_INFO, DEFAULT_OPTIONS, FIG_W, wrapText } from './layout';

/* ───────────── 12장 음 이름 표기 ───────────── */

const SYSTEMS = LABEL_SYSTEMS;

export function LabelsCompare() {
  const a = stringById('A');
  const position = POSITIONS.find((item) => item.id === 'p1') ?? POSITIONS[1];
  const pcs = ([1, 2, 3, 4] as const).map((finger) => noteFor(a, position, finger).pc);
  const rowH = 54;
  return (
    <Svg h={42 + SYSTEMS.length * rowH + 28}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        A현 1포지션의 네 음
      </Txt>
      {pcs.map((_, k) => (
        <Txt key={k} x={121 + k * 56} y={34} size={11.5} tone="dim" weight={700}>
          {`${k + 1}번`}
        </Txt>
      ))}
      {SYSTEMS.map((system, row) => {
        const y = 42 + row * rowH;
        return (
          <g key={system.id}>
            <Txt x={6} y={y + 22} size={14} anchor="start" tone="acc" weight={800}>
              {system.name}
            </Txt>
            <Txt x={6} y={y + 39} size={11} anchor="start" tone="dim" weight={600}>
              {system.sub}
            </Txt>
            {pcs.map((pc, k) => (
              <g key={k}>
                <rect x={96 + k * 56} y={y + 6} width={50} height={36} rx={11} className="m-card" />
                <Txt x={121 + k * 56} y={y + 30} size={15} weight={800}>
                  {displayName(pc, system.id, DEFAULT_OPTIONS)}
                </Txt>
              </g>
            ))}
          </g>
        );
      })}
      <Txt x={FIG_W / 2} y={42 + SYSTEMS.length * rowH + 16} size={11.5} tone="dim" weight={600}>
        표기만 달라요. 소리와 손가락 자리는 그대로예요.
      </Txt>
    </Svg>
  );
}

export function LabelsSwitch() {
  const listH = SYSTEMS.length * 34 + 12;
  const after = displayName(B3_INFO.pc, 'en', DEFAULT_OPTIONS);
  return (
    <Svg h={266}>
      <rect x={14} y={10} width={150} height={40} rx={20} className="m-btn" />
      <Txt x={32} y={35} size={15} anchor="start" weight={800}>
        {SYSTEMS[0].name}
      </Txt>
      <Ico icon={ChevronDown} x={134} y={22} size={16} />
      <Badge cx={184} cy={30} n={1} r={10} />
      <rect x={14} y={60} width={150} height={listH} rx={14} className="m-card" />
      {SYSTEMS.map((system, i) => {
        const y = 66 + i * 34;
        return (
          <g key={system.id}>
            {i === 0 && <rect x={20} y={y} width={138} height={32} rx={10} className="m-active" />}
            <Txt x={34} y={y + 21} size={14.5} anchor="start" weight={i === 0 ? 800 : 600}>
              {system.name}
            </Txt>
            {i === 0 && <Ico icon={Check} x={132} y={y + 8} size={16} tone="acc" sw={2.6} />}
          </g>
        );
      })}
      <Badge cx={184} cy={60 + listH / 2} n={2} r={10} />
      <Txt x={262} y={56} size={11.5} tone="dim" weight={600}>
        CDE를 고르면
      </Txt>
      <Marker
        cx={232}
        cy={98}
        r={21}
        top="2"
        bottom={displayName(B3_INFO.pc, 'solfegeFixed', DEFAULT_OPTIONS)}
        natural
      />
      <Arrow x1={256} y1={98} x2={268} y2={98} tone="acc" head={6} />
      <Marker cx={292} cy={98} r={21} top="2" bottom={after} natural />
      <Txt x={262} y={140} size={11.5} tone="dim" weight={600}>
        동그라미 이름이 바뀌어요
      </Txt>
      <Legend x={4} y={228} n={1}>
        헤더의 표기 선택 · 처음은 도레미
      </Legend>
      <Legend x={4} y={254} n={2}>
        네 가지 중에서 고르면 바로 바뀌어요
      </Legend>
    </Svg>
  );
}

const FOLLOW: Array<{ text: string; sub?: string }> = [
  { text: '지판의 동그라미 이름' },
  { text: '찾기: 열두 칸과 안내 줄' },
  { text: '음계: 단계 칸의 이름' },
  { text: '더보기: 포지션 표' },
  { text: '음 상세 시트·미니 막대', sub: '같은 동그라미를 다시 눌러야 바뀌어요' },
];
const FIXED: Array<{ text: string; sub?: string }> = [
  { text: '연습: 문제와 안내 문구', sub: '언제나 도레미로 나와요' },
  { text: '음 높이(C2, B3…)', sub: '영어 이름 + 옥타브 번호' },
  { text: '룰북·매뉴얼의 설명 글' },
];
const rowTops = (items: Array<{ sub?: string }>, start: number) =>
  items.map((_, i) => start + items.slice(0, i).reduce((sum, item) => sum + (item.sub ? 46 : 32), 0));

export function LabelsWhere() {
  const followTops = rowTops(FOLLOW, 36);
  const followEnd = followTops[followTops.length - 1] + (FOLLOW[FOLLOW.length - 1].sub ? 46 : 32);
  const fixedStart = followEnd + 22;
  const fixedTops = rowTops(FIXED, fixedStart + 38);
  const end = fixedTops[fixedTops.length - 1] + (FIXED[FIXED.length - 1].sub ? 46 : 32);
  return (
    <Svg h={end + 4}>
      <rect x={2} y={2} width={FIG_W - 4} height={followEnd - 2} rx={14} className="m-card" />
      <IcoC icon={Check} cx={20} cy={20} size={16} tone="acc" sw={2.6} />
      <Txt x={36} y={25} size={13.5} anchor="start" weight={800}>
        표기를 따라가요
      </Txt>
      {FOLLOW.map((item, i) => (
        <g key={item.text}>
          <circle cx={22} cy={followTops[i] + 8} r={3} className="m-gold" />
          <Txt x={36} y={followTops[i] + 13} size={13} anchor="start" weight={700}>
            {item.text}
          </Txt>
          {item.sub && (
            <Txt x={36} y={followTops[i] + 31} size={11.5} anchor="start" tone="dim" weight={600}>
              {item.sub}
            </Txt>
          )}
        </g>
      ))}
      <rect x={2} y={fixedStart - 2} width={FIG_W - 4} height={end - fixedStart + 4} rx={14} className="m-card2" />
      <IcoC icon={Lock} cx={20} cy={fixedStart + 18} size={16} tone="dim" />
      <Txt x={36} y={fixedStart + 23} size={13.5} anchor="start" tone="dim" weight={800}>
        늘 그대로예요
      </Txt>
      {FIXED.map((item, i) => (
        <g key={item.text}>
          <circle cx={22} cy={fixedTops[i] + 8} r={3} className="m-btn" />
          <Txt x={36} y={fixedTops[i] + 13} size={13} anchor="start" weight={700}>
            {item.text}
          </Txt>
          {item.sub && (
            <Txt x={36} y={fixedTops[i] + 31} size={11.5} anchor="start" tone="dim" weight={600}>
              {item.sub}
            </Txt>
          )}
        </g>
      ))}
    </Svg>
  );
}

export function LabelsAccidental() {
  const pc = 10;
  const rowH = 46;
  return (
    <Svg h={56 + SYSTEMS.length * rowH + 44}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        같은 검은 건반 음 하나
      </Txt>
      <Txt x={FIG_W - 4} y={16} size={12} anchor="end" tone="dim" weight={600}>
        {`${displayName(pc, 'en', { prefer: 'sharp' })} = ${displayName(pc, 'en', { prefer: 'flat' })}`}
      </Txt>
      <Txt x={164} y={40} size={11.5} tone="dim" weight={700}>
        올림표 ♯ (처음)
      </Txt>
      <Txt x={268} y={40} size={11.5} tone="dim" weight={700}>
        내림표 ♭
      </Txt>
      {SYSTEMS.map((system, row) => {
        const y = 52 + row * rowH;
        const sharp = displayName(pc, system.id, { prefer: 'sharp', tonicPc: 0 });
        const flat = displayName(pc, system.id, { prefer: 'flat', tonicPc: 0 });
        const same = sharp === flat;
        return (
          <g key={system.id}>
            <Txt x={6} y={y + 25} size={14} anchor="start" tone="acc" weight={800}>
              {system.name}
            </Txt>
            <rect x={116} y={y + 4} width={96} height={34} rx={11} className="m-card" />
            <Txt x={164} y={y + 27} size={15} weight={800}>
              {sharp}
            </Txt>
            <rect x={220} y={y + 4} width={96} height={34} rx={11} className={same ? 'm-card2' : 'm-card'} />
            <Txt x={268} y={y + 27} size={15} weight={800} tone={same ? 'dim' : 'ink'}>
              {flat}
            </Txt>
          </g>
        );
      })}
      <Lines
        x={FIG_W / 2}
        y={52 + SYSTEMS.length * rowH + 16}
        lines={['이동도는 ♭을 골라도 ♯ 표기(#) 그대로예요.', '표기는 더보기의 ‘표기’ 칸에서 골라요.']}
        size={11.5}
        lh={16}
        tone="dim"
        weight={600}
      />
    </Svg>
  );
}

export function LabelsStale() {
  const info = noteInfoAt('C', 5);
  const before = displayName(info.pc, 'solfegeFixed', DEFAULT_OPTIONS);
  const after = displayName(info.pc, 'en', DEFAULT_OPTIONS);
  const finger = String(info.finger);
  return (
    <StepRows
      rowH={96}
      rows={[
        {
          title: '음을 눌러 시트가 열려 있어요',
          art: (x, y) => (
            <g>
              <Marker cx={x + 30} cy={y + 36} r={23} top={finger} bottom={before} natural />
              <rect x={x + 64} y={y + 12} width={66} height={48} rx={10} className="m-card" />
              <Txt x={x + 97} y={y + 31} size={11.5} tone="dim" weight={700}>
                시트
              </Txt>
              <Txt x={x + 97} y={y + 51} size={15} weight={800}>
                {before}
              </Txt>
            </g>
          ),
        },
        {
          title: '표기를 CDE로 바꿔요. 시트는 그대로예요',
          art: (x, y) => (
            <g>
              <Marker cx={x + 30} cy={y + 36} r={23} top={finger} bottom={after} natural />
              <rect x={x + 64} y={y + 12} width={66} height={48} rx={10} className="m-card2" />
              <Txt x={x + 97} y={y + 31} size={11.5} tone="dim" weight={700}>
                시트
              </Txt>
              <Txt x={x + 97} y={y + 51} size={15} weight={800} tone="dim">
                {before}
              </Txt>
            </g>
          ),
        },
        {
          title: '같은 동그라미를 다시 누르면 시트도 바뀌어요',
          art: (x, y) => (
            <g>
              <Marker cx={x + 30} cy={y + 36} r={23} top={finger} bottom={after} natural />
              <IcoC icon={Hand} cx={x + 48} cy={y + 62} size={20} tone="acc" />
              <rect x={x + 64} y={y + 12} width={66} height={48} rx={10} className="m-active" />
              <Txt x={x + 97} y={y + 31} size={11.5} tone="dim" weight={700}>
                시트
              </Txt>
              <Txt x={x + 97} y={y + 51} size={15} weight={800}>
                {after}
              </Txt>
            </g>
          ),
        },
      ]}
    />
  );
}

/* ───────────── 13장 소리와 진동 ───────────── */

export function SoundPath() {
  const boxH = 58;
  const gap = 18;
  const steps = [
    { icon: Hand, title: '동그라미를 눌러요', sub: '그 음의 높이(Hz)를 계산해요' },
    { icon: AudioWaveform, title: '삼각파를 만들어요', sub: '둥글고 부드러운 기본 소리' },
    { icon: Filter, title: '높은 소리를 깎아요', sub: `${TONE.lowpassHz}Hz 위는 줄여 부드럽게` },
    { icon: Volume2, title: '볼륨만큼 키워요', sub: `${TONE.durationSec}초에 걸쳐 서서히 줄여요` },
  ];
  const glyph = (kind: number, x: number, y: number) => {
    const d = [
      '',
      `M ${x} ${y + 24} l 8 -20 l 8 20 l 8 -20 l 8 20 l 8 -20`,
      `M ${x} ${y + 6} L ${x + 20} ${y + 6} Q ${x + 34} ${y + 6} ${x + 38} ${y + 22} L ${x + 48} ${y + 26}`,
      `M ${x} ${y + 26} L ${x + 5} ${y + 3} Q ${x + 18} ${y + 14} ${x + 48} ${y + 25}`,
    ][kind];
    return d ? (
      <path d={d} fill="none" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="ln c-acc" />
    ) : null;
  };
  return (
    <Svg h={steps.length * boxH + (steps.length - 1) * gap + 6}>
      {steps.map((step, i) => {
        const y = 3 + i * (boxH + gap);
        return (
          <g key={step.title}>
            <rect x={3} y={y} width={FIG_W - 6} height={boxH} rx={14} className="m-card" />
            <circle cx={30} cy={y + boxH / 2} r={16} className="m-btn" />
            <IcoC icon={step.icon} cx={30} cy={y + boxH / 2} size={18} tone="acc" />
            <Txt x={56} y={y + 25} size={13.5} anchor="start" weight={800}>
              {step.title}
            </Txt>
            <Txt x={56} y={y + 44} size={11.5} anchor="start" tone="dim" weight={600}>
              {step.sub}
            </Txt>
            {i === 0 ? (
              <Txt x={FIG_W - 12} y={y + boxH / 2 + 4} size={11.5} anchor="end" tone="acc" weight={800}>
                {`A4 = ${TONE.referenceHz}Hz`}
              </Txt>
            ) : (
              glyph(i, FIG_W - 64, y + 14)
            )}
            {i < steps.length - 1 && (
              <Arrow x1={FIG_W / 2} y1={y + boxH + 2} x2={FIG_W / 2} y2={y + boxH + gap - 2} tone="acc" head={6} />
            )}
          </g>
        );
      })}
    </Svg>
  );
}

export function SoundEnvelope() {
  const total = 0.66;
  const x = (t: number) => 14 + (t / total) * 292;
  const base = 116;
  const top = 38;
  const amp = (t: number) => {
    const seg = (t0: number, v0: number, t1: number, v1: number) => v0 * Math.pow(v1 / v0, (t - t0) / (t1 - t0));
    if (t <= TONE.attackSec) return seg(0, 0.0001, TONE.attackSec, TONE.peakGain);
    if (t <= TONE.decaySec) return seg(TONE.attackSec, TONE.peakGain, TONE.decaySec, TONE.holdGain);
    return seg(TONE.decaySec, TONE.holdGain, TONE.durationSec, 0.0001);
  };
  const y = (t: number) => base - (amp(t) / TONE.peakGain) * (base - top);
  const samples = Array.from({ length: 133 }, (_, i) => (i / 132) * TONE.durationSec);
  const line = samples.map((t, i) => `${i === 0 ? 'M' : 'L'} ${x(t).toFixed(1)} ${y(t).toFixed(1)}`).join(' ');
  return (
    <Svg h={236}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        한 번 누를 때 소리의 크기
      </Txt>
      <path d={`${line} L ${x(TONE.durationSec)} ${base} L ${x(0)} ${base} Z`} className="fl c-acc" opacity={0.22} />
      <path d={line} fill="none" strokeWidth={2.4} strokeLinejoin="round" className="ln c-acc" />
      <Ln x1={14} y1={base} x2={306} y2={base} tone="dim" w={1.4} />
      {[TONE.attackSec, TONE.decaySec, TONE.durationSec].map((t) => (
        <g key={t}>
          <Ln x1={x(t)} y1={base - 3} x2={x(t)} y2={base + 4} tone="dim" w={1.4} />
          <Txt x={x(t)} y={base + 18} size={11} tone="dim" weight={700}>
            {`${t}초`}
          </Txt>
        </g>
      ))}
      <Badge cx={x(TONE.attackSec) + 1} cy={26} n={1} r={9} size={11} />
      <Badge cx={x(TONE.decaySec) + 15} cy={64} n={2} r={9} size={11} />
      <Badge cx={x(TONE.durationSec) - 4} cy={base - 22} n={3} r={9} size={11} />
      <Legend x={4} y={162} n={1}>
        {`${TONE.attackSec}초 만에 가장 커져요`}
      </Legend>
      <Legend x={4} y={188} n={2}>
        {`${TONE.decaySec}초쯤에는 절반 안팎으로 줄어요`}
      </Legend>
      <Legend x={4} y={214} n={3}>
        {`${TONE.durationSec}초에 끝나요 (전체 듣기는 ${TONE.scaleDurationSec}초)`}
      </Legend>
    </Svg>
  );
}

export function SoundVolume() {
  const dbs = [VOLUME.min, -24, VOLUME.initial, VOLUME.max];
  const x = (db: number) => 28 + ((db - VOLUME.min) / (VOLUME.max - VOLUME.min)) * 264;
  const gain = (db: number) => Math.pow(10, db / 20);
  const baseY = 176;
  const label = (db: number) => (db === 0 ? '0' : `−${Math.abs(db)}`);
  return (
    <Svg h={236}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        볼륨 슬라이더 (dB)
      </Txt>
      <rect x={28} y={36} width={264} height={8} rx={4} className="m-track" />
      <rect x={28} y={36} width={x(VOLUME.initial) - 28} height={8} rx={4} className="m-gold" />
      <circle cx={x(VOLUME.initial)} cy={40} r={12} className="m-gold" />
      {dbs.map((db) => (
        <g key={db}>
          <Ln x1={x(db)} y1={52} x2={x(db)} y2={58} tone="dim" w={1.4} />
          <Txt x={x(db)} y={74} size={12} weight={700}>
            {label(db)}
          </Txt>
          {db === VOLUME.initial && (
            <Txt x={x(db)} y={90} size={11} tone="acc" weight={800}>
              처음
            </Txt>
          )}
          <rect
            x={x(db) - 17}
            y={baseY - gain(db) * 62}
            width={34}
            height={Math.max(gain(db) * 62, 1.5)}
            rx={3}
            className={db === VOLUME.initial ? 'm-gold' : 'm-btn'}
          />
          <Txt x={x(db)} y={baseY - gain(db) * 62 - 6} size={11.5} weight={800}>
            {`${Math.round(gain(db) * 100)}%`}
          </Txt>
        </g>
      ))}
      <Ln x1={14} y1={baseY + 1} x2={306} y2={baseY + 1} tone="dim" w={1.4} />
      <Txt x={FIG_W / 2} y={baseY + 19} size={11.5} tone="dim" weight={600}>
        소리가 커지는 정도 (맨 오른쪽 0을 100%로 본 값)
      </Txt>
      <Lines
        x={FIG_W / 2}
        y={baseY + 38}
        lines={['앱의 볼륨 칸에는 숫자가 없어요.', '바꾼 뒤에 동그라미를 눌러 들어 보세요.']}
        size={11.5}
        lh={15}
        weight={700}
      />
    </Svg>
  );
}

export function SoundMute() {
  const pill = (px: number, py: number, kind: 'on' | 'off') => (
    <g>
      <rect x={px} y={py} width={104} height={40} rx={20} className={kind === 'off' ? 'm-active' : 'm-btn'} />
      <Ico icon={kind === 'off' ? VolumeX : Volume2} x={px + 14} y={py + 11.5} size={17} />
      <Txt x={px + 62} y={py + 25.5} size={14.5} weight={700}>
        {kind === 'off' ? '무음' : '소리'}
      </Txt>
    </g>
  );
  const box = (px: number, py: number, checked: boolean) => (
    <g>
      <rect x={px} y={py} width={104} height={40} rx={12} className={checked ? 'm-active' : 'm-btn'} />
      <rect x={px + 12} y={py + 8} width={24} height={24} rx={6} className={checked ? 'm-gold' : 'm-card'} />
      {checked && (
        <path
          d={`M ${px + 17} ${py + 20} l 5 5 l 9 -10`}
          fill="none"
          stroke="#21170e"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <Txt x={px + 72} y={py + 25.5} size={14.5} weight={700}>
        음소거
      </Txt>
    </g>
  );
  return (
    <Svg h={206}>
      <Txt x={136} y={20} size={12} weight={800}>
        소리 켜짐
      </Txt>
      <Txt x={252} y={20} size={12} weight={800}>
        소리 꺼짐
      </Txt>
      <Txt x={6} y={66} size={12.5} anchor="start" tone="dim" weight={800}>
        미니 막대
      </Txt>
      <Txt x={6} y={126} size={12.5} anchor="start" tone="dim" weight={800}>
        더보기
      </Txt>
      {pill(84, 40, 'on')}
      {pill(200, 40, 'off')}
      {box(84, 100, false)}
      {box(200, 100, true)}
      <Ln x1={136} y1={82} x2={136} y2={98} tone="acc" w={2} dash="3 4" />
      <Ln x1={252} y1={82} x2={252} y2={98} tone="acc" w={2} dash="3 4" />
      <Txt x={FIG_W / 2} y={172} size={12.5} weight={800}>
        같은 스위치예요. 한쪽을 바꾸면 다른 쪽도 바뀌어요.
      </Txt>
      <Txt x={FIG_W / 2} y={192} size={11.5} tone="dim" weight={600}>
        무음에서는 동그라미·재생·전체 듣기가 모두 조용해요.
      </Txt>
    </Svg>
  );
}

export function SoundHaptics() {
  const scale = 1.7;
  const x0 = 124;
  const rows = [
    { label: '동그라미를 누를 때', sub: '모든 탭', pattern: HAPTICS.tap },
    { label: '연습에서 맞았을 때', sub: '지금은 나오기 어려워요', pattern: HAPTICS.correct },
    { label: '연습에서 틀렸을 때', sub: '', pattern: HAPTICS.wrong },
  ];
  const bars = (pattern: readonly number[]) =>
    pattern.map((ms, i) => ({ ms, start: pattern.slice(0, i).reduce((sum, v) => sum + v, 0), on: i % 2 === 0 }));
  return (
    <Svg h={212}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        진동 패턴 (진동 · 쉼, 밀리초)
      </Txt>
      {rows.map((row, i) => {
        const y = 34 + i * 48;
        return (
          <g key={row.label}>
            <Txt x={4} y={y + 14} size={12.5} anchor="start" weight={800}>
              {row.label}
            </Txt>
            {row.sub && (
              <Txt x={4} y={y + 31} size={11} anchor="start" tone="dim" weight={600}>
                {row.sub}
              </Txt>
            )}
            <Ln x1={x0} y1={y + 18} x2={x0 + 120 * scale} y2={y + 18} tone="dim" w={1} dash="2 4" />
            {bars(row.pattern).map((bar) =>
              bar.on ? (
                <g key={bar.start}>
                  <rect
                    x={x0 + bar.start * scale}
                    y={y + 8}
                    width={bar.ms * scale}
                    height={20}
                    rx={4}
                    className="m-gold"
                  />
                  <Txt x={x0 + (bar.start + bar.ms / 2) * scale} y={y + 41} size={11} tone="dim" weight={700}>
                    {String(bar.ms)}
                  </Txt>
                </g>
              ) : (
                <Txt
                  key={bar.start}
                  x={x0 + (bar.start + bar.ms / 2) * scale}
                  y={y + 41}
                  size={11}
                  tone="dim"
                  weight={700}
                >
                  {`쉼 ${bar.ms}`}
                </Txt>
              ),
            )}
          </g>
        );
      })}
      <Lines
        x={FIG_W / 2}
        y={190}
        lines={['진동을 지원하지 않는 기기에서는 켜 두어도 느낌이 없어요.']}
        size={11.5}
        tone="dim"
        weight={600}
      />
    </Svg>
  );
}

/* ───────────── 14장 키보드와 접근성 ───────────── */

function Key({ x, y, w, children, dim = false }: { x: number; y: number; w: number; children: string; dim?: boolean }) {
  return (
    <g opacity={dim ? 0.5 : 1}>
      <rect x={x} y={y} width={w} height={28} rx={8} className="m-btn" />
      <Txt x={x + w / 2} y={y + 18.5} size={12.5} weight={800}>
        {children}
      </Txt>
    </g>
  );
}

export function A11yKeys() {
  const rows: Array<{ keys: Array<{ k: string; w: number }>; join: string; text: string; bad?: boolean }> = [
    { keys: [{ k: 'Tab', w: 42 }], join: '', text: '다음 버튼으로 옮겨요' },
    {
      keys: [
        { k: 'Shift', w: 48 },
        { k: 'Tab', w: 42 },
      ],
      join: '+',
      text: '이전 버튼으로 거꾸로 옮겨요',
    },
    {
      keys: [
        { k: 'Enter', w: 52 },
        { k: 'Space', w: 54 },
      ],
      join: '/',
      text: '동그라미나 버튼을 눌러요. 소리가 나요',
    },
    { keys: [{ k: 'Esc', w: 42 }], join: '', text: '룰북·매뉴얼을 닫아요. 검색창이 열려 있으면 검색부터 닫혀요' },
    { keys: [{ k: 'Esc', w: 42 }], join: '', text: '음 상세 시트는 닫히지 않아요. 닫기 손잡이에서 Enter', bad: true },
  ];
  const heights = rows.map((row) => Math.max(44, wrapText(row.text, 14).length * 16 + 12));
  const tops = heights.map((_, i) => 4 + heights.slice(0, i).reduce((sum, h) => sum + h, 0));
  return (
    <Svg h={tops[tops.length - 1] + heights[heights.length - 1] + 4}>
      {rows.map((row, i) => {
        const y = tops[i];
        const mid = y + heights[i] / 2;
        const lines = wrapText(row.text, 14);
        const placed = row.keys.map((key, k) => ({
          ...key,
          x: 6 + row.keys.slice(0, k).reduce((sum, prev) => sum + prev.w + 14, 0),
        }));
        return (
          <g key={`${row.text}-${i}`}>
            {i > 0 && <Ln x1={6} y1={y - 1} x2={FIG_W - 6} y2={y - 1} tone="dim" w={1} dash="2 5" />}
            {placed.map((key, k) => (
              <g key={key.k}>
                <Key x={key.x} y={mid - 14} w={key.w} dim={row.bad}>
                  {key.k}
                </Key>
                {k > 0 && (
                  <Txt x={key.x - 7} y={mid + 5} size={12} tone="dim" weight={700}>
                    {row.join}
                  </Txt>
                )}
              </g>
            ))}
            <Lines
              x={142}
              y={mid - ((lines.length - 1) * 16) / 2 + 4.5}
              lines={lines}
              size={12.5}
              lh={16}
              anchor="start"
              weight={600}
            />
            {row.bad && (
              <TxtB x={6 + 42 + 14} y={mid + 6} size={18} tone="bad">
                ×
              </TxtB>
            )}
          </g>
        );
      })}
    </Svg>
  );
}

export function A11yFocusOrder() {
  const stops: Array<{ t: string; s: string; warn?: string }> = [
    { t: '헤더', s: '룰북 · 매뉴얼 · 표기 · 테마' },
    { t: 'A현 버튼', s: '개방현 소리 듣기' },
    {
      t: `지판 동그라미 ${BOARD_MARKER_COUNT}개`,
      s: 'C현 → G현 → D현 → A현 순서',
      warn: `Tab을 ${BOARD_MARKER_COUNT}번 눌러야 지나가요`,
    },
    { t: '미니 컨트롤', s: '재생 · 소리' },
    { t: '음 상세 시트', s: '열려 있을 때만: 닫기 · 소리 듣기 · 크게 보기' },
    { t: '탭', s: '지판 · 찾기 · 연습 · 음계 · 더보기' },
  ];
  const hs = stops.map((stop) => (stop.warn ? 62 : 46));
  const tops = hs.map((_, i) => 4 + hs.slice(0, i).reduce((sum, h) => sum + h + 12, 0));
  const total = tops[tops.length - 1] + hs[hs.length - 1] + 6;
  return (
    <Svg h={total}>
      <Ln x1={14} y1={tops[0] + 23} x2={14} y2={tops[tops.length - 1] + 23} tone="dim" w={1.6} dash="3 4" />
      {stops.map((stop, i) => (
        <g key={stop.t}>
          <rect
            x={32}
            y={tops[i]}
            width={FIG_W - 36}
            height={hs[i]}
            rx={12}
            className={stop.warn ? 'm-active' : 'm-card'}
          />
          <Badge cx={14} cy={tops[i] + 23} n={i + 1} r={10} />
          <Txt x={44} y={tops[i] + 19} size={13} anchor="start" weight={800}>
            {stop.t}
          </Txt>
          <Txt x={44} y={tops[i] + 37} size={11.5} anchor="start" tone="dim" weight={600}>
            {stop.s}
          </Txt>
          {stop.warn && (
            <TxtB x={44} y={tops[i] + 54} size={11.5} anchor="start" tone="bad">
              {stop.warn}
            </TxtB>
          )}
        </g>
      ))}
    </Svg>
  );
}

export function A11yDialog() {
  return (
    <StepRows
      rowH={92}
      rows={[
        {
          title: '열면 뒤쪽 화면이 잠겨요',
          art: (x, y) => (
            <g>
              <rect x={x} y={y + 6} width={96} height={58} rx={10} className="m-card" opacity={0.5} />
              <IcoC icon={Lock} cx={x + 16} cy={y + 22} size={16} tone="dim" />
              <rect x={x + 34} y={y + 18} width={92} height={52} rx={10} className="m-card2" />
              <Txt x={x + 80} y={y + 49} size={12.5} weight={800}>
                매뉴얼
              </Txt>
            </g>
          ),
        },
        {
          title: 'Tab은 창 안에서만 돌아요',
          art: (x, y) => (
            <g>
              {[0, 1, 2].map((k) => (
                <rect key={k} x={x + 2 + k * 34} y={y + 22} width={30} height={26} rx={9} className="m-btn" />
              ))}
              <path
                d={`M ${x + 85} ${y + 52} C ${x + 85} ${y + 74}, ${x + 17} ${y + 74}, ${x + 17} ${y + 58}`}
                fill="none"
                strokeWidth={2.2}
                strokeLinecap="round"
                className="ln c-acc"
              />
              <path d={`M ${x + 17} ${y + 52} l -5 8 l 10 0 z`} className="fl c-acc" />
              <IcoC icon={Repeat} cx={x + 51} cy={y + 12} size={16} tone="acc" />
            </g>
          ),
        },
        {
          title: '닫으면 열었던 버튼으로 돌아와요',
          art: (x, y) => (
            <g>
              <rect x={x + 62} y={y + 8} width={64} height={52} rx={10} className="m-card2" />
              <rect x={x + 2} y={y + 22} width={56} height={30} rx={15} className="m-btn" />
              <rect x={x - 1} y={y + 19} width={62} height={36} rx={18} className="m-hl" />
              <Txt x={x + 30} y={y + 42} size={12} weight={800}>
                매뉴얼
              </Txt>
              <IcoC icon={Undo2} cx={x + 94} cy={y + 34} size={22} tone="acc" />
            </g>
          ),
        },
      ]}
    />
  );
}

export function A11yNames() {
  const parts = B3_INFO.label.split(' · ');
  const [stringFinger = '', pitch = '', name = ''] = parts;
  const [stringName = '', ...fingerWords] = stringFinger.split(' ');
  const segments = [
    { text: stringName, caption: '어느 현', w: 54 },
    { text: fingerWords.join(' '), caption: '손가락', w: 92 },
    { text: pitch, caption: '음 높이', w: 46 },
    { text: name, caption: '계이름', w: 40 },
  ];
  const starts = segments.map((_, i) => 14 + segments.slice(0, i).reduce((sum, seg) => sum + seg.w + 10, 0));
  const open = noteInfoAt('C', 0);
  return (
    <Svg h={250}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        화면 낭독기가 읽는 이름
      </Txt>
      <Marker cx={44} cy={74} r={27} top="2" bottom={name} natural />
      <Arrow x1={76} y1={74} x2={94} y2={74} tone="acc" head={6} />
      <rect x={98} y={48} width={218} height={52} rx={14} className="m-card" />
      <Ico icon={Volume2} x={108} y={65} size={18} tone="acc" />
      <Txt x={134} y={79} size={12.5} anchor="start" weight={800}>
        {B3_INFO.label}
      </Txt>
      {segments.map((seg, i) => (
        <g key={seg.caption}>
          <Chip x={starts[i] + seg.w / 2} y={132} w={seg.w} h={30} tone="ink" size={12.5}>
            {seg.text}
          </Chip>
          <Ln x1={starts[i] + 4} y1={152} x2={starts[i] + seg.w - 4} y2={152} tone="acc" w={2} />
          <Txt x={starts[i] + seg.w / 2} y={170} size={11.5} tone="dim" weight={700}>
            {seg.caption}
          </Txt>
        </g>
      ))}
      <Lines
        x={FIG_W / 2}
        y={196}
        lines={[
          '개방현은 손가락 자리에 ‘개방현’이 와요.',
          `예: ${open.label}`,
          '계이름은 헤더에서 고른 표기를 따라가요.',
        ]}
        size={11.5}
        lh={16}
        tone="dim"
        weight={600}
      />
    </Svg>
  );
}

export function A11yLimits() {
  const items = [
    { t: '시트를 닫으면 포커스가 맨 위로 가요', s: '닫지 않고 두고, 다음 동그라미로 Tab을 이어 가는 편이 빨라요.' },
    { t: 'Esc로는 시트가 닫히지 않아요', s: '닫기 손잡이에서 Enter 또는 Space를 눌러요.' },
    { t: '포지션·단계·찾기 버튼은 선택 상태를 알려 주지 않아요', s: '바뀐 표나 안내 줄을 읽어서 확인해요.' },
    { t: '“모션 줄이기” 칸은 효과가 없어요', s: '기기의 동작 줄이기 설정을 켜면 전환 효과가 사라져요.' },
  ];
  const hs = items.map((item) => 14 + wrapText(item.t, 21).length * 17 + wrapText(item.s, 26).length * 15 + 8);
  const tops = hs.map((_, i) => 3 + hs.slice(0, i).reduce((sum, h) => sum + h + 8, 0));
  return (
    <Svg h={tops[tops.length - 1] + hs[hs.length - 1] + 5}>
      {items.map((item, i) => {
        const titleLines = wrapText(item.t, 21);
        const subLines = wrapText(item.s, 26);
        return (
          <g key={item.t}>
            <rect x={3} y={tops[i]} width={FIG_W - 6} height={hs[i]} rx={12} className="m-card" />
            <IcoC icon={TriangleAlert} cx={24} cy={tops[i] + 24} size={18} tone="acc" />
            <Lines x={44} y={tops[i] + 22} lines={titleLines} size={13} lh={17} anchor="start" weight={800} />
            <Lines
              x={44}
              y={tops[i] + 22 + titleLines.length * 17 + 2}
              lines={subLines}
              size={11.5}
              lh={15}
              anchor="start"
              tone="dim"
              weight={600}
            />
          </g>
        );
      })}
    </Svg>
  );
}
