/**
 * 첼로의 치수: 현이 지나는 자리와 손가락이 짚는 점. 3D 모델(cello-hands.glb)의 첼로와 같은 치수다.
 *
 * 첼로 좌표(mm): 원점 = 너트 자리 지판 표면의 가운데, +Z = 스크롤 쪽, +X = A현 쪽, -Y = 악기 앞.
 * 3D 화면의 좌표(m)는 Y가 위라서 (x, y, z)mm → (x, z, -y)/1000 이다.
 */
import type { StringId } from '../../lib/celloData';

export type Point = [number, number, number];

export const STRING_IDS: StringId[] = ['C', 'G', 'D', 'A'];
export const STRING_LENGTH_MM = 695;
export const STRING_RADIUS_MM: Record<StringId, number> = { C: 1.05, G: 0.8, D: 0.62, A: 0.5 };

const FINGERBOARD_LENGTH = 580;
const NUT_X: Record<StringId, number> = { C: -10.5, G: -3.5, D: 3.5, A: 10.5 };
const BRIDGE_X: Record<StringId, number> = { C: -23.25, G: -7.75, D: 7.75, A: 23.25 };
/** 누르지 않은 현과 지판 사이의 간격: 너트와 지판 끝에서 */
const GAP_AT_NUT = 0.6;
const GAP_AT_BOARD_END: Record<StringId, number> = { C: 7, G: 5.6, D: 5, A: 4.5 };

export const pointToGltf = ([x, y, z]: Point): Point => [x / 1000, z / 1000, -y / 1000];

const between = (a: Point, b: Point, t: number) => a.map((value, i) => value + (b[i] - value) * t) as Point;

/** 지판 앞면(현 쪽)의 y */
function fingerboardSurfaceY(x: number, z: number) {
  const t = Math.min(Math.max(-z / FINGERBOARD_LENGTH, 0), 1);
  const radius = 40 + 8 * t;
  const side = Math.min(Math.abs(x), radius - 1e-6);
  return 0.8 * Math.sin(Math.PI * t) + (radius - Math.sqrt(radius * radius - side * side));
}

/** 누르지 않은 현의 두 끝(현의 중심선): 너트와 브릿지 */
export const STRING_LINES = Object.fromEntries(
  STRING_IDS.map((id) => {
    const radius = STRING_RADIUS_MM[id];
    const nut: Point = [NUT_X[id], fingerboardSurfaceY(NUT_X[id], 0) - GAP_AT_NUT - radius, 0];
    const share = FINGERBOARD_LENGTH / STRING_LENGTH_MM;
    const xAtEnd = nut[0] + share * (BRIDGE_X[id] - nut[0]);
    const yAtEnd = fingerboardSurfaceY(xAtEnd, -FINGERBOARD_LENGTH) - GAP_AT_BOARD_END[id] - radius;
    return [id, { nut, bridge: [BRIDGE_X[id], nut[1] + (yAtEnd - nut[1]) / share, -STRING_LENGTH_MM] }];
  }),
) as Record<StringId, { nut: Point; bridge: Point }>;

/** 누르지 않은 현이 z를 지나는 점 */
export function openStringAt(id: StringId, z: number): Point {
  const { nut, bridge } = STRING_LINES[id];
  return between(nut, bridge, (z - nut[2]) / (bridge[2] - nut[2]));
}

/** 손가락이 semitone번째 반음을 짚었을 때 현의 중심이 놓이는 점(지판에 눌린 자리) */
export function stopPoint(id: StringId, semitone: number): Point {
  const { nut, bridge } = STRING_LINES[id];
  const [x, , z] = between(nut, bridge, 1 - 2 ** (-semitone / 12));
  return [x, fingerboardSurfaceY(x, z) - STRING_RADIUS_MM[id], z];
}

/** 짚은 자리에서 지판을 뚫고 들어가는 방향. 손끝은 이 방향으로 현을 누른다. */
export function intoFingerboard([x, , z]: Point): Point {
  const radius = 40 + 8 * Math.min(Math.max(-z / FINGERBOARD_LENGTH, 0), 1);
  const slope = x / Math.sqrt(radius * radius - x * x);
  const length = Math.hypot(slope, 1);
  return [-slope / length, 1 / length, 0];
}

/** 왼손이 있는 곳(LeftSpot)에서 1~4번 손가락이 짚는 반음. 앞벌림은 2·3·4번이 앞으로, 뒤벌림은 1번이 뒤로 간다. */
export const semitonesAt = ({ first, stretch }: { first: number; stretch: number }) => [
  first + Math.min(0, stretch),
  ...[1, 2, 3].map((step) => first + step + Math.max(0, stretch)),
];

/** 그 자리에서 1~4번 손가락이 짚는 점 넷 */
export const stopsOf = (id: StringId, hand: Parameters<typeof semitonesAt>[0]) =>
  semitonesAt(hand).map((semitone) => stopPoint(id, semitone));

/**
 * finger번까지 눌렀을 때 현이 꺾이는 점 다섯: 손가락 1~4번의 자리와, 소리 나는 구간이 시작되는 점.
 * 누르지 않는 손가락의 점은 마지막으로 누른 점과 같다(개방현이면 너트).
 * @param stops 손가락 1~4번이 짚는 점 넷
 */
export function stringBends(id: StringId, stops: Point[], finger: number): Point[] {
  const { nut } = STRING_LINES[id];
  if (finger === 0) return [nut, nut, nut, nut, [nut[0], nut[1], nut[2] + 3]];
  return [0, 1, 2, 3, 3].map((index) => stops[Math.min(index, finger - 1)]);
}
