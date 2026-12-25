import { BookOpen, Check, ChevronsDown, Gauge, Hand, Pause, Play, Settings, X } from 'lucide-react';
import {
  POSITIONS,
  SCALES,
  STRINGS,
  allPlacementsForPc,
  displayName,
  noteFor,
  noteNameOf,
  placementToNoteInfo,
  scaleStepMidi,
  stringById,
} from '../../../lib/celloData';
import { PIECES } from '../../../lib/pieces';
import { buildQuizQuestion, evaluatePlacementAnswer } from '../../../lib/practice';
import { Arrow, Badge, Lines, Ln, Marker, Svg, Txt } from '../../rulebook/figures/svg';
import { REST_BEATS, SCALE_NOTES, SLOW_RATE, TEMPO, noteSec } from './appFacts';
import { IcoC, Legend, Panel, Pin, Pins, StepRows, TxtB, Zone } from './kit';
import { B3_INFO, DEFAULT_OPTIONS, FIG_W, SCALES_BOARD_Y, panelHeight, wrapText } from './layout';
import { boardPoint } from './points';
import {
  BoardMock,
  BowMark,
  FinderScreen,
  MoreScreen,
  NowStrip,
  PracticeScreen,
  ScalesScreen,
  ScoreMock,
  Transport,
} from './screens';

const AIRPLANE = PIECES.find(({ id }) => id === 'airplane')!;

/* ───────────── 8장 찾기 탭 ───────────── */

export function FinderScreenFig() {
  return (
    <Svg h={Math.ceil(panelHeight({ x: 0, y: 60, w: 360, h: 530 }))}>
      <Panel
        crop={{ x: 0, y: 60, w: 360, h: 530 }}
        over={(t) => (
          <>
            <Zone t={t} x={14} y={72} w={332} h={100} />
            <Zone t={t} x={10} y={187} w={340} h={188} />
            <Zone t={t} x={10} y={379} w={340} h={66} />
            <Zone t={t} x={10} y={452} w={340} h={134} />
            <Pins
              t={t}
              items={[
                [1, 338, 74],
                [2, 346, 189],
                [3, 346, 381],
                [4, 346, 454],
              ]}
            />
          </>
        )}
      >
        <FinderScreen pc={null} bare />
      </Panel>
    </Svg>
  );
}

export function FinderGrid() {
  const cell = { w: 74, h: 62, gap: 8 };
  const height = 28 + cell.h * 3 + cell.gap * 2 + 66;
  return (
    <Svg h={height}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        찾을 음 선택 · 12칸
      </Txt>
      {Array.from({ length: 12 }, (_, pc) => {
        const x = (pc % 4) * (cell.w + cell.gap);
        const y = 28 + Math.floor(pc / 4) * (cell.h + cell.gap);
        return (
          <g key={pc}>
            <rect x={x} y={y} width={cell.w} height={cell.h} rx={12} className="m-card" />
            <Txt x={x + cell.w / 2} y={y + 31} size={19} weight={800}>
              {displayName(pc, 'solfegeFixed', DEFAULT_OPTIONS)}
            </Txt>
            <Txt x={x + cell.w / 2} y={y + 50} size={12} tone="dim" weight={500}>
              {displayName(pc, 'en', DEFAULT_OPTIONS)}
            </Txt>
          </g>
        );
      })}
      <Badge cx={15} cy={28 + 15} n={1} r={9} size={11} />
      <Badge cx={15} cy={28 + 48} n={2} r={9} size={11} />
      <Legend x={4} y={28 + cell.h * 3 + cell.gap * 2 + 20} n={1}>
        굵은 글자: 지금 고른 표기(도레미 등)
      </Legend>
      <Legend x={4} y={28 + cell.h * 3 + cell.gap * 2 + 46} n={2}>
        작은 글자: 영어 이름(C, C#, D…)
      </Legend>
    </Svg>
  );
}

export function FinderFlow() {
  const top = { x: 14, y: 187, w: 332, h: 190 };
  const bottom = { x: 14, y: 379, w: 332, h: 66 };
  const h1 = panelHeight(top);
  const h2 = panelHeight(bottom);
  return (
    <Svg h={Math.ceil(h1 + 40 + h2 + 4)}>
      <Panel crop={top} over={(t) => <Pin t={t} n={1} x={344} y={317} />}>
        <FinderScreen pc={11} bare />
      </Panel>
      <Arrow x1={FIG_W / 2} y1={h1 + 6} x2={FIG_W / 2} y2={h1 + 32} tone="acc" />
      <Txt x={FIG_W / 2 + 14} y={h1 + 24} size={12.5} anchor="start" weight={800}>
        누르면 바로 바뀌어요
      </Txt>
      <Panel y={h1 + 38} crop={bottom} over={(t) => <Pin t={t} n={2} x={344} y={383} />}>
        <FinderScreen pc={11} bare />
      </Panel>
    </Svg>
  );
}

export function FinderRead() {
  const pc = 11;
  const pick = placementToNoteInfo(allPlacementsForPc(pc)[0]);
  const a = boardPoint('A', 2, { compact: true });
  const g = boardPoint('G', 4, { compact: true });
  // 번호표 2는 G현 동그라미 오른쪽 아래, 네 동그라미가 만나는 빈틈에 둔다. (아래 칸의 동그라미를 가리지 않는다)
  const gap = {
    x: (g.x + boardPoint('D', 4, { compact: true }).x) / 2,
    y: (g.y + boardPoint('G', 5, { compact: true }).y) / 2,
  };
  const crop = { x: 14, y: 457, w: 332, h: boardPoint('G', 5, { compact: true }).y + 34 - 457 };
  return (
    <Svg h={Math.ceil(panelHeight(crop))}>
      <Panel
        crop={crop}
        over={(t) => (
          <Pins
            t={t}
            items={[
              [1, a.x + 30, a.y - 6],
              [2, gap.x, gap.y],
            ]}
          />
        )}
      >
        <BoardMock y={457} compact highlightPc={pc} selectedMidi={pick.midi} />
      </Panel>
    </Svg>
  );
}

export function FinderTable() {
  const cell = { w: 74, h: 78, gap: 8 };
  return (
    <Svg h={26 + cell.h * 3 + cell.gap * 2 + 4}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        12음의 초급 추천 자리
      </Txt>
      {Array.from({ length: 12 }, (_, pc) => {
        const info = placementToNoteInfo(allPlacementsForPc(pc)[0]);
        const x = (pc % 4) * (cell.w + cell.gap);
        const y = 26 + Math.floor(pc / 4) * (cell.h + cell.gap);
        const open = info.finger === 0;
        return (
          <g key={pc}>
            <rect x={x} y={y} width={cell.w} height={cell.h} rx={12} className={open ? 'm-active' : 'm-card'} />
            <Txt x={x + cell.w / 2} y={y + 22} size={17} weight={800}>
              {displayName(pc, 'solfegeFixed', DEFAULT_OPTIONS)}
            </Txt>
            <Txt x={x + cell.w / 2} y={y + 42} size={12} weight={700} tone="acc">
              {`${info.string.ko} ${open ? '개방' : `${info.finger}번`}`}
            </Txt>
            <Txt x={x + cell.w / 2} y={y + 62} size={12} weight={500} tone="dim">
              {info.scientific}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}

/* ───────────── 9장 연습 탭 ───────────── */

export function PracticeScreenFig() {
  const a = boardPoint('A', 2, { top: 247 });
  const crop = { x: 0, y: 60, w: 360, h: 420 };
  return (
    <Svg h={Math.ceil(panelHeight(crop))}>
      <Panel
        crop={crop}
        over={(t) => (
          <>
            <Zone t={t} x={22} y={102} w={316} h={30} r={8} />
            <Zone t={t} x={22} y={134} w={316} h={24} r={8} />
            <Zone t={t} x={24} y={172} w={174} h={42} r={14} />
            <Pins
              t={t}
              items={[
                [1, 338, 102],
                [2, 338, 134],
                [3, 198, 172],
                [4, a.x + 30, a.y - 4],
              ]}
            />
          </>
        )}
      >
        <PracticeScreen bare />
      </Panel>
    </Svg>
  );
}

const PRACTICE_Q = buildQuizQuestion('note-to-place', 11, 0);

export function PracticeFlow() {
  const sameString = evaluatePlacementAnswer(PRACTICE_Q, { string: 'A', position: 'half', finger: 2 }).message;
  const lines = wrapText(sameString, 11);
  return (
    <StepRows
      rowH={92}
      rows={[
        {
          title: '문제를 읽어요',
          art: (x, y) => (
            <g>
              <rect x={x} y={y - 2} width={132} height={76} rx={10} className="m-card" />
              <Txt x={x + 10} y={y + 13} size={10.5} anchor="start" tone="dim" weight={800}>
                오늘의 퀴즈
              </Txt>
              <Lines x={x + 10} y={y + 31} lines={wrapText(PRACTICE_Q.prompt, 11)} size={11.5} lh={15} anchor="start" />
            </g>
          ),
        },
        {
          title: '지판의 동그라미를 눌러서 답해요',
          art: (x, y) => (
            <g>
              <Marker cx={x + 42} cy={y + 32} r={24} top="2" bottom="시" natural />
              <IcoC icon={Hand} cx={x + 92} cy={y + 44} size={32} tone="acc" />
            </g>
          ),
        },
        {
          title: '소리가 나고 안내 문구가 바뀌어요',
          art: (x, y) => (
            <g>
              <rect x={x} y={y} width={132} height={68} rx={10} className="m-card" />
              <Lines x={x + 9} y={y + 19} lines={lines.slice(0, 3)} size={11} lh={15} anchor="start" weight={600} />
            </g>
          ),
        },
        {
          title: '시도가 기록돼요',
          art: (x, y) => (
            <g>
              <rect x={x} y={y + 6} width={60} height={28} rx={14} className="m-active" />
              <Txt x={x + 30} y={y + 25} size={12.5} tone="acc" weight={800}>
                연속 0
              </Txt>
              <rect x={x + 66} y={y + 6} width={66} height={28} rx={14} className="m-active" />
              <Txt x={x + 99} y={y + 25} size={12.5} tone="acc" weight={800}>
                정확도 0%
              </Txt>
              <Txt x={x + 66} y={y + 56} size={11} tone="dim" weight={600}>
                최근 30번까지 기록
              </Txt>
            </g>
          ),
        },
      ]}
    />
  );
}

export function PracticeFeedback() {
  const q = PRACTICE_Q;
  const cards: Array<{
    tag: string;
    message: string;
    marker: { top: string; bottom: string; natural: boolean; ghost?: boolean };
  }> = [
    {
      tag: '정확히 맞았을 때 · 지금은 나오기 어려워요',
      message: evaluatePlacementAnswer(q, { string: 'A', position: 'p1', finger: 1 }).message,
      marker: { top: '1', bottom: '시', natural: true, ghost: true },
    },
    {
      tag: '현만 맞았을 때',
      message: evaluatePlacementAnswer(q, { string: 'A', position: 'half', finger: 2 }).message,
      marker: { top: '2', bottom: '시', natural: true },
    },
    {
      tag: '음 이름은 맞고 자리가 다를 때',
      message: evaluatePlacementAnswer(q, { string: 'G', position: 'half', finger: 4 }).message,
      marker: { top: '4', bottom: '시', natural: true },
    },
    {
      tag: '다른 음을 눌렀을 때',
      message: evaluatePlacementAnswer(q, { string: 'C', position: 'half', finger: 1 }).message,
      marker: { top: '1', bottom: '도♯', natural: false },
    },
    {
      tag: '가장 낮은 C현 개방현을 눌렀을 때',
      message: '개방현은 좋아요. 이번 문제는 손가락 자리에서 찾아보세요.',
      marker: { top: '0', bottom: '도', natural: true },
    },
  ];
  const laid = cards.map((card) => {
    const lines = wrapText(card.message, 19);
    return { ...card, lines, h: Math.max(66, 38 + lines.length * 16 + 6) };
  });
  const tops = laid.map((_, index) => 2 + laid.slice(0, index).reduce((sum, item) => sum + item.h + 8, 0));
  return (
    <Svg h={laid.reduce((sum, item) => sum + item.h + 8, 2)}>
      {laid.map((card, index) => {
        const y = tops[index];
        return (
          <g key={card.tag}>
            <rect x={2} y={y} width={FIG_W - 4} height={card.h} rx={12} className="m-card" />
            <Txt x={12} y={y + 17} size={11} anchor="start" tone="acc" weight={800}>
              {card.tag}
            </Txt>
            <Lines x={12} y={y + 36} lines={card.lines} size={12.5} lh={16} anchor="start" weight={600} />
            <Marker cx={FIG_W - 32} cy={y + card.h / 2 + 8} r={19} {...card.marker} />
          </g>
        );
      })}
    </Svg>
  );
}

export function PracticeMetrics() {
  const history = [1, 1, 0, 1, 1, 1, 0, 1, 1, 1];
  const right = history.filter(Boolean).length;
  let streak = 0;
  for (let i = history.length - 1; i >= 0 && history[i]; i -= 1) streak += 1;
  const accuracy = Math.round((right / history.length) * 100);
  const x = (i: number) => 24 + i * 30.5;
  return (
    <Svg h={206}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        최근 10번의 시도 (오른쪽이 가장 최근)
      </Txt>
      {history.map((ok, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={44} r={12} className={ok ? 'm-active' : 'm-btn'} />
          <IcoC icon={ok ? Check : X} cx={x(i)} cy={44} size={14} tone={ok ? 'acc' : 'dim'} sw={2.6} />
        </g>
      ))}
      <rect
        x={x(history.length - streak) - 15}
        y={26}
        width={x(history.length - 1) - x(history.length - streak) + 30}
        height={36}
        rx={18}
        className="m-hl"
      />
      <Ln x1={x(history.length - streak) - 12} y1={74} x2={x(history.length - 1) + 12} y2={74} tone="acc" w={2} />
      <Txt x={(x(history.length - streak) + x(history.length - 1)) / 2} y={92} size={12.5} weight={800}>
        {`연속 ${streak}`}
      </Txt>
      <Txt x={x(history.length - 1) + 12} y={108} size={11} anchor="end" tone="dim" weight={600}>
        끝에서부터 이어서 맞힌 수
      </Txt>
      <Ln x1={x(0) - 12} y1={128} x2={x(history.length - 1) + 12} y2={128} tone="dim" w={2} dash="3 4" />
      <Txt x={FIG_W / 2} y={148} size={12.5} weight={800}>
        {`정확도 ${accuracy}%`}
      </Txt>
      <Txt x={FIG_W / 2} y={165} size={11.5} tone="dim" weight={600}>
        {`맞힌 ${right}번 ÷ 시도 ${history.length}번`}
      </Txt>
      <Txt x={FIG_W / 2} y={190} size={11} tone="dim" weight={500}>
        틀리면 연속은 0으로 돌아가요. 기록은 최근 30번까지만 남아요.
      </Txt>
    </Svg>
  );
}

export function PracticeLimit() {
  return (
    <Svg h={262}>
      <Txt x={FIG_W / 2} y={18} size={13.5} weight={800}>
        같은 소리 B3, 자리 이름은 둘
      </Txt>
      <Txt x={82} y={46} size={11.5} tone="dim" weight={700}>
        문제가 말하는 자리
      </Txt>
      <Marker cx={82} cy={92} r={30} top="1" bottom="시" natural />
      <Lines x={82} y={140} lines={['1포지션', 'A현 1번 손가락']} size={11.5} lh={15} weight={700} />
      <Txt x={238} y={46} size={11.5} tone="dim" weight={700}>
        지판에 보이는 자리
      </Txt>
      <Marker cx={238} cy={92} r={30} top="2" bottom="시" natural />
      <Lines x={238} y={140} lines={['하프 포지션', 'A현 2번 손가락']} size={11.5} lh={15} weight={700} />
      <Txt x={FIG_W / 2} y={102} size={26} tone="acc" weight={800}>
        =
      </Txt>
      <Txt x={FIG_W / 2} y={122} size={10.5} tone="dim" weight={600}>
        {`${B3_INFO.frequencyHz.toFixed(2)} Hz`}
      </Txt>
      <Arrow x1={FIG_W / 2} y1={166} x2={FIG_W / 2} y2={184} tone="acc" />
      <rect x={6} y={190} width={FIG_W - 12} height={62} rx={12} className="m-card" />
      <Lines
        x={FIG_W / 2}
        y={212}
        lines={['앱은 소리가 아니라 자리 이름을 견줘요.', '그래서 B3 동그라미를 눌러도', '"현은 맞아요"로 나와요.']}
        size={12}
        lh={15.5}
        weight={600}
      />
    </Svg>
  );
}

/* ───────────── 10장 음계 탭 ───────────── */

export function ScalesScreenFig() {
  const crop = { x: 0, y: 157, w: 360, h: 664 };
  return (
    <Svg h={Math.ceil(panelHeight(crop))}>
      <Panel
        crop={crop}
        over={(t) => (
          <>
            <Zone t={t} x={24} y={175} w={312} h={58} r={10} />
            <Zone t={t} x={24} y={238} w={312} h={81} r={10} />
            <Zone t={t} x={24} y={324} w={312} h={54} r={10} />
            <Zone t={t} x={26} y={381} w={156} h={50} r={25} />
            <Zone t={t} x={128} y={433} w={206} h={50} r={25} />
            <Zone t={t} x={24} y={518} w={312} h={55} r={10} />
            <Zone t={t} x={26} y={575} w={308} h={56} r={28} />
            <Zone t={t} x={10} y={652} w={340} h={164} />
            <Pins
              t={t}
              items={[
                [1, 336, 177],
                [2, 336, 240],
                [3, 336, 326],
                [4, 182, 383],
                [5, 334, 435],
                [6, 24, 520],
                [7, 334, 577],
                [8, 348, 654],
              ]}
            />
          </>
        )}
      >
        <ScalesScreen bare />
      </Panel>
    </Svg>
  );
}

/** 노래를 켜는 중의 연주 칸: 지금 켜는 음, 재생 버튼, 계이름 악보 */
export function ScalesScore() {
  const crop = { x: 14, y: 0, w: 332, h: 352 };
  const step = 3;
  return (
    <Svg h={Math.ceil(panelHeight(crop))}>
      <Panel
        crop={crop}
        over={(t) => (
          <>
            <Zone t={t} x={141} y={125} w={38} h={54} r={9} />
            <Zone t={t} x={259} y={125} w={73} h={54} r={9} />
            <Pins
              t={t}
              items={[
                [1, 160, 122],
                [2, 322, 124],
                [3, 33, 122],
              ]}
            />
          </>
        )}
      >
        <rect x={14} y={0} width={332} height={352} rx={8} className="m-card" />
        <NowStrip y={14} piece={AIRPLANE} step={step} />
        <Transport y={66} playing />
        <ScoreMock y={128} piece={AIRPLANE} active={step} rows={4} />
      </Panel>
    </Svg>
  );
}

export function ScalesSteps() {
  const top = { x: 14, y: 652, w: 332, h: 164 };
  const board = { x: 14, y: SCALES_BOARD_Y, w: 332, h: 210 };
  const h1 = panelHeight(top);
  const h2 = panelHeight(board);
  const d2 = boardPoint('C', 2, { compact: true, top: SCALES_BOARD_Y });
  return (
    <Svg h={Math.ceil(h1 + 44 + h2 + 4)}>
      <Panel crop={top} over={(t) => <Pin t={t} n={1} x={101} y={659} />}>
        <ScalesScreen step={1} bare />
      </Panel>
      <Arrow x1={FIG_W / 2} y1={h1 + 6} x2={FIG_W / 2} y2={h1 + 34} tone="acc" />
      <Txt x={FIG_W / 2 + 14} y={h1 + 26} size={12.5} anchor="start" weight={800}>
        그 음만 울리고 멈춰요
      </Txt>
      <Panel y={h1 + 42} crop={board} over={(t) => <Pin t={t} n={2} x={d2.x - 27} y={d2.y} />}>
        <ScalesScreen step={1} bare />
      </Panel>
    </Svg>
  );
}

/** 양손 3D 무대의 두 칸: 위는 왼손, 아래는 활과 오른손. 실제 화면은 3D 모델이고, 여기서는 무엇이 보이는지만 단순하게 그린다. */
export function ScalesStageFig() {
  const crop = { x: 14, y: 0, w: 332, h: 452 };
  const stage = { x: 31, y: 62, w: 298 };
  const strings = [96, 107, 118, 129];
  /** 손가락 하나: 오른쪽(손바닥)에서 뻗어 나와 끝이 x에 놓인다. 누른 손가락에는 앱처럼 번호를 붙인다. */
  const finger = (n: number, x: number, y: number) => (
    <g key={n}>
      <line x1={x + 9} y1={y} x2={206} y2={y + 3} stroke="#7a5638" strokeWidth={25} strokeLinecap="round" />
      <line x1={x + 9} y1={y} x2={206} y2={y + 3} stroke="#d9b48f" strokeWidth={22} strokeLinecap="round" />
      {n < 4 && (
        <>
          <circle cx={x - 18} cy={y} r={10} fill="#e6cb7e" stroke="#13100c" strokeWidth={2} />
          <text x={x - 18} y={y + 4} textAnchor="middle" fontSize={11.5} fontWeight={900} fill="#1a140c">
            {n}
          </text>
        </>
      )}
    </g>
  );
  return (
    <Svg h={Math.ceil(panelHeight(crop))}>
      <Panel
        crop={crop}
        over={(t) => (
          <Pins
            t={t}
            items={[
              [1, 46, 78],
              [2, 46, 236],
              [3, 326, 338],
            ]}
          />
        )}
      >
        <rect x={14} y={0} width={332} height={452} rx={8} className="m-card" />
        <NowStrip y={12} step={2} />
        <rect
          x={stage.x}
          y={stage.y}
          width={stage.w}
          height={266}
          rx={12}
          fill="#1d1812"
          stroke="#b7ac92"
          strokeOpacity={0.32}
        />
        {/* 왼손 칸 */}
        <rect x={84} y={stage.y + 1} width={58} height={154} fill="#0f0e0c" />
        {strings.map((x, index) => (
          <line
            key={x}
            x1={x}
            y1={index === 0 ? 162 : stage.y + 1}
            x2={x}
            y2={stage.y + 155}
            stroke={index === 0 ? '#ffd75e' : '#b7ac92'}
            strokeWidth={index === 0 ? 3.4 : 1.6}
          />
        ))}
        <line x1={96} y1={stage.y + 1} x2={96} y2={162} stroke="#b7ac92" strokeWidth={2} />
        {finger(1, 92, 92)}
        {finger(2, 92, 126)}
        {finger(3, 92, 160)}
        {finger(4, 124, 194)}
        <path
          d="M 200 80 q 32 2 38 34 q 7 40 -4 70 q -7 24 -34 26 z"
          fill="#d9b48f"
          stroke="#7a5638"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        {(
          [
            ['1·2·3번', '누름', 122],
            ['4번', '들림', 190],
          ] as const
        ).map(([fingers, state, y]) => (
          <text key={fingers} x={320} y={y} textAnchor="end" fontSize={12.5} fontWeight={700} fill="#b7ac92">
            {fingers}
            <tspan x={320} dy={15} fill="#e6cb7e" fontWeight={800}>
              {state}
            </tspan>
          </text>
        ))}
        <line x1={stage.x} y1={218} x2={stage.x + stage.w} y2={218} stroke="#b7ac92" strokeOpacity={0.32} />
        {/* 활과 오른손 칸 */}
        <path
          d="M 246 220 h 44 q 6 26 -4 40 q 18 26 6 52 q -22 18 -48 0 q -12 -26 6 -52 q -10 -14 -4 -40 z"
          fill="#9d4a15"
        />
        <rect x={259} y={220} width={18} height={54} fill="#0f0e0c" />
        {[262, 266, 270, 274].map((x) => (
          <line key={x} x1={x} y1={220} x2={x} y2={300} stroke="#e8dcc0" strokeWidth={1} />
        ))}
        <line x1={92} y1={284} x2={322} y2={274} stroke="#b3601a" strokeWidth={4} strokeLinecap="round" />
        <path d="M 62 226 q 0 22 26 38" fill="none" stroke="#4a5d85" strokeWidth={26} />
        <line x1={86} y1={262} x2={102} y2={280} stroke="#d9b48f" strokeWidth={17} />
        <circle cx={104} cy={282} r={15} fill="#d9b48f" />
        <path
          d="M 150 252 h -48 m 9 -8 l -10 8 l 10 8"
          fill="none"
          stroke="#e6cb7e"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <text x={160} y={256.5} fontSize={12.5} fontWeight={800} fill="#e6cb7e">
          내림활
        </text>
        {/* 보는 위치 */}
        {(['왼손', '오른손', '양손', '전체', '내 눈'] as const).map((label, index) => (
          <g key={label}>
            <rect
              x={[27, 84, 153, 210, 267][index]}
              y={340}
              width={[53, 65, 53, 53, 57][index]}
              height={44}
              rx={22}
              className={label === '양손' ? 'm-active' : 'm-btn'}
            />
            <Txt x={[53.5, 116.5, 179.5, 236.5, 295.5][index]} y={367} size={13} weight={800}>
              {label}
            </Txt>
          </g>
        ))}
        <Transport y={394} playing />
      </Panel>
    </Svg>
  );
}

/** 내림활과 올림활: 앱의 3D(첼로를 마주 본 시점)와 같은 방향으로 그린다. 오른손은 화면 왼쪽에 있다. */
export function ScalesBow() {
  const rows = [
    { down: true, name: '내림활', from: 134, to: 44, lines: ['손이 줄에서 멀어져요.', '손잡이 쪽 → 활끝 쪽'] },
    { down: false, name: '올림활', from: 44, to: 134, lines: ['손이 줄로 다가와요.', '활끝 쪽 → 손잡이 쪽'] },
  ];
  const rowH = 118;
  return (
    <Svg h={rows.length * rowH + 2}>
      {rows.map((row, index) => {
        const y = index * rowH;
        const bow = (hand: number, faint: boolean) => (
          <g opacity={faint ? 0.35 : 1}>
            <line x1={hand} y1={y + 62} x2={hand + 132} y2={y + 62} strokeWidth={4} className="ln c-acc" />
            <circle cx={hand} cy={y + 62} r={11} className="fl c-acc" />
          </g>
        );
        return (
          <g key={row.name}>
            {index > 0 && <Ln x1={4} y1={y + 2} x2={FIG_W - 4} y2={y + 2} tone="dim" w={1} dash="2 5" />}
            <BowMark x={6} y={y + 12} size={17} down={row.down} />
            <Txt x={30} y={y + 26} size={14} anchor="start" weight={800}>
              {row.name}
            </Txt>
            <Ln x1={166} y1={y + 34} x2={166} y2={y + 92} tone="ink" w={3} />
            <Txt x={166} y={y + 107} size={11} tone="dim" weight={700}>
              줄
            </Txt>
            {bow(row.from, true)}
            {bow(row.to, false)}
            <Arrow
              x1={row.from + (row.down ? -4 : 4)}
              y1={y + 86}
              x2={row.to + (row.down ? 12 : -12)}
              y2={y + 86}
              tone="acc"
            />
            <Lines
              x={FIG_W - 4}
              y={y + 22}
              lines={row.lines}
              size={11.5}
              lh={16}
              anchor="end"
              tone="dim"
              weight={600}
            />
          </g>
        );
      })}
    </Svg>
  );
}

export function ScalesFingers() {
  const rowH = 48;
  const blockH = 34 + rowH * 2 + 12;
  return (
    <Svg h={SCALES.length * blockH}>
      {SCALES.map((scale, si) => {
        const y0 = si * blockH;
        const groups = [scale.steps.slice(0, 4), scale.steps.slice(4)];
        return (
          <g key={scale.id}>
            <Txt x={6} y={y0 + 16} size={13.5} anchor="start" weight={800}>
              {scale.name.split(' · ')[0]}
            </Txt>
            {groups.map((group, gi) => {
              const cy = y0 + 34 + gi * rowH + 20;
              return (
                <g key={gi}>
                  <Txt x={6} y={cy + 4} size={12.5} anchor="start" tone="acc" weight={800}>
                    {stringById(group[0].string).ko}
                  </Txt>
                  {group.map((step, k) => {
                    const midi = scaleStepMidi(step);
                    return (
                      <Marker
                        key={k}
                        cx={96 + k * 66}
                        cy={cy}
                        r={18}
                        top={String(step.finger)}
                        bottom={displayName(midi, 'solfegeFixed', DEFAULT_OPTIONS)}
                        natural={noteNameOf(midi).isNatural}
                      />
                    );
                  })}
                </g>
              );
            })}
            {si < SCALES.length - 1 && (
              <Ln x1={6} y1={y0 + blockH - 6} x2={FIG_W - 6} y2={y0 + blockH - 6} tone="dim" w={1} dash="2 5" />
            )}
          </g>
        );
      })}
    </Svg>
  );
}

export function ScalesIntervals() {
  const blockH = 92;
  const x = (i: number) => 66 + i * 35.5;
  return (
    <Svg h={SCALES.length * blockH + 34}>
      {SCALES.map((scale, si) => {
        const y0 = si * blockH;
        const midis = scale.steps.map(scaleStepMidi);
        return (
          <g key={scale.id}>
            <Txt x={4} y={y0 + 24} size={12.5} anchor="start" weight={800}>
              {scale.name.split(' ')[0]}
            </Txt>
            {midis.map((midi, i) => (
              <g key={i}>
                <circle cx={x(i)} cy={y0 + 20} r={11} className="m-card" />
                <Txt x={x(i)} y={y0 + 24.2} size={11.5} tone="acc" weight={800}>
                  {scale.steps[i].finger}
                </Txt>
                <Txt x={x(i)} y={y0 + 46} size={11} weight={700}>
                  {displayName(midi, 'solfegeFixed', DEFAULT_OPTIONS)}
                </Txt>
                {i > 0 && (
                  <>
                    <rect
                      x={(x(i) + x(i - 1)) / 2 - 12}
                      y={y0 + 56}
                      width={24}
                      height={18}
                      rx={9}
                      className={midi - midis[i - 1] === 1 ? 'm-gold' : 'm-btn'}
                    />
                    <TxtB
                      x={(x(i) + x(i - 1)) / 2}
                      y={y0 + 69}
                      size={11.5}
                      color={midi - midis[i - 1] === 1 ? '#21170e' : undefined}
                    >
                      {midi - midis[i - 1] === 1 ? '반' : '온'}
                    </TxtB>
                  </>
                )}
              </g>
            ))}
            {si < SCALES.length - 1 && (
              <Ln x1={4} y1={y0 + blockH - 6} x2={FIG_W - 4} y2={y0 + blockH - 6} tone="dim" w={1} dash="2 5" />
            )}
          </g>
        );
      })}
      <Txt x={4} y={SCALES.length * blockH + 14} size={11.5} anchor="start" tone="dim" weight={600}>
        위 숫자: 손가락 · 아래 칩: 온음(온) · 반음(반, 금색)
      </Txt>
      <Txt x={4} y={SCALES.length * blockH + 30} size={11.5} anchor="start" tone="dim" weight={600}>
        세 음계 모두 3→4번째, 7→8번째가 반음이에요.
      </Txt>
    </Svg>
  );
}

export function ScalesTempo() {
  const slow = TEMPO.initial * SLOW_RATE;
  const rows = [
    { bpm: TEMPO.min, name: `템포 ${TEMPO.min} · 가장 느리게` },
    { bpm: TEMPO.initial, name: `템포 ${TEMPO.initial} · 기본` },
    { bpm: TEMPO.max, name: `템포 ${TEMPO.max} · 가장 빠르게` },
    { bpm: slow, name: `느리게 ½ · 템포 ${slow}` },
  ];
  const sx = (sec: number) => 6 + (sec * 308) / (SCALE_NOTES * noteSec(slow));
  const axisY = 14 + rows.length * 48;
  const loopY = axisY + 44;
  return (
    <Svg h={loopY + 84}>
      {rows.map(({ bpm, name }, row) => {
        const y = 14 + row * 48;
        return (
          <g key={name}>
            <Txt x={4} y={y + 2} size={12.5} anchor="start" weight={800}>
              {name}
            </Txt>
            <Txt x={FIG_W - 4} y={y + 2} size={11.5} anchor="end" tone="dim" weight={600}>
              {`여덟 음 약 ${Math.round(SCALE_NOTES * noteSec(bpm))}초`}
            </Txt>
            {Array.from({ length: SCALE_NOTES }, (_, i) => (
              <rect
                key={i}
                x={sx(i * noteSec(bpm))}
                y={y + 10}
                width={sx(noteSec(bpm)) - sx(0) - 2}
                height={15}
                rx={4}
                className={i % 2 === 0 ? 'm-gold' : 'm-active'}
              />
            ))}
          </g>
        );
      })}
      {[0, 3, 6, 9, 12].map((sec) => (
        <g key={sec}>
          <Ln x1={sx(sec)} y1={axisY - 8} x2={sx(sec)} y2={axisY - 3} tone="dim" w={1} />
          <Txt x={sx(sec) + (sec === 0 ? 4 : 0)} y={axisY + 10} size={11} tone="dim" weight={600}>
            {`${sec}초`}
          </Txt>
        </g>
      ))}
      <Ln x1={4} y1={loopY - 22} x2={FIG_W - 4} y2={loopY - 22} tone="dim" w={1} dash="2 5" />
      <Txt x={4} y={loopY} size={12.5} anchor="start" weight={800}>
        멈춤과 이어 듣기
      </Txt>
      {Array.from({ length: SCALE_NOTES }, (_, i) => {
        const rest = i < 3 ? 0 : 54;
        return (
          <rect
            key={i}
            x={6 + i * 32 + rest}
            y={loopY + 14}
            width={30}
            height={15}
            rx={4}
            className={i % 2 === 0 ? 'm-gold' : 'm-active'}
          />
        );
      })}
      <circle cx={114} cy={loopY + 21.5} r={13} className="m-btn" />
      <IcoC icon={Pause} cx={114} cy={loopY + 21.5} size={13} />
      <circle cx={140} cy={loopY + 21.5} r={13} className="m-btn" />
      <IcoC icon={Play} cx={140.5} cy={loopY + 21.5} size={13} />
      <Lines
        x={FIG_W / 2}
        y={loopY + 52}
        lines={[
          '누르면 그 자리에서 멈추고, 다시 누르면 거기서부터 이어져요.',
          `반복을 켜면 끝에서 ${REST_BEATS}박 쉬고 처음으로 돌아가요.`,
        ]}
        size={11}
        lh={16}
        tone="dim"
        weight={600}
      />
    </Svg>
  );
}

/* ───────────── 11장 더보기 탭 ───────────── */

export function MoreOverview() {
  const cards = [
    {
      icon: Gauge,
      title: '포지션 트레이너',
      lines: ['½ · I · II · III · IV 버튼을 누르면', '네 현의 1~4번 손가락 음이 표로 나와요.'],
    },
    { icon: BookOpen, title: '검증 메모', lines: ['조율과 손 자세(닫힌 자세, 앞벌림,', '뒤벌림) 네 줄 요약이에요.'] },
    { icon: Settings, title: '모바일 설정', lines: ['표기 · 볼륨 · 음소거 · 햅틱 ·', '모션 줄이기 · 진도 초기화'] },
  ];
  return (
    <Svg h={cards.length * 88 + 34}>
      {cards.map((card, index) => {
        const y = 4 + index * 88;
        return (
          <g key={card.title}>
            <rect x={30} y={y} width={FIG_W - 34} height={78} rx={14} className="m-card" />
            <Badge cx={14} cy={y + 39} n={index + 1} r={10} />
            <IcoC icon={card.icon} cx={54} cy={y + 24} size={20} tone="dim" />
            <Txt x={72} y={y + 29} size={14} anchor="start" weight={800}>
              {card.title}
            </Txt>
            <Lines x={46} y={y + 52} lines={card.lines} size={11.5} lh={15} anchor="start" tone="dim" weight={600} />
          </g>
        );
      })}
      <IcoC icon={ChevronsDown} cx={62} cy={cards.length * 88 + 14} size={18} tone="acc" />
      <Txt x={80} y={cards.length * 88 + 19} size={11.5} anchor="start" tone="dim" weight={600}>
        위에서 아래로 한 장씩 이어져요
      </Txt>
    </Svg>
  );
}

export function MoreTrainer() {
  const crop = { x: 10, y: 158, w: 340, h: 420 };
  return (
    <Svg h={Math.ceil(panelHeight(crop))}>
      <Panel
        crop={crop}
        over={(t) => (
          <>
            <Zone t={t} x={26} y={210} w={308} h={54} r={14} />
            <Zone t={t} x={26} y={270} w={40} h={24} r={8} />
            <Zone t={t} x={26} y={510} w={308} h={54} r={12} />
            <Pins
              t={t}
              items={[
                [1, 334, 212],
                [2, 78, 282],
                [3, 334, 512],
              ]}
            />
          </>
        )}
      >
        <MoreScreen />
      </Panel>
    </Svg>
  );
}

export function MoreAString() {
  const a = STRINGS.find((item) => item.id === 'A') ?? STRINGS[3];
  const rowH = 50;
  const x = (k: number) => 98 + k * 56;
  return (
    <Svg h={POSITIONS.length * rowH + 52}>
      <Txt x={4} y={16} size={12.5} anchor="start" weight={800}>
        A현에서 포지션을 올릴 때
      </Txt>
      {POSITIONS.map((position, row) => {
        const cy = 40 + row * rowH + 18;
        const shift = row === 0 ? null : position.firstFingerSemitone - POSITIONS[row - 1].firstFingerSemitone;
        return (
          <g key={position.id}>
            <Txt x={26} y={cy + 6} size={17} tone="acc" weight={800}>
              {position.label}
            </Txt>
            {([1, 2, 3, 4] as const).map((finger, k) => {
              const note = noteFor(a, position, finger);
              return (
                <Marker
                  key={finger}
                  cx={x(k)}
                  cy={cy}
                  r={17}
                  top={String(finger)}
                  bottom={displayName(note.pc, 'solfegeFixed', DEFAULT_OPTIONS)}
                  natural={note.isNatural}
                />
              );
            })}
            {shift !== null && (
              <Txt x={FIG_W - 4} y={cy + 5} size={12} anchor="end" tone="dim" weight={700}>
                {`+${shift}`}
              </Txt>
            )}
          </g>
        );
      })}
      <Txt x={4} y={POSITIONS.length * rowH + 48} size={11.5} anchor="start" tone="dim" weight={600}>
        오른쪽 숫자: 바로 위 포지션보다 반음 몇 칸 높은지
      </Txt>
    </Svg>
  );
}

export function MoreSettings() {
  const crop = { x: 10, y: 826, w: 340, h: 410 };
  return (
    <Svg h={Math.ceil(panelHeight(crop))}>
      <Panel
        crop={crop}
        over={(t) => (
          <Pins
            t={t}
            items={[
              [1, 340, 932],
              [2, 340, 1002],
              [3, 340, 1049],
              [4, 340, 1103],
              [5, 340, 1157],
              [6, 340, 1200],
            ]}
          />
        )}
      >
        <MoreScreen />
      </Panel>
    </Svg>
  );
}

export function MoreReset() {
  const gone = ['연속 횟수', '정확도', '시도 기록'];
  const stay = ['표기와 ♯·♭', '볼륨 · 음소거', '햅틱 · 모션 줄이기', '템포와 테마'];
  return (
    <Svg h={236}>
      <rect x={2} y={4} width={150} height={160} rx={14} className="m-card" />
      <rect x={168} y={4} width={150} height={160} rx={14} className="m-card" />
      <IcoC icon={X} cx={22} cy={26} size={16} tone="acc" sw={2.6} />
      <Txt x={38} y={31} size={13.5} anchor="start" weight={800}>
        지워져요
      </Txt>
      <IcoC icon={Check} cx={188} cy={26} size={16} tone="acc" sw={2.6} />
      <Txt x={204} y={31} size={13.5} anchor="start" weight={800}>
        그대로 남아요
      </Txt>
      {gone.map((item, i) => (
        <Txt key={item} x={14} y={62 + i * 26} size={12.5} anchor="start" weight={600}>
          {item}
        </Txt>
      ))}
      {stay.map((item, i) => (
        <Txt key={item} x={180} y={62 + i * 26} size={12.5} anchor="start" weight={600}>
          {item}
        </Txt>
      ))}
      <rect x={2} y={180} width={FIG_W - 4} height={46} rx={12} className="m-hl" />
      <Txt x={FIG_W / 2} y={200} size={12.5} weight={800}>
        누르면 확인 창 없이 바로 지워져요
      </Txt>
      <Txt x={FIG_W / 2} y={217} size={11.5} tone="dim" weight={600}>
        지운 기록은 되돌릴 수 없어요
      </Txt>
    </Svg>
  );
}
