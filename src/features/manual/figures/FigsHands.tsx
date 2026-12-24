import { Box, CircleAlert, Hourglass, Mouse, Rotate3d, WifiOff, ZoomIn } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  FINGER_NAMES,
  HAND_3D_DOWNLOAD_MB,
  handAssetId,
  handFingerSummary,
  handImageUrl,
  handOptions,
} from '../../../lib/hands';
import { Photo } from '../../rulebook/Photo';
import { Arrow, Lines, Svg, Txt } from '../../rulebook/figures/svg';
import { IcoC, Legend, Panel, Pins, StepRows, TxtB, Zone } from './kit';
import { B3_INFO, FIG_W, panelHeight, wrapText } from './layout';
import { FingerboardScreen, SheetExpanded } from './screens';

/* ───────────── 6장 손 모양 보기 ───────────── */

const SMALL_CROP = { x: 10, y: 536, w: 340, h: 192 };

export function HandsSmall() {
  return (
    <Svg h={Math.ceil(panelHeight(SMALL_CROP)) + 4}>
      <Panel
        crop={SMALL_CROP}
        over={(t) => (
          <>
            <Zone t={t} x={158} y={544} w={184} h={37} r={8} />
            <Zone t={t} x={158} y={586} w={184} h={83} r={8} />
            <Pins
              t={t}
              items={[
                [1, 27, 549],
                [2, 338, 544],
                [3, 338, 586],
                [4, 27, 699],
              ]}
            />
          </>
        )}
      >
        <FingerboardScreen selected={B3_INFO} withSheet />
      </Panel>
    </Svg>
  );
}

/** 이 매뉴얼은 손 이미지를 "손 모양 그림"이라 부른다(실제 사진이 아니라 3D로 그린 그림이다). */
const HAND_IMAGE_ERROR = '손 모양 그림을 불러오지 못했어요. 인터넷에 연결한 뒤 다시 열어 보세요.';

export function HandsPhoto() {
  return <Photo src={handImageUrl('left', handAssetId(B3_INFO))} ratio="1" errorText={HAND_IMAGE_ERROR} />;
}

export function HandsPhotoBoth() {
  return <Photo src={handImageUrl('both', handAssetId(B3_INFO))} ratio="2" errorText={HAND_IMAGE_ERROR} />;
}

const EXPAND_TOP = SMALL_CROP;
const EXPAND_BOTTOM = { x: 10, y: 138, w: 340, h: 240 };

export function HandsExpand() {
  const topHeight = panelHeight(EXPAND_TOP);
  const gap = 46;
  return (
    <Svg h={Math.ceil(topHeight + gap + panelHeight(EXPAND_BOTTOM)) + 6}>
      <Panel
        crop={EXPAND_TOP}
        over={(t) => (
          <rect x={t.x(27)} y={t.y(678)} width={306 * t.s} height={42 * t.s} rx={21 * t.s} className="m-hl" />
        )}
      >
        <FingerboardScreen selected={B3_INFO} withSheet />
      </Panel>
      <Arrow x1={FIG_W / 2} y1={topHeight + 6} x2={FIG_W / 2} y2={topHeight + gap - 6} tone="acc" w={2.2} head={9} />
      <Txt x={FIG_W / 2 + 14} y={topHeight + gap / 2 + 4} size={12} anchor="start" tone="acc" weight={800}>
        크게 보기
      </Txt>
      <Panel y={topHeight + gap} crop={EXPAND_BOTTOM}>
        <SheetExpanded y={0} />
      </Panel>
    </Svg>
  );
}

export function HandsChips() {
  return (
    <Svg h={96}>
      <Panel
        crop={{ x: 10, y: 140, w: 340, h: 54 }}
        over={(t) => (
          <Pins
            t={t}
            items={[
              [1, 29, 152],
              [2, 331, 152],
            ]}
          />
        )}
      >
        <SheetExpanded y={0} />
      </Panel>
      <Lines
        x={FIG_W / 2}
        y={72}
        lines={['왼손·양손은 그림을 고르는 칩이고,', '3D로 보기는 돌려 볼 수 있는 모델로 바꿔요.']}
        size={11.5}
        lh={15}
        tone="dim"
        weight={500}
      />
    </Svg>
  );
}

export function HandsFingers() {
  const states = [0, 1, 2, 3, 4] as const;
  const rowHeight = 70;
  return (
    <Svg h={states.length * (rowHeight + 6) + 6}>
      {states.map((finger, row) => {
        const y = 4 + row * (rowHeight + 6);
        const summary = handFingerSummary(finger);
        return (
          <g key={finger}>
            <rect x={2} y={y} width={FIG_W - 4} height={rowHeight} rx={12} className="m-card" />
            <Txt x={14} y={y + 25} size={13} anchor="start" tone="acc" weight={800}>
              {finger === 0 ? '개방현' : `${finger}번 자리`}
            </Txt>
            {[1, 2, 3, 4].map((n) => (
              <g key={n}>
                <circle cx={110 + (n - 1) * 30} cy={y + 20} r={10} className={n <= finger ? 'm-gold' : 'm-track'} />
                <TxtB
                  x={110 + (n - 1) * 30}
                  y={y + 24.5}
                  size={11.5}
                  weight={800}
                  color={n <= finger ? '#21170e' : undefined}
                  tone="ink"
                >
                  {n}
                </TxtB>
              </g>
            ))}
            <Txt x={14} y={y + 45} size={11.5} anchor="start" tone="dim" weight={600}>
              누르는 손가락
            </Txt>
            <Txt x={106} y={y + 45} size={11.5} anchor="start" weight={800}>
              {summary.pressing}
            </Txt>
            <Txt x={14} y={y + 61} size={11.5} anchor="start" tone="dim" weight={600}>
              떠 있는 손가락
            </Txt>
            <Txt x={106} y={y + 61} size={11.5} anchor="start" tone="dim" weight={700}>
              {summary.hovering}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}

export function HandsAlt() {
  const options = handOptions(B3_INFO);
  const base = options[0];
  return (
    <Svg h={options.length * 58 + 34}>
      <Txt x={8} y={18} size={12.5} anchor="start" tone="dim" weight={700}>
        같은 소리를 내는 다른 운지
      </Txt>
      {options.map((option, index) => {
        const y = 30 + index * 58;
        const w = Math.round(option.label.length * 12 + 34 + (option.recommended ? 44 : 0));
        const note = option.recommended
          ? '지금 카드가 보여 주는 운지예요'
          : option.info.string.id === base.info.string.id
            ? '같은 현에서 포지션만 달라요'
            : '다른 현에서 같은 소리가 나요';
        return (
          <g key={option.id}>
            <rect x={8} y={y} width={w} height={40} rx={20} className={index === 0 ? 'm-active' : 'm-btn'} />
            <Txt x={24} y={y + 25} size={13} anchor="start" weight={800}>
              {option.label}
            </Txt>
            {option.recommended && (
              <g>
                <rect x={8 + w - 52} y={y + 10} width={40} height={20} rx={10} className="m-gold" />
                <TxtB x={8 + w - 32} y={y + 24} size={11} weight={800} color="#21170e">
                  추천
                </TxtB>
              </g>
            )}
            <Txt x={14} y={y + 54} size={11.5} anchor="start" tone="dim" weight={600}>
              {note}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}

/* ───────────── 7장 3D로 돌려 보기 ───────────── */

function Stage({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    // 3D 화면은 라이트 테마에서도 어두우므로 안의 글자·아이콘은 어두운 테마의 색을 쓴다.
    <g className="m-dark">
      <rect x={x} y={y} width={136} height={70} rx={10} fill="#1d1812" stroke="#b7ac92" strokeOpacity={0.32} />
      {children}
    </g>
  );
}

export function V3dEnter() {
  return (
    <StepRows
      rows={[
        {
          title: '"3D로 보기" 칩 누르기',
          art: (x, y) => (
            <g>
              <rect x={x} y={y + 12} width={136} height={46} rx={23} className="m-btn" />
              <IcoC icon={Box} cx={x + 24} cy={y + 35} size={18} tone="acc" />
              <Txt x={x + 84} y={y + 33} size={12.5} weight={800} tone="acc">
                3D로 보기
              </Txt>
              <Txt x={x + 84} y={y + 49} size={10.5} weight={600} tone="dim">
                {`약 ${HAND_3D_DOWNLOAD_MB}MB`}
              </Txt>
            </g>
          ),
        },
        {
          title: '모델을 받는 동안 잠깐 기다리기',
          art: (x, y) => (
            <Stage x={x} y={y}>
              <IcoC icon={Hourglass} cx={x + 68} cy={y + 26} size={22} tone="dim" />
              <Txt x={x + 68} y={y + 52} size={11} tone="dim" weight={600}>
                3D 모델을 불러오는 중…
              </Txt>
            </Stage>
          ),
        },
        {
          title: '끌어서 돌려 보기',
          art: (x, y) => (
            <Stage x={x} y={y}>
              <IcoC icon={Rotate3d} cx={x + 68} cy={y + 28} size={30} tone="acc" />
              <Txt x={x + 68} y={y + 56} size={11} tone="acc" weight={700}>
                끌어서 돌려 보세요
              </Txt>
            </Stage>
          ),
        },
      ]}
    />
  );
}

export function V3dGestures() {
  const items = [
    { icon: Rotate3d, title: '끌기', body: ['한 손가락·마우스로', '끌면 돌아가요'] },
    { icon: ZoomIn, title: '벌리고 오므리기', body: ['두 손가락으로', '확대·축소'] },
    { icon: Mouse, title: '마우스 휠', body: ['굴리면', '확대·축소'] },
  ];
  return (
    <Svg h={176}>
      {items.map((item, index) => {
        const x = 4 + index * 106;
        return (
          <g key={item.title}>
            <rect x={x} y={4} width={100} height={132} rx={14} className="m-card" />
            <circle cx={x + 50} cy={42} r={24} className="m-active" />
            <IcoC icon={item.icon} cx={x + 50} cy={42} size={26} tone="acc" />
            <Txt x={x + 50} y={86} size={12.5} weight={800}>
              {item.title}
            </Txt>
            <Lines x={x + 50} y={104} lines={item.body} size={11} lh={14} tone="dim" weight={600} />
          </g>
        );
      })}
      <Txt x={FIG_W / 2} y={160} size={11.5} tone="dim" weight={600}>
        화면을 옆으로 옮기는 동작(이동)은 막혀 있어요.
      </Txt>
    </Svg>
  );
}

function Num({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={9} className="m-pin" />
      <Txt x={x} y={y + 4.2} size={11.5} tone="bg">
        {n}
      </Txt>
    </g>
  );
}

export function V3dCameras() {
  const frames = [
    { n: 1, frame: { x: 22, y: 20, w: 84, h: 84 }, dash: false },
    { n: 2, frame: { x: 148, y: 84, w: 90, h: 56 }, dash: false },
    { n: 4, frame: { x: 6, y: 6, w: 232, h: 150 }, dash: true },
  ];
  return (
    <Svg h={254}>
      <rect x={6} y={6} width={232} height={150} rx={12} fill="#1d1812" stroke="#b7ac92" strokeOpacity={0.32} />
      <ellipse cx={120} cy={92} rx={34} ry={46} fill="none" stroke="#b7ac92" strokeOpacity={0.5} strokeWidth={2} />
      <line x1={120} y1={30} x2={120} y2={150} stroke="#b7ac92" strokeOpacity={0.5} strokeWidth={2} />
      <circle cx={62} cy={58} r={16} className="m-gold" />
      <TxtB x={62} y={62.5} size={11} weight={800} color="#21170e">
        왼
      </TxtB>
      <line x1={150} y1={132} x2={236} y2={96} stroke="#b7ac92" strokeWidth={3} strokeLinecap="round" />
      <circle cx={196} cy={112} r={13} className="m-gold" />
      <TxtB x={196} y={116} size={11} weight={800} color="#21170e">
        오
      </TxtB>
      {frames.map(({ n, frame, dash }) => (
        <rect
          key={n}
          x={frame.x}
          y={frame.y}
          width={frame.w}
          height={frame.h}
          rx={10}
          fill="none"
          className="m-hl"
          strokeDasharray={dash ? '5 4' : undefined}
        />
      ))}
      <Num x={22} y={20} n={1} />
      <Num x={148} y={84} n={2} />
      <Num x={238} y={6} n={4} />
      {/* 내 눈: 위에서 지판을 내려다본다 */}
      <path d="M 160 44 l -26 16 m 9 -13 l -10 14 l 17 0" fill="none" className="ln c-acc" strokeWidth={2.4} />
      <path d="M 160 36 q 15 -15 30 0 q -15 15 -30 0 z" fill="#1d1812" className="ln c-acc" strokeWidth={2} />
      <circle cx={175} cy={36} r={4} className="m-gold" />
      <Num x={204} y={36} n={5} />
      <Legend x={252} y={26} n={1} size={12}>
        왼손
      </Legend>
      <Legend x={252} y={56} n={2} size={12}>
        오른손
      </Legend>
      <Legend x={252} y={86} n={3} size={12}>
        양손
      </Legend>
      <Legend x={252} y={116} n={4} size={12}>
        전체
      </Legend>
      <Legend x={252} y={146} n={5} size={12}>
        내 눈
      </Legend>
      <Lines
        x={12}
        y={188}
        lines={[
          '칩을 누르면 카메라가 그 부분으로 옮겨 가요.',
          '양손은 1과 2를 위아래로 함께 보여 줘요.',
          '내 눈은 연주하는 사람이 내려다보는 모습이에요.',
        ]}
        size={12}
        lh={17}
        anchor="start"
        tone="dim"
        weight={600}
      />
    </Svg>
  );
}

export function V3dPlay() {
  /** 그림 칸 안에 줄과 손가락과 활을 그린다. lifted: 손가락이 줄에서 떨어진 정도, bow: 활이 지나간 정도(0~1, 없으면 그리지 않는다) */
  const scene = (x: number, y: number, lifted: number, bow?: number) => (
    <Stage x={x} y={y}>
      <line x1={x + 38} y1={y + 4} x2={x + 38} y2={y + 66} stroke="#b7ac92" strokeWidth={2} />
      {bow !== undefined && <line x1={x + 38} y1={y + 24} x2={x + 38} y2={y + 66} stroke="#ffd75e" strokeWidth={3} />}
      <line
        x1={x + 47 + lifted}
        y1={y + 24}
        x2={x + 78 + lifted * 0.5}
        y2={y + 24 - lifted * 0.4}
        stroke="#d9b48f"
        strokeWidth={13}
        strokeLinecap="round"
      />
      {bow !== undefined && (
        <g>
          <line
            x1={x + 34 - bow * 22}
            y1={y + 54}
            x2={x + 104 - bow * 22}
            y2={y + 54}
            className="ln c-acc"
            strokeWidth={3}
          />
          <circle cx={x + 32 - bow * 22} cy={y + 54} r={6} fill="#d9b48f" />
        </g>
      )}
    </Stage>
  );
  return (
    <StepRows
      rows={[
        { title: '손가락이 내려와 줄을 눌러요', art: (x, y) => scene(x, y, 16) },
        { title: '소리와 함께 활을 한 번 그어요', art: (x, y) => scene(x, y, 0, 0.2) },
        { title: '마지막 모습으로 멈춰 있어요', art: (x, y) => scene(x, y, 0, 1) },
      ]}
    />
  );
}

export function V3dToggles() {
  const rows = [
    { name: '소리 나는 현', on: '지금 소리 나는 현이 밝게 강조돼요', off: '현이 모두 같은 색으로 보여요' },
    { name: '오른손·활', on: '활을 잡은 오른손도 함께 보여요', off: '왼손과 첼로만 보여서 단순해져요' },
  ];
  const rowHeight = 122;
  return (
    <Svg h={rows.length * (rowHeight + 8) + 4}>
      {rows.map((row, index) => {
        const y = 4 + index * (rowHeight + 8);
        const onLines = wrapText(row.on, 12);
        const offLines = wrapText(row.off, 12);
        return (
          <g key={row.name}>
            <rect x={2} y={y} width={FIG_W - 4} height={rowHeight} rx={14} className="m-card" />
            <Txt x={14} y={y + 25} size={13.5} anchor="start" weight={800}>
              {row.name}
            </Txt>
            <rect x={14} y={y + 38} width={138} height={32} rx={16} className="m-active" />
            <Txt x={83} y={y + 59} size={12.5} weight={800}>
              켜짐 · 처음 상태
            </Txt>
            <rect x={166} y={y + 38} width={138} height={32} rx={16} className="m-btn" />
            <Txt x={235} y={y + 59} size={12.5} weight={700} tone="dim">
              꺼짐
            </Txt>
            <Lines x={14} y={y + 90} lines={onLines} size={11.5} lh={16} anchor="start" tone="dim" weight={600} />
            <Lines x={166} y={y + 90} lines={offLines} size={11.5} lh={16} anchor="start" tone="dim" weight={600} />
          </g>
        );
      })}
    </Svg>
  );
}

export function V3dFallback() {
  const cases = [
    { icon: Hourglass, title: '준비 중', msg: '3D 보기를 준비하는 중…', fix: '잠시만 기다려요' },
    {
      icon: CircleAlert,
      title: '3D를 못 쓰는 기기',
      msg: '이 기기(브라우저)에서는 3D 보기를 쓸 수 없어요. 그림으로 보여 드릴게요.',
      fix: '그림 보기는 그대로 써요',
    },
    {
      icon: WifiOff,
      title: '모델을 못 받았을 때',
      msg: '3D 모델을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 보세요.',
      fix: '연결 확인 후 3D 칩을 다시 눌러요',
    },
  ];
  const heights = cases.map((item) => 62 + wrapText(item.msg, 25).length * 16);
  const offsets = heights.map((_, index) => heights.slice(0, index).reduce((sum, h) => sum + h + 8, 4));
  return (
    <Svg h={offsets[offsets.length - 1] + heights[heights.length - 1] + 4}>
      {cases.map((item, index) => {
        const y = offsets[index];
        const lines = wrapText(item.msg, 25);
        return (
          <g key={item.title}>
            <rect x={2} y={y} width={FIG_W - 4} height={heights[index]} rx={14} className="m-card" />
            <IcoC icon={item.icon} cx={26} cy={y + 24} size={20} tone={index === 0 ? 'dim' : 'acc'} />
            <Txt x={48} y={y + 29} size={13} anchor="start" weight={800}>
              {item.title}
            </Txt>
            <Lines x={14} y={y + 50} lines={lines} size={12} lh={16} anchor="start" tone="dim" weight={500} />
            <Txt x={14} y={y + 56 + lines.length * 16 - 8} size={11.5} anchor="start" tone="acc" weight={800}>
              {`→ ${item.fix}`}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}

/** 손가락 이름(1 검지 … 4 새끼)을 한눈에 보여 주는 작은 띠 */
export function HandsFingerNames() {
  return (
    <Svg h={86}>
      {([1, 2, 3, 4] as const).map((finger, index) => {
        const x = 4 + index * 78;
        return (
          <g key={finger}>
            <rect x={x} y={4} width={72} height={74} rx={14} className="m-card" />
            <circle cx={x + 36} cy={30} r={16} className="m-gold" />
            <TxtB x={x + 36} y={36} size={16} weight={800} color="#21170e">
              {finger}
            </TxtB>
            <Txt x={x + 36} y={64} size={13} weight={800}>
              {FINGER_NAMES[finger]}
            </Txt>
          </g>
        );
      })}
    </Svg>
  );
}
