import {
  Check,
  ChevronDown,
  EllipsisVertical,
  Eye,
  Hand,
  MonitorDown,
  Music2,
  Search,
  Share,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { tabs } from '../../../app/tabs';
import { displayName } from '../../../lib/celloData';
import { Arrow, Lines, Svg, Txt } from '../../rulebook/figures/svg';
import { Ico, IcoC, PillBtn, Panel, Pins, Shot, StepRows, TxtB, Zone } from './kit';
import { B3_INFO, FIG_W } from './layout';
import { OFFLINE } from './appFacts';
import { boardPoint } from './points';
import { FingerboardScreen, HeaderBar, MiniBar, TabBar } from './screens';

/* ───────────── 1장 처음 시작하기 ───────────── */

export function StartMap() {
  return (
    <Shot
      crop={{ x: 0, y: 0, w: 360, h: 740 }}
      over={(t) => (
        <>
          <Zone t={t} x={4} y={3} w={352} h={60} />
          <Zone t={t} x={4} y={66} w={352} h={536} r={14} />
          <Zone t={t} x={4} y={604} w={352} h={64} r={30} />
          <Zone t={t} x={4} y={671} w={352} h={67} r={28} />
          <Pins
            t={t}
            items={[
              [1, 20, 14],
              [2, 338, 80],
              [3, 334, 636],
              [4, 338, 681],
            ]}
          />
        </>
      )}
    >
      <FingerboardScreen />
    </Shot>
  );
}

export function StartSteps() {
  const b3 = boardPoint('A', 2);
  const view = { w: 170, h: 87.5 };
  return (
    <StepRows
      rowH={90}
      rows={[
        {
          title: 'A현 버튼을 눌러 A현 개방현 소리 듣기',
          art: (x, y) => (
            <Panel x={x} y={y} w={136} crop={{ x: 210, y: 92, w: 136, h: 70 }}>
              <FingerboardScreen />
            </Panel>
          ),
        },
        {
          title: '지판의 동그라미를 눌러 보기',
          art: (x, y) => (
            <Panel x={x} y={y} w={136} crop={{ x: b3.x - 90, y: b3.y - 46, ...view }}>
              <FingerboardScreen selected={B3_INFO} />
            </Panel>
          ),
        },
        {
          title: '올라온 카드에서 손 모양과 숫자 확인하기',
          art: (x, y) => (
            <Panel x={x} y={y} w={136} crop={{ x: 14, y: 432, w: 194, h: 100 }}>
              <FingerboardScreen selected={B3_INFO} withSheet />
            </Panel>
          ),
        },
      ]}
    />
  );
}

export function StartTabs() {
  const purpose = [
    '눌러서 듣고 손 모양 보기',
    '계이름으로 자리 찾기',
    '퀴즈로 확인하기',
    '장조를 따라 연주하기',
    '포지션 표와 설정',
  ];
  return (
    <Svg h={tabs.length * 54 + 8}>
      {tabs.map((tab, index) => {
        const y = 4 + index * 54;
        return (
          <g key={tab.id}>
            <rect x={2} y={y} width={FIG_W - 4} height={48} rx={14} className="m-card" />
            <circle cx={30} cy={y + 24} r={17} className="m-active" />
            <IcoC icon={tab.icon} cx={30} cy={y + 24} size={19} />
            <Txt x={58} y={y + 29.5} size={15} anchor="start" weight={800}>
              {tab.label}
            </Txt>
            <Txt x={118} y={y + 29} size={12.5} anchor="start" tone="dim" weight={600}>
              {purpose[index]}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}

export function StartManual() {
  const sample = ['처음 시작하기', '설치와 오프라인', '화면 구성'];
  return (
    <Svg h={318}>
      <Panel crop={{ x: 90, y: 0, w: 270, h: 66 }} over={(t) => <Pins t={t} items={[[1, 170, 66]]} />}>
        <HeaderBar hl={['manual']} />
      </Panel>
      <Arrow x1={FIG_W * 0.43} y1={86} x2={FIG_W * 0.43} y2={106} tone="acc" />
      <rect x={4} y={112} width={FIG_W - 8} height={200} rx={14} className="m-card" />
      <text x={18} y={140} fontSize={17} className="tx c-ink m-serif">
        매뉴얼
      </text>
      <circle cx={256} cy={133} r={15} className="m-btn" />
      <IcoC icon={Search} cx={256} cy={133} size={15} />
      <circle cx={292} cy={133} r={15} className="m-btn" />
      <IcoC icon={X} cx={292} cy={133} size={15} />
      {sample.map((label, index) => (
        <g key={label}>
          <rect
            x={14 + index * 98}
            y={156}
            width={92}
            height={30}
            rx={15}
            className={index === 0 ? 'm-active' : 'm-btn'}
          />
          <Txt x={14 + index * 98 + 46} y={175} size={11.5} weight={800}>
            {label}
          </Txt>
        </g>
      ))}
      <Txt x={18} y={212} size={16} anchor="start" tone="acc" weight={800}>
        1 처음 시작하기
      </Txt>
      {[0, 1].map((line) => (
        <rect key={line} x={18} y={224 + line * 14} width={line ? 190 : 270} height={7} rx={3.5} className="m-track" />
      ))}
      <rect x={18} y={258} width={FIG_W - 36} height={34} rx={17} className="m-gold" />
      <TxtB x={FIG_W / 2} y={279} size={13} weight={800} color="#21170e">
        지판에서 눌러 보기 →
      </TxtB>
      <Pins
        t={{ s: 1, x: (v) => v, y: (v) => v }}
        items={[
          [2, 256, 112],
          [3, 304, 275],
        ]}
      />
    </Svg>
  );
}

/* ───────────── 2장 설치와 오프라인 ───────────── */

const ART_W = 136;

function HomeIcon({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x + ART_W / 2 - 22} y={y + 2} width={44} height={44} rx={11} className="m-gold" />
      <IcoC icon={Music2} cx={x + ART_W / 2} cy={y + 24} size={24} color="#21170e" />
      <Txt x={x + ART_W / 2} y={y + 62} size={11.5} weight={800}>
        지판온
      </Txt>
      <rect x={x} y={y} width={ART_W} height={70} rx={10} fill="none" className="m-frame" />
    </g>
  );
}

function Bar({ x, y, children }: { x: number; y: number; children?: ReactNode }) {
  return (
    <g>
      <rect x={x} y={y + 18} width={ART_W} height={34} rx={17} className="m-btn" />
      <Txt x={x + 14} y={y + 39} size={11} anchor="start" tone="dim" weight={600}>
        지판온 주소
      </Txt>
      {children}
    </g>
  );
}

function MenuList({ x, y, rows, pick }: { x: number; y: number; rows: string[]; pick: number }) {
  return (
    <g>
      <rect x={x} y={y} width={ART_W} height={70} rx={10} className="m-card" />
      {rows.map((row, index) => (
        <g key={row}>
          {index === pick && (
            <rect x={x + 4} y={y + 5 + index * 22} width={ART_W - 8} height={22} rx={7} className="m-active" />
          )}
          <Txt
            x={x + 12}
            y={y + 20 + index * 22}
            size={11.5}
            anchor="start"
            weight={index === pick ? 800 : 500}
            tone={index === pick ? 'ink' : 'dim'}
          >
            {row}
          </Txt>
        </g>
      ))}
    </g>
  );
}

export function InstallAndroid() {
  return (
    <StepRows
      rows={[
        {
          title: '크롬에서 ⋮ 메뉴 열기',
          art: (x, y) => (
            <Bar x={x} y={y}>
              <circle cx={x + ART_W - 18} cy={y + 35} r={15} className="m-hl" />
              <IcoC icon={EllipsisVertical} cx={x + ART_W - 18} cy={y + 35} size={16} />
            </Bar>
          ),
        },
        {
          title: '"앱 설치" 또는 "홈 화면에 추가" 누르기',
          art: (x, y) => <MenuList x={x} y={y} rows={['새 탭', '앱 설치', '설정']} pick={1} />,
        },
        { title: '홈 화면의 지판온 아이콘으로 열기', art: (x, y) => <HomeIcon x={x} y={y} /> },
      ]}
    />
  );
}

export function InstallIos() {
  return (
    <StepRows
      rows={[
        {
          title: '사파리 아래쪽 공유 버튼 누르기',
          art: (x, y) => (
            <g>
              <rect x={x} y={y + 30} width={ART_W} height={38} rx={12} className="m-card" />
              {[18, 52, 118].map((dx) => (
                <circle key={dx} cx={x + dx} cy={y + 49} r={4} className="m-track" />
              ))}
              <circle cx={x + 85} cy={y + 49} r={16} className="m-hl" />
              <IcoC icon={Share} cx={x + 85} cy={y + 48} size={16} />
            </g>
          ),
        },
        {
          title: '"홈 화면에 추가" 누르기',
          art: (x, y) => <MenuList x={x} y={y} rows={['북마크 추가', '홈 화면에 추가', '프린트']} pick={1} />,
        },
        { title: '홈 화면의 지판온 아이콘으로 열기', art: (x, y) => <HomeIcon x={x} y={y} /> },
      ]}
    />
  );
}

export function InstallDesktop() {
  return (
    <StepRows
      rows={[
        {
          title: '주소창 끝의 설치 아이콘 누르기',
          art: (x, y) => (
            <Bar x={x} y={y}>
              <circle cx={x + ART_W - 18} cy={y + 35} r={15} className="m-hl" />
              <IcoC icon={MonitorDown} cx={x + ART_W - 18} cy={y + 35} size={16} />
            </Bar>
          ),
        },
        {
          title: '"설치" 누르기',
          art: (x, y) => (
            <g>
              <rect x={x + 6} y={y} width={ART_W - 12} height={70} rx={10} className="m-card" />
              <Txt x={x + 18} y={y + 22} size={12} anchor="start" weight={800}>
                지판온 설치
              </Txt>
              <PillBtn x={x + 18} y={y + 36} w={46} h={26} label="취소" size={11} />
              <PillBtn x={x + 70} y={y + 36} w={46} h={26} label="설치" size={11} kind="gold" />
            </g>
          ),
        },
        {
          title: '앱 창으로 따로 열려요',
          art: (x, y) => (
            <g>
              <rect x={x} y={y} width={ART_W} height={70} rx={8} className="m-card" />
              <line x1={x} y1={y + 16} x2={x + ART_W} y2={y + 16} className="ln c-dim" strokeWidth={1} />
              <Txt x={x + 10} y={y + 12} size={9.5} anchor="start" tone="dim">
                지판온
              </Txt>
              <text x={x + 12} y={y + 38} fontSize={15} className="tx c-ink m-serif">
                지판온
              </text>
              <rect x={x + 12} y={y + 48} width={84} height={7} rx={3.5} className="m-track" />
            </g>
          ),
        },
      ]}
    />
  );
}

export function OfflineCache() {
  const rows = [
    {
      title: '앱 화면 · 소리를 만드는 코드',
      note: '처음 열 때 한꺼번에 저장해요',
      icon: Check,
      tone: 'ok' as const,
      tag: '미리 저장',
    },
    {
      title: '손 모양 그림',
      note: `한 번 열어 본 그림만 저장해요 (최대 ${OFFLINE.handImages}장)`,
      icon: Eye,
      tone: 'acc' as const,
      tag: '본 만큼',
    },
    {
      title: '3D 보기와 3D 모델',
      note: `한 번 열어 본 것만. 모델은 ${OFFLINE.handModels}개까지, 오래된 것부터 지워요`,
      icon: Eye,
      tone: 'acc' as const,
      tag: '본 만큼',
    },
    {
      title: '글꼴(노토 산스·세리프)',
      note: '저장하지 않아요. 인터넷이 없으면 기기 기본 글꼴로 보여요',
      icon: X,
      tone: 'bad' as const,
      tag: '저장 안 함',
    },
  ];
  return (
    <Svg h={rows.length * 76 + 8}>
      {rows.map((row, index) => {
        const y = 4 + index * 76;
        const lines =
          row.note.length > 24
            ? [row.note.slice(0, row.note.lastIndexOf(' ', 24)), row.note.slice(row.note.lastIndexOf(' ', 24) + 1)]
            : [row.note];
        return (
          <g key={row.title}>
            <rect x={2} y={y} width={FIG_W - 4} height={70} rx={14} className="m-card" />
            <circle
              cx={28}
              cy={y + 35}
              r={16}
              className={row.tone === 'ok' ? 'm-ok-box' : row.tone === 'bad' ? 'm-bad-box' : 'm-active'}
            />
            <IcoC icon={row.icon} cx={28} cy={y + 35} size={17} tone={row.tone} />
            <Txt x={54} y={y + 24} size={13.5} anchor="start" weight={800}>
              {row.title}
            </Txt>
            <Lines x={54} y={y + 43} lines={lines} size={11.5} lh={14.5} anchor="start" tone="dim" weight={500} />
            <Txt
              x={FIG_W - 14}
              y={y + 24}
              size={11.5}
              anchor="end"
              tone={row.tone === 'bad' ? 'dim' : row.tone}
              weight={800}
            >
              {row.tag}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}

export function OfflineSteps() {
  return (
    <StepRows
      rowH={78}
      rows={[
        {
          title: '인터넷에 연결해서 앱을 한 번 열어요',
          art: (x, y) => (
            <g>
              <rect x={x} y={y} width={ART_W} height={62} rx={12} className="m-card" />
              <IcoC icon={Wifi} cx={x + 34} cy={y + 31} size={30} tone="ok" />
              <text x={x + 62} y={y + 38} fontSize={14} className="tx c-ink m-serif">
                지판온
              </text>
            </g>
          ),
        },
        {
          title: '수업에 쓸 음의 손 모양을 한 번씩 열어 봐요',
          art: (x, y) => (
            <g>
              <rect x={x} y={y} width={ART_W} height={62} rx={12} className="m-card" />
              <IcoC icon={Hand} cx={x + 34} cy={y + 31} size={28} tone="acc" />
              <Txt x={x + 64} y={y + 36} size={12} anchor="start" weight={800}>
                B3 · 3D까지
              </Txt>
            </g>
          ),
        },
        {
          title: '비행기 모드에서도 본 자리는 그대로 열려요',
          art: (x, y) => (
            <g>
              <rect x={x} y={y} width={ART_W} height={62} rx={12} className="m-card" />
              <IcoC icon={WifiOff} cx={x + 34} cy={y + 31} size={30} tone="dim" />
              <IcoC icon={Check} cx={x + 98} cy={y + 31} size={26} tone="ok" />
            </g>
          ),
        },
      ]}
    />
  );
}

/* ───────────── 3장 화면 구성 ───────────── */

export function HeaderAnatomy() {
  return (
    <Shot
      crop={{ x: 0, y: 0, w: 360, h: 80 }}
      over={(t) => (
        <Pins
          t={t}
          items={[
            [1, 120, 64],
            [2, 170, 64],
            [3, 247, 64],
            [4, 324, 64],
          ]}
        />
      )}
    >
      <HeaderBar />
    </Shot>
  );
}

export function HeaderLabelMenu() {
  const systems = [
    { system: 'solfegeFixed', name: '도레미', note: '고정도 · 소리 이름' },
    { system: 'en', name: 'CDE', note: '영어 음이름' },
    { system: 'koLetter', name: '다라마', note: '한글 음이름' },
    { system: 'solfegeMovable', name: '이동도', note: '기준음이 도' },
  ] as const;
  return (
    <Svg h={236}>
      <rect x={14} y={6} width={150} height={44} rx={22} className="m-btn" />
      <Txt x={32} y={33} size={15} anchor="start" weight={700}>
        도레미
      </Txt>
      <Ico icon={ChevronDown} x={134} y={20} size={16} />
      <rect x={14} y={58} width={FIG_W - 28} height={172} rx={14} className="m-card" />
      {systems.map((item, index) => {
        const y = 62 + index * 42;
        const sample = [0, 2, 4].map((pc) => displayName(pc, item.system, { tonicPc: 0 })).join(' · ');
        return (
          <g key={item.name}>
            {index === 0 && <rect x={20} y={y} width={FIG_W - 40} height={38} rx={10} className="m-active" />}
            <Txt x={34} y={y + 24} size={14} anchor="start" weight={800}>
              {item.name}
            </Txt>
            <Txt x={104} y={y + 17} size={12.5} anchor="start" weight={700}>
              {`C · D · E → ${sample}`}
            </Txt>
            <Txt x={104} y={y + 32} size={11} anchor="start" tone="dim" weight={500}>
              {item.note}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}

export function ThemeCompare() {
  const crop = { x: 0, y: 0, w: 360, h: 330 };
  return (
    <Svg h={226}>
      <Panel x={2} w={152} crop={crop} theme="dark">
        <FingerboardScreen headerHl={['theme']} />
      </Panel>
      <Panel x={166} w={152} crop={crop} theme="light">
        <FingerboardScreen headerHl={['theme']} />
      </Panel>
      <Txt x={78} y={160.5 + 24} size={13} weight={800}>
        어두운 테마 (처음 모습)
      </Txt>
      <Txt x={242} y={160.5 + 24} size={13} weight={800}>
        밝은 테마
      </Txt>
    </Svg>
  );
}

export function MiniBarStates() {
  const crop = { x: 0, y: 584, w: 360, h: 88 };
  const rows = [
    { label: '① 음을 고르기 전', node: <MiniBar /> },
    { label: '② 음을 고른 뒤', node: <MiniBar label={B3_INFO.label} /> },
    { label: '③ 무음으로 바꾼 뒤', node: <MiniBar label={B3_INFO.label} muted /> },
  ];
  return (
    <Svg h={rows.length * 106 + 4}>
      {rows.map((row, index) => (
        <g key={row.label}>
          <Txt x={4} y={index * 106 + 18} size={12.5} anchor="start" tone="dim" weight={800}>
            {row.label}
          </Txt>
          <Panel
            x={0}
            y={index * 106 + 26}
            crop={crop}
            over={
              index === 1
                ? (t) => (
                    <Pins
                      t={t}
                      items={[
                        [1, 59, 594],
                        [2, 148, 594],
                        [3, 270, 594],
                      ]}
                    />
                  )
                : undefined
            }
          >
            {row.node}
          </Panel>
        </g>
      ))}
    </Svg>
  );
}

export function TabsAnatomy() {
  return (
    <Shot
      crop={{ x: 0, y: 652, w: 360, h: 92 }}
      over={(t) => (
        <Pins
          t={t}
          items={[
            [1, 180, 662],
            [2, 44, 662],
          ]}
        />
      )}
    >
      <TabBar active="fingerboard" />
    </Shot>
  );
}

export function LayoutSheet() {
  const crop = { x: 0, y: 0, w: 360, h: 740 };
  return (
    <Svg h={346}>
      <Panel x={4} w={150} crop={crop}>
        <FingerboardScreen selected={B3_INFO} />
      </Panel>
      <Panel x={166} w={150} crop={crop}>
        <FingerboardScreen selected={B3_INFO} withSheet />
      </Panel>
      <Txt x={79} y={338} size={12.5} weight={800}>
        음을 고른 직후
      </Txt>
      <Txt x={241} y={338} size={12.5} weight={800}>
        음 상세 시트가 올라온 모습
      </Txt>
    </Svg>
  );
}
