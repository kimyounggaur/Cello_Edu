/** 3D 보기의 시점: 어디서 어디를 얼마나 넓게 보는지. 그리지 않으므로 테스트가 실제 모델로 확인한다. */
import { Vector3 } from 'three';
import type { PositionId } from '../../lib/celloData';
import { pointToGltf, stopsOf } from './celloGeometry';

export type HandCameraName = 'left' | 'right' | 'both' | 'overview' | 'eye';
/** 카메라 하나로 보는 시점. 양손(both)은 화면을 둘로 나눠 두 시점을 함께 그린다. */
export type SingleView = Exclude<HandCameraName, 'both'>;

export const HAND_CAMERAS: Record<HandCameraName, { label: string }> = {
  left: { label: '왼손' },
  right: { label: '오른손' },
  both: { label: '양손' },
  overview: { label: '전체' },
  eye: { label: '내 눈' },
};

export interface View {
  position: Vector3;
  /** 돌려 볼 때의 중심 */
  target: Vector3;
  /** 화면의 위쪽 */
  up: Vector3;
  /** target 깊이에서 화면에 꼭 들어와야 하는 폭과 높이(m) */
  width: number;
  height: number;
}

type Triple = [number, number, number];
interface Framing {
  eye: Triple;
  at: Triple;
  up?: Triple;
  width: number;
  height: number;
}

/** 시점들. 좌표는 3D 화면의 m이고, 왼손은 1포지션에 있을 때다. */
const FRAMINGS = {
  // C현 쪽에서 비스듬히 본다. 앞에서 곧장 보면 손가락이 서로 가려, 어느 손가락이 들리고 닿는지 보이지 않는다.
  left: { eye: [-0.389, 0.037, 0.568], at: [0.045, -0.108, 0.012], width: 0.25, height: 0.235 },
  leftPane: { eye: [-0.398, 0.034, 0.568], at: [0.036, -0.111, 0.012], width: 0.29, height: 0.202 },
  // 활을 긋는 동안 손이 오가는 길이 모두 들어온다.
  bow: { eye: [-0.44, -0.34, 1.25], at: [-0.2, -0.6, 0.02], width: 0.86, height: 0.4 },
  // 활 잡은 손을 가까이. 손에서 잰 자리다.
  grip: { eye: [0.02, -0.34, 0.52], at: [0.005, 0.02, 0], width: 0.225, height: 0.205 },
  overview: { eye: [-0.42, -0.3, 2.9], at: [-0.06, -0.47, -0.02], width: 1.36, height: 1.05 },
  // 연주자가 고개를 숙여 내려다본다. 현이 왼쪽부터 A·D·G·C로 보인다.
  eye: { eye: [-0.09, 0.42, 0.3], at: [-0.135, -0.42, 0.03], up: [0.1, -0.4, 0.9], width: 0.88, height: 0.8 },
} satisfies Record<string, Framing>;

/** 시점이 붙어 있는 곳. 손이 옮겨 가면(point) 시점도 따라가고, 활이 기울면(lean, 라디안) 함께 돈다. */
export interface Anchor {
  point: Vector3;
  lean: number;
}
const UP = new Vector3(0, 1, 0);
export const FIXED: Anchor = { point: new Vector3(), lean: 0 };

export function viewOf(name: keyof typeof FRAMINGS, { point, lean }: Anchor = FIXED): View {
  const { eye, at, up = [0, 1, 0], width, height }: Framing = FRAMINGS[name];
  const place = (spot: Triple) => new Vector3(...spot).applyAxisAngle(UP, lean).add(point);
  return { position: place(eye), target: place(at), up: new Vector3(...up).normalize(), width, height };
}

/** 시점의 두 점을 from에 붙어 있던 자리에서 to로 옮긴다. 돌려 보던 각도와 거리는 그대로다. */
export function carryView(points: Vector3[], from: Anchor, to: Anchor) {
  for (const point of points)
    point
      .sub(from.point)
      .applyAxisAngle(UP, to.lean - from.lean)
      .add(to.point);
}

/** 1번과 4번 손가락 자리의 가운데 높이 */
const middleOf = (position: PositionId) => {
  const [first, , , fourth] = stopsOf('D', position).map((stop) => pointToGltf(stop)[1]);
  return (first + fourth) / 2;
};
/** 왼손이 그 포지션에 있을 때: 1포지션에서 위아래로 옮겨 간 만큼 */
export const positionAnchor = (position: PositionId): Anchor => ({
  point: new Vector3(0, middleOf(position) - middleOf('p1'), 0),
  lean: 0,
});

/** 화면 비율이 어떻든 view가 정한 폭과 높이가 모두 들어오는 세로 화각(도) */
export function fovFor({ position, target, width, height }: View, aspect: number) {
  const seen = Math.max(height, width / aspect);
  return (2 * Math.atan(seen / 2 / position.distanceTo(target)) * 180) / Math.PI;
}

/** 양손 보기의 두 칸 [x, y, 폭, 높이]. WebGL처럼 아래가 0이다. 넓은 화면은 좌우로, 아니면 위아래로 나눈다. */
export function splitPanes(width: number, height: number): [number, number, number, number][] {
  if (width < 4 || height < 4) return [];
  if (width / height >= 1.6) {
    const left = Math.round(width * 0.42);
    return [
      [0, 0, left - 1, height],
      [left + 1, 0, width - left - 1, height],
    ];
  }
  const top = Math.round(height * 0.56);
  return [
    [0, height - top + 1, width, top - 1],
    [0, 0, width, height - top - 1],
  ];
}
