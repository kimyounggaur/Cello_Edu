"""첼로의 치수(celloGeometry.ts와 같은 식)와, 악기 겉면까지의 거리.

첼로 좌표(mm): 원점 = 너트 자리 지판 표면의 가운데, +Z = 스크롤 쪽, +X = A현 쪽, -Y = 악기 앞.
"""

import numpy as np
from numba import njit
from scipy.interpolate import griddata
from scipy.ndimage import binary_closing, binary_fill_holes, distance_transform_edt, gaussian_filter

from hand import WORK, shape

STRINGS = ['C', 'G', 'D', 'A']
LENGTH, BOARD = 695.0, 580.0
RADIUS = {'C': 1.05, 'G': 0.8, 'D': 0.62, 'A': 0.5}
_nut_x = {'C': -10.5, 'G': -3.5, 'D': 3.5, 'A': 10.5}
_bridge_x = {'C': -23.25, 'G': -7.75, 'D': 7.75, 'A': 23.25}
_gap_at_end = {'C': 7, 'G': 5.6, 'D': 5, 'A': 4.5}

#: 첼로 좌표 → 3D 화면의 좌표
TO_GLTF = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)


def board_y(x, z):
    t = np.clip(-np.asarray(z) / BOARD, 0, 1)
    radius = 40 + 8 * t
    side = np.minimum(np.abs(x), radius - 1e-6)
    return 0.8 * np.sin(np.pi * t) + radius - np.sqrt(radius**2 - side**2)


def _line(string):
    radius = RADIUS[string]
    nut = np.array([_nut_x[string], board_y(_nut_x[string], 0) - 0.6 - radius, 0.0])
    share = BOARD / LENGTH
    x = nut[0] + share * (_bridge_x[string] - nut[0])
    y = board_y(x, -BOARD) - _gap_at_end[string] - radius
    return nut, np.array([_bridge_x[string], nut[1] + (y - nut[1]) / share, -LENGTH])


#: 누르지 않은 현의 두 끝(너트, 브릿지)
LINES = {string: _line(string) for string in STRINGS}


def stop(string, semitone):
    """짚은 현의 중심이 놓이는 점"""
    nut, bridge = LINES[string]
    x, _, z = nut + (bridge - nut) * (1 - 2 ** (-semitone / 12))
    return np.array([x, board_y(x, z) - RADIUS[string], z])


def open_at(string, z):
    nut, bridge = LINES[string]
    return nut + (bridge - nut) * ((z - nut[2]) / (bridge[2] - nut[2]))


def into_board(point):
    """짚은 자리에서 지판을 뚫고 들어가는 방향"""
    radius = 40 + 8 * np.clip(-point[2] / BOARD, 0, 1)
    normal = np.array([-point[0] / np.sqrt(radius**2 - point[0] ** 2), 1, 0])
    return normal / np.linalg.norm(normal)


@njit(cache=True)
def sample(points, field, low, step):
    """격자에 적어 둔 거리와 그 기울기를 읽는다. 격자 밖은 50mm쯤 떨어진 것으로 본다."""
    count = len(points)
    distance, slope = np.empty(count), np.empty((count, 3))
    index, share = np.empty(3, np.int64), np.empty(3)
    for i in range(count):
        outside = False
        for k in range(3):
            place = (points[i, k] - low[k]) / step
            inside = min(max(place, 0.0), field.shape[k] - 1.001)
            outside |= abs(inside - place) > 1e-9
            index[k] = int(inside)
            share[k] = inside - index[k]
        x, y, z = index
        u, v, w = share
        g = field[x : x + 2, y : y + 2, z : z + 2]
        c00, c10 = g[0, 0, 0] * (1 - u) + g[1, 0, 0] * u, g[0, 1, 0] * (1 - u) + g[1, 1, 0] * u
        c01, c11 = g[0, 0, 1] * (1 - u) + g[1, 0, 1] * u, g[0, 1, 1] * (1 - u) + g[1, 1, 1] * u
        c0, c1 = c00 * (1 - v) + c10 * v, c01 * (1 - v) + c11 * v
        distance[i] = c0 * (1 - w) + c1 * w + (50.0 if outside else 0.0)
        near = (g[1, 0, 0] - g[0, 0, 0]) * (1 - v) + (g[1, 1, 0] - g[0, 1, 0]) * v
        far = (g[1, 0, 1] - g[0, 0, 1]) * (1 - v) + (g[1, 1, 1] - g[0, 1, 1]) * v
        slope[i] = near * (1 - w) + far * w, (c10 - c00) * (1 - w) + (c11 - c01) * w, c1 - c0
    return distance, slope / step


@njit(cache=True)
def _closest(p, a, b, c, normal, height):
    """삼각형에서 p와 가장 가까운 점"""
    ab, ac, ap = b - a, c - a, p - a
    d1, d2 = (ab * ap).sum(), (ac * ap).sum()
    if d1 <= 0 and d2 <= 0:
        return a
    bp = p - b
    d3, d4 = (ab * bp).sum(), (ac * bp).sum()
    if d3 >= 0 and d4 <= d3:
        return b
    if d1 * d4 - d3 * d2 <= 0 and d1 >= 0 and d3 <= 0:
        return a + ab * (d1 / (d1 - d3))
    cp = p - c
    d5, d6 = (ab * cp).sum(), (ac * cp).sum()
    if d6 >= 0 and d5 <= d6:
        return c
    if d5 * d2 - d1 * d6 <= 0 and d2 >= 0 and d6 <= 0:
        return a + ac * (d2 / (d2 - d6))
    if d3 * d6 - d5 * d4 <= 0 and d4 - d3 >= 0 and d5 - d6 >= 0:
        return b + (c - b) * ((d4 - d3) / ((d4 - d3) + (d5 - d6)))
    return p - normal * height


@njit(cache=True)
def _near_surface(triangles, low, step, size, band):
    """겉면에서 band(mm) 안의 칸마다, 가장 가까운 삼각형까지의 거리와 어느 쪽에 있는지"""
    distance, side = np.full(size, 1e9), np.zeros(size)
    first, last = np.empty(3, np.int64), np.empty(3, np.int64)
    for a, b, c in triangles:
        normal = np.cross(b - a, c - a)
        length = np.sqrt((normal**2).sum())
        if length < 1e-9:
            continue
        normal = normal / length
        for k in range(3):
            first[k] = max(0, int(np.floor((min(a[k], b[k], c[k]) - band - low[k]) / step)))
            last[k] = min(size[k] - 1, int(np.ceil((max(a[k], b[k], c[k]) + band - low[k]) / step)))
        for x in range(first[0], last[0] + 1):
            for y in range(first[1], last[1] + 1):
                for z in range(first[2], last[2] + 1):
                    p = low + np.array([x, y, z]) * step
                    height = ((p - a) * normal).sum()
                    if abs(height) > band:
                        continue
                    d = np.sqrt(((p - _closest(p, a, b, c, normal, height)) ** 2).sum())
                    best = distance[x, y, z]
                    if d < best - 1e-7 or (d < best + 1e-7 and abs(height) > abs(side[x, y, z])):
                        distance[x, y, z] = min(d, best)
                        side[x, y, z] = height
    return distance, side


def _cached(name, make):
    """만드는 데 오래 걸리는 격자는 적어 두고 다시 쓴다. 모양을 새로 꺼냈으면 다시 만든다."""
    path = WORK / f'{name}.npy'
    if not path.exists() or path.stat().st_mtime < (WORK / 'shapes.bin').stat().st_mtime:
        print(f'{name} 거리 자료를 만드는 중…', flush=True)
        np.save(path, make().astype(np.float32))
    return np.load(path).astype(np.float64)


_neck_low, _neck_step, _neck_size = np.array([-62.0, -32.0, -440.0]), 1.0, (125, 172, 505)


def _neck_field():
    """목 · 지판 · 너트(1mm 칸). 손가락과 엄지가 닿는 면이라 겉면 가까이는 정확히 잰다."""
    field = np.full(_neck_size, 1e9)
    bottom, top = _neck_low[2] - 12, _neck_low[2] + _neck_size[2] + 12
    for name in ('Neck', 'Fingerboard', 'Nut'):
        triangles = shape(name)[shape(f'{name}Faces')]
        triangles = triangles[(triangles[:, :, 2].max(1) > bottom) & (triangles[:, :, 2].min(1) < top)]
        distance, side = _near_surface(np.ascontiguousarray(triangles), _neck_low, _neck_step, _neck_size, 7.0)
        near = distance < 7
        solid = np.stack([binary_fill_holes((near & (side < 0))[:, :, k]) for k in range(_neck_size[2])], 2)
        far = np.where(solid, 0.5 - distance_transform_edt(solid), distance_transform_edt(~solid) - 0.5) * _neck_step
        field = np.minimum(field, np.where(near, np.where(side < 0, -distance, distance), far))
    return field


def _sprinkle(name, step):
    """겉면에 고르게 뿌린 점"""
    triangles = shape(name)[shape(f'{name}Faces')]
    area = np.linalg.norm(np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0]), axis=1) / 2
    which = np.repeat(np.arange(len(triangles)), np.maximum(1, np.ceil(area / step**2 * 4)).astype(int))
    u, v = np.random.default_rng(0).random((2, len(which)))
    flip = u + v > 1
    u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    a, b, c = triangles[which].transpose(1, 0, 2)
    return a + u[:, None] * (b - a) + v[:, None] * (c - a)


def _torso_field(low, step, size):
    """몸통. 앞판의 앞면과 옆판의 뒤 가장자리 사이를 채운 덩어리로 본다."""
    axes = [low[k] + np.arange(size[k]) * step for k in range(3)]
    flat = (size[0], size[2])
    inside = lambda p: (
        (np.abs(p[:, 0] - axes[0].mean()) < size[0] * step / 2 - 0.1)
        & (np.abs(p[:, 2] - axes[2].mean()) < size[2] * step / 2 - 0.1)
    )
    plate, ribs = (points[inside(points)] for points in (_sprinkle('TopPlate', step), _sprinkle('Ribs', step)))
    cell = lambda p: tuple(np.round((p[:, k] - low[k]) / step).astype(int) for k in (0, 2))
    front = np.full(flat, np.inf)
    np.minimum.at(front, cell(plate), plate[:, 1])
    known = np.isfinite(front)
    outline = binary_fill_holes(binary_closing(known, iterations=2))
    x, z = np.meshgrid(axes[0], axes[2], indexing='ij')
    front = np.where(known, front, griddata((x[known], z[known]), front[known], (x, z), 'nearest'))
    # 뒤쪽 면은 옆판의 뒤 가장자리를 지나는 평면이고, 목 뿌리 둘레는 옆판의 앞 가장자리에서 시작한다.
    back_edge, front_edge = np.full(flat, -np.inf), np.full(flat, np.inf)
    np.maximum.at(back_edge, cell(ribs), ribs[:, 1])
    np.minimum.at(front_edge, cell(ribs), ribs[:, 1])
    edge = np.isfinite(back_edge)
    slope, base = np.polyfit(z[edge], back_edge[edge], 1)
    front = np.where(edge & ~outline, front_edge, front)
    outline |= edge
    y = axes[1][None, :, None]
    solid = outline[:, None] & (y > front[:, None]) & (y < (base + slope * z)[:, None])
    distance = np.where(solid, 0.5 - distance_transform_edt(solid), distance_transform_edt(~solid) - 0.5) * step
    return gaussian_filter(distance, 0.8)


_shoulder_low, _shoulder_step = np.array([-70.0, -80.0, -620.0]), 2.0
_body_low, _body_step = np.array([-460.0, -190.0, -1040.0]), 5.0
_neck = _cached('neck', _neck_field)
_shoulder = _cached('shoulder', lambda: _torso_field(_shoulder_low, _shoulder_step, (225, 160, 230)))
_body = _cached('body', lambda: _torso_field(_body_low, _body_step, (142, 112, 170)))


def to_neck(points):
    """목 · 지판까지의 거리(바깥이 +)와 기울기"""
    return sample(np.ascontiguousarray(points), _neck, _neck_low, _neck_step)


def to_shoulder(points):
    """왼손이 높은 포지션에서 만나는, 몸통의 어깨 쪽까지의 거리"""
    return sample(np.ascontiguousarray(points), _shoulder, _shoulder_low, _shoulder_step)[0]


def to_body(points):
    """몸통 전체까지의 거리. 오른팔이 비켜 간다."""
    return sample(np.ascontiguousarray(points), _body, _body_low, _body_step)[0]
