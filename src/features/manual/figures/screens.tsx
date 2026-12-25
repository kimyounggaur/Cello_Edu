import {
  BookOpen,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  CircleHelp,
  Gauge,
  Hand,
  Moon,
  Pause,
  Play,
  Settings,
  SkipBack,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { type TabId, tabs } from '../../../app/tabs';
import {
  type NoteInfo,
  STRINGS,
  POSITIONS,
  allPlacementsForPc,
  displayName,
  markerId,
  noteFor,
  placementToNoteInfo,
  scientificPitch,
} from '../../../lib/celloData';
import { HAND_3D_DOWNLOAD_MB, handFingerSummary, handOptions, handPlaceLabel } from '../../../lib/hands';
import { PIECES, PIECE_GROUPS, type Piece } from '../../../lib/pieces';
import { buildQuizQuestion } from '../../../lib/practice';
import { createFingerboardGeometry, placeMarkers } from '../../fingerboard/geometry';
import type { MarkerOptions } from '../../fingerboard/types';
import { planPiece } from '../../performance/score';
import { BOW_LABELS, beatText, placeText, shortPlace } from '../../scales/noteText';
import { Txt } from '../../rulebook/figures/svg';
import { Ico, IcoC, PillBtn, TxtB } from './kit';
import { B3_INFO, BOARD, DEFAULT_OPTIONS, SCALES_BOARD_Y, wrapText } from './layout';

/**
 * 앱 화면 모형 (360 × 740 화면 좌표).
 * 글과 숫자는 앱의 데이터(탭 이름, 음 이름, 손가락 요약, 퀴즈 문제)를 그대로 가져와 그린다.
 * 위치와 크기는 실제 앱을 360px 폭으로 열어 잰 값이다. 그림이라 물결 무늬 같은 결은 생략하고 색을 단순하게 칠했다.
 */

/* ───────────── 헤더 · 탭바 · 미니 컨트롤 ───────────── */

export type HeaderPart = 'title' | 'rulebook' | 'manual' | 'label' | 'theme';

export function HeaderBar({ hl = [], label = '도레미' }: { hl?: HeaderPart[]; label?: string }) {
  const on = (part: HeaderPart) => hl.includes(part);
  const round = [
    { part: 'rulebook', cx: 120, icon: BookOpen },
    { part: 'manual', cx: 170, icon: CircleHelp },
    { part: 'theme', cx: 324, icon: Moon },
  ] as const;
  return (
    <g>
      <text x={14} y={42} fontSize={24.8} fontWeight={500} className="tx c-ink m-serif">
        지판온
      </text>
      {on('title') && <rect x={8} y={12} width={86} height={42} rx={10} className="m-hl" />}
      {round.map(({ part, cx, icon }) => (
        <g key={part}>
          <circle cx={cx} cy={33} r={22} className="m-btn" />
          <IcoC icon={icon} cx={cx} cy={33} />
          {on(part) && <circle cx={cx} cy={33} r={27} className="m-hl" />}
        </g>
      ))}
      <rect x={198} y={11} width={98} height={44} rx={22} className="m-btn" />
      <Txt x={214} y={38.5} size={14.5} anchor="start" weight={600}>
        {label}
      </Txt>
      <Ico icon={ChevronDown} x={272} y={25} size={16} />
      {on('label') && <rect x={192} y={6} width={110} height={54} rx={27} className="m-hl" />}
    </g>
  );
}

export function TabBar({ active, y = 674 }: { active: TabId | null; y?: number }) {
  return (
    <g>
      <rect x={10} y={y} width={340} height={66} rx={26} className="m-card" />
      {tabs.map((tab, index) => {
        const cx = 44 + index * 68;
        const on = tab.id === active;
        return (
          <g key={tab.id}>
            {on && <rect x={cx - 31} y={y + 6} width={62} height={54} rx={16} className="m-active" />}
            <IcoC icon={tab.icon} cx={cx} cy={y + 24} size={21} tone={on ? 'ink' : 'dim'} />
            <Txt x={cx} y={y + 51} size={11.5} weight={800} tone={on ? 'ink' : 'dim'}>
              {tab.label}
            </Txt>
          </g>
        );
      })}
    </g>
  );
}

export function MiniBar({
  label = null,
  muted = false,
  y = 606,
}: {
  label?: string | null;
  muted?: boolean;
  y?: number;
}) {
  return (
    <g>
      <rect x={10} y={y} width={340} height={58} rx={29} className="m-card" />
      <g opacity={label ? 1 : 0.5}>
        <rect x={19} y={y + 8} width={80} height={42} rx={21} className="m-btn" />
        <Ico icon={Volume2} x={31} y={y + 20.5} size={17} />
        <Txt x={72} y={y + 34} size={14.5} weight={700}>
          재생
        </Txt>
      </g>
      <rect x={107} y={y + 8} width={81} height={42} rx={21} className="m-btn" />
      <Ico icon={muted ? VolumeX : Volume2} x={119} y={y + 20.5} size={17} />
      <Txt x={158} y={y + 34} size={14.5} weight={700}>
        {muted ? '무음' : '소리'}
      </Txt>
      <Txt x={198} y={y + 34} size={12.5} anchor="start" tone="dim" weight={500}>
        {label ?? '선택한 음 없음'}
      </Txt>
    </g>
  );
}

/* ───────────── 지판 ───────────── */

/** 앱의 지판 SVG(Fingerboard)와 같은 좌표·마커를 쓴다. y는 지판 SVG의 윗변이 놓이는 화면 y. */
export function BoardMock({
  y,
  compact = false,
  options = DEFAULT_OPTIONS,
  selectedMidi = null,
  selectedPlace = null,
  highlightPc = null,
  fingerings,
}: {
  y: number;
  compact?: boolean;
  options?: MarkerOptions;
  selectedMidi?: number | null;
  /** 이 자리(마커 id) 하나만 켠다. */
  selectedPlace?: string | null;
  highlightPc?: number | null;
  /** 자리마다 쓸 운지(음계 탭) */
  fingerings?: ReadonlyMap<string, NoteInfo>;
}) {
  const uid = useId().replace(/:/g, '');
  const g = createFingerboardGeometry(compact);
  const markers = placeMarkers(g, options).map((marker) => ({
    ...marker,
    info: fingerings?.get(marker.id) ?? marker.info,
  }));
  const { scale, cx } = compact ? BOARD.compact : BOARD.full;
  const x0 = cx - g.centerX * scale;
  const { centerX, nutY, boardBottomY } = g;
  const stageH = g.height * scale;
  return (
    <g>
      <defs>
        <clipPath id={`b${uid}`}>
          <rect x={14} y={y} width={332} height={stageH} rx={8} />
        </clipPath>
        <linearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#19130e" />
          <stop offset="1" stopColor="#090706" />
        </linearGradient>
        <radialGradient
          id={`h${uid}`}
          cx="0.5"
          cy="0.72"
          r="1"
          gradientTransform="translate(0.5 0.72) scale(0.72 0.46) translate(-0.5 -0.72)"
        >
          <stop offset="0" stopColor="#c4691f" stopOpacity={0.22} />
          <stop offset="0.7" stopColor="#c4691f" stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* 앱의 지판 판(.fingerboard-wrap)은 테마와 상관없이 늘 어두운 바탕이라, 삽화도 밝은 테마에서 같은 바탕을 깐다. */}
      <rect x={14} y={y} width={332} height={stageH} rx={8} fill={`url(#s${uid})`} />
      <rect x={14} y={y} width={332} height={stageH} rx={8} fill={`url(#h${uid})`} />
      <rect
        x={14.5}
        y={y + 0.5}
        width={331}
        height={stageH - 1}
        rx={7.5}
        fill="none"
        stroke="#e6cb7e"
        strokeOpacity={0.2}
      />
      <g clipPath={`url(#b${uid})`}>
        <g transform={`translate(${x0} ${y}) scale(${scale})`}>
          <path d={g.bodyPath} fill="#9d4a15" opacity={0.92} />
          <path d={g.neckPath} fill="#b3601a" />
          <path
            d={`M ${centerX - 80} ${nutY - 7} Q ${centerX} ${nutY - 18} ${centerX + 80} ${nutY - 7} L ${centerX + 72} ${nutY + 12} Q ${centerX} ${nutY + 2} ${centerX - 72} ${nutY + 12} Z`}
            fill="#2c2b27"
            stroke="#070707"
            strokeWidth={1.2}
          />
          <path d={g.boardPath} fill="#14130f" stroke="#5a574f" strokeWidth={1.2} />
          {g.guideLabels.map((position) => {
            const gy = g.yFor(position.firstFingerSemitone);
            return (
              <g key={position.id}>
                <path
                  d={`M ${g.boardLeftAt(gy) + 14} ${gy} L ${g.boardRightAt(gy) - 14} ${gy}`}
                  stroke="#d8b765"
                  strokeDasharray="4 9"
                  strokeLinecap="round"
                  opacity={0.4}
                />
                <text
                  x={g.boardLeftAt(gy) - 18}
                  y={gy + 4}
                  fill="#e6cb7e"
                  fontSize={12}
                  fontWeight={800}
                  textAnchor="middle"
                >
                  {position.label}
                </text>
              </g>
            );
          })}
          {STRINGS.map((string, index) => {
            const topX = g.stringX(index, nutY - 36);
            const bottomX = g.stringX(index, boardBottomY + 30);
            const width = Math.max(1.25, string.gauge * 0.68);
            return (
              <g key={string.id}>
                <line
                  x1={topX}
                  y1={nutY - 36}
                  x2={bottomX}
                  y2={boardBottomY + 30}
                  stroke="#000"
                  strokeWidth={width + 2.8}
                  opacity={0.42}
                />
                <line
                  x1={topX}
                  y1={nutY - 36}
                  x2={bottomX}
                  y2={boardBottomY + 30}
                  stroke={string.color}
                  strokeWidth={width}
                />
                <text x={topX} y={nutY - 50} fill="#f4ecd8" fontSize={14} fontWeight={900} textAnchor="middle">
                  {string.id}
                </text>
                <text x={topX} y={nutY - 18} fill="#b7ac92" fontSize={10} fontWeight={700} textAnchor="middle">
                  {string.sci}
                </text>
              </g>
            );
          })}
          {markers.map((marker) => {
            const selected = selectedMidi === marker.info.midi || selectedPlace === marker.id;
            const lit = highlightPc !== null && marker.info.pc === highlightPc;
            const r = selected ? 17 : lit ? 15 : marker.isNatural ? 12 : 10.5;
            const ink = marker.isNatural ? '#211a12' : '#f4ecd8';
            return (
              <g key={marker.id}>
                <circle
                  cx={marker.x}
                  cy={marker.y}
                  r={r}
                  fill={marker.isNatural ? '#f4ecd8' : '#201b15'}
                  stroke={selected || lit ? '#e6cb7e' : '#b7ac92'}
                  strokeWidth={selected || lit ? 3 : 1.4}
                />
                <text x={marker.x} y={marker.y - 2} textAnchor="middle" fontSize={10.5} fontWeight={900} fill={ink}>
                  {marker.info.finger}
                </text>
                <text x={marker.x} y={marker.y + 10.5} textAnchor="middle" fontSize={8.7} fontWeight={800} fill={ink}>
                  {displayName(marker.info.pc, options.labelSystem, options)}
                </text>
              </g>
            );
          })}
        </g>
      </g>
    </g>
  );
}

/* ───────────── 음 상세 시트 ───────────── */

function SheetHead({ y, info }: { y: number; info: NoteInfo }) {
  return (
    <g>
      <rect x={143} y={y + 11} width={74} height={6} rx={3} className="m-track" />
      <Txt x={27} y={y + 38} size={13.5} anchor="start" tone="acc" weight={800}>
        {`${info.string.ko} · ${info.position.ko}`}
      </Txt>
      <text x={27} y={y + 67} fontSize={22} className="tx c-ink m-serif">
        {info.finger === 0 ? '개방현' : `${info.finger}번 손가락`}
      </text>
      <Txt x={27} y={y + 114} size={26} anchor="start" tone="acc" weight={800}>
        {`${info.scientific} / ${info.solfege}`}
      </Txt>
      <circle cx={304} cy={y + 76} r={29} className="m-gold" />
      <IcoC icon={Play} cx={306} cy={y + 76} size={24} color="#21170e" />
    </g>
  );
}

/** 손 모양 사진 자리(실제 앱에서는 사진이 들어간다) */
function PhotoSlot({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={12} fill="#1d1812" stroke="#b7ac92" strokeOpacity={0.32} />
      <IcoC icon={Hand} cx={x + w / 2} cy={y + h / 2} size={Math.min(w, h) * 0.42} color="#b7ac92" sw={1.6} />
    </g>
  );
}

function FingerLines({ x, y, info }: { x: number; y: number; info: NoteInfo }) {
  const summary = handFingerSummary(info.finger);
  return (
    <g>
      <Txt x={x} y={y} size={12.5} anchor="start" tone="dim" weight={500}>
        누르는 손가락
      </Txt>
      <Txt x={x} y={y + 19} size={15} anchor="start" weight={800}>
        {summary.pressing}
      </Txt>
      <Txt x={x} y={y + 43} size={12.5} anchor="start" tone="dim" weight={500}>
        떠 있는 손가락
      </Txt>
      <Txt x={x} y={y + 62} size={15} anchor="start" weight={800}>
        {summary.hovering}
      </Txt>
    </g>
  );
}

function FactRow({ y, info }: { y: number; info: NoteInfo }) {
  const cards = [
    { x: 27, label: '주파수', lines: [info.frequencyHz.toFixed(2), 'Hz'] },
    { x: 132, label: '반음 위치', lines: [`+${info.semitone}`] },
    { x: 236, label: '계이름', lines: [info.solfege] },
  ];
  return (
    <g>
      {cards.map((card) => (
        <g key={card.label}>
          <rect x={card.x} y={y} width={97} height={74} rx={12} className="m-card2" />
          <Txt x={card.x + 12} y={y + 22} size={12} anchor="start" tone="dim" weight={500}>
            {card.label}
          </Txt>
          {card.lines.map((line, index) => (
            <Txt key={line} x={card.x + 12} y={y + 43 + index * 19} size={17} anchor="start" weight={800}>
              {line}
            </Txt>
          ))}
        </g>
      ))}
    </g>
  );
}

/** 작은 시트(처음 열렸을 때). y는 시트 윗변. */
export function SheetSmall({ y = 408, info = B3_INFO }: { y?: number; info?: NoteInfo }) {
  const alternatives = handOptions(info).length - 1;
  const place = wrapText(handPlaceLabel(info), 14);
  return (
    <g>
      <rect x={10} y={y} width={340} height={420} rx={24} className="m-card" />
      <SheetHead y={y} info={info} />
      <PhotoSlot x={27} y={y + 133} w={122} h={122} />
      {place.map((line, index) => (
        <Txt key={line} x={162} y={y + 150 + index * 17} size={14.5} anchor="start" tone="acc" weight={800}>
          {line}
        </Txt>
      ))}
      <FingerLines x={162} y={y + 191} info={info} />
      <rect x={27} y={y + 270} width={306} height={42} rx={21} className="m-btn" />
      <Ico icon={ChevronUp} x={73} y={y + 283} size={16} />
      <Txt x={186} y={y + 296} size={14} weight={800}>
        {alternatives > 0 ? `크게 보기 · 다른 운지 ${alternatives}가지` : '크게 보기'}
      </Txt>
      <FactRow y={y + 326} info={info} />
    </g>
  );
}

/** 크게 본 시트. mode로 사진 종류를 고른다. 높이는 약 920. */
export function SheetExpanded({
  y = 0,
  info = B3_INFO,
  mode = 'left',
  pickedIndex = 0,
}: {
  y?: number;
  info?: NoteInfo;
  mode?: 'left' | 'both' | '3d';
  pickedIndex?: number;
}) {
  const options = handOptions(info);
  const stageH = mode === 'both' ? 153 : 306;
  const sb = y + 200 + stageH;
  const chips = [
    { label: '왼손', on: mode === 'left', x: 27, w: 62 },
    { label: '양손', on: mode === 'both', x: 97, w: 62 },
  ];
  const labelWidth = (text: string, extra = 0) => Math.round(text.length * 12.3 + 30 + extra);
  // 칩을 왼쪽에서 오른쪽으로 놓다가 줄이 차면 아래 줄로 넘긴다.
  const optionChips = options.reduce<
    Array<{ option: (typeof options)[number]; index: number; x: number; y: number; w: number }>
  >((placed, option, index) => {
    const w = labelWidth(option.label, option.recommended ? 40 : 0);
    const prev = placed[placed.length - 1];
    let x = prev ? prev.x + prev.w + 8 : 27;
    let y = prev ? prev.y : sb + 208;
    if (x + w > 333) {
      x = 27;
      y += 52;
    }
    return [...placed, { option, index, x, y, w }];
  }, []);
  const rowsEnd = optionChips.length ? Math.max(...optionChips.map((chip) => chip.y)) + 44 : sb + 252;
  const factY = rowsEnd + 16;
  return (
    <g>
      <rect x={10} y={y} width={340} height={factY - y + 90} rx={24} className="m-card" />
      <SheetHead y={y} info={info} />
      {mode !== '3d' &&
        chips.map((chip) => (
          <g key={chip.label}>
            <rect
              x={chip.x}
              y={y + 148}
              width={chip.w}
              height={38}
              rx={19}
              className={chip.on ? 'm-active' : 'm-btn'}
            />
            <Txt x={chip.x + chip.w / 2} y={y + 172} size={13.5} weight={800}>
              {chip.label}
            </Txt>
          </g>
        ))}
      <rect
        x={mode === '3d' ? 27 : 167}
        y={y + 148}
        width={mode === '3d' ? 142 : 166}
        height={38}
        rx={19}
        className="m-btn"
      />
      <IcoC icon={Box} cx={mode === '3d' ? 46 : 186} cy={y + 167} size={16} tone="acc" />
      <Txt x={mode === '3d' ? 100 : 258} y={y + 172} size={12.5} weight={800} tone="acc">
        {mode === '3d' ? '그림으로 보기' : `3D로 보기 · 약 ${HAND_3D_DOWNLOAD_MB}MB`}
      </Txt>
      <PhotoSlot x={27} y={y + 200} w={306} h={stageH} />
      <Txt x={27} y={sb + 28} size={14.5} anchor="start" tone="acc" weight={800}>
        {handPlaceLabel(info)}
      </Txt>
      <FingerLines x={27} y={sb + 55} info={info} />
      <rect x={27} y={sb + 129} width={306} height={42} rx={21} className="m-btn" />
      <Ico icon={ChevronDown} x={140} y={sb + 142} size={16} />
      <Txt x={196} y={sb + 155} size={14} weight={800}>
        작게 보기
      </Txt>
      <Txt x={27} y={sb + 195} size={13.5} anchor="start" tone="dim" weight={600}>
        {options.length > 1 ? '같은 소리를 내는 다른 운지' : '이 소리를 내는 운지는 이것뿐이에요'}
      </Txt>
      {optionChips.map((chip) => (
        <g key={chip.option.id}>
          <rect
            x={chip.x}
            y={chip.y}
            width={chip.w}
            height={44}
            rx={22}
            className={chip.index === pickedIndex ? 'm-active' : 'm-btn'}
          />
          <Txt x={chip.x + 16} y={chip.y + 27} size={13} anchor="start" weight={800}>
            {chip.option.label}
          </Txt>
          {chip.option.recommended && (
            <g>
              <rect x={chip.x + chip.w - 52} y={chip.y + 11} width={40} height={22} rx={11} className="m-gold" />
              <TxtB x={chip.x + chip.w - 32} y={chip.y + 26.5} size={11.5} weight={800} color="#21170e">
                추천
              </TxtB>
            </g>
          )}
        </g>
      ))}
      <FactRow y={factY} info={info} />
    </g>
  );
}

/* ───────────── 화면 5종 ───────────── */

function HeroCard({ y = 68, h = 126, children }: { y?: number; h?: number; children: ReactNode }) {
  return (
    <g>
      <rect x={14} y={y} width={332} height={h} rx={14} className="m-card" />
      {children}
    </g>
  );
}

/** 지판 탭. withSheet이면 음 상세 시트가 올라온 모습. */
export function FingerboardScreen({
  selected = null,
  withSheet = false,
  muted = false,
  headerHl = [],
  bare = false,
}: {
  selected?: NoteInfo | null;
  withSheet?: boolean;
  muted?: boolean;
  headerHl?: HeaderPart[];
  /** true면 미니 컨트롤과 탭 바를 그리지 않는다(지판만 크게 볼 때) */
  bare?: boolean;
}) {
  return (
    <g>
      <HeaderBar hl={headerHl} />
      <HeroCard>
        <text x={30} y={97} fontSize={18.4} className="tx c-ink m-serif">
          먼저 A현 개방현을 눌러
        </text>
        <text x={30} y={120} fontSize={18.4} className="tx c-ink m-serif">
          소리를 들어보세요.
        </text>
        <Txt x={30} y={148} size={13.5} anchor="start" tone="dim" weight={500}>
          현, 손가락, 음이름, 계이름, 소리가
        </Txt>
        <Txt x={30} y={168} size={13.5} anchor="start" tone="dim" weight={500}>
          한 번에 연결됩니다.
        </Txt>
        <rect x={252} y={104} width={80} height={48} rx={24} className="m-btn" />
        <Ico icon={Play} x={264} y={120} size={16} />
        <Txt x={303} y={133} size={15} weight={800}>
          A현
        </Txt>
      </HeroCard>
      <rect x={14} y={209} width={332} height={560} rx={14} className="m-card" />
      <BoardMock y={210} selectedMidi={selected?.midi ?? null} />
      {bare ? null : withSheet ? (
        <SheetSmall y={408} info={selected ?? B3_INFO} />
      ) : (
        <>
          <MiniBar label={selected?.label ?? null} muted={muted} />
          <TabBar active="fingerboard" />
        </>
      )}
    </g>
  );
}

/** 찾기 탭. pc는 고른 음(기본: 시). */
export function FinderScreen({
  pc = 11,
  options = DEFAULT_OPTIONS,
  bare = false,
}: {
  pc?: number | null;
  options?: MarkerOptions;
  /** true면 미니 컨트롤과 탭 바를 그리지 않는다 */
  bare?: boolean;
}) {
  const first = pc === null ? null : (allPlacementsForPc(pc)[0] ?? null);
  const pick = first ? placementToNoteInfo(first) : null;
  const letters = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  return (
    <g>
      <HeaderBar />
      <HeroCard h={108}>
        <text x={30} y={101} fontSize={19} className="tx c-ink m-serif">
          음에서 손가락 자리 찾기
        </text>
        <Txt x={30} y={128} size={13} anchor="start" tone="dim" weight={500}>
          계이름을 누르면 가능한 위치와 초급 추천 위치가
        </Txt>
        <Txt x={30} y={148} size={13} anchor="start" tone="dim" weight={500}>
          지판에 표시됩니다.
        </Txt>
      </HeroCard>
      {letters.map((letter, index) => {
        const col = index % 4;
        const row = Math.floor(index / 4);
        const x = 14 + col * 85;
        const y = 191 + row * 62;
        const on = pc === index;
        return (
          <g key={letter}>
            <rect x={x} y={y} width={77} height={54} rx={12} className={on ? 'm-active' : 'm-card'} />
            <Txt x={x + 38.5} y={y + 27} size={19} weight={800}>
              {displayName(index, options.labelSystem, options)}
            </Txt>
            <Txt x={x + 38.5} y={y + 45} size={12} tone="dim" weight={500}>
              {letter}
            </Txt>
          </g>
        );
      })}
      <rect x={14} y={383} width={332} height={58} rx={14} className="m-card" />
      {pick ? (
        <g>
          <Ico icon={CircleCheck} x={28} y={400} size={22} />
          <Txt x={58} y={417} size={14.5} anchor="start" tone="dim" weight={500}>
            초급 추천:
          </Txt>
          <Txt x={126} y={417} size={14.5} anchor="start" weight={800}>
            {pick.label}
          </Txt>
        </g>
      ) : (
        <Txt x={30} y={417} size={14.5} anchor="start" tone="dim" weight={500}>
          먼저 찾을 음을 선택하세요.
        </Txt>
      )}
      <rect x={14} y={455} width={332} height={440} rx={14} className="m-card" />
      <BoardMock y={457} compact highlightPc={pc} selectedMidi={pick?.midi ?? null} options={options} />
      {!bare && (
        <>
          <MiniBar label={null} />
          <TabBar active="finder" />
        </>
      )}
    </g>
  );
}

/** 연습 탭 */
export function PracticeScreen({
  feedback = '먼저 A현 개방현을 눌러 소리를 들어보세요.',
  bare = false,
}: {
  feedback?: string;
  bare?: boolean;
}) {
  const question = buildQuizQuestion('note-to-place', 11, 0);
  return (
    <g>
      <HeaderBar />
      <HeroCard h={164}>
        <Txt x={31} y={97} size={13} anchor="start" tone="dim" weight={800}>
          오늘의 퀴즈
        </Txt>
        <text x={31} y={123} fontSize={17.5} className="tx c-ink m-serif">
          {question.prompt}
        </text>
        <Txt x={31} y={150} size={14} anchor="start" tone="dim" weight={500}>
          {feedback}
        </Txt>
        <rect x={31} y={178} width={62} height={32} rx={16} className="m-active" />
        <Txt x={62} y={199} size={14} weight={800} tone="acc">
          연속 0
        </Txt>
        <rect x={101} y={178} width={92} height={32} rx={16} className="m-active" />
        <Txt x={147} y={199} size={14} weight={800} tone="acc">
          정확도 0%
        </Txt>
      </HeroCard>
      <rect x={14} y={246} width={332} height={560} rx={14} className="m-card" />
      <BoardMock y={247} highlightPc={question.pc} />
      {!bare && (
        <>
          <MiniBar label={null} />
          <TabBar active="practice" />
        </>
      )}
    </g>
  );
}

/** 악보의 활 기호: 내림활 ⊓, 올림활 V. (x, y)는 왼쪽 위, 한 변이 size인 네모 안에 그린다. */
export function BowMark({ x, y, size = 15, down }: { x: number; y: number; size?: number; down: boolean }) {
  const s = size / 16;
  return (
    <path
      d={down ? 'M2 14V3h12v11' : 'M2 2l6 12 6-12'}
      transform={`translate(${x} ${y}) scale(${s})`}
      fill="none"
      strokeWidth={2.4}
      className="ln c-dim"
    />
  );
}

/** 음계 탭의 "지금 켜는 음" 줄. y는 줄의 윗변이다. */
export function NowStrip({ y, piece = PIECES[0], step = 0 }: { y: number; piece?: Piece; step?: number }) {
  const plan = planPiece(piece);
  const note = plan[step];
  const name = displayName(note.info.midi, 'solfegeFixed', { prefer: piece.prefer });
  const left = name.length > 1 ? 106 : 86;
  const timed = plan.some(({ beats }) => beats !== 1);
  return (
    <g>
      <Txt x={(31 + left - 10) / 2} y={y + 33} size={33} weight={800} tone="acc">
        {name}
      </Txt>
      <Txt x={left} y={y + 16} size={14.8} anchor="start" weight={800}>
        {placeText(note)}
      </Txt>
      <BowMark x={left} y={y + 24} down={note.bow === 'down'} />
      <Txt x={left + 22} y={y + 36} size={13.6} anchor="start" tone="dim" weight={700}>
        {BOW_LABELS[note.bow] + (timed ? ` · ${beatText(note.beats)}` : '')}
      </Txt>
      <Txt x={329} y={y + 13} size={12.5} anchor="end" tone="dim" weight={600}>
        {`${step + 1} / ${plan.length}`}
      </Txt>
    </g>
  );
}

/** 노래의 계이름 악보(한 줄에 두 마디). 칸의 너비가 음의 길이다. rows는 보여 줄 줄 수. */
export function ScoreMock({ y, piece, active, rows }: { y: number; piece: Piece; active: number; rows: number }) {
  const plan = planPiece(piece);
  const unit = 14.5; // 반 박의 너비
  const bars = piece.bars.slice(0, rows * 2);
  return (
    <g>
      {bars.map((bar, i) => {
        const [x, top] = [31 + (i % 2) * 153, y + Math.floor(i / 2) * 53];
        const first = piece.bars.slice(0, i).flat().length;
        return (
          <g key={first}>
            <rect x={x} y={top} width={2} height={48} className="fl c-acc" opacity={0.5} />
            {bar.map(({ beats }, k) => {
              const note = plan[first + k];
              const before = bar.slice(0, k).reduce((sum, { beats: length }) => sum + length * 2, 0);
              const left = x + 8 + before * (unit + 3);
              const width = beats * 2 * (unit + 3) - 3;
              return (
                <g key={first + k}>
                  <rect
                    x={left}
                    y={top}
                    width={width}
                    height={48}
                    rx={7}
                    className={first + k === active ? 'm-active' : 'm-btn'}
                  />
                  <Txt x={left + width / 2} y={top + 21} size={14} weight={800}>
                    {displayName(note.info.midi, 'solfegeFixed', { prefer: piece.prefer })}
                  </Txt>
                  <Txt x={left + width / 2} y={top + 36} size={10.4} tone="dim" weight={500}>
                    {shortPlace(note)}
                  </Txt>
                </g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

/** 처음으로 · 앞 음 · 전체 듣기 · 다음 음 */
export function Transport({ y, playing = false }: { y: number; playing?: boolean }) {
  return (
    <g>
      {(
        [
          [SkipBack, 55, 20],
          [ChevronLeft, 111, 24],
          [ChevronRight, 305, 24],
        ] as const
      ).map(([icon, cx, size]) => (
        <g key={cx}>
          <circle cx={cx} cy={y + 24} r={24} className="m-btn" />
          <IcoC icon={icon} cx={cx} cy={y + 24} size={size} />
        </g>
      ))}
      <rect x={143} y={y} width={130} height={48} rx={24} className="m-gold" />
      <IcoC icon={playing ? Pause : Play} cx={171} cy={y + 24} size={18} color="#21170e" />
      <TxtB x={217} y={y + 30} size={16} weight={800} color="#21170e">
        {playing ? '일시정지' : '전체 듣기'}
      </TxtB>
    </g>
  );
}

/** 음계 탭. step을 주면 그 음을 켜는 중이고, 단계 칸과 지판의 자리가 함께 켜진다. */
export function ScalesScreen({
  bpm = 76,
  step = null,
  playing = false,
  bare = false,
}: {
  bpm?: number;
  step?: number | null;
  playing?: boolean;
  bare?: boolean;
}) {
  const [scale] = PIECES;
  const notes = planPiece(scale, DEFAULT_OPTIONS).map(({ info }) => info);
  const placeOf = ({ string, semitone }: NoteInfo) => markerId(string.id, semitone);
  const t = (bpm - 48) / (132 - 48);
  return (
    <g>
      <HeaderBar />
      <HeroCard y={64} h={86}>
        <text x={31} y={101} fontSize={19} className="tx c-ink m-serif">
          음계와 노래 따라 연주
        </text>
        <Txt x={31} y={126} size={14.5} anchor="start" tone="dim" weight={500}>
          두 손을 보며 음계와 쉬운 노래를 켜요.
        </Txt>
      </HeroCard>
      <rect x={14} y={164} width={332} height={333} rx={8} className="m-card" />
      {PIECE_GROUPS.map(({ id, label }, index) => {
        const x = 31 + index * 76;
        const lines = label.length > 4 ? label.split(' ') : [label];
        return (
          <g key={id}>
            <rect x={x} y={181} width={70} height={46} rx={8} className={index === 0 ? 'm-active' : 'm-btn'} />
            {lines.map((line, k) => (
              <Txt key={line} x={x + 35} y={208.5 + (k - (lines.length - 1) / 2) * 16} size={13.4} weight={800}>
                {line}
              </Txt>
            ))}
          </g>
        );
      })}
      <Txt x={35} y={265} size={15.5} anchor="start" weight={800}>
        {scale.name}
      </Txt>
      <Ico icon={ChevronDown} x={312} y={251} size={18} />
      <Txt x={31} y={308} size={13.2} anchor="start" tone="dim" weight={500}>
        {scale.hint}
      </Txt>
      <Txt x={31} y={342} size={14} anchor="start" tone="dim" weight={800}>
        {`템포 ${bpm}`}
      </Txt>
      <rect x={32} y={360} width={296} height={9} rx={4.5} className="m-track" />
      <rect x={32} y={360} width={296 * t} height={9} rx={4.5} className="m-gold" />
      <circle cx={32 + 296 * t} cy={364.5} r={8} className="m-gold" />
      <PillBtn x={31} y={384} w={83} h={44} label="느리게 ½" size={13.6} />
      <PillBtn x={122} y={384} w={55} h={44} label="반복" size={13.6} />
      <rect x={133} y={436} width={196} height={44} rx={22} className="m-btn" />
      <Ico icon={Box} x={147} y={450} size={16} tone="acc" />
      <TxtB x={242} y={463} size={13.2} weight={800} tone="acc">
        {`양손 3D로 보기 · 약 ${HAND_3D_DOWNLOAD_MB}MB`}
      </TxtB>

      <rect x={14} y={511} width={332} height={131} rx={8} className="m-card" />
      <NowStrip y={526} step={step ?? 0} />
      <Transport y={579} playing={playing} />

      {notes.map((note, index) => {
        const x = 14 + (index % 4) * 85;
        const y = 656 + Math.floor(index / 4) * 82;
        return (
          <g key={placeOf(note)}>
            <rect x={x} y={y} width={77} height={74} rx={8} className={index === step ? 'm-active' : 'm-card'} />
            <Txt x={x + 38.5} y={y + 20} size={12} weight={800} tone="acc">
              {index + 1}
            </Txt>
            <Txt x={x + 38.5} y={y + 44} size={17.5} weight={800}>
              {scientificPitch(note.midi, 'sharp')}
            </Txt>
            <Txt x={x + 38.5} y={y + 63} size={12.5} tone="dim" weight={500}>
              {note.solfege}
            </Txt>
          </g>
        );
      })}
      <BoardMock
        y={SCALES_BOARD_Y}
        compact
        selectedPlace={step === null ? null : placeOf(notes[step])}
        fingerings={new Map(notes.map((note) => [placeOf(note), note]))}
      />
      {!bare && (
        <>
          <MiniBar label={null} />
          <TabBar active="scales" />
        </>
      )}
    </g>
  );
}

const MEMO_H = 218;
/** 더보기 탭 '검증 메모' 네 줄(앱 글과 같은 뜻). 카드 폭에 맞춰 두 줄로 나눠 그린다. */
const MEMO_LINES = [
  ['C2·G2·D3·A3 표준 조율,', '각 현 완전5도.'],
  ['닫힌 자세는 1·2·3·4가', '모두 반음 간격입니다.'],
  ['앞벌림은 1번 고정, 2·3·4를', '반음 앞으로 이동합니다.'],
  ['뒤벌림은 1번만', '반음 뒤로 이동합니다.'],
];

/** 더보기 탭: 포지션 트레이너 · 검증 메모 · 모바일 설정. 화면보다 길게(1,260) 그린다. */
export function MoreScreen({
  positionIndex = 1,
  options = DEFAULT_OPTIONS,
}: {
  positionIndex?: number;
  options?: MarkerOptions;
}) {
  const position = POSITIONS[positionIndex];
  return (
    <g>
      <HeaderBar />
      <HeroCard h={78}>
        <text x={30} y={101} fontSize={19} className="tx c-ink m-serif">
          포지션 · 레퍼런스 · 설정
        </text>
        <Txt x={30} y={124} size={13} anchor="start" tone="dim" weight={500}>
          자료 폴더의 표준 운지표 기준: ½~IV 포지션
        </Txt>
      </HeroCard>
      <rect x={14} y={162} width={332} height={410} rx={14} className="m-card" />
      <IcoC icon={Gauge} cx={37} cy={190} size={20} tone="dim" />
      <Txt x={56} y={196} size={15.5} anchor="start" tone="dim" weight={700}>
        포지션 트레이너
      </Txt>
      {POSITIONS.map((item, index) => (
        <g key={item.id}>
          <rect
            x={30 + index * 61}
            y={214}
            width={55}
            height={46}
            rx={12}
            className={index === positionIndex ? 'm-active' : 'm-btn'}
          />
          <Txt x={57.5 + index * 61} y={243} size={17} weight={700}>
            {item.label}
          </Txt>
        </g>
      ))}
      {STRINGS.map((string, row) => (
        <g key={string.id}>
          <Txt x={30} y={288 + row * 72} size={15} anchor="start" tone="acc" weight={800}>
            {string.ko}
          </Txt>
          {([1, 2, 3, 4] as const).map((finger, col) => {
            const note = noteFor(string, position, finger);
            return (
              <g key={finger}>
                <rect x={30 + col * 76} y={296 + row * 72} width={70} height={48} rx={10} className="m-btn" />
                <Txt x={65 + col * 76} y={313 + row * 72} size={13} weight={800} tone="acc">
                  {finger}
                </Txt>
                <Txt x={65 + col * 76} y={333 + row * 72} size={15} weight={700}>
                  {displayName(note.pc, options.labelSystem, options)}
                </Txt>
              </g>
            );
          })}
        </g>
      ))}
      <rect x={14} y={592} width={332} height={MEMO_H} rx={14} className="m-card" />
      <IcoC icon={BookOpen} cx={37} cy={620} size={20} tone="dim" />
      <Txt x={56} y={626} size={15.5} anchor="start" tone="dim" weight={700}>
        검증 메모
      </Txt>
      {MEMO_LINES.map((lines, index) => (
        <g key={index}>
          <circle cx={34} cy={658 + index * 44 + 2} r={2.5} className="m-gold" />
          {lines.map((line, row) => (
            <Txt key={row} x={46} y={658 + index * 44 + 5 + row * 17} size={13} anchor="start" weight={500}>
              {line}
            </Txt>
          ))}
        </g>
      ))}
      <g transform={`translate(0 ${MEMO_H + 20})`}>
        <rect x={14} y={592} width={332} height={400} rx={14} className="m-card" />
        <IcoC icon={Settings} cx={37} cy={620} size={20} tone="dim" />
        <Txt x={56} y={626} size={15.5} anchor="start" tone="dim" weight={700}>
          모바일 설정
        </Txt>
        <Txt x={30} y={662} size={13.5} anchor="start" tone="dim" weight={800}>
          표기
        </Txt>
        <rect x={30} y={672} width={300} height={44} rx={12} className="m-btn" />
        <Txt x={44} y={700} size={15} anchor="start" weight={800}>
          {options.prefer === 'sharp' ? '올림표 ♯' : '내림표 ♭'}
        </Txt>
        <Ico icon={ChevronDown} x={304} y={686} size={16} />
        <Txt x={30} y={746} size={13.5} anchor="start" tone="dim" weight={800}>
          볼륨
        </Txt>
        <rect x={31} y={760} width={298} height={8} rx={4} className="m-track" />
        <rect x={31} y={760} width={200} height={8} rx={4} className="m-gold" />
        <circle cx={231} cy={764} r={12} className="m-gold" />
        {[
          { label: '음소거', on: false },
          { label: '햅틱', on: true },
          { label: '모션 줄이기', on: false },
        ].map((item, index) => (
          <g key={item.label}>
            <rect x={30} y={796 + index * 54} width={30} height={30} rx={6} className={item.on ? 'm-gold' : 'm-btn'} />
            {item.on && (
              <path
                d={`M 37 ${811 + index * 54} l 6 6 l 11 -12`}
                fill="none"
                stroke="#21170e"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <Txt x={72} y={817 + index * 54} size={15.5} anchor="start" weight={700}>
              {item.label}
            </Txt>
          </g>
        ))}
        <PillBtn x={30} y={940} w={300} h={44} label="진도 초기화" size={15} />
      </g>
    </g>
  );
}
