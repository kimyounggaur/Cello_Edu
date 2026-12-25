/**
 * 실제 모델에 두 손을 놓고, 화면에 보이는 살이 어디에 닿는지 mm로 재는 도구.
 * 자리는 모두 첼로 좌표(celloGeometry.ts)다.
 */
import { type Mesh, Vector3 } from 'three';
import type { StringId } from '../lib/celloData';
import { hairHalf } from '../features/hands3d/bowModel';
import { HAIR } from '../features/hands3d/bowPath';
import {
  type Point,
  STRING_IDS,
  STRING_LINES,
  STRING_RADIUS_MM,
  intoFingerboard,
  openStringAt,
  pointToGltf,
  stopsOf,
} from '../features/hands3d/celloGeometry';
import { FINGERS } from '../features/hands3d/handBones';
import { createHandRig } from '../features/hands3d/handRig';
import { placeOf } from '../features/hands3d/leftHand';
import { fleshOn, openBody, openHandModel, openNeck, placesOf } from './handModel';

export const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** 살이 direction 쪽으로 가장 멀리 나온 자리. 가장 튀어나온 정점 하나가 아니라 그 언저리를 부드럽게 고른다. */
export function furthest(flesh: Point[], direction: Point): Point {
  const reach = flesh.map((point) => dot(point, direction));
  const most = Math.max(...reach);
  const weights = reach.map((value) => Math.exp((value - most) / 0.22));
  const sum = weights.reduce((a, b) => a + b);
  return [0, 1, 2].map((k) => flesh.reduce((total, point, i) => total + point[k] * weights[i], 0) / sum) as Point;
}

/** 손 틀이 짚는 현과, 손가락 1~4번의 자리 */
export function stopsIn(grip: string) {
  const place = placeOf(grip);
  const id = STRING_IDS[place.string];
  return { id, stops: stopsOf(id, place) };
}

export async function openHandStage() {
  const gltf = await openHandModel();
  const model = gltf.scene;
  const rig = createHandRig(model);
  const { left, right, bow, sleeves } = rig;
  const { mesh } = left.bones;
  /** 왼손 손가락마다 끝마디의 살 */
  const tips = FINGERS.map((finger) => fleshOn(mesh, [`${finger}-finger-phalanx-distal`], 0.6));
  const thumb = fleshOn(mesh, ['thumb-phalanx-distal']);
  const [inBody, behindNeck] = [openBody(model), openNeck(model)];
  const node = (name: string) => {
    const found = model.getObjectByName(name);
    if (!found) throw new Error(`3D 모델에 ${name}이(가) 없다`);
    return found;
  };

  return {
    gltf,
    model,
    rig,
    tips,
    node,
    inBody,

    /** 지금 누르는 손끝이 제자리에서 벗어난 거리. 손끝은 지판에 눌려 살이 0.7mm 들어간 자리가 제자리다. */
    missOf(grip: string, finger: number, flesh = tips[finger - 1]) {
      const { id, stops } = stopsIn(grip);
      const stop = stops[finger - 1];
      const into = intoFingerboard(stop);
      const goal = stop.map((value, k) => value + into[k] * (STRING_RADIUS_MM[id] + 0.7)) as Point;
      return Math.hypot(...minus(furthest(placesOf(mesh, flesh), into), goal));
    },

    /** 손끝이 누르지 않은 현의 윗면에서 뜬 높이와, 현에서 옆으로 벗어난 거리 */
    aboveString(id: StringId, finger: number) {
      const flesh = placesOf(mesh, tips[finger - 1]);
      const [x, , z] = openStringAt(id, flesh.reduce((sum, point) => sum + point[2], 0) / flesh.length);
      const into = intoFingerboard([x, 0, z]);
      const tip = furthest(flesh, into);
      const away = minus(openStringAt(id, tip[2]), tip);
      return { height: dot(away, into) - STRING_RADIUS_MM[id], aside: Math.abs(away[0] * into[1] - away[1] * into[0]) };
    },

    /** 엄지의 살이 목 뒤에서 떨어진 거리. 파고들었으면 음수다. */
    thumbGap: () => Math.min(...placesOf(mesh, thumb).map(behindNeck)),

    /** 손과 소매에서 몸통 속으로 가장 깊이 들어간 깊이. 모두 밖에 있으면 음수다. */
    depthInBody(side: 'left' | 'right') {
      const parts: Mesh[] = [{ left, right }[side].bones.mesh, sleeves[side].mesh];
      return parts.reduce((most, part) => {
        const skin = Array.from({ length: part.geometry.attributes.position.count }, (_, i) => i);
        return placesOf(part, skin).reduce((depth, point) => Math.max(depth, inBody(point)), most);
      }, -Infinity);
    },

    /** 현마다 활털에 눌린 깊이와 활털의 어디에 닿는지(m). 깊이가 음수면 떨어져 있다. */
    hairOn(id: StringId) {
      // 울리는 구간의 두 끝(짚은 자리와 브릿지)을 활 좌표로 옮겨, 활털의 폭 안에서 활털 면에 가장 가까운 높이를 잰다.
      const onBow = (point: Vector3) => bow.worldToLocal(point).multiplyScalar(1000);
      const from = onBow(node(`String_${id}_Start`).getWorldPosition(new Vector3()));
      const to = onBow(new Vector3(...pointToGltf(STRING_LINES[id].bridge)));
      const at = (z: number) => from.clone().lerp(to, (z - from.z) / (to.z - from.z));
      const { x } = at(0);
      const half = hairHalf(x);
      return { depth: Math.max(at(-half).y, at(half).y) + STRING_RADIUS_MM[id], along: x / 1000 };
    },

    /** 장면마다 지켜볼 곳: 두 손목, 왼손 손끝, 활의 두 끝 */
    watched: () => [
      left.where('wrist'),
      right.where('wrist'),
      ...FINGERS.map((finger) => left.where(`${finger}-finger-tip`)),
      new Vector3(HAIR.frog, 0, 0).applyMatrix4(bow.matrixWorld),
      new Vector3(HAIR.tip, 0, 0).applyMatrix4(bow.matrixWorld),
    ],
  };
}
export type HandStage = Awaited<ReturnType<typeof openHandStage>>;

/** 지켜본 곳들 가운데 가장 많이 움직인 거리(mm) */
export const furthestMove = (before: Vector3[], after: Vector3[]) =>
  Math.max(...after.map((place, i) => place.distanceTo(before[i]) * 1000));
