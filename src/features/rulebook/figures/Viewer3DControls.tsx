import { Arrow, Badge, Chip, Svg, Txt } from './svg';

const STAGE = { x: 10, y: 10, w: 300, h: 170 };
const CAMERA_X = [65, 124, 183, 237, 291];
const CAMERA_W = [52, 58, 52, 48, 52];
/**
 * "보는 위치" 칩의 글자. 앱의 HAND_CAMERAS(hands3d/views)와 같은 이름·순서다.
 * views는 three.js를 끌어오기 때문에 룰북(첫 화면 번들)에서는 가져오지 않고, 같은지는 테스트가 대조한다.
 */
const CAMERA_LABELS = ['왼손', '오른손', '양손', '전체', '내 눈'] as const;

/** 체크 표시가 된 작은 상자(앱의 "소리 나는 현" · "오른손·활" 스위치). */
function Check({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width={14} height={14} rx={4} className="fl c-acc" />
      <path d={`M ${x + 3} ${y + 7.5} l 3 3 l 5 -6.5`} fill="none" strokeWidth={2} className="ln c-bg" />
    </g>
  );
}

/**
 * 3D 보기 화면의 조작을 번호로 짚어 주는 그림.
 * ① 끌어서 돌리기 ② 두 손가락으로 확대·축소 ③ 이 음 연주 보기 ④ 보는 위치 ⑤ 켜고 끄는 스위치.
 * 칩 이름은 CAMERA_LABELS(앱의 카메라 설정과 같은 글자)다.
 */
export function Viewer3DControls() {
  return (
    <Svg h={324}>
      <rect x={STAGE.x} y={STAGE.y} width={STAGE.w} height={STAGE.h} rx={16} className="panel" strokeWidth={1.2} />
      {/* ① 가운데 3D 장면과 좌우로 돌리는 화살표 */}
      <rect x={134} y={44} width={52} height={80} rx={12} className="chip-bg c-dim" />
      <Txt x={160} y={90} size={16} tone="dim" weight={800}>
        3D
      </Txt>
      <Arrow x1={130} y1={84} x2={74} y2={84} tone="acc" w={2.2} head={9} />
      <Arrow x1={190} y1={84} x2={246} y2={84} tone="acc" w={2.2} head={9} />
      <Badge cx={30} cy={34} n={1} r={11} size={13} />
      <Chip x={160} y={150} w={160} tone="dim" size={11.5}>
        끌어서 돌려 보세요
      </Chip>
      {/* ② 두 손가락으로 벌리면 확대, 모으면 축소 */}
      <Arrow x1={272} y1={72} x2={290} y2={54} tone="acc" w={1.8} head={7} />
      <Arrow x1={272} y1={72} x2={254} y2={90} tone="acc" w={1.8} head={7} />
      <Badge cx={290} cy={30} n={2} r={11} size={13} />
      {/* ③ 이 음 연주 보기 */}
      <Badge cx={22} cy={210} n={3} r={11} size={13} />
      <rect x={43} y={198} width={140} height={24} rx={12} className="chip-bg c-acc" />
      <path d="M 57 204.5 v 11 l 9 -5.5 Z" className="fl c-acc" />
      <Txt x={120} y={214.5} size={12.5} tone="acc">
        이 음 연주 보기
      </Txt>
      {/* ④ 보는 위치 */}
      <Badge cx={22} cy={252} n={4} r={11} size={13} />
      {CAMERA_LABELS.map((label, index) =>
        index === 0 ? (
          <g key={label}>
            <rect
              x={CAMERA_X[index] - CAMERA_W[index] / 2}
              y={240}
              width={CAMERA_W[index]}
              height={24}
              rx={12}
              className="fl c-acc"
            />
            <Txt x={CAMERA_X[index]} y={256.5} size={12.5} tone="bg">
              {label}
            </Txt>
          </g>
        ) : (
          <Chip key={label} x={CAMERA_X[index]} y={252} w={CAMERA_W[index]} h={24} tone="ink" size={12.5}>
            {label}
          </Chip>
        ),
      )}
      {/* ⑤ 켜고 끄는 스위치 */}
      <Badge cx={22} cy={294} n={5} r={11} size={13} />
      <Check x={46} y={287} />
      <Txt x={66} y={299} size={12.5} anchor="start">
        소리 나는 현
      </Txt>
      <Check x={176} y={287} />
      <Txt x={196} y={299} size={12.5} anchor="start">
        오른손·활
      </Txt>
    </Svg>
  );
}
