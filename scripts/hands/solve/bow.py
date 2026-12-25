"""활의 겉면까지의 거리. 치수는 앱과 같은 bowShape.json, 모양은 bowModel.ts와 같다.

활 좌표(mm): x = 프로그 → 활끝, y = 활털 → 활대, z = 손끝이 닿는 바깥면. 활털의 아랫면이 y=0이다.
"""

import json

import numpy as np

from cello import sample
from hand import DATA

SIZE = json.loads((DATA / 'bowShape.json').read_text())
HAIR, STICK, FROG, FERRULE = (SIZE[name] for name in ('hair', 'stick', 'frog', 'ferrule'))


def stick_y(x):
    t = np.clip((x - 70) / (STICK['x1'] - 72), 0, 1)
    return STICK['y0'] + (STICK['y1'] - STICK['y0']) * t - STICK['camber'] * np.sin(np.pi * t) ** STICK['power']


def stick_radius(x):
    """활대에 가죽과 은실까지 더한 반지름"""
    t = np.clip((x - STICK['taper0']) / (STICK['x1'] - STICK['taper0']), 0, 1)
    radius = STICK['r0'] + (STICK['r1'] - STICK['r0']) * t
    for wrap in (SIZE['leather'], SIZE['winding']):
        radius = radius + wrap['add'] * ((x >= wrap['x0']) & (x < wrap['x1']))
    return radius


def frog_half(y):
    heights, halves = np.array(FROG['half']).T
    return np.interp(y, heights, halves)


def _arc(center, radius, first, last, count):
    turn = np.radians(np.linspace(first, last, count))
    return np.stack([center[0] + radius * np.cos(turn), center[1] + radius * np.sin(turn)], 1)


_heel, (_throat_x, _throat_y, _throat) = FROG['heel'], FROG['throat']
OUTLINE = np.concatenate(
    [
        _arc((FROG['x0'] + _heel, FROG['bottom'] + _heel), _heel, 180, 270, 14),
        [[FROG['x1'] - 0.3, FROG['bottom']]],
        _arc((_throat_x, _throat_y), _throat, -98, -262, 28),
        [[FROG['x1'], FROG['top'] - 3], [FROG['x1'], FROG['top']], [FROG['x0'] + 1, FROG['top']]],
    ]
)


def _to_outline(points):
    """프로그의 옆모습까지의 거리(안쪽이 -)"""
    start, end = OUTLINE, np.roll(OUTLINE, -1, 0)
    edge, away = end - start, points[:, None] - start
    t = np.clip((away * edge).sum(-1) / (edge * edge).sum(-1), 0, 1)
    distance = np.linalg.norm(away - t[..., None] * edge, axis=-1).min(1)
    x, y = points[:, :1], points[:, 1:]
    crosses = (start[:, 1] <= y) != (end[:, 1] <= y)
    rise = np.where(edge[:, 1] == 0, 1e-9, edge[:, 1])
    inside = (crosses & (x < start[:, 0] + (y - start[:, 1]) / rise * edge[:, 0])).sum(1) % 2 == 1
    return np.where(inside, -distance, distance)


def _both(a, b, rounding=0.0):
    """두 덩어리가 겹친 곳까지의 거리. 모서리를 rounding만큼 둥글린다."""
    a, b = a + rounding, b + rounding
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - rounding


def _exact(points, with_hair):
    x, y, z = points.T
    button = SIZE['button']
    parts = [
        _both(np.hypot(y - stick_y(x), z) - stick_radius(x), np.maximum(STICK['x0'] - x, x - STICK['x1']), 0.4),
        _both(np.hypot(y - STICK['y0'], z) - button['r'], np.maximum(button['x0'] - x, x - button['x1']), 0.6),
        _both(_to_outline(points[:, :2]), np.abs(z) - frog_half(y), 0.8),
        _both(
            _both(np.maximum(FERRULE['y0'] - y, y - FERRULE['y1']), np.abs(z) - FERRULE['half'], FERRULE['round']),
            np.maximum(FERRULE['x0'] - x, x - FERRULE['x1']),
            0.3,
        ),
    ]
    if with_hair:
        t = np.clip((x - HAIR['x0']) / (HAIR['x1'] - HAIR['x0']), 0, 1)
        beside = np.abs(z) - (HAIR['half0'] + (HAIR['half1'] - HAIR['half0']) * t)
        parts.append(_both(np.maximum(-y, y - HAIR['thick']), np.maximum(beside, HAIR['x0'] - x)))
    return np.min(parts, 0)


_low, _step, _size = np.array([-40.0, -20.0, -36.0]), 0.75, (324, 128, 97)


def _field(with_hair):
    axes = [_low[k] + np.arange(_size[k]) * _step for k in range(3)]
    y, z = (values.ravel() for values in np.meshgrid(axes[1], axes[2], indexing='ij'))
    slices = [_exact(np.stack([np.full_like(y, x), y, z], 1), with_hair).reshape(_size[1:]) for x in axes[0]]
    return np.array(slices)


_whole, _wood = _field(True), _field(False)


def to_bow(points):
    """활까지의 거리(바깥이 +)와 기울기"""
    return sample(np.ascontiguousarray(points), _whole, _low, _step)


def to_wood(points):
    """활털을 뺀 활까지의 거리와 기울기"""
    return sample(np.ascontiguousarray(points), _wood, _low, _step)
