"""왼손의 손 틀 20개(현 4 × 포지션 5)를 푼다 → src/data/hands/leftHandFrames.json

  python3 scripts/hands/solve/left_hand.py [--free] [포지션 …]     (half p1 p2 p3 p4, 적지 않으면 모두. 포지션 하나에 30초쯤)

지금 자료에서 출발해, 아래 숫자가 바라는 모습에 가장 가까운 자세를 최소제곱으로 찾는다. 손 모양에 관한 의견을 반영할 때는
이 숫자들을 고치고 다시 돌린 뒤 `npm test`로 접촉을 확인한다. 보통은 지금 자세 가까이에 머물러 고친 것만 바뀌고,
--free를 붙이면 지금 자세를 잊고 새로 찾는다.
"""

import json
import sys

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

import cello
import hand

# ── 바라는 모습 ── (각도는 도, 길이는 mm. 네 개씩 적은 것은 검지 · 중지 · 약지 · 새끼)
#: 1번 손가락이 짚는 반음
FIRST = {'half': 1, 'p1': 2, 'p2': 3, 'p3': 5, 'p4': 7}
#: 손끝 살이 지판에 눌리는 깊이
PRESS = 0.7
#: 든 손가락이 현 위로 뜨는 높이
LIFT = (11, 12, 14, 15)
#: 끝마디가 지판과 이루는 각(누르는 방향에서 잰다)
STEEP = (46, 42, 42, 48)
#: 손가락 마디의 편한 각: 뿌리 굽힘, 벌림, 가운데 마디
CURL = ((-32, -4, -55), (-34, -1, -60), (-34, 2, -56), (-30, 6, -48))
#: 엄지가 목 뒤에 닿는 옆자리와 눌린 깊이
THUMB_X = {'C': 0.0, 'G': 1.5, 'D': 3.0, 'A': 4.5}
THUMB_PRESS = 0.6
#: 4포지션의 엄지는 목이 몸통 쪽으로 휘기 시작하는 곳에 닿는다
THUMB_Z_IN_FOURTH = -237.0
#: 옆으로 든 팔에서 팔꿈치가 내려온 각도
ELBOW_DROP = {'C': 20, 'G': 28, 'D': 36, 'A': 44}

# ── 앉은 연주자 ──
SHOULDER, UPPER_ARM, FOREARM = np.array([100.0, 150.0, -65.0]), 290.0, 250.0
UP = np.array([0, -0.5, 0.866])
#: 소매: 손목에서 잰 거리와 그곳의 반지름
SLEEVE_AT = np.linspace(50, 235, 9)
SLEEVE = np.interp(SLEEVE_AT, [50, 95, 160, 240], [31, 36.5, 43.5, 45])

FLIP = np.array([-1.0, 1.0, 1.0])  # 공용 손은 오른손이라 뒤집어 쓴다
POSITIONS = list(FIRST)
OUTPUT = hand.DATA / 'leftHandFrames.json'

# ── 살에서 고른 점들 ──
PULP = [hand.pulp_of(bone, -0.0005, -0.004) for bone in hand.DISTAL]
THUMB_PULP = hand.pulp_of(hand.THUMB[2], -0.001, -0.003)
SHAFT = [hand.spread(hand.owned_by([hand.PROXIMAL[f], hand.MIDDLE[f], hand.DISTAL[f]]), 150) for f in range(4)]
PALM = hand.spread(hand.owned_by([hand.WRIST, *hand.METACARPAL]), 170)
THUMB = hand.spread(hand.owned_by(hand.THUMB[:3]), 150)
FINGERTIP = [hand.spread(np.nonzero(hand.weight_on(bone) > 0.5)[0], 260) for bone in hand.DISTAL]
FOREARM_FLESH = hand.spread(hand.owned_by([hand.FOREARM]), 60)
TIP_FLESH = [np.nonzero(hand.weight_on(bone) > 0.6)[0] for bone in hand.DISTAL]

# ── 변수 47개: 손목의 자리 3(mm) · 회전 3(라디안) · 손목 2 · 손허리 2 · 엄지 5 · 누른 손가락 16 · 든 손가락 16 ──
PRESSED, LIFTED = slice(15, 31), slice(31, 47)
LOW = np.array(
    [-200, -200, -300, -2, -2, -2, -35, -20, -10, -16, -42, -36, -30, -50, -50] + [-88, -24, -108, -78] * 8, float
)
HIGH = np.array(
    [200, 200, 0, 2, 2, 2, 30, 20, 2, 2, 14, 16, 30, 8, 22] + [25, 24, -4, 0] * 4 + [25, 24, -4, 2] * 4, float
)


def unit(vector):
    return vector / np.linalg.norm(vector)


def elbow_of(wrist, drop):
    """손목이 있는 곳에 맞는 팔꿈치의 자리"""
    reach = wrist - SHOULDER
    length = np.linalg.norm(reach)
    along = reach / length
    middle = (UPPER_ARM**2 - FOREARM**2 + length**2) / 2 / length
    out = np.sqrt(max(UPPER_ARM**2 - middle**2, 1))
    side = np.array([1.0, 0, 0])
    side = unit(side - (side @ along) * along)
    down = -UP - (-UP @ along) * along
    down = unit(down - (down @ side) * side)
    turn = np.radians(drop)
    return SHOULDER + middle * along + out * (np.cos(turn) * side + np.sin(turn) * down)


def angles_of(x, pressed):
    """손가락마다 누른 각도(True)나 든 각도(False)를 골라 관절 각도 25개로"""
    down, up = x[PRESSED].reshape(4, 4), x[LIFTED].reshape(4, 4)
    fingers = [down[f] if pressed[f] else up[f] for f in range(4)]
    return np.concatenate([x[6:15], *fingers])


def softly(depth, softness):
    """가장 깊은 점 하나가 아니라 그 언저리를 부드럽게 고르는 몫"""
    weight = np.exp((depth - depth.max()) / softness)
    return weight / weight.sum()


class Frame:
    """손 틀 하나"""

    def __init__(self, string, position, saved):
        self.string, self.position = string, position
        self.stops = np.array([cello.stop(string, FIRST[position] + finger) for finger in range(4)])
        self.radius = cello.RADIUS[string]
        self.into = np.array([cello.into_board(stop) for stop in self.stops])
        #: 짚은 현의 아랫면(지판에 닿은 점)과, 누르지 않은 현의 윗면
        self.board = self.stops + self.radius * self.into
        self.over = np.array([cello.open_at(string, stop[2]) for stop in self.stops]) - self.radius * self.into
        self.thumb_x = THUMB_X[string]
        self.thumb_z = THUMB_Z_IN_FOURTH if position == 'p4' else self.stops[1, 2]
        self.neck_back = self._neck_back()
        above = cello.STRINGS[cello.STRINGS.index(string) + 1 :][:1]
        self.neighbours = [(*cello.LINES[name], cello.RADIUS[name]) for name in above]
        self.base = Rotation.from_quat(saved['turn']).as_matrix()  # 회전은 지금 자료에서 얼마나 돌리는지로 센다
        self.base = cello.TO_GLTF.T @ self.base
        at = cello.TO_GLTF.T @ np.array(saved['at']) * 1000
        self.x = np.concatenate([at, np.zeros(3), saved['pressed'], saved['lifted']])
        #: 보정 모양을 뺀 셈과 실제 살의 차이
        self.fix = np.zeros((4, 3))
        #: 네 현의 손 틀이 고르게 옮겨 가도록 맞출 자리와 방향(--free일 때)
        self.even = None
        #: 가까이 머물 지금 자세
        self.home = None

    def _neck_back(self):
        depth = np.arange(15, 90, 0.05)
        line = np.stack([np.full_like(depth, self.thumb_x), depth, np.full_like(depth, self.thumb_z)], 1)
        return depth[cello.to_neck(line)[0] < 0].max()

    def place(self, x):
        return hand.rotation(x[3:6]) @ self.base, x[:3]

    def residuals(self, x):
        """바라는 모습에서 벗어난 만큼(허용하는 폭으로 나눈 값)"""
        turn, at = self.place(x)
        out = []
        add = lambda value, allowed: out.append(np.atleast_1d(value) / allowed)
        world = lambda points: (turn @ (points * FLIP).T).T * 1000 + at
        axis = lambda bone, direction: turn @ (bone[:3, :3] @ direction * FLIP)
        for pressed in (True, False):
            bones = hand.pose(angles_of(x, [pressed] * 4))
            for finger in range(4):
                self._finger(x, finger, pressed, bones, world, axis, add)
            if pressed:
                self._palm(x, at, bones, world, axis, add)
        return np.concatenate(out)

    def _finger(self, x, finger, pressed, bones, world, axis, add):
        into, bone = self.into[finger], bones[hand.DISTAL[finger]]
        pulp = world(hand.flesh(bones, PULP[finger]))
        touch = softly(pulp @ into, 0.22) @ pulp
        if pressed:
            add(touch - (self.board[finger] + PRESS * into) - self.fix[finger], 0.15)
        else:
            away = touch - (self.over[finger] - LIFT[finger] * into)
            height = away @ into
            add(height, 0.8)
            add(away - height * into, 2.2)
        pointing = axis(bone, [0, 0, -1])
        steep = np.degrees(np.arccos(np.clip(pointing @ into, -1, 1)))
        add(steep - STEEP[finger], (4.5, 6, 6, 6)[finger] if pressed else 9)
        add(axis(bone, [1, 0, 0]) @ into, 0.1 if pressed else 0.2)

        root, side, middle, end = x[PRESSED if pressed else LIFTED].reshape(4, 4)[finger]
        add(root - CURL[finger][0], 16)
        add(side - CURL[finger][1], 8)
        add(middle - CURL[finger][2], 13)
        add(end - 0.5 * middle, (5.5, 7, 7, 7)[finger])
        if not pressed:
            down = x[PRESSED].reshape(4, 4)[finger]
            add([middle - down[2], end - down[3]], 9)
            add(side - down[1], 5)

        # 손가락 몸통은 지판과 옆 현 위로 떠 있다.
        shaft = world(hand.flesh(bones, SHAFT[finger]))
        gap = cello.to_neck(shaft)[0]
        beside = np.linalg.norm((shaft - self.board[finger])[:, [0, 2]], axis=1)
        wanted = np.minimum(4.5, 0.42 * np.maximum(0, beside - 5.5)) if pressed else 4.5
        add(np.maximum(0, wanted - gap), 1.6)
        if self.position in ('p3', 'p4'):
            add(np.maximum(0, 5 - cello.to_shoulder(shaft)), 2)
        if pressed:
            flesh = np.concatenate([shaft, world(hand.flesh(bones, FINGERTIP[finger]))])
            for nut, bridge, radius in self.neighbours:
                t = (flesh[:, 2] - nut[2]) / (bridge[2] - nut[2])
                away = np.linalg.norm((flesh - nut - t[:, None] * (bridge - nut))[:, :2], axis=1) - radius
                add(np.maximum(0, 1.7 - np.sort(away)[:12]), 0.5)

    def _palm(self, x, at, bones, world, axis, add):
        if self.even is not None:
            add(x[:3] - self.even[:3], 3)
            add(np.degrees(x[3:6] - self.even[3:]), 2)
        if self.home is not None:
            add(x[:3] - self.home[:3], 1.5)
            add(np.degrees(x[3:6] - self.home[3:6]), 1)
            add(x[6:] - self.home[6:], 5)
        add(x[6:10] - [6, 0, -2.5, -5], [6, 3, 3, 4])
        add(x[10:15] - [-14, 4, 0, -12, -16], [11, 11, 11, 11, 7])
        forearm = unit(axis(np.eye(4), bones[hand.FOREARM][:3, 3]))
        add(forearm - unit(elbow_of(at, ELBOW_DROP[self.string]) - at), 0.11)

        # 엄지: 목 뒤에 닿은 자리와 방향
        bone = bones[hand.THUMB[2]]
        pulp = world(hand.flesh(bones, THUMB_PULP))
        gap, slope = cello.to_neck(pulp)
        weight = softly(-gap, 0.3)
        touch = weight @ pulp
        outward = weight @ slope
        outward /= np.linalg.norm(outward) + 1e-9
        add(gap @ weight + THUMB_PRESS, 0.2)
        add(touch[2] - self.thumb_z, 0.8)
        add(touch[0] - self.thumb_x, 1.3)
        add(min(0, touch[1] - self.neck_back + 1.5), 0.8)
        add(1 + axis(bone, hand.THUMB_PAD) @ outward, 0.05)
        add(axis(bone, [0, 0, -1])[2] - 0.38, 0.16)

        # 손바닥은 목에서 떨어지고, 손바닥 · 아래팔 · 소매는 몸통을 비켜 간다.
        palm, thumb = (world(hand.flesh(bones, vertices)) for vertices in (PALM, THUMB))
        add(np.maximum(0, 9 - cello.to_neck(palm)[0]) * 0.5, 1.5)
        off_touch = np.linalg.norm(thumb - touch, axis=1) > 13
        add(np.maximum(0, 0.4 - cello.to_neck(thumb)[0]) * off_touch, 1.5)
        arm = world(hand.flesh(bones, FOREARM_FLESH))
        add(np.maximum(0, 4 - cello.to_shoulder(np.concatenate([palm, thumb, arm]))), 1.5)
        add(np.maximum(0, SLEEVE + 3 - cello.to_shoulder(at + SLEEVE_AT[:, None] * forearm)), 2)

    def solve(self, tries):
        inside = np.clip(self.x, LOW + 1e-6, HIGH - 1e-6)
        found = least_squares(
            self.residuals,
            inside,
            bounds=(LOW, HIGH),
            max_nfev=tries,
            x_scale='jac',
            diff_step=1e-4,
            ftol=1e-7,
            xtol=1e-7,
        )
        self.x, self.cost = found.x, found.cost

    def flesh(self, x, pressed):
        """보정 모양까지 넣은 실제 살(첼로 좌표)"""
        turn, at = self.place(x)
        return (turn @ (hand.whole_flesh(angles_of(x, pressed)) * FLIP).T).T * 1000 + at

    def touch_of(self, flesh, finger):
        tip = flesh[TIP_FLESH[finger]]
        return softly(tip @ self.into[finger], 0.22) @ tip

    def misses(self):
        """실제 살로 잰, 누른 손끝이 제자리에서 벗어난 만큼"""
        flesh = self.flesh(self.x, [True] * 4)
        return np.array([self.touch_of(flesh, f) - (self.board[f] + PRESS * self.into[f]) for f in range(4)])

    def refine(self, rounds=6):
        """푸는 동안 뺀 보정 모양의 몫을, 실제 살로 재서 메운다."""
        for _ in range(rounds):
            self.fix -= self.misses()
            self.solve(60)

    def first_touch(self, finger):
        """내려오는 손끝이 현에 닿기 시작하는 들림(0 누름 ~ 1 듦). 여기서부터 현이 손가락을 따라 눌린다."""
        low, high = 0.0, 1.0
        for _ in range(20):
            middle = (low + high) / 2
            x = self.x.copy()
            x[PRESSED] += (x[LIFTED] - x[PRESSED]) * middle
            touch = self.touch_of(self.flesh(x, [True] * 4), finger)
            touching = (touch - self.over[finger]) @ self.into[finger] > 0
            low, high = (middle, high) if touching else (low, middle)
        return (low + high) / 2

    def saved(self, near):
        """앱이 읽는 모양으로"""
        turn, at = self.place(self.x)
        quaternion = Rotation.from_matrix(cello.TO_GLTF @ turn).as_quat()
        if quaternion @ np.array(near) < 0:
            quaternion = -quaternion  # 옆 틀과 섞을 때 먼 길로 돌지 않게 같은 쪽을 고른다
        digits = lambda values, count: [round(float(value), count) for value in values]
        return {
            'at': digits(cello.TO_GLTF @ at / 1000, 5),
            'turn': digits(quaternion, 6),
            'pressed': digits(self.x[6:31], 3),
            'lifted': digits(self.x[LIFTED], 3),
            'touch': digits([self.first_touch(finger) for finger in range(4)], 3),
        }


def even_out(row):
    """네 현의 손 틀이 현을 따라 고르게 옮겨 가도록 함께 맞춘다."""
    shared = row[2].base
    for frame in row:  # 회전을 재는 기준을 하나로
        frame.x[3:6] = Rotation.from_matrix(frame.place(frame.x)[0] @ shared.T).as_rotvec()
        frame.base = shared
        frame.solve(60)
    order = np.arange(4.0) - 1.5
    for _ in range(3):
        places = np.array([frame.x[:6] for frame in row])
        line = places.mean(0) + order[:, None] * ((order[:, None] * places).sum(0) / (order @ order))
        for frame, even in zip(row, line):
            frame.even = even
            frame.solve(60)


def solve_position(position, frames, free):
    """한 포지션의 네 현"""
    row = [Frame(string, position, frames[f'{string}-{position}']) for string in cello.STRINGS]
    if free:
        even_out(row)
    for frame in row:
        if not free:
            frame.home = frame.x.copy()
        frame.refine()
        worst = np.linalg.norm(frame.misses(), axis=1).max()
        print(f'{frame.string}현 {position}: 손끝 오차 {worst:.2f}mm, 비용 {frame.cost:.0f}', flush=True)
        name = f'{frame.string}-{position}'
        frames[name] = frame.saved(frames[name]['turn'])


def write(data):
    """자세 하나를 한 줄에 적는다."""
    line = lambda values: '[' + ', '.join(json.dumps(value) for value in values) + ']'
    rows = [
        f'    "{name}": {{ ' + ', '.join(f'"{key}": {line(values)}' for key, values in frame.items()) + ' }'
        for name, frame in data['frames'].items()
    ]
    about = json.dumps(data['about'], ensure_ascii=False)
    OUTPUT.write_text(f'{{\n  "about": {about},\n  "frames": {{\n' + ',\n'.join(rows) + '\n  }\n}\n')


if __name__ == '__main__':
    saved = json.loads(OUTPUT.read_text())
    chosen = [name for name in sys.argv[1:] if name != '--free']
    for name in chosen or POSITIONS:
        solve_position(name, saved['frames'], free='--free' in sys.argv)
        write(saved)
