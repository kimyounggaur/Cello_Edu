/**
 * 첼로의 치수와 식 — 현의 자리, 손가락이 짚는 점, 활이 놓이는 자리.
 * 에셋 패키지의 source/cello_geom.py·cello_mesh.py에서 3D 모델을 다시 묶는 데 필요한 것만 옮겼다.
 *
 * 좌표(첼로, mm): 원점 = 너트 자리 지판 표면의 가운데, +Z = 스크롤 쪽, +X = A현 쪽, -Y = 악기 앞.
 * glTF(m)는 Y가 위라서 (x, y, z)mm → (x, z, -y)/1000 이다.
 */
import { addScaled, compose, cross, dot, multiply, normalize, scaleTranslation, subtract } from './affine.mjs';

export const STRINGS = ['C', 'G', 'D', 'A'];
export const STRING_LENGTH_MM = 695;
export const STRING_RADIUS_MM = { C: 1.05, G: 0.8, D: 0.62, A: 0.5 };
/** 포지션에서 1번 손가락의 반음 자리. 닫힌 자세라 2·3·4번은 반음씩 위다. */
export const FIRST_FINGER_SEMITONE = { half: 1, p1: 2, p2: 3, p3: 5, p4: 7 };

const FINGERBOARD_LENGTH = 580;
const NUT_X = { C: -10.5, G: -3.5, D: 3.5, A: 10.5 };
const BRIDGE_X = { C: -23.25, G: -7.75, D: 7.75, A: 23.25 };
const GAP_AT_NUT = 0.6;
const GAP_AT_BOARD_END = { C: 7, G: 5.6, D: 5, A: 4.5 };
/** 활이 닿는 자리: 브릿지에서 62mm. */
const SOUND_POINT = 62;
/** 줄감개에 감기는 점과 줄걸이에 걸리는 점. */
const PEG_POINT = { C: [-6, 25.2, 94], G: [-6, 17.72, 50], D: [6, 21.46, 72], A: [6, 14.32, 30] };
const TAIL_POINT = { C: [-19, 60.3, -811], G: [-6.5, 60.6, -811], D: [6.5, 60.7, -811], A: [19, 60.9, -811] };

/** 활 좌표(mm): x = 프로그 → 팁, 활털은 y=0 평면. 활털은 x가 이 두 값 사이다. */
export const BOW_HAIR_X = [66.3, 726.5];
export const BOW_HAIR_HALF_WIDTH = 5.6;

/** 지판 앞면(현 쪽)의 y. */
export function fingerboardSurfaceY(x, z) {
  const t = Math.min(Math.max(-z / FINGERBOARD_LENGTH, 0), 1);
  const radius = 40 + 8 * t;
  const side = Math.min(Math.abs(x), radius - 1e-6);
  return 0.8 * Math.sin(Math.PI * t) + (radius - Math.sqrt(radius * radius - side * side));
}

function buildStringLine(id) {
  const radius = STRING_RADIUS_MM[id];
  const nut = [NUT_X[id], fingerboardSurfaceY(NUT_X[id], 0) - GAP_AT_NUT - radius, 0];
  const share = FINGERBOARD_LENGTH / STRING_LENGTH_MM;
  const xAtEnd = nut[0] + share * (BRIDGE_X[id] - nut[0]);
  const yAtEnd = fingerboardSurfaceY(xAtEnd, -FINGERBOARD_LENGTH) - GAP_AT_BOARD_END[id] - radius;
  return { nut, bridge: [BRIDGE_X[id], nut[1] + (yAtEnd - nut[1]) / share, -STRING_LENGTH_MM] };
}

/** 누르지 않은 현의 두 끝(현의 중심선): 너트와 브릿지. */
export const STRING_LINES = Object.fromEntries(STRINGS.map((id) => [id, buildStringLine(id)]));

/** 손가락이 `semitone`번째 반음을 짚었을 때 현의 중심이 놓이는 점(지판에 눌린 자리). */
export function stopPoint(id, semitone) {
  const { nut, bridge } = STRING_LINES[id];
  const [x, , z] = addScaled(nut, subtract(bridge, nut), 1 - 2 ** (-semitone / 12));
  return [x, fingerboardSurfaceY(x, z) - STRING_RADIUS_MM[id], z];
}

/** 현 하나가 지나는 고정된 점들(움직이지 않는 부분). */
export function fixedStringPoints(id) {
  const { nut, bridge } = STRING_LINES[id];
  const tail = TAIL_POINT[id];
  return {
    peg: PEG_POINT[id],
    nutTop: [nut[0], nut[1], nut[2] + 3],
    nut,
    bridge,
    afterBridge: addScaled(bridge, subtract(tail, bridge), 0.02),
    tail,
  };
}

/**
 * 운지 하나에서 현이 꺾이는 점들.
 *  - stops: 누르는 손가락(1~N번)이 만든 점 4개. 누르지 않는 자리는 마지막으로 누른 점과 같다(개방현이면 너트).
 *  - start: 소리 나는 구간이 시작되는 점(개방현은 너트 바로 위).
 */
export function stringBends(id, position, finger) {
  const { nut, nutTop } = fixedStringPoints(id);
  if (finger === 0) return { stops: [nut, nut, nut, nut], start: nutTop };
  const first = FIRST_FINGER_SEMITONE[position];
  const stops = [1, 2, 3, 4].map((number) => stopPoint(id, first + Math.min(number, finger) - 1));
  return { stops, start: stops[3] };
}

function pointAtZ(id, z) {
  const { nut, bridge } = STRING_LINES[id];
  return addScaled(nut, subtract(bridge, nut), (z - nut[2]) / (bridge[2] - nut[2]));
}

/** 그 현을 켤 때 활이 놓이는 배치: 활 좌표(mm) → 첼로 좌표(mm). 활털 가운데가 현에 닿은 상태다. */
export function bowPlacement(id) {
  const points = STRINGS.map((name) => pointAtZ(name, SOUND_POINT - STRING_LENGTH_MM));
  const index = STRINGS.indexOf(id);
  const slope = (from, to) => Math.atan2(points[to][1] - points[from][1], points[to][0] - points[from][0]);
  // 안쪽 두 현은 이웃 현을 잇는 방향, 바깥 두 현은 곡선을 조금 더 이어 간 방향으로 긋는다.
  let angle;
  if (index === 0) angle = slope(0, 1) - (slope(1, 2) - slope(0, 1)) * 0.9;
  else if (index === 3) angle = slope(2, 3) + (slope(2, 3) - slope(1, 2)) * 0.9;
  else angle = slope(index - 1, index + 1);

  const { nut, bridge } = STRING_LINES[id];
  const along = normalize(subtract(bridge, nut));
  let toFrog = [-Math.cos(angle), -Math.sin(angle), 0];
  if (toFrog[0] > 0) toFrog = toFrog.map((value) => -value);
  toFrog = normalize(addScaled(toFrog, along, -dot(toFrog, along)));
  let intoString = cross(toFrog, along);
  if (intoString[1] < 0) intoString = intoString.map((value) => -value);

  const x = toFrog.map((value) => -value);
  const y = intoString.map((value) => -value);
  const z = cross(x, y);
  const rotation = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
  const middle = (BOW_HAIR_X[0] + BOW_HAIR_X[1]) / 2;
  const surface = addScaled(points[index], intoString, -STRING_RADIUS_MM[id]);
  return compose(rotation, addScaled(surface, x, -middle));
}

const CELLO_TO_GLTF = compose([1, 0, 0, 0, 0, 1, 0, -1, 0]);
/** 첼로 좌표의 점(mm) → glTF 좌표(m). */
export const pointToGltf = ([x, y, z]) => [x / 1000, z / 1000, -y / 1000];
/** glTF 좌표의 점(m) → 첼로 좌표(mm). */
export const pointToCello = ([x, y, z]) => [x * 1000, -z * 1000, y * 1000];
/** `지역 좌표(mm) → 첼로(mm)` 배치를 `지역 좌표(m) → glTF(m)` 배치로. */
export const placementToGltf = (m) => scaleTranslation(multiply(CELLO_TO_GLTF, m), 0.001);
