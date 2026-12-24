"""활을 잡은 오른손과 오른팔을 푼다 → src/data/hands/bowArm.json

  python3 scripts/hands/solve/right_arm.py [--free]     (네 현 × 활의 자리 아홉, 1분쯤)

지금 자료에서 출발해, 다섯 손가락이 활의 같은 자리에 닿은 채로 어깨까지 편하게 이어지는 자세를 최소제곱으로 찾는다.
보통은 지금 자세 가까이에 머물러 고친 것만 바뀌고, --free를 붙이면 이웃한 자세와 고르게 이어지도록 새로 맞춘다.
"""

import json
import sys

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

import bow
import cello
import hand
from left_hand import unit

OUTPUT = hand.DATA / 'bowArm.json'

# ── 앉은 연주자 ── 첼로는 뒤로 30도, 머리 왼쪽으로 6도 기울고, 앞면이 오른쪽으로 10도 돌아 있다
LEAN, SIDE, TURN = np.radians([30.0, 6.0, 10.0])
#: 몸에서 잰 오른 어깨의 자리(오른쪽, 위, 뒤)와 팔의 길이(mm)
SHOULDER_ON_BODY, UPPER_ARM, FOREARM = np.array([265.0, -190.0, 40.0]), 305.0, 250.0

# ── 활의 자리 ── 브릿지에서 62mm 떨어진 곳을, 활대를 지판 쪽으로 8도 기울여 활털의 한쪽 모서리로 긋는다
FROM_BRIDGE, TILT, HAIR_EDGE = 62.0, np.radians(8.0), -4.0
#: 양 끝 현에서 활이 바깥 현보다 더 기우는 각(도)
OUTER = 9.5

# ── 바라는 모습 ── (각도는 도, 길이는 mm)
#: 살이 활에 눌리는 깊이
PRESS = 0.5
#: 손가락 마디의 편한 각: 뿌리 굽힘, 벌림, 가운데 마디(검지 · 중지 · 약지 · 새끼)
CURL = ((-30, 1, -48), (-40, 0, -58), (-42, -2, -56), (-34, -6, -53))
#: 위팔을 든 각도: 활 한가운데의 D · G현 사이에서 52도, 활끝으로 갈수록 · A현 쪽으로 갈수록 든다
lift_of = lambda place, order: 52 + 18 * (place - 0.5) + 7 * (order - 1.5)
#: 활끝으로 갈수록 손목이 펴지고, 손이 활 위에서 돌고, 팔꿈치가 펴진다
wrist_of = lambda place: -16 + 22 * place
swing_of = lambda place: 0.58 - 0.38 * place
elbow_angle_of = lambda place: 98 + 33 * place


def _seat():
    """몸 기준(오른쪽, 위, 뒤) → 첼로 좌표"""
    up = np.array([-np.sin(SIDE), np.cos(SIDE) * np.cos(LEAN), np.cos(SIDE) * np.sin(LEAN)])
    front = np.array([0, np.sin(LEAN), -np.cos(LEAN)])
    left = np.cross(-front, up)
    left, front = np.cos(TURN) * left + np.sin(TURN) * front, np.cos(TURN) * front - np.sin(TURN) * left
    return np.stack([left, -front, up])


_body = _seat()
RIGHTWARD, UPWARD, _ = _body.T
SHOULDER = _body @ SHOULDER_ON_BODY

_contact = {string: cello.open_at(string, FROM_BRIDGE - cello.LENGTH) for string in cello.STRINGS}
_slope = [
    np.degrees(np.arctan2(*(_contact[b] - _contact[a])[[1, 0]])) for a, b in zip(cello.STRINGS, cello.STRINGS[1:])
]
BOW_ANGLE = [_slope[0] - OUTER, (_slope[0] + _slope[1]) / 2, (_slope[1] + _slope[2]) / 2, _slope[2] + OUTER]


def bow_on(string):
    """현을 긋는 활의 방향(열 = 활의 x · y · z)과, 활털이 현에 닿는 점"""
    nut, bridge = cello.LINES[string]
    along = unit(bridge - nut)
    turn = np.radians(BOW_ANGLE[cello.STRINGS.index(string)])
    x = np.array([np.cos(turn), np.sin(turn), 0])
    x = unit(x - along * (x @ along))
    front = np.cross(along, x)
    front = front if front[1] < 0 else -front
    outer = np.cross(x, front)
    y = np.cos(TILT) * front - np.sin(TILT) * outer
    z = np.cos(TILT) * outer + np.sin(TILT) * front
    return np.stack([x, y, z], 1), _contact[string] + front * cello.RADIUS[string]


# ── 살에서 고른 점들 ──
THUMB_PULP = hand.pulp_of(hand.THUMB[2], -0.001, -0.003)
PULP = [hand.pulp_of(bone, -0.0005, -0.004) for bone in hand.DISTAL]
_first = np.nonzero((hand.weight_on(hand.MIDDLE[0]) > 0.3) | (hand.weight_on(hand.DISTAL[0]) > 0.6))[0]
_at = hand.in_bone(_first, hand.MIDDLE[0])
#: 검지는 끝이 아니라 가운데 마디의 안쪽 살로 활대를 감싼다
INDEX_FLESH = hand.spread(_first[(_at[:, 1] < 0.003) & (_at[:, 2] < -0.007) & (_at[:, 2] > -0.03)], 160)
WRAP = [hand.spread(hand.owned_by([hand.MIDDLE[f], hand.DISTAL[f]]), 140) for f in range(4)]
THUMB_FLESH = hand.spread(hand.owned_by(hand.THUMB[1:3]), 260)
SHAFT = [hand.spread(hand.owned_by([hand.PROXIMAL[f], hand.MIDDLE[f], hand.DISTAL[f]]), 150) for f in range(4)]
INNER = []
for _f in range(4):
    _own = hand.owned_by([hand.PROXIMAL[_f], hand.MIDDLE[_f], hand.DISTAL[_f]])
    INNER.append(hand.spread(_own[hand.in_bone(_own, hand.MIDDLE[_f])[:, 1] < 0.001], 170))
FINGERTIP = [hand.spread(np.nonzero(hand.weight_on(bone) > 0.5)[0], 260) for bone in hand.DISTAL]
PALM = hand.spread(hand.owned_by([hand.WRIST, *hand.METACARPAL]), 170)
THUMB_ALL = hand.spread(hand.owned_by(hand.THUMB[:3]), 150)

#: 마디마다의 굵기(양 끝의 반지름, mm)와 손가락마다의 비율. 손가락끼리 파고들지 않게 하는 데 쓴다.
THICKNESS = [(9.6, 8.3), (8.0, 7.1), (7.0, 5.8)]
SLIMNESS = [1.0, 1.0, 0.96, 0.86]

# ── 변수 34개: 손목의 자리 3(mm, 활 좌표) · 회전 3(라디안) · 관절 각도 25(도) · 어깨가 옮겨 간 만큼 3(mm) ──
JOINTS, SHIFT = slice(6, 31), slice(31, 34)
LOW = np.array(
    [-1000] * 3 + [-2.5] * 3 + [-55, -28, -12, -18, -42, -38, -30, -70, -75] + [-88, -24, -108, -75] * 4 + [-90] * 3,
    float,
)
HIGH = np.array([1000] * 3 + [2.5] * 3 + [50, 28, 2, 2, 14, 16, 30, 10, 25] + [25, 24, -4, 2] * 4 + [90] * 3, float)
STEP = np.array([1e-3] * 3 + [1e-5] * 3 + [1e-3] * 28)
SCALE = np.array([3.0] * 3 + [0.06] * 3 + [5.0] * 25 + [6.0] * 3)


def closest_of(p, q, r, s):
    """선분 pq와 rs 사이의 거리"""
    a, b, c = q - p, s - r, p - r
    aa, bb, ab, ac, bc = a @ a, b @ b, a @ b, a @ c, b @ c
    spread = aa * bb - ab * ab
    t = np.clip((ab * bc - ac * bb) / spread, 0, 1) if spread > 1e-9 else 0.0
    u = (ab * t + bc) / bb
    if u < 0 or u > 1:
        u = np.clip(u, 0, 1)
        t = np.clip((ab * u - ac) / aa, 0, 1)
    return np.linalg.norm(c + t * a - u * b)


class Hold:
    """현 하나, 활의 자리 하나에서 활을 잡은 손과 팔"""

    def __init__(self, order, place, saved):
        self.order, self.place_on_hair = order, place
        self.axes, contact = bow_on(cello.STRINGS[order])
        reach = bow.HAIR['x0'] + place * (bow.HAIR['x1'] - bow.HAIR['x0'])
        self.origin = contact - self.axes @ np.array([reach, 0, HAIR_EDGE])
        self.base = Rotation.from_quat(saved[3:7]).as_matrix()
        shift = cello.TO_GLTF.T @ np.array(saved[32:35]) * 1000 - SHOULDER
        self.x = np.concatenate([np.array(saved[:3]) * 1000, np.zeros(3), saved[7:32], shift])
        #: 다섯 손가락이 활에 닿을 자리. 어느 현, 어느 자리에서나 같다.
        self.grips = None
        #: 고르게 이어질 이웃의 가운데(--free) 또는 가까이 머물 지금 자세
        self.near, self.closely = None, True

    def turn_of(self, x):
        return hand.rotation(x[3:6]) @ self.base

    def arm(self, x, bones):
        """첼로 좌표에서 본 손목 · 팔꿈치 · 어깨와, 팔의 각도들"""
        turn = self.turn_of(x)
        wrist = self.axes @ x[:3] + self.origin
        forearm = self.axes @ (turn @ unit(bones[hand.FOREARM][:3, 3]))
        elbow = wrist + FOREARM * forearm
        shoulder = SHOULDER + x[SHIFT]
        toward = unit(wrist - shoulder)
        down = unit(-UPWARD + (UPWARD @ toward) * toward)
        out = RIGHTWARD - (RIGHTWARD @ toward) * toward
        out = unit(out - (out @ down) * down)
        upper = elbow - shoulder
        lifted = np.degrees(np.arctan2(upper @ out, upper @ down))
        along = unit(upper)
        hinge = unit(np.cross(along, -forearm))
        palm_side = -(self.axes @ (turn @ bones[hand.FOREARM][:3, 0]))
        rolled = np.degrees(np.arctan2(palm_side @ np.cross(hinge, -forearm), palm_side @ hinge))
        inner = np.degrees(np.arccos(np.clip(along @ forearm, -1, 1)))
        return dict(
            wrist=wrist,
            elbow=elbow,
            shoulder=shoulder,
            length=np.linalg.norm(upper),
            lifted=lifted,
            rolled=rolled,
            inner=inner,
        )

    def contacts(self, x, bones):
        """엄지 · 검지 · 중지 · 약지 · 새끼가 활에 닿은 점과 틈(-는 눌린 깊이)"""
        turn = self.turn_of(x)
        world = lambda points: (turn @ points.T).T * 1000 + x[:3]
        out = []
        for flesh, distance in ((THUMB_PULP, bow.to_wood), (INDEX_FLESH, bow.to_bow)):
            points = world(hand.flesh(bones, flesh))
            gap = distance(points)[0]
            weight = np.exp((gap.min() - gap) / 0.3)
            weight /= weight.sum()
            out.append((weight @ points, gap @ weight))
        for finger in (1, 2, 3):  # 나머지는 바깥면(프로그와 페룰의 옆)에 지문면을 댄다
            points = world(hand.flesh(bones, PULP[finger]))
            weight = np.exp((points[:, 2].min() - points[:, 2]) / 0.25)
            touch = weight / weight.sum() @ points
            on_ferrule = touch[0] > bow.FERRULE['x0'] and touch[1] < bow.FERRULE['y1']
            face = max(bow.frog_half(touch[1]), bow.FERRULE['half'] if on_ferrule else 0)
            out.append((touch, touch[2] - face))
        return out

    def residuals(self, x):
        turn, bones = self.turn_of(x), hand.pose(x[JOINTS])
        out = []
        add = lambda value, allowed: out.append(np.atleast_1d(value) / allowed)
        world = lambda points: (turn @ points.T).T * 1000 + x[:3]
        axis = lambda bone, direction: turn @ (bones[bone][:3, :3] @ direction)
        joint = lambda bone: turn @ bones[bone][:3, 3] * 1000 + x[:3]
        self._grip(x, bones, world, axis, add)
        self._clear(bones, world, add)
        self._beside(joint, add)
        self._shape(x, add)
        self._reach(x, turn, bones, add)
        if self.near is not None:
            place, rotation, angle = (1.5, 1, 4) if self.closely else (6, 6, 12)
            add(x[:3] - self.near[:3], place)
            add(np.degrees(x[3:6] - self.near[3:6]), rotation)
            add(x[JOINTS] - self.near[JOINTS], angle)
            if self.closely:
                add(x[SHIFT] - self.near[SHIFT], 4)
        return np.concatenate(out)

    def _grip(self, x, bones, world, axis, add):
        """다섯 손가락이 활에 닿는다."""
        for (touch, gap), goal, slip in zip(self.contacts(x, bones), self.grips, (0.25, 0.5, 0.25, 0.25, 0.3)):
            add(gap + PRESS, 0.15)
            add(touch - goal, slip)
        tip = axis(hand.THUMB[2], [0, 0, -1])
        add(tip - unit(np.array([-0.05, 0.35, 0.93])), 0.45)
        stick_y, stick_r = bow.STICK['y0'], bow.STICK['r0'] + bow.SIZE['leather']['add']
        for finger in (1, 2, 3):
            pad = axis(hand.DISTAL[finger], [0, -1, 0])
            add(np.minimum(0, -pad[2] - 0.55), 0.12)
            add(axis(hand.DISTAL[finger], [0, 0, -1])[0], 0.22)
            around = world(hand.flesh(bones, WRAP[finger]))  # 마디 안쪽은 활대에 기댄다
            beside = (np.abs(around[:, 1] - stick_y) < 9) & (around[:, 2] > 0)
            rest = np.hypot(around[beside, 1] - stick_y, around[beside, 2]).min() - stick_r if beside.any() else 9
            add(np.minimum(rest - 0.2, 12), (1.2, 1.6, 2.5)[finger - 1])

    def _clear(self, bones, world, add):
        """어느 살도 활을 파고들지 않는다."""
        deep = lambda vertices, slack: np.minimum(0, bow.to_bow(world(hand.flesh(bones, vertices)))[0] + PRESS + slack)
        for finger in range(4):
            add(deep(SHAFT[finger], 0.1), 0.2)
            add(deep(INNER[finger], 0.1), 0.2)
            add(deep(FINGERTIP[finger], 0.1), 0.5)
        add(deep(THUMB_FLESH, 0.15), 0.2)
        add(deep(THUMB_ALL, 0.2), 0.6)
        add(np.minimum(0, bow.to_bow(world(hand.flesh(bones, PALM)))[0] - 7) * 0.4, 0.6)

    def _beside(self, joint, add):
        """손가락끼리 파고들지 않는다."""
        chains = [[joint(chain[f]) for chain in (hand.PROXIMAL, hand.MIDDLE, hand.DISTAL, hand.TIP)] for f in range(4)]
        for f in range(3):
            for i in range(3):
                for j in range(max(0, i - 1), min(3, i + 2)):
                    room = sum(THICKNESS[i]) / 2 * SLIMNESS[f] + sum(THICKNESS[j]) / 2 * SLIMNESS[f + 1] - 1.6
                    away = closest_of(chains[f][i], chains[f][i + 1], chains[f + 1][j], chains[f + 1][j + 1])
                    add(np.minimum(0, away - room), 0.7)

    def _shape(self, x, add):
        """편한 손 모양"""
        fingers = x[15:31].reshape(4, 4)
        for (root, side, middle, end), (easy_root, easy_side, easy_middle) in zip(fingers, CURL):
            add(root - easy_root, 14)
            add([side - easy_side, middle - easy_middle], 13)
            add(end - 0.56 * middle, 7)
        change = fingers[:-1] - fingers[1:]
        add(change[:, 1] - [1, 2, 4], 4.5)
        add(change[:, 2], 22)
        add(change[:, 0], 18)
        add(x[8:10] - [-2, -5], [3, 4])
        add(x[10:15] - [-16, 0, 0, -22, -26], [11, 11, 11, 12, 11])

    def _reach(self, x, turn, bones, add):
        """손목과 팔이 어깨까지 편하게 이어지고, 첼로 몸통을 비켜 간다."""
        arm, place = self.arm(x, bones), self.place_on_hair
        add(arm['length'] - UPPER_ARM, 1.5)
        add(arm['lifted'] - lift_of(place, self.order), 8)
        add(np.minimum(0, 165 - arm['rolled']) + np.minimum(0, arm['rolled'] - 60), 3)
        add(arm['rolled'] - 135, 30)
        add(x[SHIFT], 22)
        add(np.maximum(0, np.linalg.norm(x[SHIFT]) - 60), 5)
        add(x[6] - wrist_of(place), 9)
        add(x[7], 12)
        add(np.maximum(0, x[7] - 17), 1.5)
        add(np.maximum(0, -x[7] - 24), 1.5)
        add(-turn[0, 2] - swing_of(place), 0.08)
        add(arm['inner'] - elbow_angle_of(place), 7)
        forearm = arm['wrist'] + np.linspace(0.16, 1, 9)[:, None] * (arm['elbow'] - arm['wrist'])
        upper = arm['elbow'] + np.linspace(0.15, 0.7, 4)[:, None] * (arm['shoulder'] - arm['elbow'])
        room = np.concatenate([np.linspace(44, 58, 9), np.full(4, 58.0)])  # 소매의 굵기에 여유를 더한 만큼
        add(np.minimum(0, cello.to_body(np.concatenate([forearm, upper])) - room), 2.5)

    def solve(self, tries):
        def slope(x):
            here = self.residuals(x)
            steps = np.where(x + STEP < HIGH, STEP, -STEP)
            return np.stack([(self.residuals(x + step) - here) / step.sum() for step in np.diag(steps)], 1)

        inside = np.clip(self.x, LOW + 1e-6, HIGH - 1e-6)
        found = least_squares(
            self.residuals, inside, jac=slope, bounds=(LOW, HIGH), max_nfev=tries, x_scale=SCALE, ftol=1e-6, xtol=1e-7
        )
        self.x, self.cost = found.x, found.cost

    def saved(self, near):
        """앱이 읽는 모양으로"""
        quaternion = Rotation.from_matrix(self.turn_of(self.x)).as_quat()
        if quaternion @ np.array(near) < 0:
            quaternion = -quaternion
        shoulder = cello.TO_GLTF @ (SHOULDER + self.x[SHIFT]) / 1000
        parts = [(self.x[:3] / 1000, 5), (quaternion, 6), (self.x[JOINTS], 2), (shoulder, 4)]
        return [round(float(value), digits) for values, digits in parts for value in values]


def write(data):
    """자세 하나를 한 줄에 적는다."""
    line = lambda values: '[' + ', '.join(json.dumps(value) for value in values) + ']'
    strings, poses = [], []
    for name in cello.STRINGS:
        axes, contact = bow_on(name)
        turn = Rotation.from_matrix(cello.TO_GLTF @ axes).as_quat()
        start = cello.TO_GLTF @ (contact - axes @ np.array([0, 0, HAIR_EDGE])) / 1000
        rounded = [[round(float(v), 7) for v in turn], [round(float(v), 6) for v in start]]
        strings.append(f'    "{name}": {{ "turn": {line(rounded[0])}, "line": {line(rounded[1])} }}')
        rows = ',\n'.join('      ' + line(row) for row in data['poses'][name])
        poses.append(f'    "{name}": [\n{rows}\n    ]')
    OUTPUT.write_text(
        '{\n  "about": '
        + json.dumps(data['about'], ensure_ascii=False)
        + ',\n  "strings": {\n'
        + ',\n'.join(strings)
        + '\n  },\n  "places": '
        + line(data['places'])
        + ',\n  "poses": {\n'
        + ',\n'.join(poses)
        + '\n  }\n}\n'
    )


def solve_all(data, free):
    places, poses = data['places'], data['poses']
    holds = {
        (order, i): Hold(order, place, poses[name][i])
        for order, name in enumerate(cello.STRINGS)
        for i, place in enumerate(places)
    }
    touches = [[touch for touch, _ in hold.contacts(hold.x, hand.pose(hold.x[JOINTS]))] for hold in holds.values()]
    grips = np.mean(touches, 0)
    shared = holds[2, 3].base
    for hold in holds.values():  # 회전을 재는 기준을 하나로
        hold.x[3:6] = Rotation.from_matrix(hold.turn_of(hold.x) @ shared.T).as_rotvec()
        hold.base, hold.grips, hold.closely = shared, grips, not free
        hold.near = hold.x.copy()
    for _ in range(3 if free else 1):
        for (order, i), hold in holds.items():
            if free:
                around = [holds.get(key) for key in ((order, i - 1), (order, i + 1), (order - 1, i), (order + 1, i))]
                hold.near = np.mean([other.x for other in around if other], 0)
            hold.solve(25)
    for (order, i), hold in holds.items():
        name = cello.STRINGS[order]
        found = hold.contacts(hold.x, hand.pose(hold.x[JOINTS]))
        slip = max(np.linalg.norm(touch - goal) for (touch, _), goal in zip(found, grips))
        gaps = [gap for _, gap in found]
        print(
            f'{name}현 {places[i]:.2f}: 틈 {min(gaps):+.2f} ~ {max(gaps):+.2f}mm, 미끄러짐 {slip:.1f}mm, 비용 {hold.cost:.0f}'
        )
        poses[name][i] = hold.saved(poses[name][i][3:7])


if __name__ == '__main__':
    saved = json.loads(OUTPUT.read_text())
    solve_all(saved, free='--free' in sys.argv)
    write(saved)
