/**
 * 손 모양 3D 모델 하나(cello-hands.glb)를 조립한다.
 *
 *   CelloFingering            extras.poses = 자세 84개의 id(시간표의 순서)
 *   ├ 첼로 부품 23개
 *   ├ Strings                 현 4개. 손가락이 짚은 자리(String_X_Stop1~4)와 소리 나는 구간의 시작(String_X_Start)을 따라 꺾인다
 *   ├ BowRig                  활과 오른손 한 덩어리. 지역 x축이 활의 방향(프로그 → 팁)이다
 *   ├ LeftHand·LeftHand_Nails 뼈대 달린 왼손. 관절 이름과 축은 WebXR 규칙(L_wrist, L_index-finger-phalanx-distal …) + L_forearm
 *   └ Cam_LeftHand · Cam_RightHand · Cam_Overview
 *
 * 자세는 시간표(애니메이션) 세 개에 들어 있다. 이어서 재생하는 것이 아니라 필요한 칸을 꺼내 쓴다.
 *   Fingerings  t초의 장면이 t번째 자세다(0초 = poses[0]).
 *   Lifted      같은 순서로, 누르던 손가락을 제자리 위로 든 모습(손가락 마디만).
 *   Frames      연주할 때 쓰는 손 틀(extras.frames.ids). 틀마다 두 칸: 1~4번을 모두 누른 모습, 모두 든 모습.
 */
import { invertRigid, multiply, quaternionOf, scaleTranslation, transformPoint, translationOf } from './affine.mjs';
import {
  STRINGS,
  STRING_RADIUS_MM,
  bowPlacement,
  fixedStringPoints,
  placementToGltf,
  pointToGltf,
  stringBends,
} from './celloGeometry.mjs';
import { fitCorrectives, fitWeights, sewFolds } from './fitSkin.mjs';
import { GlbWriter, encoderReady, packNormals, packRotations } from './glb.mjs';
import {
  BONES,
  FINGERTIPS,
  THUMB_TIP,
  handJoints,
  handToCello,
  localJoints,
  readSolution,
  restAngles,
} from './handSkeleton.mjs';
import { readPackage } from './readPackage.mjs';

export const CLIP_NAME = 'Fingerings';
export const LIFTED_CLIP_NAME = 'Lifted';
export const FRAMES_CLIP_NAME = 'Frames';
/** 뼈만으로 나오지 않는 살(마디 접힘, 눌린 손끝)을 담는 보정 모양의 수. 늘리면 원본에 가까워지고 파일이 커진다. */
export const CORRECTIVE_COUNT = 24;

const GRID = 2 ** 14 - 1; // 위치를 담는 눈금 수(14비트)
/** 보정 모양을 담는 눈금. 화면에서 보이지 않는 자릿수를 버려야 압축이 잘 된다. */
const SHAPE_STEP_MM = 0.11;
const SHAPE_NORMAL_STEP = 4 / 127; // 약 1.8°
const STRING_SIDES = 12;

// ───────────────────────────── 왼손 ─────────────────────────────

/** 자세 값 하나 → 관절마다의 배치(부모 기준, mm)와 뿌리의 월드 배치(m), 첼로 좌표의 관절들(mm) */
function posed(solution) {
  const { angles, placement } = readSolution(solution);
  const toCello = handToCello(placement);
  const joints = handJoints(angles).map((joint) => multiply(toCello, joint));
  return { locals: localJoints(angles), root: placementToGltf(joints[0]), joints };
}

/** 자세마다의 관절 배치. 맞추기(fit)는 mm·첼로 좌표, 파일은 m·glTF 좌표를 쓴다. */
function poseSkeleton(placements, solutions) {
  const restJoints = handJoints(restAngles());
  const toBone = restJoints.map(invertRigid);
  const poses = placements.map(({ id }) => {
    if (!solutions[id]) throw new Error(`${id}: 자세 값(leftHandPoses.json)이 없습니다`);
    const { locals, root, joints } = posed(solutions[id]);
    return { locals, root, transforms: joints.map((joint, bone) => multiply(joint, toBone[bone])) };
  });
  return { restJoints, toBone, poses };
}

/**
 * 연주할 때 쓰는 자세(motionPoses.json) → 시간표 두 개의 관절 배치.
 *  - lifted: 운지마다, 누르던 손가락의 각도만 든 값으로 바꾼 자세
 *  - frames: 손 틀마다 [모두 누른 자세, 모두 든 자세]
 */
function motionSkeleton(placements, solutions, motion) {
  const withFingers = (solution, fingers) => [...fingers, ...solution.slice(fingers.length)];
  const lifted = placements.map(({ id, finger }) => {
    const fingers = finger === 0 ? [] : motion.lifted[id];
    if (fingers?.length !== finger * 4)
      throw new Error(`${id}: 든 손가락의 각도(motionPoses.json)가 없거나 개수가 다릅니다`);
    return posed(withFingers(solutions[id], fingers));
  });
  const frames = Object.values(motion.frames).flatMap(({ pressed, lifted: fingers }) => [
    posed(pressed),
    posed(withFingers(pressed, fingers)),
  ]);
  return { lifted, frames, frameIds: Object.keys(motion.frames) };
}

/** glTF 좌표(m)의 점·방향 배열 → 첼로 좌표. 위치는 mm로 바꾼다. */
function toCelloArray(values, unit) {
  const out = new Float32Array(values.length);
  for (let i = 0; i < values.length; i += 3) {
    out[i] = values[i] * unit;
    out[i + 1] = -values[i + 2] * unit;
    out[i + 2] = values[i + 1] * unit;
  }
  return out;
}

function fitLeftHand(source, triangles, skeleton, correctives) {
  const { toBone, poses } = skeleton;
  const targets = toCelloArray(source.positions, 1000);
  const normals = toCelloArray(source.normals, 1);
  const transforms = poses.map((pose) => pose.transforms);
  const distanceToBone = (point, bone) => {
    const [x, y, z] = transformPoint(toBone[bone], point);
    return Math.hypot(x, y, z - Math.min(0, Math.max(-BONES[bone].length, z)));
  };
  const fitted = fitWeights({ targets, transforms, distanceToBone });
  const weights = sewFolds({ targets, transforms, triangles, ...fitted });
  const shape = fitCorrectives({ targets, normals, transforms, ...weights, count: correctives });
  return { ...weights, ...shape };
}

/** 손톱은 끝마디에 딱 붙어 움직인다. 어느 끝마디인지 찾아 기준 자세로 되돌리고 84벌을 평균 낸다. */
function fitNails(source, { poses }) {
  const tips = [...FINGERTIPS.map(({ distal }) => distal), THUMB_TIP.distal];
  const positions = toCelloArray(source.positions, 1000);
  const normals = toCelloArray(source.normals, 1);
  const vertexCount = positions.length / poses.length / 3;
  const rest = new Float32Array(vertexCount * 3);
  const restNormals = new Float32Array(vertexCount * 3);
  const bones = new Uint8Array(vertexCount);
  const back = poses.map((pose) => pose.transforms.map(invertRigid));
  for (let v = 0; v < vertexCount; v += 1) {
    let best = { spread: Infinity };
    for (const bone of tips) {
      const mean = [0, 0, 0];
      const normal = [0, 0, 0];
      let square = 0;
      poses.forEach((_, pose) => {
        const at = (pose * vertexCount + v) * 3;
        const m = back[pose][bone];
        const point = transformPoint(m, positions.subarray(at, at + 3));
        const direction = transformPoint(
          [m[0], m[1], m[2], 0, m[4], m[5], m[6], 0, m[8], m[9], m[10], 0],
          normals.subarray(at, at + 3),
        );
        for (let axis = 0; axis < 3; axis += 1) {
          mean[axis] += point[axis] / poses.length;
          normal[axis] += direction[axis];
          square += point[axis] ** 2 / poses.length;
        }
      });
      const spread = square - mean[0] ** 2 - mean[1] ** 2 - mean[2] ** 2;
      if (spread < best.spread) best = { spread, bone, mean, normal };
    }
    if (best.spread > 0.02)
      throw new Error('손톱이 끝마디를 따라 움직이지 않습니다 — 자세 값과 GLB가 서로 다른 묶음입니다');
    const length = Math.hypot(...best.normal);
    rest.set(best.mean, v * 3);
    restNormals.set(
      best.normal.map((value) => value / length),
      v * 3,
    );
    bones[v] = best.bone;
  }
  return { rest, restNormals, bones };
}

// ───────────────────────────── 파일 쓰기 도구 ─────────────────────────────

/** 위치들을 담을 눈금: 가장 작은 꼭짓점(offset)과 눈금 하나의 크기(step). 세 축이 같은 눈금을 쓴다. */
function gridFor(...arrays) {
  const min = [Infinity, Infinity, Infinity];
  let size = 0;
  const max = [-Infinity, -Infinity, -Infinity];
  for (const array of arrays)
    for (let i = 0; i < array.length; i += 1) {
      min[i % 3] = Math.min(min[i % 3], array[i]);
      max[i % 3] = Math.max(max[i % 3], array[i]);
    }
  for (let axis = 0; axis < 3; axis += 1) size = Math.max(size, max[axis] - min[axis]);
  return { offset: min, step: size / GRID };
}

function bounds(array) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < array.length; i += 1) {
    min[i % 3] = Math.min(min[i % 3], array[i]);
    max[i % 3] = Math.max(max[i % 3], array[i]);
  }
  return { min, max };
}

const onGrid = (positions, { offset, step }) =>
  Uint16Array.from(positions, (value, i) => Math.round((value - offset[i % 3]) / step));

/** 가중치를 합이 정확히 65535가 되는 정수로 바꾼다(큰 값에 나머지를 더한다). */
function packWeights(weights) {
  const out = Array.from(weights, (value) => Math.round(value * 65535));
  out[out.indexOf(Math.max(...out))] += 65535 - out.reduce((sum, value) => sum + value, 0);
  return out;
}

/** 첫 파일의 재질·텍스처를 새 파일로 옮기고, 재질 번호를 바꿔 주는 함수를 돌려준다. */
function copyMaterials(writer, reference) {
  const { json } = reference;
  json.images.forEach(({ name, mimeType, bufferView }) =>
    writer.image(Buffer.from(reference.readView(bufferView)), { name, mimeType }),
  );
  writer.json.samplers = json.samplers;
  writer.json.textures = json.textures;
  writer.json.materials = json.materials.map((material) => ({
    ...material,
    name: material.name === 'Skin.001' ? 'SkinLeft' : material.name,
  }));
  return (name) => {
    const index = writer.json.materials.findIndex((material) => material.name === name);
    if (index < 0) throw new Error(`재질 ${name}이(가) 없습니다`);
    return index;
  };
}

// ───────────────────────────── 조립 ─────────────────────────────

/** 메시 하나를 쓴다. UV·색·면은 첫 파일의 값을 그대로 옮긴다. */
function writeMesh(writer, reference, name, { primitive, quantized, normals, extra = {} }) {
  const { compress } = writer;
  const attributes = {
    POSITION: writer.accessor('position', quantized, { type: 'VEC3', ...bounds(quantized) }),
    NORMAL: writer.accessor('normal', packNormals(normals, compress), { type: 'VEC3', normalized: true, padded: true }),
  };
  for (const [key, kind, type] of [
    ['TEXCOORD_0', 'uv', 'VEC2'],
    ['COLOR_0', 'color', 'VEC4'],
  ]) {
    if (primitive.attributes[key] === undefined) continue;
    const { array, normalized } = reference.readAccessor(primitive.attributes[key]);
    attributes[key] = writer.accessor(kind, array, { type, normalized });
  }
  const indices = writer.accessor('index', reference.readAccessor(primitive.indices).array, { type: 'SCALAR' });
  const mesh = {
    name,
    primitives: [{ attributes, indices, material: primitive.material, ...extra.primitive }],
    ...extra.mesh,
  };
  return writer.json.meshes.push(mesh) - 1;
}

function writeStaticMeshes(writer, reference, meshes, parent) {
  const grid = gridFor(...Object.values(meshes).map(({ positions }) => positions));
  for (const [name, { positions, normals, primitive }] of Object.entries(meshes)) {
    const mesh = writeMesh(writer, reference, name, { primitive, quantized: onGrid(positions, grid), normals });
    writer.node({ name, mesh, translation: grid.offset, scale: [grid.step, grid.step, grid.step] }, parent);
  }
}

/** 관절 노드들. 반환값: 관절 번호 → 노드 번호 */
function writeJoints(writer, skeleton, parent) {
  const [first] = skeleton.poses;
  const nodes = [];
  BONES.forEach((bone, index) => {
    const local = bone.parent < 0 ? first.root : scaleTranslation(first.locals[index], 0.001);
    const node = { name: bone.name, translation: translationOf(local), rotation: quaternionOf(local) };
    nodes.push(writer.node(node, bone.parent < 0 ? parent : nodes[bone.parent]));
  });
  for (const { joint, distal, length, pad } of [...FINGERTIPS, THUMB_TIP]) {
    writer.node({ name: `L_${joint}-tip`, translation: [0, 0, -length / 1000] }, nodes[distal]);
    if (pad) writer.node({ name: `L_${joint}-pad`, translation: pad.map((value) => value / 1000) }, nodes[distal]);
  }
  return nodes;
}

function writeLeftHand(writer, reference, { hand, nails, skeleton, left, joints }, root) {
  const grid = gridFor(hand.rest, nails.rest); // 손과 손톱이 같은 눈금 → 같은 스킨을 쓴다
  // 눈금 정수 → 기준 자세의 관절 좌표(m). 스킨 메시는 노드 배치를 무시하므로 양자화 배율을 여기에 넣는다.
  const inverseBind = new Float32Array(BONES.length * 16);
  skeleton.toBone.forEach((toBone, bone) => {
    const m = multiply(toBone, [
      grid.step,
      0,
      0,
      grid.offset[0],
      0,
      grid.step,
      0,
      grid.offset[1],
      0,
      0,
      grid.step,
      grid.offset[2],
    ]);
    for (let row = 0; row < 3; row += 1)
      for (let col = 0; col < 4; col += 1) inverseBind[bone * 16 + col * 4 + row] = m[row * 4 + col] / 1000;
    inverseBind[bone * 16 + 15] = 1;
  });
  writer.json.skins ??= [];
  const skin =
    writer.json.skins.push({
      name: 'LeftHand',
      joints,
      skeleton: joints[0],
      inverseBindMatrices: writer.accessor('matrix', inverseBind, { type: 'MAT4' }),
    }) - 1;

  const vertexCount = hand.influences.length;
  const jointIndices = new Uint8Array(vertexCount * 4);
  const weights = new Uint16Array(vertexCount * 4);
  hand.influences.forEach(({ bones, weights: values }, v) => {
    const order = Array.from(values.keys()).sort((a, b) => values[b] - values[a]);
    packWeights(order.map((i) => values[i])).forEach((weight, slot) => {
      if (weight === 0) return; // 반올림해서 0이 된 자리는 관절 번호도 비워 둔다
      weights[v * 4 + slot] = weight;
      jointIndices[v * 4 + slot] = bones[order[slot]];
    });
  });
  const coarse = Math.max(1, Math.round(SHAPE_STEP_MM / grid.step));
  const targets = hand.shapes.map(({ offsets, normalOffsets }) => {
    const shape = Int16Array.from(offsets, (value) => Math.round(value / grid.step / coarse) * coarse);
    const turn = Int8Array.from(normalOffsets, (value) =>
      Math.max(-127, Math.min(127, Math.round(Math.round(value / SHAPE_NORMAL_STEP) * SHAPE_NORMAL_STEP * 127))),
    );
    return {
      POSITION: writer.accessor('shape', shape, { type: 'VEC3', ...bounds(shape) }),
      NORMAL: writer.accessor('shapeNormal', turn, { type: 'VEC3', normalized: true }),
    };
  });
  const skinned = (indices, values) => ({
    JOINTS_0: writer.accessor('joints', indices, { type: 'VEC4' }),
    WEIGHTS_0: writer.accessor('weights', values, { type: 'VEC4', normalized: true }),
  });

  const handMesh = writeMesh(writer, reference, 'LeftHand', {
    primitive: left.LeftHand.primitive,
    quantized: onGrid(hand.rest, grid),
    normals: hand.restNormals,
    extra: { primitive: { targets }, mesh: { weights: hand.shapes.map(({ strength }) => strength[0]) } },
  });
  Object.assign(writer.json.meshes[handMesh].primitives[0].attributes, skinned(jointIndices, weights));
  const handNode = writer.node({ name: 'LeftHand', mesh: handMesh, skin }, root);

  const nailMesh = writeMesh(writer, reference, 'LeftHand_Nails', {
    primitive: left.LeftHand_Nails.primitive,
    quantized: onGrid(nails.rest, grid),
    normals: nails.restNormals,
  });
  const nailJoints = Uint8Array.from({ length: nails.bones.length * 4 }, (_, i) => (i % 4 ? 0 : nails.bones[i / 4]));
  const nailWeights = Uint16Array.from({ length: nails.bones.length * 4 }, (_, i) => (i % 4 ? 0 : 65535));
  Object.assign(writer.json.meshes[nailMesh].primitives[0].attributes, skinned(nailJoints, nailWeights));
  writer.node({ name: 'LeftHand_Nails', mesh: nailMesh, skin }, root);
  return { handNode, step: grid.step };
}

/** 고리(관절에 붙은 원)들을 이은 관. points: [{ joint, at(그 관절 기준 자리, m) }], along: 관의 방향 */
function tube(points, radius, along) {
  const side = Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = [
    along[1] * side[2] - along[2] * side[1],
    along[2] * side[0] - along[0] * side[2],
    along[0] * side[1] - along[1] * side[0],
  ];
  const uLength = Math.hypot(...u);
  const v = [along[1] * u[2] - along[2] * u[1], along[2] * u[0] - along[0] * u[2], along[0] * u[1] - along[1] * u[0]];
  const [positions, normals, joints, indices] = [[], [], [], []];
  points.forEach(({ joint, at }, ring) => {
    for (let i = 0; i < STRING_SIDES; i += 1) {
      const angle = (2 * Math.PI * i) / STRING_SIDES;
      const normal = [0, 1, 2].map((axis) => (Math.cos(angle) * u[axis] + Math.sin(angle) * v[axis]) / uLength);
      positions.push(...normal.map((value, axis) => at[axis] + value * radius));
      normals.push(...normal);
      joints.push(joint, 0, 0, 0);
      if (ring === 0) continue;
      const [a, b] = [(ring - 1) * STRING_SIDES, ring * STRING_SIDES];
      const next = (i + 1) % STRING_SIDES;
      indices.push(a + i, a + next, b + next, a + i, b + next, b + i);
    }
  });
  return {
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    joints: Uint8Array.from(joints),
    indices: Uint16Array.from(indices),
  };
}

/** 현 4개. 짚은 자리와 울리는 구간의 시작이 관절이라, 자세가 바뀌면 현이 그 점을 지나도록 꺾인다. */
function writeStrings(writer, placements, material, root) {
  const group = writer.node({ name: 'Strings' }, root);
  const joints = [group]; // 0번 관절 = 움직이지 않는 자리
  const tracks = [];
  const [first] = placements;
  const numbers = {};
  for (const id of STRINGS) {
    const bends = placements.map(({ string, position, finger }) =>
      string === id ? stringBends(id, position, finger) : stringBends(id, 'open', 0),
    );
    // 켜지 않는 현은 너트부터 브릿지까지 곧다(울리는 구간의 시작도 너트에 둔다).
    const { nut } = fixedStringPoints(id);
    const starts = bends.map(({ start }, pose) => (placements[pose].string === id ? start : nut));
    const points = [0, 1, 2, 3].map((index) => bends.map(({ stops }) => stops[index]));
    numbers[id] = [...points, starts].map((values, index) => {
      const name = index < 4 ? `String_${id}_Stop${index + 1}` : `String_${id}_Start`;
      const node = writer.node({ name, translation: pointToGltf(values[0]) }, group);
      tracks.push({ node, path: 'translation', values: values.map(pointToGltf) });
      return joints.push(node) - 1;
    });
  }
  const skin = writer.json.skins.push({ name: 'Strings', joints, skeleton: group }) - 1;

  for (const id of STRINGS) {
    const { peg, nutTop, nut, bridge, afterBridge, tail } = fixedStringPoints(id);
    const fixed = (point) => ({ joint: 0, at: pointToGltf(point) });
    const moving = (joint) => ({ joint, at: [0, 0, 0] });
    const plain = material(id === 'C' || id === 'G' ? 'StringWound' : 'StringSteel');
    const [stop1, stop2, stop3, stop4, start] = numbers[id];
    const radius = STRING_RADIUS_MM[id] / 1000;
    const parts = [
      [
        `String_${id}`,
        [fixed(peg), fixed(nutTop), fixed(nut), ...[stop1, stop2, stop3, stop4].map(moving)],
        radius,
        plain,
      ],
      // 금빛 표시는 켜는 현에만 끼운다. 파일의 기본 상태는 첫 자세이므로 그 현만 금빛이다(앱이 자세에 맞춰 바꾼다).
      [
        `String_${id}_Sounding`,
        [moving(start), moving(stop4), fixed(bridge)],
        radius + 0.06e-3,
        id === first.string ? material('SoundingString') : plain,
      ],
      [`String_${id}_After`, [fixed(bridge), fixed(afterBridge), fixed(tail)], radius, plain],
    ];
    for (const [name, points, thickness, partMaterial] of parts) {
      const { positions, normals, joints: ringJoints, indices } = tube(points, thickness, [0, -1, 0]);
      const attributes = {
        POSITION: writer.accessor('floatPosition', positions, { type: 'VEC3', ...bounds(positions) }),
        NORMAL: writer.accessor('normal', packNormals(normals, writer.compress), {
          type: 'VEC3',
          normalized: true,
          padded: true,
        }),
      };
      const bends = ringJoints.some((joint) => joint > 0);
      if (bends) {
        const weights = Uint16Array.from(ringJoints, (_, i) => (i % 4 ? 0 : 65535));
        attributes.JOINTS_0 = writer.accessor('joints', ringJoints, { type: 'VEC4' });
        attributes.WEIGHTS_0 = writer.accessor('weights', weights, { type: 'VEC4', normalized: true });
      }
      const face = writer.accessor('index', indices, { type: 'SCALAR' });
      const mesh = { name, primitives: [{ attributes, indices: face, material: partMaterial }] };
      writer.node({ name, mesh: writer.json.meshes.push(mesh) - 1, ...(bends && { skin }) }, group);
    }
  }
  return tracks;
}

/** 시간표 하나. 칸은 1초 간격이고, 트랙마다 values의 개수가 칸의 수다. */
function writeClip(writer, name, tracks) {
  const count = tracks[0].values.length;
  const times = Float32Array.from({ length: count }, (_, i) => i);
  const input = writer.accessor('time', times, { type: 'SCALAR', min: [0], max: [count - 1] });
  const animation = { name, channels: [], samplers: [] };
  for (const { node, path, values } of tracks) {
    const flat = values.flat();
    let output;
    if (path === 'rotation')
      output = writer.accessor('rotation', packRotations(flat, writer.compress), { type: 'VEC4', normalized: true });
    else if (path === 'translation') output = writer.accessor('translation', Float32Array.from(flat), { type: 'VEC3' });
    else {
      // 보정 모양의 세기: 자세 하나의 값들을 한 줄로 놓아야 압축이 잘 된다.
      const strengths = Int16Array.from(flat, (value) => Math.round(value * 32767));
      output = writer.accessor('strength', strengths, {
        type: 'SCALAR',
        normalized: true,
        stride: values[0].length * 2,
        padded: true,
      });
      writer.json.accessors[output].count = strengths.length;
    }
    const sampler = animation.samplers.push({ input, output, interpolation: 'LINEAR' }) - 1;
    animation.channels.push({ sampler, target: { node, path } });
  }
  (writer.json.animations ??= []).push(animation);
}

/**
 * @param files 운지마다 구운 GLB 84개의 경로(placements와 같은 순서)
 * @param placements 매니페스트의 항목(순서가 곧 자세 번호)
 * @param solutions { id: 자세 값 32개 }
 * @param motion 연주할 때 쓰는 자세(motionPoses.json)
 * @returns {{ bytes: Buffer, source: { positions, normals } }} 파일 내용과, 원본과 견줄 때 쓰는 왼손 84벌(m)
 */
export async function buildHandModel({
  files,
  placements,
  solutions,
  motion,
  correctives = CORRECTIVE_COUNT,
  compress = true,
  log = () => {},
}) {
  await encoderReady;
  if (correctives % 2) throw new Error('보정 모양의 수는 짝수여야 합니다(4바이트 간격으로 압축한다)');
  const { reference, cello, bow, left, cameras } = await readPackage(files, placements);
  log(`원본 GLB ${placements.length}개를 읽었습니다`);
  const skeleton = poseSkeleton(placements, solutions);
  const moving = motionSkeleton(placements, solutions, motion);
  const nails = fitNails(left.LeftHand_Nails, skeleton);
  const triangles = reference.readAccessor(left.LeftHand.primitive.indices).array;
  const hand = fitLeftHand(left.LeftHand, triangles, skeleton, correctives);
  log(`왼손 스킨을 맞췄습니다 (정점 ${hand.influences.length}개, 보정 모양 ${correctives}개)`);

  const writer = new GlbWriter({ generator: 'Cello_Edu scripts/hands (meshoptimizer)', compress });
  writer.json.extensionsUsed = reference.json.extensionsUsed.filter((name) => name !== 'EXT_meshopt_compression');
  writer.json.extensionsRequired = ['KHR_mesh_quantization'];
  const material = copyMaterials(writer, reference);
  const root = writer.node({
    name: 'CelloFingering',
    extras: {
      units: 'metres; origin = fingerboard surface centre at the nut; +Y = toward scroll, +Z = front',
      clip: CLIP_NAME,
      poses: placements.map(({ id }) => id),
      lifted: LIFTED_CLIP_NAME,
      frames: { clip: FRAMES_CLIP_NAME, ids: moving.frameIds },
    },
  });

  writeStaticMeshes(writer, reference, cello, root);

  const placementsOfBow = Object.fromEntries(STRINGS.map((id) => [id, placementToGltf(bowPlacement(id))]));
  const start = placementsOfBow[placements[0].string];
  const bowRig = writer.node(
    { name: 'BowRig', translation: translationOf(start), rotation: quaternionOf(start) },
    root,
  );
  const pick = (test) => Object.fromEntries(Object.entries(bow).filter(([name]) => test(name)));
  writeStaticMeshes(
    writer,
    reference,
    pick((name) => name.startsWith('Bow_')),
    writer.node({ name: 'Bow' }, bowRig),
  );
  writeStaticMeshes(
    writer,
    reference,
    pick((name) => name.startsWith('RightHand')),
    bowRig,
  );

  const joints = writeJoints(writer, skeleton, root);
  const { handNode } = writeLeftHand(writer, reference, { hand, nails, skeleton, left, joints }, root);
  const tracks = writeStrings(writer, placements, material, root);

  writer.json.cameras = [];
  for (const [name, { rotation, perspective, translations }] of Object.entries(cameras)) {
    const camera = writer.json.cameras.push({ type: 'perspective', perspective }) - 1;
    const node = writer.node({ name, camera, translation: translations[0], rotation }, root);
    const moves = translations.some((at) => at.some((value, axis) => Math.abs(value - translations[0][axis]) > 1e-6));
    if (moves) tracks.push({ node, path: 'translation', values: translations });
  }

  const perPose = (pick_) => placements.map((placement, pose) => pick_(placement, skeleton.poses[pose]));
  tracks.push({
    node: bowRig,
    path: 'translation',
    values: perPose(({ string }) => translationOf(placementsOfBow[string])),
  });
  tracks.push({
    node: bowRig,
    path: 'rotation',
    values: perPose(({ string }) => quaternionOf(placementsOfBow[string])),
  });
  const rotationsOf = (poses, bone) => poses.map(({ locals }) => quaternionOf(locals[bone]));
  const bones = BONES.map((_, bone) => bone).slice(1);
  const movingBones = bones.filter((bone) => {
    const [first, ...rest] = rotationsOf(skeleton.poses, bone);
    return rest.some((q) => q.some((value, i) => Math.abs(value - first[i]) > 1e-9));
  });
  /** 손 전체의 자리와 움직이는 관절 모두 */
  const handTracks = (poses) => [
    { node: joints[0], path: 'translation', values: poses.map(({ root: at }) => translationOf(at)) },
    { node: joints[0], path: 'rotation', values: poses.map(({ root: at }) => quaternionOf(at)) },
    ...movingBones.map((bone) => ({ node: joints[bone], path: 'rotation', values: rotationsOf(poses, bone) })),
  ];
  tracks.push(...handTracks(skeleton.poses));
  tracks.push({
    node: handNode,
    path: 'weights',
    values: placements.map((_, pose) => hand.shapes.map(({ strength }) => strength[pose])),
  });
  writeClip(writer, CLIP_NAME, tracks);
  const fingerBones = bones.filter((bone) => /-finger-phalanx-/.test(BONES[bone].name));
  writeClip(
    writer,
    LIFTED_CLIP_NAME,
    fingerBones.map((bone) => ({ node: joints[bone], path: 'rotation', values: rotationsOf(moving.lifted, bone) })),
  );
  writeClip(writer, FRAMES_CLIP_NAME, handTracks(moving.frames));

  return { bytes: await writer.finish(), source: left.LeftHand };
}
