/**
 * 팔: 손목 조금 뒤에서 시작해 팔꿈치를 지나 어깨까지 이어지는 소매.
 * 공용 손은 손목 뒤 10cm에서 끝나므로 소매로 잇는다. 손을 가까이 볼 때는 팔꿈치 앞에서 어둠 속으로 사라진다.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Sphere,
  Vector3,
} from 'three';
import { patch } from './patch';

/** 손목에서 팔꿈치까지, 손목에서 소매 끝까지, 팔꿈치가 둥글게 도는 범위(m) */
const FOREARM = 0.25;
const CUFF = 0.05;
const BEND = 0.075;
const STRAIGHT = FOREARM - CUFF - BEND;
const ARC = BEND * 1.75;
const ELBOW = STRAIGHT + ARC / 2;
/** 어른의 위팔을 폈을 때 소매의 길이와, 어깨에서 둥글게 닫히는 길이 */
const LENGTH = STRAIGHT + ARC + (0.305 - BEND) * 0.94;
const CAP = 0.055;

const RINGS = 100;
const SIDES = 48;
const COLUMNS = SIDES + 1;

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
/** 고리의 간격은 손목 쪽이 촘촘하다. */
const spacing = (ring: number) => (ring / RINGS) ** 1.12;

/** 굵기(m): [소매 끝에서 잰 거리, 폭의 절반, 두께의 절반]. 손목 쪽은 납작하고 팔꿈치로 갈수록 둥글다. */
const GIRTH = [
  [0, 0.031, 0.0275],
  [0.045, 0.0365, 0.0345],
  [0.11, 0.0435, 0.042],
  [0.19, 0.045, 0.0445],
  [0.28, 0.0495, 0.049],
  [0.38, 0.0535, 0.053],
  [0.5, 0.055, 0.055],
];
/** GIRTH를 부드럽게 이은 값. column 1 = 폭, 2 = 두께 */
function girth(distance: number, column: 1 | 2) {
  let i = 0;
  while (i < GIRTH.length - 2 && distance > GIRTH[i + 1][0]) i += 1;
  const [from, to] = [GIRTH[i], GIRTH[i + 1]];
  const [before, after] = [GIRTH[i - 1] ?? from, GIRTH[i + 2] ?? to];
  const span = to[0] - from[0];
  const t = (distance - from[0]) / span;
  const slope = (a: number[], b: number[]) => (a === b ? 0 : ((b[column] - a[column]) / (b[0] - a[0])) * span);
  const rest = 1 - t;
  return (
    from[column] * (1 + 2 * t) * rest * rest +
    slope(before, to) * t * rest * rest +
    to[column] * t * t * (3 - 2 * t) +
    slope(from, after) * t * t * (t - 1)
  );
}

// ── 옷 주름: 팔을 비스듬히 감는 고르지 않은 골. 한 번만 정해 두어 팔이 움직여도 옷에 붙어 있다 ──
const hash = (i: number, j: number) => {
  const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** 둘레 방향으로 period칸마다 이어지는 잡음(-1~1) */
function noise(u: number, v: number, period: number) {
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [f, g] = [smooth(u - i), smooth(v - j)];
  const at = (a: number, b: number) => hash(((a % period) + period) % period, b);
  const low = at(i, j) * (1 - f) + at(i + 1, j) * f;
  const high = at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f;
  return 2 * (low * (1 - g) + high * g) - 1;
}
const ridge = (x: number) => 1 - 2 * Math.abs(x);

const COS = Float32Array.from({ length: COLUMNS }, (_, j) => Math.cos((j / SIDES) * Math.PI * 2));
const SIN = Float32Array.from({ length: COLUMNS }, (_, j) => Math.sin((j / SIDES) * Math.PI * 2));
/** 늘 있는 주름과, 팔꿈치를 굽힌 만큼 더해지는 접힘 */
const FOLDS = new Float32Array((RINGS + 1) * COLUMNS);
const CREASES = new Float32Array(FOLDS.length);

const PROFILE = Array.from({ length: RINGS + 1 }, (_, ring) => {
  const s = LENGTH * spacing(ring);
  const hem = s < 0.026 ? 1 : 0; // 소매 끝단
  const seam = s < 0.002 ? 0.95 : Math.abs(s - 0.026) < 0.0016 ? 0.965 : 1;
  const calm = (1 - hem) * Math.min(1, s / 0.06);
  const near = Math.exp(-(((s - ELBOW) / 0.055) ** 2));
  const closing = Math.sqrt(Math.max(0, 1 - Math.max(0, (s - LENGTH + CAP) / CAP) ** 2));
  const size = (1 + 0.04 * hem) * seam * closing;
  for (let j = 0; j < COLUMNS; j += 1) {
    const a = (j % SIDES) / SIDES;
    const warp = 0.55 * noise(a * 3, s * 9, 3);
    const wide = ridge(noise(a * 3 + s * 7 + warp, s * 17 + warp, 3));
    const fine = ridge(noise(a * 4 - s * 9 + 40, s * 23 + 7 + warp, 4));
    const patch = 0.5 + 0.5 * noise(a * 2, s * 11 + 3, 2);
    const index = ring * COLUMNS + j;
    FOLDS[index] =
      calm * (0.042 + 0.02 * near) * (0.62 * wide * (0.35 + 0.65 * patch) + 0.38 * fine * (1 - 0.6 * patch));
    const inside = Math.max(0, COS[j]) * (0.075 * Math.sin((s - ELBOW) * 190 + Math.sin(a * Math.PI * 4)) - 0.1);
    CREASES[index] = near * (inside + Math.max(0, -COS[j]) * 0.05);
  }
  return {
    wide: girth(s, 1) * size,
    thick: girth(s, 2) * size,
    /** 손목 쪽 단면은 아래팔을 따라 눕고, 살의 가운데를 따라 뼈에서 조금 비켜난다. */
    twist: 1 - smooth((s - 0.02) / 0.15),
    shift: 1 - smooth((s - 0.05) / 0.12),
  };
});

/** 흐려지는 자리에서는 소매 안쪽을 그리지 않는다(비쳐 보이지 않게). 손목 쪽 끝단의 안쪽은 그대로 보인다. */
export function hideInside(shader: { fragmentShader: string }) {
  shader.fragmentShader = patch(
    shader.fragmentShader,
    '#include <alphatest_fragment>',
    'if (!gl_FrontFacing && diffuseColor.a < 0.98) discard;\n#include <alphatest_fragment>',
  );
}

export interface SleevePath {
  wrist: Vector3;
  /** 아래팔 뼈의 자리(손목에서 팔꿈치 쪽) */
  forearm: Vector3;
  /** 아래팔의 옆 방향 */
  side: Vector3;
  shoulder: Vector3;
}

/** 단면이 눕는 각의 기준(라디안). 이 둘레 반 바퀴 안에서 고르면 연주하는 동안 단면이 뒤집히지 않는다. */
const NEAR_TURN = 0.9;

export function createSleeve({ left }: { left: boolean }) {
  const count = (RINGS + 1) * COLUMNS;
  const [position, normal] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  const color = new Float32Array(count * 4).fill(1);
  const index: number[] = [];
  for (let ring = 0; ring < RINGS; ring += 1)
    for (let j = 0; j < SIDES; j += 1) {
      const a = ring * COLUMNS + j;
      const b = a + COLUMNS;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute('position', new BufferAttribute(position, 3).setUsage(DynamicDrawUsage));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3).setUsage(DynamicDrawUsage));
  geometry.setAttribute('color', new BufferAttribute(color, 4).setUsage(DynamicDrawUsage));
  geometry.boundingSphere = new Sphere(new Vector3(), 0.4);

  // 다 사라진 자리(alphaTest보다 옅은 곳)는 뒤에 있는 것을 가리지 않게 아예 그리지 않는다.
  const fading = { side: DoubleSide, transparent: true, forceSinglePass: true, vertexColors: true, alphaTest: 0.02 };
  const cloth = new MeshStandardMaterial({
    color: '#4a5d85',
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.8,
    ...fading,
  });
  cloth.onBeforeCompile = hideInside;
  const mesh = new Mesh(geometry, cloth);
  mesh.name = left ? 'LeftSleeve' : 'RightSleeve';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // 사라지는 자리에서 소매 안쪽이 비쳐 보이지 않게 깊이를 먼저 한 번 그린다.
  const unseen = new MeshBasicMaterial({ colorWrite: false, ...fading });
  unseen.onBeforeCompile = hideInside;
  const depth = new Mesh(geometry, unseen);
  depth.renderOrder = -1;
  mesh.add(depth);

  const [d1, d2, elbow, hinge] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const [flat, offset, before, after] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const [tangent, inner, center, wideAxis, thickAxis] = [
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
  ];

  /** 소매를 팔에 맞춘다. reach는 어디까지 보일지(0 팔꿈치 앞 ~ 1 어깨). */
  function follow({ wrist, forearm, side, shoulder }: SleevePath, reach: number) {
    d1.subVectors(forearm, wrist).normalize();
    elbow.copy(wrist).addScaledVector(d1, FOREARM);
    d2.subVectors(shoulder, elbow);
    const upper = d2.length();
    d2.divideScalar(upper);
    hinge.crossVectors(d1, d2).normalize();
    const total = STRAIGHT + ARC + (upper - BEND) * 0.94;
    const fadeFrom = 0.06 + (total - 0.13 - 0.06) * reach;
    const fadeTo = 0.17 + (total - 0.03 - 0.17) * reach;
    const bent = Math.min(1, Math.max(0.15, (0.35 + d1.dot(d2)) / 1.1)); // 굽힌 만큼 안쪽이 접힌다

    flat.copy(side).addScaledVector(d1, -side.dot(d1)).normalize();
    offset.crossVectors(d1, flat).multiplyScalar(left ? -0.0095 : 0.0095);
    offset.addScaledVector(flat, 0.0035);
    inner.crossVectors(hinge, d1);
    let turn = Math.atan2(flat.dot(inner), flat.dot(hinge));
    while (turn > Math.PI / 2 + NEAR_TURN) turn -= Math.PI;
    while (turn <= NEAR_TURN - Math.PI / 2) turn += Math.PI;
    geometry.boundingSphere?.center.copy(elbow);

    before.copy(elbow).addScaledVector(d1, -BEND);
    after.copy(elbow).addScaledVector(d2, BEND);
    for (let ring = 0; ring <= RINGS; ring += 1) {
      const s = total * spacing(ring);
      const profile = PROFILE[ring];
      if (s < STRAIGHT) {
        center.copy(wrist).addScaledVector(d1, CUFF + s);
        tangent.copy(d1);
      } else if (s < STRAIGHT + ARC) {
        const t = (s - STRAIGHT) / ARC;
        const rest = 1 - t;
        center.copy(before).multiplyScalar(rest * rest);
        center.addScaledVector(elbow, 2 * rest * t).addScaledVector(after, t * t);
        tangent.copy(d1).multiplyScalar(rest).addScaledVector(d2, t).normalize();
      } else {
        center.copy(after).addScaledVector(d2, s - STRAIGHT - ARC);
        tangent.copy(d2);
      }
      inner.crossVectors(hinge, tangent).normalize(); // 팔이 굽는 안쪽
      center.addScaledVector(offset, profile.shift);
      const [cos, sin] = [Math.cos(turn * profile.twist), Math.sin(turn * profile.twist)];
      wideAxis.copy(hinge).multiplyScalar(cos).addScaledVector(inner, sin);
      thickAxis.copy(inner).multiplyScalar(cos).addScaledVector(hinge, -sin);
      const alpha = 1 - smooth((s - fadeFrom) / (fadeTo - fadeFrom));
      for (let j = 0, k = ring * COLUMNS; j < COLUMNS; j += 1, k += 1) {
        const swell = 1 + FOLDS[k] + bent * CREASES[k];
        const x = COS[j] * swell * profile.thick;
        const y = SIN[j] * swell * profile.wide;
        position[k * 3] = center.x + thickAxis.x * x + wideAxis.x * y;
        position[k * 3 + 1] = center.y + thickAxis.y * x + wideAxis.y * y;
        position[k * 3 + 2] = center.z + thickAxis.z * x + wideAxis.z * y;
        color[k * 4 + 3] = alpha;
      }
    }
    writeNormals();
    for (const name of ['position', 'normal', 'color']) geometry.attributes[name].needsUpdate = true;
  }

  /** 법선: 둘레 방향과 길이 방향으로 이웃한 두 점씩 이은 선에 수직인 쪽. 장면마다 부르므로 숫자 배열로 바로 셈한다. */
  function writeNormals() {
    for (let ring = 0; ring <= RINGS; ring += 1)
      for (let j = 0; j < COLUMNS; j += 1) {
        const row = ring * COLUMNS;
        const k = (row + j) * 3;
        const a = (row + ((j + 1) % SIDES)) * 3;
        const b = (row + ((j + SIDES - 1) % SIDES)) * 3;
        const c = (Math.min(RINGS, ring + 1) * COLUMNS + j) * 3;
        const d = (Math.max(0, ring - 1) * COLUMNS + j) * 3;
        const ux = position[a] - position[b];
        const uy = position[a + 1] - position[b + 1];
        const uz = position[a + 2] - position[b + 2];
        const vx = position[c] - position[d];
        const vy = position[c + 1] - position[d + 1];
        const vz = position[c + 2] - position[d + 2];
        let x = uy * vz - uz * vy;
        let y = uz * vx - ux * vz;
        let z = ux * vy - uy * vx;
        const length = Math.sqrt(x * x + y * y + z * z);
        if (length > 1e-12) {
          x /= length;
          y /= length;
          z /= length;
        } else ({ x, y, z } = d2);
        normal[k] = x;
        normal[k + 1] = y;
        normal[k + 2] = z;
      }
  }

  return { mesh, follow };
}
export type Sleeve = ReturnType<typeof createSleeve>;
