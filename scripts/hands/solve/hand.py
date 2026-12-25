"""공용 손의 뼈대와 살을 셈한다. 앱의 handBones.ts와 같은 식이다.

손 좌표(m)는 손목이 원점이고 -Z가 손끝 쪽, +Y가 손등 쪽, +X가 새끼손가락 쪽인 오른손이다. 왼손은 X를 뒤집는다.
"""

import json
from pathlib import Path

import numpy as np
from numba import njit, prange

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / 'node_modules' / '.cache' / 'hands-solve'
DATA = ROOT / 'src' / 'data' / 'hands'

if not (WORK / 'shapes.json').exists():
    raise SystemExit('먼저 모양을 꺼내세요: node scripts/hands/solve/shapes.mjs')
_index = json.loads((WORK / 'shapes.json').read_text())
_bytes = (WORK / 'shapes.bin').read_bytes()


def shape(name):
    """shapes.mjs가 꺼내 둔 배열 하나"""
    info = _index['arrays'][name]
    is_float = info['type'] == 'float'
    values = np.frombuffer(_bytes, '<f4' if is_float else '<i4', info['length'], info['offset'])
    return values.reshape(info['shape']).astype(np.float64 if is_float else np.int64)


BONES = _index['bones']
BONE = {name: i for i, name in enumerate(BONES)}
PARENTS = np.array(_index['parents'])
WRIST, FOREARM = BONE['wrist'], BONE['forearm']
FINGERS = ['index', 'middle', 'ring', 'pinky']
METACARPAL, PROXIMAL, MIDDLE, DISTAL, TIP = (
    [BONE[f'{finger}-finger-{part}'] for finger in FINGERS]
    for part in ('metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip')
)
THUMB = [BONE[f'thumb-{part}'] for part in ('metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip')]
#: 엄지 지문면이 바라보는 쪽(끝마디 좌표)
THUMB_PAD = np.array([0.056, -0.996, -0.074])

POSITION, MORPH = shape('position'), shape('morph')
SKIN_INDEX, SKIN_WEIGHT = shape('skinIndex'), shape('skinWeight')
SKIN_WEIGHT = SKIN_WEIGHT / SKIN_WEIGHT.sum(1, keepdims=True)
#: 정점마다 가장 많이 매달린 뼈
OWNER = SKIN_INDEX[np.arange(len(SKIN_INDEX)), SKIN_WEIGHT.argmax(1)]

_bone_position = shape('bonePosition')
_bind = shape('bind').T
_inverse = np.array([matrix.T @ _bind for matrix in shape('boneInverse')])


def matrix_of(quaternion):
    x, y, z, w = quaternion / np.linalg.norm(quaternion)
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ]
    )


_bone_turn = np.array([matrix_of(turn) for turn in shape('boneTurn')])

#: 관절 각도 25개의 순서(handBones.ts의 JointAngles와 같다): 뼈와 축
LAYOUT = [
    (WRIST, 0),
    (WRIST, 1),
    (METACARPAL[2], 0),
    (METACARPAL[3], 0),
    *((THUMB[0], axis) for axis in range(3)),
    (THUMB[1], 0),
    (THUMB[2], 0),
    *(
        joint
        for finger in range(4)
        for joint in ((PROXIMAL[finger], 0), (PROXIMAL[finger], 1), (MIDDLE[finger], 0), (DISTAL[finger], 0))
    ),
]
_rows, _columns = np.array(LAYOUT).T


def turns_of(angles):
    """관절 각도 25개(도) → 뼈마다 x, y, z로 돌린 각도"""
    turns = np.zeros((len(BONES), 3))
    turns[_rows, _columns] = angles
    return turns


@njit(cache=True)
def rotation(vector):
    """회전 벡터(라디안) → 회전 행렬"""
    angle = np.sqrt((vector**2).sum())
    out = np.eye(3)
    if angle < 1e-9:
        return out
    x, y, z = vector / angle
    c, s = np.cos(angle), np.sin(angle)
    k = 1 - c
    out[0] = c + x * x * k, x * y * k - z * s, x * z * k + y * s
    out[1] = y * x * k + z * s, c + y * y * k, y * z * k - x * s
    out[2] = z * x * k - y * s, z * y * k + x * s, c + z * z * k
    return out


@njit(cache=True)
def _pose(turns, parents, positions, rests, wrist):
    out = np.zeros((len(parents), 4, 4))
    for i in range(len(parents)):
        out[i, 3, 3] = 1.0
        parent = parents[i]
        if i == wrist:
            out[i, :3, :3] = np.eye(3)
        elif parent >= 0:
            local = rests[i] @ rotation(turns[i] * (np.pi / 180))
            above = out[parent, :3, :3].copy()
            out[i, :3, :3] = above @ local
            out[i, :3, 3] = above @ positions[i] + out[parent, :3, 3]
    # 아래팔은 손목에서 거꾸로 잰다.
    local = rests[wrist] @ rotation(turns[wrist] * (np.pi / 180))
    forearm = parents[wrist]
    out[forearm, :3, :3] = local.T
    out[forearm, :3, 3] = -(local.T @ positions[wrist])
    return out


def pose(angles):
    """뼈마다 손 좌표에서의 배치(4×4)"""
    return _pose(turns_of(angles), PARENTS, _bone_position, _bone_turn, WRIST)


def _ramp(value, degrees, key):
    """handBones.ts의 rampShare"""
    last = len(degrees) - 1
    sign = np.sign(degrees[last])
    value, degrees = value * sign, [degree * sign for degree in degrees]
    if value <= 0:
        return 0.0
    if value >= degrees[last]:
        return min(value / degrees[last], 1.12) if key == last else 0.0
    upper = next(i for i, degree in enumerate(degrees) if value <= degree)
    share = (value - degrees[upper - 1]) / (degrees[upper] - degrees[upper - 1])
    return share if key == upper else 1 - share if key == upper - 1 else 0.0


_axis = {'x': 0, 'y': 1, 'z': 2}
_morph = {name: i for i, name in enumerate(_index['morphs'])}


def morph_weights(angles):
    """굽힘 보정 모양의 세기"""
    turns = turns_of(angles)
    at = lambda joint, axis: turns[BONE[joint], _axis[axis]]
    weights = np.zeros(len(MORPH))
    for driver in _index['drivers']:
        if driver['type'] == 'ramp':
            value = _ramp(at(driver['joint'], driver['axis']), driver['degrees'], driver['key'])
        elif driver['type'] == 'ramp-min':
            sign = np.sign(driver['degrees'][-1])
            least = min(at(joint, driver['axis']) * sign for joint in driver['joints'])
            value = _ramp(sign * max(0, least), driver['degrees'], driver['key'])
        else:
            value = np.prod(
                [np.clip(at(joint, axis) / full, 0, 1.2) for joint, axis, full in (driver['a'], driver['b'])]
            )
        weights[_morph[driver['shape']]] = value
    return weights


@njit(parallel=True, cache=True)
def _skin(points, index, weight, bones):
    out = np.empty((len(points), 3))
    for i in prange(len(points)):
        x, y, z = points[i]
        a = b = c = 0.0
        for k in range(4):
            w = weight[i, k]
            if w == 0:
                continue
            m = bones[index[i, k]]
            a += w * (m[0, 0] * x + m[0, 1] * y + m[0, 2] * z + m[0, 3])
            b += w * (m[1, 0] * x + m[1, 1] * y + m[1, 2] * z + m[1, 3])
            c += w * (m[2, 0] * x + m[2, 1] * y + m[2, 2] * z + m[2, 3])
        out[i] = a, b, c
    return out


def flesh(bones, vertices):
    """pose()로 구한 뼈에 매달린 살. 보정 모양은 빼고 셈한다(푸는 동안 수없이 부르므로)."""
    skinned = np.einsum('nij,njk->nik', bones, _inverse)
    return _skin(POSITION[vertices], SKIN_INDEX[vertices], SKIN_WEIGHT[vertices], skinned)


def whole_flesh(angles):
    """손 전체의 살. 보정 모양까지 넣은, 화면에 보이는 그대로의 겉면"""
    weights = morph_weights(angles)
    used = np.nonzero(weights)[0]
    points = POSITION + np.tensordot(weights[used], MORPH[used], 1)
    skinned = np.einsum('nij,njk->nik', pose(angles), _inverse)
    return _skin(points, SKIN_INDEX, SKIN_WEIGHT, skinned)


def weight_on(bone):
    """정점마다 그 뼈에 매달린 정도"""
    return (SKIN_WEIGHT * (SKIN_INDEX == bone)).sum(1)


def in_bone(vertices, bone):
    """뼈의 좌표에서 본 정점(편 손)"""
    matrix = _inverse[bone]
    return (matrix[:3, :3] @ POSITION[vertices].T).T + matrix[:3, 3]


def pulp_of(bone, below, tipward):
    """끝마디에만 매달린 살 가운데 지문 쪽"""
    vertices = np.nonzero(weight_on(bone) > 0.97)[0]
    places = in_bone(vertices, bone)
    return vertices[(places[:, 1] < below) & (places[:, 2] < tipward)]


_random = np.random.default_rng(3)
_rest = whole_flesh(np.zeros(25))


def spread(vertices, count):
    """고르게 흩어진 정점 count개"""
    points = _rest[vertices]
    picked = [int(_random.integers(len(vertices)))]
    distance = np.linalg.norm(points - points[picked[0]], axis=1)
    while len(picked) < min(count, len(vertices)):
        picked.append(int(distance.argmax()))
        distance = np.minimum(distance, np.linalg.norm(points - points[picked[-1]], axis=1))
    return vertices[picked]


def owned_by(bones):
    return np.nonzero(np.isin(OWNER, bones))[0]
