/**
 * 자세마다 통째로 구워진 메시들에서 스킨(뼈 가중치 + 기준 모양 + 보정 모양)을 되찾는다.
 *
 *  1) 뼈가 자세마다 어디에 있는지는 원본 자세 풀이로 이미 안다(handSkeleton.mjs).
 *  2) 정점마다 뼈 4개 이하의 가중치와 기준 모양을 번갈아 최소제곱으로 맞춘다.
 *  3) 뼈만으로 나오지 않는 살(마디 접힘, 현과 지판에 눌린 손끝)은 보정 모양 몇 개를 자세마다 다른 세기로 섞어 만든다.
 *
 * 길이 단위는 mm. `targets`는 자세 × 정점 × 3, `transforms[자세][뼈]`는 기준 자세 → 그 자세의 3×4 배치다.
 */
const MAX_INFLUENCES = 4;
const CANDIDATES = 8;

/** 후보 n개 가운데 1~4개를 고르는 모든 조합. */
function subsets(n) {
  const list = [];
  const grow = (start, picked) => {
    if (picked.length > 0) list.push(picked);
    if (picked.length === MAX_INFLUENCES) return;
    for (let next = start; next < n; next += 1) grow(next + 1, [...picked, next]);
  };
  grow(0, []);
  return list;
}
const SUBSETS = subsets(CANDIDATES);

// 정점 1만 개 × 조합 162개를 풀기 때문에 계산용 배열을 미리 잡아 두고 돌려쓴다.
const factor = new Float64Array(MAX_INFLUENCES * MAX_INFLUENCES);
const ones = new Float64Array(MAX_INFLUENCES);
const pull = new Float64Array(MAX_INFLUENCES);
const trial = new Float64Array(MAX_INFLUENCES);

/**
 * wᵀHw + qᵀw 를 가장 작게 하는 가중치. 조건: 합 1, 음수 없음, 0이 아닌 것은 4개 이하.
 * 후보(order)가 8개뿐이라 162가지 조합을 모두 풀어 보고 가장 좋은 것을 고른다.
 * 조합마다의 답은 w = H⁻¹(ν·1 - q/2) 이고, ν는 합이 1이 되도록 정한다(촐레스키로 푼다).
 */
function bestWeights(h, q, order, size) {
  let bestCost = Infinity;
  let bestSubset = SUBSETS[0];
  const bestWeight = new Float64Array(MAX_INFLUENCES);
  next: for (const subset of SUBSETS) {
    const n = subset.length;
    for (let i = 0; i < n; i += 1) {
      const row = order[subset[i]] * size;
      ones[i] = 1;
      pull[i] = q[order[subset[i]]] / 2;
      for (let j = 0; j <= i; j += 1) {
        let sum = h[row + order[subset[j]]];
        for (let k = 0; k < j; k += 1) sum -= factor[i * n + k] * factor[j * n + k];
        if (i === j) {
          if (sum <= 1e-12) continue next;
          factor[i * n + i] = Math.sqrt(sum);
        } else factor[i * n + j] = sum / factor[j * n + j];
      }
      for (let k = 0; k < i; k += 1) {
        ones[i] -= factor[i * n + k] * ones[k];
        pull[i] -= factor[i * n + k] * pull[k];
      }
      ones[i] /= factor[i * n + i];
      pull[i] /= factor[i * n + i];
    }
    let sumOnes = 0;
    let sumPull = 0;
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let k = i + 1; k < n; k += 1) {
        ones[i] -= factor[k * n + i] * ones[k];
        pull[i] -= factor[k * n + i] * pull[k];
      }
      ones[i] /= factor[i * n + i];
      pull[i] /= factor[i * n + i];
      sumOnes += ones[i];
      sumPull += pull[i];
    }
    const nu = (1 + sumPull) / sumOnes;
    for (let i = 0; i < n; i += 1) {
      trial[i] = nu * ones[i] - pull[i];
      if (trial[i] < 0) continue next;
    }
    let cost = 0;
    for (let i = 0; i < n; i += 1) {
      const row = order[subset[i]] * size;
      cost += q[order[subset[i]]] * trial[i];
      for (let j = 0; j < n; j += 1) cost += trial[i] * trial[j] * h[row + order[subset[j]]];
    }
    if (cost < bestCost) {
      bestCost = cost;
      bestSubset = subset;
      bestWeight.set(trial);
    }
  }
  return { bones: bestSubset.map((index) => order[index]), weights: bestWeight.slice(0, bestSubset.length) };
}

function invert3(a) {
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = a;
  const c0 = m4 * m8 - m5 * m7;
  const c1 = m5 * m6 - m3 * m8;
  const c2 = m3 * m7 - m4 * m6;
  const d = 1 / (m0 * c0 + m1 * c1 + m2 * c2);
  return [
    ...[c0 * d, (m2 * m7 - m1 * m8) * d, (m1 * m5 - m2 * m4) * d],
    ...[c1 * d, (m0 * m8 - m2 * m6) * d, (m2 * m3 - m0 * m5) * d],
    ...[c2 * d, (m1 * m6 - m0 * m7) * d, (m0 * m4 - m1 * m3) * d],
  ];
}

/** 대칭 행렬의 고윳값·고유벡터(야코비 회전). 고윳값이 큰 순서로 돌려준다. */
export function symmetricEigen(matrix, n) {
  const a = Float64Array.from(matrix);
  const v = new Float64Array(n * n);
  for (let i = 0; i < n; i += 1) v[i * n + i] = 1;
  for (let sweep = 0; sweep < 60; sweep += 1) {
    let off = 0;
    for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) off += a[i * n + j] ** 2;
    if (off < 1e-18 * n) break;
    for (let p = 0; p < n; p += 1)
      for (let q = p + 1; q < n; q += 1) {
        const apq = a[p * n + q];
        if (Math.abs(apq) < 1e-300) continue;
        const theta = (a[q * n + q] - a[p * n + p]) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.hypot(theta, 1));
        const c = 1 / Math.hypot(t, 1);
        const s = t * c;
        for (let k = 0; k < n; k += 1) {
          const [akp, akq] = [a[k * n + p], a[k * n + q]];
          a[k * n + p] = c * akp - s * akq;
          a[k * n + q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k += 1) {
          const [apk, aqk] = [a[p * n + k], a[q * n + k]];
          a[p * n + k] = c * apk - s * aqk;
          a[q * n + k] = s * apk + c * aqk;
          const [vkp, vkq] = [v[k * n + p], v[k * n + q]];
          v[k * n + p] = c * vkp - s * vkq;
          v[k * n + q] = s * vkp + c * vkq;
        }
      }
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[j * n + j] - a[i * n + i]);
  return {
    values: order.map((i) => a[i * n + i]),
    vectors: order.map((i) => Float64Array.from({ length: n }, (_, k) => v[k * n + i])),
  };
}

/** 정점 하나의 섞인 배치: { a: 3×3, t: 이동 } */
function blend(transforms, bones, weights) {
  const a = new Float64Array(9);
  const t = new Float64Array(3);
  for (let i = 0; i < bones.length; i += 1) {
    const m = transforms[bones[i]];
    const w = weights[i];
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) a[row * 3 + col] += w * m[row * 4 + col];
      t[row] += w * m[row * 4 + 3];
    }
  }
  return { a, t };
}

/**
 * @param targets Float32Array 자세 × 정점 × 3
 * @param transforms transforms[자세][뼈] — 기준 자세에서 그 자세로 가는 배치
 * @param distanceToBone (점, 뼈) → 기준 자세에서 뼈까지의 거리. 똑같이 움직이는 뼈가 여럿일 때 가까운 뼈를 고르는 데 쓴다.
 */
export function fitWeights({ targets, transforms, distanceToBone, iterations = 6 }) {
  const poseCount = transforms.length;
  const boneCount = transforms[0].length;
  const vertexCount = targets.length / poseCount / 3;
  const rest = new Float64Array(vertexCount * 3);
  const influences = new Array(vertexCount);
  const nearness = 1e-3; // 거리(mm²)의 영향. 자세 오차에 비해 아주 작게 둔다.
  const ridge = 1e-3 * poseCount;

  // 처음에는 "그 뼈에 딱 붙어 있다"고 볼 때 가장 덜 흔들리는 뼈 하나에 붙인다.
  for (let v = 0; v < vertexCount; v += 1) {
    let best = { spread: Infinity };
    for (let b = 0; b < boneCount; b += 1) {
      const mean = [0, 0, 0];
      let square = 0;
      for (let k = 0; k < poseCount; k += 1) {
        const m = transforms[k][b];
        const at = (k * vertexCount + v) * 3;
        const [x, y, z] = [targets[at] - m[3], targets[at + 1] - m[7], targets[at + 2] - m[11]];
        const local = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
        for (let axis = 0; axis < 3; axis += 1) {
          mean[axis] += local[axis] / poseCount;
          square += local[axis] ** 2 / poseCount;
        }
      }
      const spread = square - mean[0] ** 2 - mean[1] ** 2 - mean[2] ** 2;
      if (spread < best.spread) best = { spread, mean };
    }
    rest.set(best.mean, v * 3);
  }

  const h = new Float64Array(boneCount * boneCount);
  const q = new Float64Array(boneCount);
  const gap = new Float64Array(boneCount * 3);
  for (let round = 0; round < iterations; round += 1) {
    for (let v = 0; v < vertexCount; v += 1) {
      const point = rest.subarray(v * 3, v * 3 + 3);
      h.fill(0);
      for (let k = 0; k < poseCount; k += 1) {
        const at = (k * vertexCount + v) * 3;
        for (let b = 0; b < boneCount; b += 1) {
          const m = transforms[k][b];
          for (let row = 0; row < 3; row += 1)
            gap[b * 3 + row] =
              m[row * 4] * point[0] +
              m[row * 4 + 1] * point[1] +
              m[row * 4 + 2] * point[2] +
              m[row * 4 + 3] -
              targets[at + row];
        }
        for (let i = 0; i < boneCount; i += 1)
          for (let j = i; j < boneCount; j += 1)
            h[i * boneCount + j] +=
              gap[i * 3] * gap[j * 3] + gap[i * 3 + 1] * gap[j * 3 + 1] + gap[i * 3 + 2] * gap[j * 3 + 2];
      }
      for (let i = 0; i < boneCount; i += 1) {
        for (let j = 0; j < i; j += 1) h[i * boneCount + j] = h[j * boneCount + i];
        h[i * boneCount + i] += ridge;
        q[i] = nearness * poseCount * distanceToBone(point, i) ** 2;
      }
      const order = Array.from({ length: boneCount }, (_, b) => b)
        .sort((i, j) => h[i * boneCount + i] + q[i] - (h[j * boneCount + j] + q[j]))
        .slice(0, CANDIDATES);
      influences[v] = bestWeights(h, q, order, boneCount);
    }
    solveRest({ targets, transforms, influences, rest });
  }
  return { rest, influences };
}

/**
 * 살이 접혀 맞닿는 자리(손가락 뿌리 안쪽)를 잇는다. 원본 자세에서는 늘 접혀 있어, 정점마다 따로 맞추면 이웃한 두 정점이
 * 서로 다른 뼈에 붙는다. 그대로 두면 원본보다 손가락을 더 들었을 때 그 사이의 면이 톱니처럼 찢어져 보인다.
 * 가중치가 갑자기 바뀌는 모서리의 둘레만 이웃과 섞어 고르게 하고, 기준 모양을 다시 구한다.
 * 그 자리는 원본의 법선도 제멋대로라서 기준 모양의 면에서 새로 구한다.
 * @param triangles 면의 정점 번호
 * @returns {{ rest, influences, folds: { share, normals } }} share는 정점마다 손을 댄 정도(0~1)
 */
export function sewFolds({ targets, transforms, rest, influences, triangles }) {
  const vertexCount = influences.length;
  const boneCount = transforms[0].length;
  const JUMP = 0.3; // 이웃과 가중치가 이만큼 넘게 다르면 끊긴 자리로 본다
  const RINGS = 3; // 끊긴 자리에서 이만큼 떨어진 정점까지 섞는다
  const ROUNDS = 24;

  // UV 경계에서 둘로 나뉜 정점은 같은 점으로 본다(따로 움직이면 틈이 벌어진다).
  const sameAs = new Map();
  const point = Int32Array.from({ length: vertexCount }, (_, v) => {
    const key = Array.from(targets.subarray(v * 3, v * 3 + 3), (value) => value.toFixed(3)).join();
    if (!sameAs.has(key)) sameAs.set(key, v);
    return sameAs.get(key);
  });
  const neighbours = Array.from({ length: vertexCount }, () => new Set());
  for (let i = 0; i < triangles.length; i += 1) {
    const [from, to] = [i, i % 3 === 2 ? i - 2 : i + 1].map((corner) => point[triangles[corner]]);
    if (from === to) continue;
    neighbours[from].add(to);
    neighbours[to].add(from);
  }

  let dense = influences.map(({ bones, weights }) => {
    const row = new Float64Array(boneCount);
    bones.forEach((bone, i) => (row[bone] = weights[i]));
    return row;
  });
  const jump = (a, b) => dense[a].reduce((sum, value, bone) => sum + Math.abs(value - dense[b][bone]), 0) / 2;
  const share = new Float64Array(vertexCount);
  let edge = new Set(
    Array.from(neighbours.keys()).filter((v) => [...neighbours[v]].some((other) => jump(v, other) > JUMP)),
  );
  const reached = new Set(edge);
  for (let ring = 0; ring <= RINGS; ring += 1) {
    for (const v of edge) share[v] = 1 - ring / (RINGS + 1);
    edge = new Set([...edge].flatMap((v) => [...neighbours[v]]).filter((v) => !reached.has(v)));
    for (const v of edge) reached.add(v);
  }
  for (let round = 0; round < ROUNDS; round += 1)
    dense = dense.map((row, v) => {
      if (share[v] === 0) return row;
      const mean = new Float64Array(boneCount);
      for (const other of neighbours[v])
        dense[other].forEach((value, bone) => (mean[bone] += value / neighbours[v].size));
      return row.map((value, bone) => value + 0.5 * share[v] * (mean[bone] - value));
    });

  const sewn = influences.map((influence, v) => {
    if (share[point[v]] === 0) return influence;
    const row = dense[point[v]];
    const bones = Array.from(row.keys())
      .sort((a, b) => row[b] - row[a])
      .slice(0, MAX_INFLUENCES)
      .filter((bone) => row[bone] > 1e-3);
    const total = bones.reduce((sum, bone) => sum + row[bone], 0);
    return { bones, weights: Float64Array.from(bones, (bone) => row[bone] / total) };
  });
  const shape = Float64Array.from(rest);
  solveRest({ targets, transforms, influences: sewn, rest: shape });

  const sums = new Float64Array(vertexCount * 3);
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.subarray(i, i + 3);
    const [u, w] = [b, c].map((v) => [0, 1, 2].map((axis) => shape[v * 3 + axis] - shape[a * 3 + axis]));
    const face = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const v of [a, b, c]) for (let axis = 0; axis < 3; axis += 1) sums[point[v] * 3 + axis] += face[axis];
  }
  const normals = new Float64Array(vertexCount * 3);
  for (let v = 0; v < vertexCount; v += 1) {
    const sum = sums.subarray(point[v] * 3, point[v] * 3 + 3);
    const length = Math.hypot(...sum) || 1;
    for (let axis = 0; axis < 3; axis += 1) normals[v * 3 + axis] = sum[axis] / length;
  }
  return { rest: shape, influences: sewn, folds: { share: Float64Array.from(point, (v) => share[v]), normals } };
}

/** 가중치를 고정하고 기준 모양을 최소제곱으로 다시 구한다. */
function solveRest({ targets, transforms, influences, rest }) {
  const vertexCount = influences.length;
  for (let v = 0; v < vertexCount; v += 1) {
    const { bones, weights } = influences[v];
    const ata = new Float64Array(9);
    const atb = [0, 0, 0];
    for (let k = 0; k < transforms.length; k += 1) {
      const { a, t } = blend(transforms[k], bones, weights);
      const at = (k * vertexCount + v) * 3;
      const b = [targets[at] - t[0], targets[at + 1] - t[1], targets[at + 2] - t[2]];
      for (let i = 0; i < 3; i += 1) {
        atb[i] += a[i] * b[0] + a[3 + i] * b[1] + a[6 + i] * b[2];
        for (let j = 0; j < 3; j += 1) ata[i * 3 + j] += a[i] * a[j] + a[3 + i] * a[3 + j] + a[6 + i] * a[6 + j];
      }
    }
    const inverse = invert3(ata);
    for (let i = 0; i < 3; i += 1)
      rest[v * 3 + i] = inverse[i * 3] * atb[0] + inverse[i * 3 + 1] * atb[1] + inverse[i * 3 + 2] * atb[2];
  }
}

/**
 * 뼈로 움직인 뒤에도 남는 차이를 보정 모양 `count`개로 줄인다(기준 자세로 되돌린 뒤 주성분 분석).
 * 법선도 같은 세기로 함께 보정한다. 세기는 자세마다 다르고, 모양마다 최대 절댓값이 1이 되게 맞춘다.
 */
export function fitCorrectives({ targets, normals, transforms, rest, influences, folds, count }) {
  const poseCount = transforms.length;
  const vertexCount = influences.length;
  const residual = new Float32Array(poseCount * vertexCount * 3);
  const localNormals = new Float32Array(poseCount * vertexCount * 3);
  const restNormals = new Float64Array(vertexCount * 3);

  for (let v = 0; v < vertexCount; v += 1) {
    const { bones, weights } = influences[v];
    for (let k = 0; k < poseCount; k += 1) {
      const { a, t } = blend(transforms[k], bones, weights);
      const inverse = invert3(a);
      const at = (k * vertexCount + v) * 3;
      const gap = [targets[at] - t[0], targets[at + 1] - t[1], targets[at + 2] - t[2]];
      const n = [0, 0, 0];
      for (let i = 0; i < 3; i += 1) {
        residual[at + i] =
          inverse[i * 3] * gap[0] + inverse[i * 3 + 1] * gap[1] + inverse[i * 3 + 2] * gap[2] - rest[v * 3 + i];
        n[i] =
          inverse[i * 3] * normals[at] + inverse[i * 3 + 1] * normals[at + 1] + inverse[i * 3 + 2] * normals[at + 2];
      }
      const length = Math.hypot(...n) || 1;
      const sewn = Math.min(1, folds.share[v] * 2);
      const mixed = n.map((value, i) => (1 - sewn) * (value / length) + sewn * folds.normals[v * 3 + i]);
      const mixedLength = Math.hypot(...mixed) || 1;
      for (let i = 0; i < 3; i += 1) {
        localNormals[at + i] = mixed[i] / mixedLength;
        restNormals[v * 3 + i] += mixed[i] / mixedLength;
      }
    }
    const length = Math.hypot(restNormals[v * 3], restNormals[v * 3 + 1], restNormals[v * 3 + 2]) || 1;
    for (let i = 0; i < 3; i += 1) restNormals[v * 3 + i] /= length;
  }

  // 자세끼리의 내적 행렬(84×84)에서 주성분을 구한다.
  const gram = new Float64Array(poseCount * poseCount);
  for (let i = 0; i < poseCount; i += 1)
    for (let j = i; j < poseCount; j += 1) {
      let sum = 0;
      const [a, b] = [i * vertexCount * 3, j * vertexCount * 3];
      for (let offset = 0; offset < vertexCount * 3; offset += 1) sum += residual[a + offset] * residual[b + offset];
      gram[i * poseCount + j] = sum;
      gram[j * poseCount + i] = sum;
    }
  const { vectors } = symmetricEigen(gram, poseCount);

  const shapes = [];
  for (let index = 0; index < count; index += 1) {
    const strength = vectors[index];
    let peak = 0;
    for (const value of strength) if (Math.abs(value) > Math.abs(peak)) peak = value;
    const offsets = new Float32Array(vertexCount * 3);
    const normalOffsets = new Float32Array(vertexCount * 3);
    for (let k = 0; k < poseCount; k += 1) {
      const from = k * vertexCount * 3;
      for (let i = 0; i < offsets.length; i += 1) {
        offsets[i] += strength[k] * residual[from + i] * peak;
        normalOffsets[i] += strength[k] * (localNormals[from + i] - restNormals[i]) * peak;
      }
    }
    shapes.push({ offsets, normalOffsets, strength: strength.map((value) => value / peak) });
  }
  return { restNormals: Float32Array.from(restNormals), shapes };
}
