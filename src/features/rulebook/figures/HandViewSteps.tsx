import { HAND_3D_DOWNLOAD_MB } from '../../../lib/hands';
import { Arrow, Badge, Chip, Lines, Svg, Txt } from './svg';

const BOX_H = 86;
const GAP = 50;
const TOP = 10;

/** 앱의 버튼 글자와 같다(HandPanel). 숫자 N은 같은 소리를 내는 다른 운지의 개수다. */
const STEPS = [
  {
    title: '작게 보기 (처음 화면)',
    lines: ['왼손 사진', '누르는 손가락 · 떠 있는 손가락'],
    button: '크게 보기 · 다른 운지 N가지',
  },
  {
    title: '크게 보기',
    lines: ['왼손 · 양손 사진 바꾸기', '같은 소리를 내는 다른 운지 고르기'],
    button: `3D로 보기 · 약 ${HAND_3D_DOWNLOAD_MB}MB`,
  },
  {
    title: '3D 보기',
    lines: ['이 음 연주 보기 · 보는 위치 다섯 가지', '소리 나는 현 · 오른손·활 · 끌어서 돌리기'],
    button: undefined,
  },
];

/** 손 모양 패널이 세 단계로 깊어지는 흐름과, 단계를 올리는 버튼의 이름. */
export function HandViewSteps() {
  return (
    <Svg h={TOP + STEPS.length * BOX_H + (STEPS.length - 1) * GAP + 10}>
      {STEPS.map((step, index) => {
        const y = TOP + index * (BOX_H + GAP);
        return (
          <g key={step.title}>
            <rect x={8} y={y} width={304} height={BOX_H} rx={14} className="panel" strokeWidth={1.2} />
            <Badge cx={30} cy={y + 24} n={index + 1} r={11} size={13} />
            <Txt x={50} y={y + 29} size={14.5} anchor="start" weight={800}>
              {step.title}
            </Txt>
            <Lines x={26} y={y + 54} lines={step.lines} size={12} lh={19} anchor="start" tone="dim" weight={600} />
            {step.button && (
              <>
                <Arrow x1={36} y1={y + BOX_H + 4} x2={36} y2={y + BOX_H + GAP - 5} tone="acc" />
                <Chip x={186} y={y + BOX_H + GAP / 2} w={246} h={26} size={12.5}>
                  {step.button}
                </Chip>
              </>
            )}
          </g>
        );
      })}
    </Svg>
  );
}
