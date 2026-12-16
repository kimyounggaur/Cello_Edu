import { Check, ChevronsUp, Layers, Target, Vibrate, Volume2, X } from 'lucide-react';
import { POSITIONS, noteInfoAt } from '../../../lib/celloData';
import { Arrow, Lines, Marker, Svg, Txt } from '../../rulebook/figures/svg';
import { IcoC, Legend, Panel, Pins, Shot, TxtB, Zone } from './kit';
import { B3_INFO, FIG_W, panelHeight } from './layout';
import { boardPoint, guidePoint, stringTop } from './points';
import { FingerboardScreen } from './screens';

/* ───────────── 4장 지판 탭 ───────────── */

export function FbScreen() {
  const marker = boardPoint('A', 2);
  const guide = guidePoint('p1');
  const letters = stringTop(0);
  return (
    <Shot
      crop={{ x: 0, y: 60, w: 360, h: 540 }}
      over={(t) => (
        <>
          <Zone t={t} x={140} y={222} w={112} h={28} r={8} />
          <Pins
            t={t}
            items={[
              [1, 16, 69],
              [2, 292, 90],
              [3, letters.x - 34, letters.y],
              [4, guide.x - 22, guide.y],
              [5, marker.x + 30, marker.y],
            ]}
          />
        </>
      )}
    >
      <FingerboardScreen bare />
    </Shot>
  );
}

export function FbMarker() {
  const small = [
    { cx: 40, top: '0', bottom: '라', natural: true, label: ['개방현', '손가락 0'] },
    { cx: 120, top: '2', bottom: '시', natural: true, label: ['흰 건반 음', '밝은 동그라미'] },
    { cx: 200, top: '1', bottom: '라♯', natural: false, label: ['♯·♭ 음', '어두운 동그라미'] },
    { cx: 280, top: '2', bottom: '시', natural: true, ring: true, label: ['고른 음', '금색 테두리'] },
  ];
  return (
    <Svg h={252}>
      <Marker cx={64} cy={58} r={38} top="2" bottom="시" natural />
      <Arrow x1={118} y1={34} x2={150} y2={34} tone="acc" head={6} />
      <Txt x={158} y={30} size={13.5} anchor="start" weight={800}>
        위: 손가락 번호
      </Txt>
      <Txt x={158} y={47} size={11.5} anchor="start" tone="dim" weight={500}>
        0은 개방현(손을 안 짚음)
      </Txt>
      <Arrow x1={118} y1={84} x2={150} y2={84} tone="acc" head={6} />
      <Txt x={158} y={80} size={13.5} anchor="start" weight={800}>
        아래: 음 이름
      </Txt>
      <Txt x={158} y={97} size={11.5} anchor="start" tone="dim" weight={500}>
        표기 선택(도레미 등)을 따라가요
      </Txt>
      <line x1={10} y1={118} x2={FIG_W - 10} y2={118} className="ln c-dim" strokeWidth={1} strokeDasharray="2 5" />
      {small.map((item) => (
        <g key={item.cx}>
          <Marker
            cx={item.cx}
            cy={158}
            r={item.ring ? 21 : 18}
            top={item.top}
            bottom={item.bottom}
            natural={item.natural}
            ring={item.ring}
          />
          <Lines x={item.cx} y={206} lines={item.label} size={11.5} lh={15} weight={700} />
        </g>
      ))}
    </Svg>
  );
}

export function FbOpen() {
  const a = noteInfoAt('A', 0);
  return (
    <Svg h={202}>
      <Panel crop={{ x: 14, y: 68, w: 332, h: 126 }} over={(t) => <Pins t={t} items={[[1, 292, 90]]} />}>
        <FingerboardScreen bare />
      </Panel>
      <Arrow x1={FIG_W / 2} y1={128} x2={FIG_W / 2} y2={148} tone="acc" />
      <rect x={20} y={152} width={FIG_W - 40} height={44} rx={22} className="m-card" />
      <IcoC icon={Volume2} cx={46} cy={174} size={20} tone="acc" />
      <Txt x={66} y={170} size={13} anchor="start" weight={800}>
        {`${a.string.ko} 개방현 · ${a.scientific} · ${a.solfege}`}
      </Txt>
      <Txt x={66} y={186} size={11.5} anchor="start" tone="dim" weight={500}>
        {`${a.frequencyHz.toFixed(2)} Hz 소리가 나요`}
      </Txt>
    </Svg>
  );
}

export function FbPositions() {
  const x0 = 56;
  const step = 23.5;
  return (
    <Svg h={POSITIONS.length * 46 + 34}>
      {Array.from({ length: 11 }, (_, k) => (
        <Txt key={k} x={x0 + k * step} y={14} size={10.5} tone="dim" weight={600}>
          {k}
        </Txt>
      ))}
      <Txt x={14} y={14} size={10.5} tone="dim" weight={600}>
        반음
      </Txt>
      {POSITIONS.map((position, row) => {
        const y = 36 + row * 46;
        const first = position.firstFingerSemitone;
        return (
          <g key={position.id}>
            <Txt x={14} y={y + 21} size={15} anchor="middle" tone="acc" weight={800}>
              {position.label}
            </Txt>
            <rect x={x0 + first * step - 12} y={y + 4} width={step * 3 + 24} height={32} rx={16} className="m-active" />
            {Array.from({ length: 11 }, (_, k) => {
              const finger = k - first + 1;
              const inside = finger >= 1 && finger <= 4;
              return (
                <g key={k}>
                  <circle
                    cx={x0 + k * step}
                    cy={y + 20}
                    r={inside ? 9.5 : 3.2}
                    className={inside ? 'm-gold' : 'm-track'}
                  />
                  {inside && (
                    <TxtB x={x0 + k * step} y={y + 24} size={11} weight={800} color="#21170e">
                      {finger}
                    </TxtB>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </Svg>
  );
}

export function FbTapFlow() {
  const cards = [
    { icon: Volume2, label: '소리가 나요', sub: '합성음으로 들려줘요' },
    { icon: Vibrate, label: '살짝 진동해요', sub: '햅틱이 켜져 있을 때' },
    { icon: Target, label: '지판에서 강조돼요', sub: '같은 소리도 함께 커져요' },
    { icon: Layers, label: '카드가 올라와요', sub: '손 모양·숫자·주파수' },
  ];
  return (
    <Svg h={252}>
      <rect x={90} y={4} width={140} height={44} rx={22} className="m-gold" />
      <TxtB x={160} y={31} size={14} weight={800} color="#21170e">
        동그라미 누르기
      </TxtB>
      <Arrow x1={160} y1={52} x2={160} y2={70} tone="acc" />
      {cards.map((card, index) => {
        const x = 4 + (index % 2) * 158;
        const y = 76 + Math.floor(index / 2) * 84;
        return (
          <g key={card.label}>
            <rect x={x} y={y} width={154} height={76} rx={14} className="m-card" />
            <IcoC icon={card.icon} cx={x + 24} cy={y + 26} size={22} tone="acc" />
            <Txt x={x + 44} y={y + 31} size={13} anchor="start" weight={800}>
              {card.label}
            </Txt>
            <Lines x={x + 14} y={y + 54} lines={[card.sub]} size={11} anchor="start" tone="dim" weight={500} />
          </g>
        );
      })}
    </Svg>
  );
}

export function FbSamePitch() {
  const upper = boardPoint('A', 2);
  const lower = boardPoint('D', 9);
  return (
    <Shot
      crop={{ x: 90, y: 330, w: 250, h: 310 }}
      over={(t) => (
        <Pins
          t={t}
          r={9}
          items={[
            [1, upper.x + 15, upper.y - 15],
            [2, lower.x + 15, lower.y - 15],
          ]}
        />
      )}
    >
      <FingerboardScreen bare selected={B3_INFO} />
    </Shot>
  );
}

/* ───────────── 5장 음 상세 시트 ───────────── */

export function SheetAnatomy() {
  return (
    <Shot
      crop={{ x: 10, y: 400, w: 340, h: 430 }}
      over={(t) => (
        <>
          <Zone t={t} x={135} y={414} w={90} h={16} r={8} />
          <Zone t={t} x={20} y={431} w={158} h={106} r={10} />
          <Zone t={t} x={158} y={545} w={184} h={125} r={10} />
          <Pins
            t={t}
            items={[
              [1, 124, 422],
              [2, 178, 534],
              [3, 333, 456],
              [4, 27, 545],
              [5, 342, 548],
              [6, 24, 699],
              [7, 24, 772],
            ]}
          />
        </>
      )}
    >
      <FingerboardScreen selected={B3_INFO} withSheet />
    </Shot>
  );
}

export function SheetClose() {
  const rows = [
    { ok: true, text: '맨 위의 손잡이(가로 막대)를 누르기' },
    { ok: false, text: '키보드 Esc 키' },
    { ok: false, text: '시트를 아래로 밀기' },
    { ok: false, text: '시트 바깥 화면을 누르기' },
  ];
  return (
    <Svg h={258}>
      <Panel
        crop={{ x: 14, y: 404, w: 332, h: 50 }}
        over={(t) => (
          <rect x={t.x(135)} y={t.y(413)} width={90 * t.s} height={18 * t.s} rx={9 * t.s} className="m-hl" />
        )}
      >
        <FingerboardScreen selected={B3_INFO} withSheet />
      </Panel>
      {rows.map((row, index) => {
        const y = 74 + index * 38;
        return (
          <g key={row.text}>
            <circle cx={22} cy={y + 12} r={13} className={row.ok ? 'm-ok-box' : 'm-bad-box'} />
            <IcoC icon={row.ok ? Check : X} cx={22} cy={y + 12} size={15} tone={row.ok ? 'ok' : 'bad'} sw={2.6} />
            <Txt x={44} y={y + 17} size={13.5} anchor="start" weight={row.ok ? 800 : 600} tone={row.ok ? 'ink' : 'dim'}>
              {row.text}
            </Txt>
          </g>
        );
      })}
      <Txt x={14} y={248} size={11.5} anchor="start" tone="dim" weight={500}>
        지금 버전에서 닫는 방법은 손잡이 하나뿐이에요.
      </Txt>
    </Svg>
  );
}

export function SheetFacts() {
  const open = noteInfoAt('A', 0);
  const labels = [
    ['주파수', '1초에 소리가 몇 번 떨리는지'],
    ['반음 위치', '개방현에서 몇 반음 위인지'],
    ['계이름', '도레미 이름(표기를 따라요)'],
  ];
  return (
    <Svg h={262}>
      <Panel
        crop={{ x: 10, y: 730, w: 340, h: 82 }}
        over={(t) => (
          <Pins
            t={t}
            items={[
              [1, 74, 726],
              [2, 180, 726],
              [3, 284, 726],
            ]}
          />
        )}
      >
        <FingerboardScreen selected={B3_INFO} withSheet />
      </Panel>
      {labels.map(([title, body], index) => (
        <Legend key={title} x={8} y={118 + index * 26} n={index + 1} size={12.5}>
          {`${title} — ${body}`}
        </Legend>
      ))}
      <line x1={10} y1={200} x2={FIG_W - 10} y2={200} className="ln c-dim" strokeWidth={1} strokeDasharray="2 5" />
      <rect x={6} y={210} width={112} height={44} rx={12} className="m-card2" />
      <Txt x={62} y={229} size={12.5} weight={800}>
        {`${open.scientific} 개방현`}
      </Txt>
      <Txt x={62} y={246} size={11.5} tone="dim" weight={600}>
        {`${open.frequencyHz.toFixed(2)} Hz`}
      </Txt>
      <Arrow x1={124} y1={232} x2={196} y2={232} tone="acc" />
      <Txt x={160} y={224} size={11.5} tone="acc" weight={800}>
        +2 반음
      </Txt>
      <rect x={202} y={210} width={112} height={44} rx={12} className="m-active" />
      <Txt x={258} y={229} size={12.5} weight={800}>
        {`${B3_INFO.scientific} · ${B3_INFO.solfege}`}
      </Txt>
      <Txt x={258} y={246} size={11.5} tone="dim" weight={600}>
        {`${B3_INFO.frequencyHz.toFixed(2)} Hz`}
      </Txt>
    </Svg>
  );
}

export function SheetScroll() {
  const crop = { x: 10, y: 404, w: 340, h: 337 };
  const height = panelHeight(crop);
  return (
    <Svg h={Math.ceil(height) + 50}>
      <Panel
        crop={crop}
        over={(t) => (
          <>
            <rect x={t.x(342)} y={t.y(440)} width={4 * t.s} height={180 * t.s} rx={2} className="m-track" />
            <rect x={t.x(342)} y={t.y(440)} width={4 * t.s} height={120 * t.s} rx={2} className="m-gold" />
          </>
        )}
      >
        <FingerboardScreen selected={B3_INFO} withSheet />
      </Panel>
      <IcoC icon={ChevronsUp} cx={24} cy={height + 28} size={18} tone="acc" />
      <Txt x={44} y={height + 33} size={13} anchor="start" weight={800}>
        시트 안쪽을 위로 밀면 아래가 나와요
      </Txt>
    </Svg>
  );
}
