import {
  ArrowDown,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  CircleHelp,
  Database,
  EyeOff,
  Globe,
  Hand,
  ImageOff,
  MousePointerClick,
  Move,
  RefreshCw,
  Rotate3d,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import { tabs } from '../../../app/tabs';
import { HAND_3D_DOWNLOAD_MB } from '../../../lib/hands';
import { Arrow, Badge, Lines, Ln, Marker, Svg, Txt } from '../../rulebook/figures/svg';
import { OFFLINE } from './appFacts';
import { Ico, IcoC, Panel, Pins, Zone } from './kit';
import { B3_INFO, FIG_W, panelHeight, wrapText } from './layout';
import { boardPoint } from './points';
import { FingerboardScreen } from './screens';

/* ───────────── 공통: 글이 들어가는 카드 목록의 높이 계산 ───────────── */

interface CardSpec {
  title: string;
  sub?: string;
}

function planCards(
  items: CardSpec[],
  max: { title: number; sub: number },
  options: { gap?: number; minH?: number } = {},
) {
  const gap = options.gap ?? 8;
  const rows = items.map((item) => {
    const titleLines = wrapText(item.title, max.title);
    const subLines = item.sub ? wrapText(item.sub, max.sub) : [];
    const block = titleLines.length * 17 + (subLines.length ? 3 + subLines.length * 15 : 0);
    return { titleLines, subLines, block, h: Math.max(options.minH ?? 46, block + 22) };
  });
  const tops = rows.map((_, i) => 3 + rows.slice(0, i).reduce((sum, row) => sum + row.h + gap, 0));
  const total = tops[tops.length - 1] + rows[rows.length - 1].h + 5;
  return { rows, tops, total };
}

type PlannedRow = ReturnType<typeof planCards>['rows'][number];

function CardText({ x, y, row }: { x: number; y: number; row: PlannedRow }) {
  const top = y + (row.h - row.block) / 2;
  return (
    <g>
      <Lines x={x} y={top + 13} lines={row.titleLines} size={13} lh={17} anchor="start" weight={800} />
      {row.subLines.length > 0 && (
        <Lines
          x={x}
          y={top + row.titleLines.length * 17 + 3 + 11}
          lines={row.subLines}
          size={11.5}
          lh={15}
          anchor="start"
          tone="dim"
          weight={600}
        />
      )}
    </g>
  );
}

/* ───────────── 15장 문제 해결 ───────────── */

export function TroubleNoSound() {
  const steps = [
    { icon: VolumeX, title: '미니 막대가 ‘무음’인지 봐요', sub: '‘소리’로 바꾸면 켜져요' },
    { icon: SlidersHorizontal, title: '더보기의 볼륨을 올려요', sub: '왼쪽 끝 가까이면 거의 안 들려요' },
    { icon: Smartphone, title: '폰 쪽을 확인해요', sub: '무음 스위치 · 미디어 볼륨 · 블루투스 연결' },
    { icon: Hand, title: '동그라미를 한 번 더 눌러요', sub: '브라우저가 첫 탭에서는 소리를 늦게 켤 수 있어요' },
    { icon: RefreshCw, title: '앱을 닫았다가 다시 열어요', sub: '그래도 안 되면 다른 브라우저로 열어 봐요' },
  ];
  const plan = planCards(steps, { title: 18, sub: 21 });
  return (
    <Svg h={plan.total}>
      {steps.map((step, i) => (
        <g key={step.title}>
          <rect x={3} y={plan.tops[i]} width={FIG_W - 6} height={plan.rows[i].h} rx={12} className="m-card" />
          <Badge cx={19} cy={plan.tops[i] + plan.rows[i].h / 2} n={i + 1} r={10} />
          <IcoC icon={step.icon} cx={47} cy={plan.tops[i] + plan.rows[i].h / 2} size={19} tone="acc" />
          <CardText x={66} y={plan.tops[i]} row={plan.rows[i]} />
        </g>
      ))}
    </Svg>
  );
}

export function TroubleImages() {
  const items = [
    {
      msg: '손 모양 그림을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.',
      fix: '연결을 확인한 뒤 시트를 닫았다가, 그 동그라미를 다시 눌러요.',
    },
    {
      msg: '3D 보기를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 보세요.',
      fix: '‘3D로 보기’ 버튼을 다시 눌러요. 그림으로 보기는 계속 쓸 수 있어요.',
    },
    {
      msg: '이 기기(브라우저)에서는 3D 보기를 쓸 수 없어요. 그림으로 보여 드릴게요.',
      fix: '이 기기에서는 그림으로 봐요. 다른 브라우저에서는 될 수도 있어요.',
    },
  ];
  const planned = items.map((item) => {
    const msgLines = wrapText(item.msg, 22);
    const fixLines = wrapText(item.fix, 23);
    return { msgLines, fixLines, cardH: msgLines.length * 16 + 20, fixH: fixLines.length * 16 };
  });
  const tops = planned.map((_, i) => 3 + planned.slice(0, i).reduce((sum, p) => sum + p.cardH + p.fixH + 40, 0));
  const total = tops[tops.length - 1] + planned[planned.length - 1].cardH + planned[planned.length - 1].fixH + 30;
  return (
    <Svg h={total}>
      {planned.map((p, i) => {
        const y = tops[i];
        return (
          <g key={items[i].msg}>
            <rect x={3} y={y} width={FIG_W - 6} height={p.cardH} rx={12} className="m-card2" />
            <IcoC icon={ImageOff} cx={24} cy={y + p.cardH / 2} size={18} tone="dim" />
            <Lines x={44} y={y + 22} lines={p.msgLines} size={12} lh={16} anchor="start" weight={600} />
            <Ico icon={ArrowDown} x={15} y={y + p.cardH + 7} size={18} tone="acc" sw={2.6} />
            <Lines
              x={44}
              y={y + p.cardH + 24}
              lines={p.fixLines}
              size={12.5}
              lh={16}
              anchor="start"
              tone="acc"
              weight={800}
            />
          </g>
        );
      })}
    </Svg>
  );
}

export function TroubleCovered() {
  const openTop = Math.round(boardPoint('C', 0).y - 36);
  const open = { x: 10, y: openTop, w: 340, h: 502 - openTop };
  const closed = { x: 10, y: 596, w: 340, h: 150 };
  const h1 = panelHeight(open);
  const h2 = panelHeight(closed);
  return (
    <Svg h={Math.ceil(h1 + 52 + h2 + 4)}>
      <Panel
        crop={open}
        over={(t) => (
          <>
            <Zone t={t} x={16} y={openTop + 4} w={328} h={402 - openTop - 4} r={10} />
            <Zone t={t} x={135} y={411} w={90} h={20} r={8} />
            <Pins
              t={t}
              items={[
                [1, 26, openTop + 16],
                [2, 124, 421],
              ]}
            />
          </>
        )}
      >
        <FingerboardScreen selected={B3_INFO} withSheet />
      </Panel>
      <Arrow x1={FIG_W / 2} y1={h1 + 6} x2={FIG_W / 2} y2={h1 + 40} tone="acc" />
      <Txt x={FIG_W / 2 + 14} y={h1 + 28} size={12.5} anchor="start" weight={800}>
        손잡이를 누르면
      </Txt>
      <Panel
        y={h1 + 48}
        crop={closed}
        over={(t) => (
          <>
            <Zone t={t} x={10} y={604} w={340} h={62} r={14} />
            <Zone t={t} x={10} y={672} w={340} h={68} r={14} />
            <Pins
              t={t}
              items={[
                [3, 22, 600],
                [4, 22, 668],
              ]}
            />
          </>
        )}
      >
        <FingerboardScreen selected={B3_INFO} />
      </Panel>
    </Svg>
  );
}

export function TroubleStorage() {
  const reasons = [
    { icon: Trash2, text: '사이트 데이터나 방문 기록을 지웠을 때' },
    { icon: EyeOff, text: '시크릿(개인정보 보호) 창에서 열 때' },
    { icon: Smartphone, text: '기기가 다를 때' },
    { icon: Globe, text: '브라우저가 다를 때' },
  ];
  const cardW = 153;
  return (
    <Svg h={338}>
      <rect x={3} y={3} width={FIG_W - 6} height={92} rx={14} className="m-card" />
      <IcoC icon={Database} cx={24} cy={24} size={17} tone="acc" />
      <Txt x={42} y={29} size={13} anchor="start" weight={800}>
        이 기기의 이 브라우저 안에 저장돼요
      </Txt>
      <rect x={14} y={42} width={44} height={22} rx={11} className="m-active" />
      <Txt x={36} y={57.4} size={12} weight={800}>
        설정
      </Txt>
      <Txt x={66} y={57.4} size={11.5} anchor="start" tone="dim" weight={600}>
        표기 · 볼륨 · 소리 · 햅틱 · 템포 · 테마
      </Txt>
      <rect x={14} y={69} width={44} height={22} rx={11} className="m-active" />
      <Txt x={36} y={84.4} size={12} weight={800}>
        진도
      </Txt>
      <Txt x={66} y={84.4} size={11.5} anchor="start" tone="dim" weight={600}>
        연속 · 정확도 · 시도 기록
      </Txt>
      <Ico icon={ArrowDown} x={14} y={104} size={18} tone="acc" sw={2.6} />
      <Txt x={38} y={118} size={12.5} anchor="start" weight={800}>
        이런 때는 처음 모습(또는 빈 기록)으로 보여요
      </Txt>
      {reasons.map((reason, i) => {
        const x = 3 + (i % 2) * (cardW + 8);
        const y = 130 + Math.floor(i / 2) * 84;
        const lines = wrapText(reason.text, 12);
        return (
          <g key={reason.text}>
            <rect x={x} y={y} width={cardW} height={76} rx={12} className="m-card2" />
            <IcoC icon={reason.icon} cx={x + 22} cy={y + 22} size={18} tone="acc" />
            <Lines x={x + 12} y={y + 48} lines={lines} size={12} lh={16} anchor="start" weight={700} />
          </g>
        );
      })}
      <Lines
        x={FIG_W / 2}
        y={312}
        lines={['설치한 앱과 브라우저 탭은', '기록이 따로 저장될 수도 있어요.']}
        size={11.5}
        lh={16}
        tone="dim"
        weight={600}
      />
    </Svg>
  );
}

/* ───────────── 16장 수업에서 쓰기 ───────────── */

export function TeachTimeline() {
  const steps = [
    { time: '0–2분', title: '소리 듣기', sub: '지판 탭에서 개방현 네 개를 차례로 눌러 들어요' },
    { time: '2–4분', title: '손 모양 보기', sub: '동그라미를 눌러 시트의 손 모양 그림을 함께 봐요' },
    { time: '4–6분', title: '음 찾기', sub: '계이름 하나를 정해 찾기 탭에서 자리를 찾아요' },
    { time: '6–8분', title: '연습 탭 해 보기', sub: '문제를 읽고 눌러 봐요. 지금은 점수보다 안내 문구가 중심이에요' },
    { time: '8–10분', title: '음계 따라 하기', sub: '다장조 전체 듣기 뒤에 한 음씩 짚으며 따라 해요' },
  ];
  const plan = planCards(steps, { title: 15, sub: 20 }, { minH: 54 });
  return (
    <Svg h={plan.total}>
      <Ln
        x1={34}
        y1={plan.tops[0] + plan.rows[0].h / 2}
        x2={34}
        y2={plan.tops[4] + plan.rows[4].h / 2}
        tone="dim"
        w={1.6}
        dash="3 4"
      />
      {steps.map((step, i) => {
        const y = plan.tops[i];
        const row = plan.rows[i];
        return (
          <g key={step.title}>
            <rect x={66} y={y} width={FIG_W - 70} height={row.h} rx={12} className={i === 3 ? 'm-card2' : 'm-card'} />
            <rect x={6} y={y + row.h / 2 - 13} width={56} height={26} rx={13} className="m-active" />
            <Txt x={34} y={y + row.h / 2 + 4.6} size={11.5} weight={800}>
              {step.time}
            </Txt>
            <CardText x={78} y={y} row={row} />
          </g>
        );
      })}
    </Svg>
  );
}

export function TeachPrep() {
  const items = [
    { title: '인터넷이 되는 곳에서 앱을 한 번 열어 둬요', sub: '필요한 파일이 이 기기에 저장돼요' },
    { title: '수업에 쓸 음의 손 모양 그림도 열어 둬요', sub: '한 번씩 열어 두면 그 그림이 저장돼요' },
    {
      title: '3D는 필요한 음만 미리 열어 둬요',
      sub: `한 번에 약 ${HAND_3D_DOWNLOAD_MB}MB, 최대 ${OFFLINE.handModels}개까지 저장돼요`,
    },
    { title: '소리와 볼륨, 무음을 확인해요', sub: '교실 스피커나 이어폰에 연결한 뒤 눌러 봐요' },
    { title: '밝은 교실이면 테마를 라이트로 바꿔요', sub: '헤더의 테마 버튼으로 바꿔요' },
    { title: '학생에게 익숙한 표기를 골라요', sub: '도레미 · CDE · 다라마 · 이동도' },
  ];
  const plan = planCards(items, { title: 19, sub: 22 }, { gap: 7 });
  return (
    <Svg h={plan.total}>
      {items.map((item, i) => {
        const y = plan.tops[i];
        const row = plan.rows[i];
        const cy = y + row.h / 2;
        return (
          <g key={item.title}>
            <rect x={3} y={y} width={FIG_W - 6} height={row.h} rx={12} className="m-card" />
            <rect x={14} y={cy - 12} width={24} height={24} rx={7} className="m-gold" />
            <Ico icon={Check} x={18} y={cy - 8} size={16} tone="bg" sw={3.2} />
            <CardText x={50} y={y} row={row} />
          </g>
        );
      })}
    </Svg>
  );
}

export function TeachShare() {
  const rows = [
    { code: '#manual', text: '매뉴얼 처음부터' },
    { code: '#manual/finder', text: '찾기 탭 설명' },
    { code: '#manual/practice', text: '연습 탭 설명' },
    { code: '#manual/trouble', text: '문제 해결' },
    { code: '#manual/cheat', text: '한눈에 보기' },
  ];
  return (
    <Svg h={48 + rows.length * 40 + 30}>
      <Txt x={4} y={18} size={13} anchor="start" weight={800}>
        앱 주소 뒤에 붙이면 그 장이 바로 열려요
      </Txt>
      <Txt x={4} y={37} size={11.5} anchor="start" tone="dim" weight={600}>
        예: 앱 주소 + #manual/finder
      </Txt>
      {rows.map((row, i) => {
        const y = 48 + i * 40;
        return (
          <g key={row.code}>
            <rect x={3} y={y} width={176} height={32} rx={10} className="m-card" />
            <Txt x={14} y={y + 21} size={13} anchor="start" weight={700}>
              {row.code}
            </Txt>
            <Arrow x1={186} y1={y + 16} x2={208} y2={y + 16} tone="acc" head={6} />
            <Txt x={216} y={y + 21} size={12.5} anchor="start" weight={700}>
              {row.text}
            </Txt>
          </g>
        );
      })}
      <Lines
        x={FIG_W / 2}
        y={48 + rows.length * 40 + 12}
        lines={['장 이름은 아래 표의 영어 글자예요.']}
        size={11.5}
        tone="dim"
        weight={600}
      />
    </Svg>
  );
}

/* ───────────── 17장 한눈에 보기 ───────────── */

export function CheatGestures() {
  const items = [
    { icon: MousePointerClick, title: '톡 누르기', sub: '동그라미·버튼. 소리가 나고 시트가 열려요' },
    { icon: Move, title: '위아래로 밀기', sub: '시트와 매뉴얼의 긴 내용을 넘겨요' },
    { icon: Rotate3d, title: '끌어서 돌리기', sub: '3D 손 모양을 원하는 방향에서 봐요' },
    { icon: ZoomIn, title: '두 손가락 벌리기·오므리기', sub: '3D 손 모양을 키우거나 줄여요 (컴퓨터는 마우스 휠)' },
    { icon: ChevronDown, title: '시트 맨 위 손잡이 누르기', sub: '음 상세 시트를 닫아요' },
  ];
  const plan = planCards(items, { title: 17, sub: 21 });
  return (
    <Svg h={plan.total}>
      {items.map((item, i) => {
        const y = plan.tops[i];
        const row = plan.rows[i];
        const cy = y + row.h / 2;
        return (
          <g key={item.title}>
            <rect x={3} y={y} width={FIG_W - 6} height={row.h} rx={12} className="m-card" />
            <circle cx={30} cy={cy} r={17} className="m-btn" />
            <IcoC icon={item.icon} cx={30} cy={cy} size={19} tone="acc" />
            <CardText x={58} y={y} row={row} />
          </g>
        );
      })}
    </Svg>
  );
}

export function CheatTasks() {
  const [fingerboard, finder, practice, scales, more] = tabs;
  const rows = [
    { task: '음 소리 듣기', icon: fingerboard.icon, place: '지판 탭의 동그라미' },
    { task: '손 모양 보기', icon: Hand, place: '동그라미 → 시트' },
    { task: '3D로 돌려 보기', icon: Box, place: '시트 → 3D로 보기' },
    { task: '계이름으로 찾기', icon: finder.icon, place: '찾기 탭' },
    { task: '퀴즈 풀기', icon: practice.icon, place: '연습 탭' },
    { task: '음계 따라 하기', icon: scales.icon, place: '음계 탭' },
    { task: '표기 바꾸기', icon: ChevronDown, place: '헤더의 표기 선택' },
    { task: '볼륨 · 무음', icon: more.icon, place: '더보기 · 미니 막대' },
    { task: '왜 그 손가락?', icon: BookOpen, place: '헤더의 룰북' },
    { task: '사용법이 궁금할 때', icon: CircleHelp, place: '헤더의 매뉴얼' },
  ];
  const rowH = 34;
  return (
    <Svg h={rows.length * rowH + 4}>
      {rows.map((row, i) => {
        const y = 3 + i * rowH;
        return (
          <g key={row.task}>
            {i > 0 && <Ln x1={6} y1={y - 2} x2={FIG_W - 6} y2={y - 2} tone="dim" w={1} dash="2 5" />}
            <Txt x={6} y={y + 21} size={13} anchor="start" weight={800}>
              {row.task}
            </Txt>
            <Arrow x1={134} y1={y + 16} x2={148} y2={y + 16} tone="acc" head={5} />
            <rect x={154} y={y + 3} width={162} height={26} rx={13} className="m-btn" />
            <IcoC icon={row.icon} cx={172} cy={y + 16} size={15} tone="acc" />
            <Txt x={186} y={y + 20.5} size={12} anchor="start" weight={700}>
              {row.place}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}

export function CheatSymbols() {
  const items = [
    {
      marker: { top: '2', bottom: '시', natural: true, r: 17 },
      title: '흰 동그라미',
      sub: '눌러서 소리를 듣는 자리. 위는 손가락 번호, 아래는 계이름',
    },
    {
      marker: { top: '1', bottom: '도♯', natural: false, r: 15 },
      title: '작고 어두운 동그라미',
      sub: '♯이나 ♭이 붙은 음이에요',
    },
    {
      marker: { top: '0', bottom: '도', natural: true, r: 17 },
      title: '0번 = 개방현',
      sub: '왼손으로 누르지 않고 현을 그대로 울려요',
    },
    {
      marker: { top: '2', bottom: '시', natural: true, r: 17, ring: true },
      title: '금빛 테두리',
      sub: '지금 고른 음, 또는 같은 소리가 나는 다른 자리예요',
    },
  ];
  const plan = planCards(
    [
      ...items.map(({ title, sub }) => ({ title, sub })),
      { title: '포지션 표시', sub: '왼손의 위치(포지션)를 알려 줘요' },
    ],
    { title: 17, sub: 21 },
    { minH: 58 },
  );
  const last = items.length;
  return (
    <Svg h={plan.total}>
      {items.map((item, i) => {
        const y = plan.tops[i];
        const row = plan.rows[i];
        return (
          <g key={item.title}>
            <rect x={3} y={y} width={FIG_W - 6} height={row.h} rx={12} className="m-card" />
            <Marker cx={36} cy={y + row.h / 2} {...item.marker} />
            <CardText x={68} y={y} row={row} />
          </g>
        );
      })}
      <g>
        <rect x={3} y={plan.tops[last]} width={FIG_W - 6} height={plan.rows[last].h} rx={12} className="m-card" />
        {[
          ['½', 16],
          ['I', 34],
          ['II', 52],
          ['III', 76],
        ].map(([label, x]) => (
          <Txt
            key={label}
            x={Number(x)}
            y={plan.tops[last] + plan.rows[last].h / 2 + 5}
            size={13}
            tone="acc"
            weight={800}
          >
            {String(label)}
          </Txt>
        ))}
        <CardText x={98} y={plan.tops[last]} row={plan.rows[last]} />
      </g>
    </Svg>
  );
}

export function CheatMap() {
  const header = [
    { from: '룰북', to: '룰북 창이 열려요' },
    { from: '매뉴얼', to: '매뉴얼 창이 열려요' },
    { from: '표기', to: '모든 계이름이 바뀌어요' },
    { from: '테마', to: '어두운 화면 ↔ 밝은 화면' },
  ];
  const chain = [
    ['동그라미', '누르기'],
    ['시트', '열림'],
    ['손 모양', '그림'],
    ['3D', '돌리기'],
  ];
  const nodeW = 68;
  const gap = 12;
  const tabsTop = 4 + 18 + header.length * 32 + 12;
  const chainTop = tabsTop + 18 + 52 + 14 + 18;
  return (
    <Svg h={chainTop + 54 + 6}>
      <Txt x={4} y={16} size={12.5} anchor="start" tone="dim" weight={800}>
        헤더 (맨 위)
      </Txt>
      {header.map((row, i) => {
        const y = 24 + i * 32;
        return (
          <g key={row.from}>
            <rect x={3} y={y} width={78} height={26} rx={13} className="m-btn" />
            <Txt x={42} y={y + 17.5} size={12.5} weight={800}>
              {row.from}
            </Txt>
            <Arrow x1={88} y1={y + 13} x2={110} y2={y + 13} tone="acc" head={6} />
            <Txt x={118} y={y + 18} size={12.5} anchor="start" weight={700}>
              {row.to}
            </Txt>
          </g>
        );
      })}
      <Txt x={4} y={tabsTop + 8} size={12.5} anchor="start" tone="dim" weight={800}>
        아래 탭 (화면 바꾸기)
      </Txt>
      {tabs.map((tab, i) => {
        const w = 58;
        const x = 3 + i * (w + 5);
        return (
          <g key={tab.id}>
            <rect x={x} y={tabsTop + 18} width={w} height={52} rx={14} className="m-card" />
            <IcoC icon={tab.icon} cx={x + w / 2} cy={tabsTop + 18 + 17} size={19} tone="acc" />
            <Txt x={x + w / 2} y={tabsTop + 18 + 43} size={11.5} weight={800}>
              {tab.label}
            </Txt>
          </g>
        );
      })}
      <Txt x={4} y={chainTop - 6} size={12.5} anchor="start" tone="dim" weight={800}>
        지판의 동그라미
      </Txt>
      {chain.map((node, i) => {
        const x = 3 + i * (nodeW + gap);
        return (
          <g key={node[0]}>
            <rect x={x} y={chainTop} width={nodeW} height={54} rx={12} className={i === 0 ? 'm-active' : 'm-card'} />
            <Txt x={x + nodeW / 2} y={chainTop + 22} size={12.5} weight={800}>
              {node[0]}
            </Txt>
            <Txt x={x + nodeW / 2} y={chainTop + 40} size={11.5} tone="dim" weight={600}>
              {node[1]}
            </Txt>
            {i < chain.length - 1 && (
              <Arrow
                x1={x + nodeW + 1}
                y1={chainTop + 27}
                x2={x + nodeW + gap - 1}
                y2={chainTop + 27}
                tone="acc"
                head={5}
              />
            )}
          </g>
        );
      })}
    </Svg>
  );
}
