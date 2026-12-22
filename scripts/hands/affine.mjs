/**
 * 강체·아핀 변환을 다루는 작은 도구. 행렬은 3×4를 행 우선으로 편 숫자 12개다.
 *   [ m0 m1 m2  | m3  ]
 *   [ m4 m5 m6  | m7  ]
 *   [ m8 m9 m10 | m11 ]
 */
export const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/** 3×3 회전(행 우선 9개)과 이동으로 만든다. */
export const compose = (r, t = [0, 0, 0]) => [r[0], r[1], r[2], t[0], r[3], r[4], r[5], t[1], r[6], r[7], r[8], t[2]];

export function multiply(a, b) {
  const out = new Array(12);
  for (let row = 0; row < 3; row += 1) {
    const [x, y, z] = [a[row * 4], a[row * 4 + 1], a[row * 4 + 2]];
    for (let col = 0; col < 4; col += 1) out[row * 4 + col] = x * b[col] + y * b[4 + col] + z * b[8 + col];
    out[row * 4 + 3] += a[row * 4 + 3];
  }
  return out;
}

/** 회전 + 이동(크기 변화 없음)의 역변환. */
export function invertRigid(m) {
  const [x, y, z] = [m[3], m[7], m[11]];
  return [
    ...[m[0], m[4], m[8], -(m[0] * x + m[4] * y + m[8] * z)],
    ...[m[1], m[5], m[9], -(m[1] * x + m[5] * y + m[9] * z)],
    ...[m[2], m[6], m[10], -(m[2] * x + m[6] * y + m[10] * z)],
  ];
}

export const transformPoint = (m, [x, y, z]) => [
  m[0] * x + m[1] * y + m[2] * z + m[3],
  m[4] * x + m[5] * y + m[6] * z + m[7],
  m[8] * x + m[9] * y + m[10] * z + m[11],
];

/** 이동 성분에만 배율을 곱한다(mm → m 같은 단위 바꾸기). */
export function scaleTranslation(m, factor) {
  const out = [...m];
  for (const index of [3, 7, 11]) out[index] *= factor;
  return out;
}

export const translationOf = (m) => [m[3], m[7], m[11]];

/** 회전 부분을 쿼터니언 [x, y, z, w]로. w ≥ 0으로 맞춘다. */
export function quaternionOf(m) {
  const [m00, m01, m02, , m10, m11, m12, , m20, m21, m22] = m;
  const trace = m00 + m11 + m22;
  let q;
  if (trace > 0) {
    const s = 2 * Math.sqrt(trace + 1);
    q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4];
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    q = [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    q = [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s];
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    q = [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
  }
  const length = Math.hypot(...q) * (q[3] < 0 ? -1 : 1);
  return q.map((value) => value / length);
}

/** glTF 노드의 TRS → 행렬. */
export function fromTRS([tx, ty, tz] = [0, 0, 0], [x, y, z, w] = [0, 0, 0, 1], [sx, sy, sz] = [1, 1, 1]) {
  const length = Math.hypot(x, y, z, w);
  [x, y, z, w] = [x / length, y / length, z / length, w / length];
  return [
    ...[(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y - z * w) * sy, 2 * (x * z + y * w) * sz, tx],
    ...[2 * (x * y + z * w) * sx, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z - x * w) * sz, ty],
    ...[2 * (x * z - y * w) * sx, 2 * (y * z + x * w) * sy, (1 - 2 * (x * x + y * y)) * sz, tz],
  ];
}

export const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const addScaled = (a, b, factor) => [a[0] + b[0] * factor, a[1] + b[1] * factor, a[2] + b[2] * factor];
export function normalize(v) {
  const length = Math.hypot(...v);
  return v.map((value) => value / length);
}
