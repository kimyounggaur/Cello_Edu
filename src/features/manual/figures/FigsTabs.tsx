import { BookOpen, Check, ChevronsDown, Gauge, Hand, Settings, X } from 'lucide-react';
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
import { buildQuizQuestion, evaluatePlacementAnswer } from '../../../lib/practice';
import { Arrow, Badge, Lines, Ln, Marker, Svg, Txt } from '../../rulebook/figures/svg';
import { TEMPO, sequenceGapMs } from './appFacts';
import { IcoC, Legend, Panel, Pin, Pins, StepRows, TxtB, Zone } from './kit';
import { B3_INFO, DEFAULT_OPTIONS, FIG_W, panelHeight, wrapText } from './layout';
import { boardPoint } from './points';
import { BoardMock, FinderScreen, MoreScreen, PracticeScreen, ScalesScreen } from './screens';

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
  const crop = { x: 0, y: 60, w: 360, h: 530 };
  return (
    <Svg h={Math.ceil(panelHeight(crop))}>
      <Panel
        crop={crop}
        over={(t) => (
          <>
            <Zone t={t} x={26} y={203} w={308} h={77} r={10} />
            <Zone t={t} x={26} y={287} w={308} h={58} r={10} />
            <Zone t={t} x={30} y={350} w={300} h={52} r={26} />
            <Zone t={t} x={10} y={427} w={340} h={162} />
            <Pins
              t={t}
              items={[
                [1, 334, 205],
                [2, 334, 289],
                [3, 330, 352],
                [4, 346, 429],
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

export function ScalesSteps() {
  const top = { x: 14, y: 427, w: 332, h: 164 };
  const board = { x: 14, y: 603, w: 332, h: 210 };
  const h1 = panelHeight(top);
  const h2 = panelHeight(board);
  const d2 = boardPoint('C', 2, { compact: true, top: 603 });
  return (
    <Svg h={Math.ceil(h1 + 44 + h2 + 4)}>
      <Panel crop={top} over={(t) => <Pin t={t} n={1} x={101} y={434} />}>
        <ScalesScreen step={1} bare />
      </Panel>
      <Arrow x1={FIG_W / 2} y1={h1 + 6} x2={FIG_W / 2} y2={h1 + 34} tone="acc" />
      <Txt x={FIG_W / 2 + 14} y={h1 + 26} size={12.5} anchor="start" weight={800}>
        소리 없이 지판만 켜져요
      </Txt>
      <Panel y={h1 + 42} crop={board} over={(t) => <Pin t={t} n={2} x={d2.x - 27} y={d2.y} />}>
        <ScalesScreen step={1} bare />
      </Panel>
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
  const sx = (s: number) => 14 + s * 32;
  const rows = [
    { bpm: TEMPO.min, name: '가장 느리게' },
    { bpm: TEMPO.initial, name: '기본' },
    { bpm: TEMPO.max, name: '가장 빠르게' },
  ];
  const axisY = 22 + rows.length * 54;
  const overlapY = axisY + 40;
  const gap = sequenceGapMs(TEMPO.initial) / 1000;
  return (
    <Svg h={overlapY + 130}>
      {rows.map((row, ri) => {
        const y = 22 + ri * 54;
        const g = sequenceGapMs(row.bpm) / 1000;
        return (
          <g key={row.bpm}>
            <Txt x={4} y={y - 6} size={12.5} anchor="start" weight={800}>
              {`템포 ${row.bpm} · ${row.name}`}
            </Txt>
            <Txt x={FIG_W - 4} y={y - 6} size={11.5} anchor="end" tone="dim" weight={600}>
              {`약 ${(g * 7).toFixed(1)}초`}
            </Txt>
            <Ln x1={sx(0)} y1={y + 12} x2={sx(7.5)} y2={y + 12} tone="dim" w={1} />
            {Array.from({ length: 8 }, (_, i) => (
              <circle key={i} cx={sx(i * g)} cy={y + 12} r={5.5} className="m-gold" />
            ))}
          </g>
        );
      })}
      {[0, 2, 4, 6].map((s) => (
        <g key={s}>
          <Ln x1={sx(s)} y1={axisY - 4} x2={sx(s)} y2={axisY + 2} tone="dim" w={1} />
          <Txt x={sx(s)} y={axisY + 15} size={11} tone="dim" weight={600}>
            {`${s}초`}
          </Txt>
        </g>
      ))}
      <Ln x1={4} y1={overlapY - 10} x2={FIG_W - 4} y2={overlapY - 10} tone="dim" w={1} dash="2 5" />
      <Txt x={4} y={overlapY + 8} size={12.5} anchor="start" weight={800}>
        기본 템포에서 0.7초 뒤에 한 번 더 누르면
      </Txt>
      <Ln x1={sx(0)} y1={overlapY + 34} x2={sx(7.5)} y2={overlapY + 34} tone="dim" w={1} />
      <Ln x1={sx(0)} y1={overlapY + 60} x2={sx(7.5)} y2={overlapY + 60} tone="dim" w={1} />
      <Txt x={FIG_W - 4} y={overlapY + 26} size={11} anchor="end" tone="dim" weight={600}>
        처음 누른 연주
      </Txt>
      <Txt x={FIG_W - 4} y={overlapY + 52} size={11} anchor="end" tone="dim" weight={600}>
        다시 누른 연주
      </Txt>
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i}>
          <circle cx={sx(i * gap)} cy={overlapY + 34} r={5.5} className="m-gold" />
          <circle cx={sx(0.7 + i * gap)} cy={overlapY + 60} r={5} fill="none" strokeWidth={2} className="ln c-acc" />
        </g>
      ))}
      <Lines
        x={FIG_W / 2}
        y={overlapY + 94}
        lines={['멈추는 버튼이 없어서 두 연주가 겹쳐 들려요.', '끝날 때까지 기다렸다가 다시 눌러요.']}
        size={11.5}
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
