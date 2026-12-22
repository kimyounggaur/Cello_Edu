/**
 * 왼손 뼈대와 자세 84개의 관절 배치.
 *
 * 에셋 패키지의 source/handsdf.py(뼈대)와 ik.py(자세 풀이 벡터의 뜻)를 옮긴 것이다. 원본은 오른손 기준(mm)이라
 * 거울상으로 뒤집어 왼손을 만들고, 관절 축과 이름은 다른 악기 앱·공용 손과 같은 WebXR 규칙으로 바꾼다.
 *   원본 뼈 좌표: +Y 손끝, +Z 손등, +X 새끼 쪽  →  관절 좌표: -Z 손끝, +Y 손등, X 옆.  손바닥 쪽 굽힘은 X축 음수 회전이다.
 */
import { addScaled, compose, cross, dot, multiply, normalize } from './affine.mjs';

const FOREARM = 140;
const FINGERS = [
  { name: 'index', joint: 'index-finger', carpal: [-13, 24, 3], knuckle: [-24.5, 86, -1.5], lengths: [40, 23.5, 21] },
  { name: 'middle', joint: 'middle-finger', carpal: [-2, 24, 4], knuckle: [-5, 90, 0], lengths: [45, 27.5, 22] },
  { name: 'ring', joint: 'ring-finger', carpal: [9, 22, 2], knuckle: [13.5, 85, -2.5], lengths: [42, 26.5, 21] },
  {
    name: 'little',
    joint: 'pinky-finger',
    carpal: [18, 19, -1],
    knuckle: [30.5, 75.5, -6.5],
    lengths: [33, 19.5, 18.5],
  },
];
const THUMB = {
  carpal: [-20, 14, -6],
  direction: [-0.5, 0.8, -0.33],
  dorsal: [-0.75, -0.1, 0.65],
  lengths: [43, 31, 25],
};

/** 뼈가 가리키는 방향(+Y)과 손등 쪽 힌트(+Z)로 만든 축. */
function frame(direction, dorsalHint) {
  const y = normalize(direction);
  const z = normalize(addScaled(dorsalHint, y, -dot(dorsalHint, y)));
  const x = cross(y, z);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

function buildBones() {
  const bones = [];
  const add = (name, parent, offset, length, base = [1, 0, 0, 0, 1, 0, 0, 0, 1]) => {
    bones.push({ name: `L_${name}`, parent, offset, length, base });
    return bones.length - 1;
  };
  const forearm = add('forearm', -1, [0, 0, 0], FOREARM);
  const wrist = add('wrist', forearm, [0, FOREARM, 0], 88);
  const metacarpals = FINGERS.map(({ joint, carpal, knuckle }) => {
    const along = knuckle.map((value, axis) => value - carpal[axis]);
    return add(`${joint}-metacarpal`, wrist, carpal, Math.hypot(...along), frame(along, [0, 0, 1]));
  });
  FINGERS.forEach(({ joint, lengths }, index) => {
    const proximal = add(
      `${joint}-phalanx-proximal`,
      metacarpals[index],
      [0, bones[metacarpals[index]].length, 0],
      lengths[0],
    );
    const middle = add(`${joint}-phalanx-intermediate`, proximal, [0, lengths[0], 0], lengths[1]);
    add(`${joint}-phalanx-distal`, middle, [0, lengths[1], 0], lengths[2]);
  });
  const thumb = add('thumb-metacarpal', wrist, THUMB.carpal, THUMB.lengths[0], frame(THUMB.direction, THUMB.dorsal));
  const thumbProximal = add('thumb-phalanx-proximal', thumb, [0, THUMB.lengths[0], 0], THUMB.lengths[1]);
  add('thumb-phalanx-distal', thumbProximal, [0, THUMB.lengths[1], 0], THUMB.lengths[2]);
  return bones;
}

/** 살이 붙는 관절 21개: { name, parent(번호, 뿌리는 -1), offset·base(부모 기준 자리와 기본 방향), length(mm) }. */
export const BONES = buildBones();
export const boneIndex = (name) => {
  const index = BONES.findIndex((bone) => bone.name === name);
  if (index < 0) throw new Error(`모르는 관절: ${name}`);
  return index;
};

/**
 * 손가락 1~4번(검지~새끼)의 끝마디와, 현을 누를 때 살이 닿는 자리.
 *  - pad: 끝마디 관절 좌표(mm)에서 눌리기 전 지문면의 점. 손끝에서 4.2mm 들어온 곳이다.
 *    손바닥 쪽 깊이는 원본 자세 84개에서 짚은 자리를 되짚어 얻었다(손가락마다 0.25mm 안에서 같다).
 *  - 현을 누르면 살이 PAD_PRESS_MM만큼 눌리고 그 안쪽에 현의 겉면이 닿는다(원본 자세 풀이의 약속).
 */
export const PAD_PRESS_MM = 0.9;
const PAD_DEPTH = [6.86, 6.94, 6.65, 6.23];
export const FINGERTIPS = FINGERS.map(({ joint, lengths }, index) => ({
  finger: index + 1,
  joint,
  distal: boneIndex(`L_${joint}-phalanx-distal`),
  length: lengths[2],
  pad: [0, -PAD_DEPTH[index], -(lengths[2] - 4.2)],
}));
export const THUMB_TIP = { joint: 'thumb', distal: boneIndex('L_thumb-phalanx-distal'), length: THUMB.lengths[2] };

const radians = (degrees) => (degrees * Math.PI) / 180;
const multiply3 = (a, b) => {
  const out = [];
  for (let row = 0; row < 3; row += 1)
    for (let col = 0; col < 3; col += 1)
      out.push(a[row * 3] * b[col] + a[row * 3 + 1] * b[3 + col] + a[row * 3 + 2] * b[6 + col]);
  return out;
};

/** 굽힘·벌림·비틂(도) → 관절 회전. 원본과 같은 순서(벌림 → 굽힘 → 비틂)로 곱한다. */
function jointRotation([flexion, abduction, twist]) {
  const [cf, sf] = [Math.cos(radians(-flexion)), Math.sin(radians(-flexion))];
  const [ca, sa] = [Math.cos(radians(abduction)), Math.sin(radians(abduction))];
  const [ct, st] = [Math.cos(radians(twist)), Math.sin(radians(twist))];
  const bend = [1, 0, 0, 0, cf, -sf, 0, sf, cf];
  return multiply3(multiply3([ca, -sa, 0, sa, ca, 0, 0, 0, 1], bend), [ct, 0, st, 0, 1, 0, -st, 0, ct]);
}

function rotationFromVector(vector) {
  const angle = Math.hypot(...vector);
  if (angle < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const [x, y, z] = vector.map((value) => value / angle);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const t = 1 - c;
  return [
    ...[t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    ...[t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    ...[t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}

/** 자세를 풀기 전의 편안한 손. 스킨의 기준 자세(bind pose)로 쓴다. 관절마다 [굽힘, 벌림, 비틂]. */
export function restAngles() {
  const angles = BONES.map(() => [0, 0, 0]);
  const set = (name, value) => {
    angles[boneIndex(`L_${name}`)] = value;
  };
  set('ring-finger-metacarpal', [3, 0, 0]);
  set('pinky-finger-metacarpal', [6, 0, 0]);
  const knuckles = [
    [26, -9, -4],
    [28, -2, 0],
    [30, 5, 2],
    [32, 12, 6],
  ];
  FINGERS.forEach(({ joint }, index) => {
    set(`${joint}-phalanx-proximal`, knuckles[index]);
    set(`${joint}-phalanx-intermediate`, [[42, 45, 46, 44][index], 0, 0]);
    set(`${joint}-phalanx-distal`, [[16, 18, 18, 17][index], 0, 0]);
  });
  set('thumb-metacarpal', [32, 28, -32]);
  set('thumb-phalanx-proximal', [6, 0, 0]);
  set('thumb-phalanx-distal', [16, 0, 0]);
  return angles;
}

/** 자세 풀이 벡터(숫자 32개)의 순서. leftHandPoses.json도 이 순서로 저장한다. */
export const SOLUTION_FIELDS = [
  ...FINGERS.flatMap(({ name }) => [
    `${name}.knuckleFlex`,
    `${name}.knuckleSpread`,
    `${name}.middleFlex`,
    `${name}.tipFlex`,
  ]),
  ...[
    'thumb.baseFlex',
    'thumb.baseSpread',
    'thumb.baseTwist',
    'thumb.middleFlex',
    'thumb.middleSpread',
    'thumb.tipFlex',
  ],
  ...['wrist.flex', 'wrist.side', 'ring.palmFlex', 'little.palmFlex'],
  ...['hand.rotX', 'hand.rotY', 'hand.rotZ', 'hand.x', 'hand.y', 'hand.z'],
];

/** 풀이 벡터 → 관절 각도와 손 전체의 배치(mm, 첼로 좌표). */
export function readSolution(solution) {
  if (solution.length !== SOLUTION_FIELDS.length) throw new Error(`자세 값은 ${SOLUTION_FIELDS.length}개여야 합니다`);
  const angles = restAngles();
  const at = (name) => angles[boneIndex(`L_${name}`)];
  FINGERS.forEach(({ joint }, index) => {
    const [flex, spread, middle, tip] = solution.slice(index * 4, index * 4 + 4);
    const knuckle = at(`${joint}-phalanx-proximal`); // 비틂은 기준 자세 값을 그대로 둔다
    knuckle[0] = flex;
    knuckle[1] = spread;
    at(`${joint}-phalanx-intermediate`)[0] = middle;
    at(`${joint}-phalanx-distal`)[0] = tip;
  });
  const [t0, t1, t2, t3, t4, t5, wristFlex, wristSide, ringPalm, littlePalm, ...placement] = solution.slice(16);
  angles[boneIndex('L_thumb-metacarpal')] = [t0, t1, t2];
  angles[boneIndex('L_thumb-phalanx-proximal')] = [t3, t4, 0];
  angles[boneIndex('L_thumb-phalanx-distal')] = [t5, 0, 0];
  angles[boneIndex('L_wrist')] = [wristFlex, wristSide, 0];
  at('ring-finger-metacarpal')[0] = ringPalm;
  at('pinky-finger-metacarpal')[0] = littlePalm;
  return { angles, placement: compose(rotationFromVector(placement.slice(0, 3)), placement.slice(3)) };
}

// 원본(오른손) 뼈 좌표 → 왼손 관절 좌표: (x, y, z) → (-x, z, -y). 뒤집힘이 두 번 겹쳐 관절 행렬은 정상 회전이 된다.
const toJoint = ([x, y, z]) => [-x, z, -y];
function toJointMatrix(m) {
  // J = K · M · K⁻¹,  K = [[-1,0,0],[0,0,1],[0,-1,0]]
  const k = [-1, 0, 0, 0, 0, 1, 0, -1, 0];
  const kInverse = [-1, 0, 0, 0, 0, -1, 0, 1, 0];
  const r = multiply3(multiply3(k, [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]), kInverse);
  return compose(r, toJoint([m[3], m[7], m[11]]));
}

/** 관절마다 부모 기준 배치(mm, 왼손 관절 좌표). 뿌리(팔뚝)는 손목이 원점에 오도록 놓는다. */
export function localJoints(angles) {
  return BONES.map(({ parent, offset, base }, index) =>
    toJointMatrix(compose(multiply3(base, jointRotation(angles[index])), parent < 0 ? [0, -FOREARM, 0] : offset)),
  );
}

/** 손목이 원점인 손 좌표(mm)에서의 관절 배치. */
export function handJoints(angles) {
  const world = [];
  localJoints(angles).forEach((local, index) => {
    const { parent } = BONES[index];
    world.push(parent < 0 ? local : multiply(world[parent], local));
  });
  return world;
}

/**
 * 손 좌표(왼손, mm) → 첼로 좌표(mm). 원본 식 `p = G · S · p_오른손`을 왼손 관절 좌표로 고쳐 쓴 것이다.
 * 손 좌표 (x, y, z)는 원본 오른손의 (-x, -z, y)이므로, 거울상(S)을 거치면 (x, -z, y)가 된다.
 */
export const handToCello = (placement) => multiply(placement, compose([1, 0, 0, 0, 0, -1, 0, 1, 0]));
