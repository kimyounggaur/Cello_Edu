/** 완성된 손 모양 모델을 열어 자세를 적용해 보는 도구: 자세마다의 노드 배치와 왼손 피부 정점의 자리. */
import { multiply, transformPoint } from './affine.mjs';
import { openGlb, worldMatrices } from './glb.mjs';

export async function openHandModel(path) {
  const glb = await openGlb(path);
  const { json, readAccessor, nodeIndex } = glb;
  const root = json.nodes[json.scenes[0].nodes[0]];
  const clip = json.animations?.find(({ name }) => name === root.extras?.clip);
  if (!clip) throw new Error('자세 시간표(애니메이션)가 없습니다');

  const tracks = clip.channels.map(({ sampler, target }) => {
    const { input, output } = clip.samplers[sampler];
    const { array, scale } = readAccessor(output);
    const keyCount = json.accessors[input].count;
    return { ...target, keyCount, size: array.length / keyCount, array, scale };
  });

  const handNode = nodeIndex('LeftHand');
  const { mesh, skin: skinIndex } = json.nodes[handNode];
  const [primitive] = json.meshes[mesh].primitives;
  const skin = json.skins[skinIndex];
  const position = readAccessor(primitive.attributes.POSITION).array;
  const joints = readAccessor(primitive.attributes.JOINTS_0).array;
  const weights = readAccessor(primitive.attributes.WEIGHTS_0);
  const shapes = primitive.targets.map((target) => readAccessor(target.POSITION).array);
  const inverseBind = readAccessor(skin.inverseBindMatrices).array;
  const bind = skin.joints.map((_, joint) => {
    const m = inverseBind.subarray(joint * 16, joint * 16 + 16); // glTF 행렬은 열 우선이다
    return [m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]];
  });

  return {
    byteLength: glb.byteLength,
    poses: root.extras.poses,
    keyCounts: new Set(tracks.map(({ keyCount }) => keyCount)),
    vertexCount: position.length / 3,

    /** 그 관절의 몫이 절반을 넘는 왼손 피부 정점들 */
    verticesOf(jointName) {
      const joint = skin.joints.indexOf(nodeIndex(jointName));
      const picked = [];
      for (let v = 0; v < position.length / 3; v += 1) {
        let share = 0;
        for (let i = v * 4; i < v * 4 + 4; i += 1) if (joints[i] === joint) share += weights.array[i] * weights.scale;
        if (share > 0.5) picked.push(v);
      }
      return picked;
    },

    /** 자세 하나: `matrix(노드 이름)`은 월드 배치(m), `skinPoint(정점)`은 왼손 피부 정점의 월드 자리(m) */
    pose(number) {
      const nodes = new Map();
      for (const { node, path: key, size, array, scale } of tracks) {
        const values = Array.from(array.subarray(number * size, (number + 1) * size), (value) => value * scale);
        nodes.set(node, { ...nodes.get(node), [key]: values });
      }
      const world = worldMatrices(glb, (index) => nodes.get(index));
      const matrices = skin.joints.map((joint, index) => multiply(world.get(joint), bind[index]));
      const strengths = nodes.get(handNode).weights;
      return {
        matrix: (name) => world.get(nodeIndex(name)),
        skinPoint(v) {
          const point = [0, 1, 2].map((axis) => {
            let value = position[v * 3 + axis];
            for (let i = 0; i < shapes.length; i += 1) value += shapes[i][v * 3 + axis] * strengths[i];
            return value;
          });
          const out = [0, 0, 0];
          for (let i = v * 4; i < v * 4 + 4; i += 1) {
            if (weights.array[i] === 0) continue;
            const moved = transformPoint(matrices[joints[i]], point);
            for (let axis = 0; axis < 3; axis += 1) out[axis] += weights.array[i] * weights.scale * moved[axis];
          }
          return out;
        },
      };
    },
  };
}

/** 원본(운지마다 구운 왼손 84벌, m)과 얼마나 다른지 잰다. 단위 mm. */
export function compareWithSource(model, { positions }) {
  const gaps = new Float32Array(model.poses.length * model.vertexCount);
  let square = 0;
  model.poses.forEach((_, number) => {
    const pose = model.pose(number);
    for (let v = 0; v < model.vertexCount; v += 1) {
      const at = (number * model.vertexCount + v) * 3;
      const [x, y, z] = pose.skinPoint(v);
      const gap = 1000 * Math.hypot(x - positions[at], y - positions[at + 1], z - positions[at + 2]);
      gaps[number * model.vertexCount + v] = gap;
      square += gap * gap;
    }
  });
  gaps.sort();
  return {
    rms: Math.sqrt(square / gaps.length),
    p99: gaps[Math.floor(gaps.length * 0.99)],
    max: gaps[gaps.length - 1],
  };
}
