/**
 * 에셋 패키지의 GLB 84개(운지마다 장면을 통째로 구운 것)를 읽어, 자세와 무관한 것과 자세마다 다른 것으로 나눈다.
 *
 *  - 첼로: 84개가 모두 같다. 파일마다 조금씩 다른 압축 눈금(약 0.09mm)을 평균 내어 원래 모양에 가깝게 만든다.
 *  - 오른손·활: 손에 활이 붙은 한 덩어리가 현마다 다른 자리에 놓일 뿐이다. 활 좌표로 되돌려 평균 낸다.
 *  - 왼손·손톱: 자세마다 다르다. 84벌을 그대로 모은다(스킨은 fitSkin.mjs가 되찾는다).
 */
import { bowPlacement, placementToGltf } from './celloGeometry.mjs';
import { invertRigid } from './affine.mjs';
import { openGlb } from './glb.mjs';

const isString = (name) => name.startsWith('String');
const isBowOrRightHand = (name) => name.startsWith('Bow_') || name.startsWith('RightHand');
const isLeftHand = (name) => name.startsWith('LeftHand');

/** 이름 붙은 메시 노드들: gltfpack은 이름 노드 아래에 양자화 배율이 든 메시 노드를 하나 둔다. */
function namedMeshes({ json }) {
  return json.nodes
    .filter((node) => node.name && node.children?.length === 1 && json.nodes[node.children[0]].mesh !== undefined)
    .map((node) => {
      const child = json.nodes[node.children[0]];
      return { name: node.name, child, primitive: json.meshes[child.mesh].primitives[0] };
    });
}

/** 메시 하나를 월드 좌표(m)의 위치와 단위 법선으로 푼다. */
function decode(glb, { child, primitive }) {
  const position = glb.readAccessor(primitive.attributes.POSITION);
  const normal = glb.readAccessor(primitive.attributes.NORMAL);
  const [scale, offset] = [child.scale ?? [1, 1, 1], child.translation ?? [0, 0, 0]];
  const positions = Float64Array.from(position.array, (value, i) => value * scale[i % 3] + offset[i % 3]);
  const normals = Float64Array.from(normal.array);
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    for (let axis = 0; axis < 3; axis += 1) normals[i + axis] /= length;
  }
  return { positions, normals };
}

function moveInto(matrix, { positions, normals }) {
  const out = { positions: new Float64Array(positions.length), normals: new Float64Array(normals.length) };
  for (let i = 0; i < positions.length; i += 3)
    for (let row = 0; row < 3; row += 1) {
      const [a, b, c, t] = matrix.slice(row * 4, row * 4 + 4);
      out.positions[i + row] = a * positions[i] + b * positions[i + 1] + c * positions[i + 2] + t;
      out.normals[i + row] = a * normals[i] + b * normals[i + 1] + c * normals[i + 2];
    }
  return out;
}

/** 여러 파일의 같은 메시를 더해 평균 낸다. 압축 눈금(0.1mm)보다 크게 다르면 같은 모양이 아니므로 멈춘다. */
class Average {
  add(name, { positions, normals }) {
    if (!this.positions) {
      this.first = positions;
      this.positions = new Float64Array(positions.length);
      this.normals = new Float64Array(normals.length);
      this.count = 0;
    }
    if (positions.length !== this.positions.length) throw new Error(`${name}: 파일마다 정점 수가 다릅니다`);
    for (let i = 0; i < positions.length; i += 1) {
      if (Math.abs(positions[i] - this.first[i]) > 0.25e-3) throw new Error(`${name}: 파일마다 모양이 다릅니다`);
      this.positions[i] += positions[i];
      this.normals[i] += normals[i];
    }
    this.count += 1;
  }

  result() {
    const normals = Float32Array.from(this.normals);
    for (let i = 0; i < normals.length; i += 3) {
      const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
      for (let axis = 0; axis < 3; axis += 1) normals[i + axis] /= length;
    }
    return { positions: this.positions.map((value) => value / this.count), normals };
  }
}

/**
 * @returns {{
 *   reference, cello, bow, left: { LeftHand, LeftHand_Nails }, cameras
 * }} reference는 재질·텍스처·UV를 가져올 첫 파일, cello·bow는 { 이름: { positions(m), normals, primitive } },
 *   left는 84벌을 이어 붙인 위치·법선(m), cameras는 자세마다의 카메라 자리다.
 */
export async function readPackage(files, placements) {
  const averages = new Map();
  const left = {};
  const cameras = {};
  let reference;
  for (const [pose, { id, string }] of placements.entries()) {
    const glb = await openGlb(files[pose]);
    reference ??= glb;
    const toBow = invertRigid(placementToGltf(bowPlacement(string)));
    for (const mesh of namedMeshes(glb)) {
      const { name, primitive } = mesh;
      if (isString(name)) continue; // 현은 치수로 새로 만든다
      const shape = decode(glb, mesh);
      if (isLeftHand(name)) {
        left[name] ??= {
          positions: new Float32Array(shape.positions.length * placements.length),
          normals: new Float32Array(shape.normals.length * placements.length),
          primitive,
        };
        left[name].positions.set(shape.positions, pose * shape.positions.length);
        left[name].normals.set(shape.normals, pose * shape.normals.length);
        continue;
      }
      if (!averages.has(name)) averages.set(name, { average: new Average(), primitive });
      averages.get(name).average.add(name, isBowOrRightHand(name) ? moveInto(toBow, shape) : shape);
    }
    for (const node of glb.json.nodes.filter((candidate) => candidate.camera !== undefined)) {
      cameras[node.name] ??= {
        rotation: node.rotation,
        perspective: glb.json.cameras[node.camera].perspective,
        translations: [],
      };
      if (node.rotation.some((value, i) => Math.abs(value - cameras[node.name].rotation[i]) > 1e-6))
        throw new Error(`${id}: ${node.name}의 방향이 다른 파일과 다릅니다`);
      cameras[node.name].translations.push(node.translation);
    }
  }
  const collect = (pick) =>
    Object.fromEntries(
      [...averages]
        .filter(([name]) => pick(name))
        .map(([name, { average, primitive }]) => [name, { ...average.result(), primitive }]),
    );
  return {
    reference,
    cello: collect((name) => !isBowOrRightHand(name)),
    bow: collect(isBowOrRightHand),
    left,
    cameras,
  };
}
