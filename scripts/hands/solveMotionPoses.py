#!/usr/bin/env python3
"""연주하는 손을 움직이는 데 필요한 왼손 자세를 푼다 → scripts/hands/motionPoses.json

  python3 scripts/hands/solveMotionPoses.py <GLB 패키지 폴더>/source      (numpy · scipy · numba 필요, 10분쯤)

에셋 패키지에는 운지마다 따로 푼 정지 자세 84개뿐이라 두 가지가 모자란다.

 1. 손가락을 들고 내리는 모습(lifted): 운지마다 손바닥은 그대로 두고, 누르던 손가락만 제자리 위로 든 각도.
 2. 흔들리지 않는 손 틀(frames): 정지 자세를 이으면 한 현 안에서 음이 바뀔 때마다 손바닥이 5~35° 돌아간다(따로 풀었기 때문).
    실제 연주에서는 손 틀을 두고 손가락만 오르내리므로, 현마다 손바닥·엄지 하나에 '누름'과 '듦' 두 벌의 손가락을 함께 푼다.

든 손가락은 누를 때와 같은 쪽을 가리킨 채 현 위로 뜬다. 끝마디가 돌아누우면 살이 현에 닿아, 든 것이 화면에서 보이지 않는다.
뼈대·첼로 치수·충돌 규칙은 패키지의 풀이 코드(source/ik.py)를 그대로 쓴다.
"""
import json
import sys
from pathlib import Path

import numpy as np

if len(sys.argv) != 2 or not (Path(sys.argv[1]) / 'ik.py').exists():
    sys.exit(__doc__)
SOURCE = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(SOURCE))
import ik  # noqa: E402
from ik import BI, FINGERS, LB, PAD, REST_ROOT, SK, SMAT, UB, LeftProblem, least_squares, unpack, world_pts  # noqa: E402

OUT = Path(__file__).with_name('motionPoses.json')
POSES = dict(np.load(SOURCE / 'ik_all.npz'))
STRINGS = ['C', 'G', 'D', 'A']
HEIGHTS = (12.0, 14.0, 17.0, 20.0)  # 든 손끝 1~4번이 누르지 않은 현 위로 뜨는 높이(mm). 뒤로 갈수록 끝마디가 누워 살이 현에 가깝다
AIM = 25.0  # 든 손가락의 끝마디가 누를 때와 같은 쪽을 가리키게 하는 무게
FRAME_POSITION = 'p1'  # 음계 탭의 음계 세 개가 모두 1포지션이다


def hover_problem(string, position, pressing):
    """1~pressing번은 누르고 나머지는 제자리 위에 떠 있는 문제."""
    problem = LeftProblem(string, position, pressing)
    problem.stops = ik.frame_stops(position)
    for finger in problem.hover:
        free = ik.string_free_point(string, ik.stop_distance(problem.stops[finger]))
        problem.targets[finger] = free + np.array([0.0, -HEIGHTS[finger - 1], 0.0])
    return problem


def aims(solution):
    """손가락 1~4번의 끝마디가 가리키는 방향(첼로 좌표)."""
    angles, placement = unpack(solution)
    bones = SK.fk(angles, REST_ROOT)
    return np.array([placement[:3, :3] @ SMAT @ bones[PAD[name][0]][:3, 1] for name in FINGERS])


def pad_point(solution, finger):
    angles, placement = unpack(solution)
    bone, point = PAD[FINGERS[finger - 1]]
    return world_pts(SK.fk(angles, REST_ROOT), placement, True, bone, point)


def rises(pressed, lifted, count):
    """손가락마다 지문면이 앞(연주자 반대쪽)으로 얼마나 들렸는지(mm)."""
    return [pad_point(pressed, k)[1] - pad_point(lifted, k)[1] for k in range(1, count + 1)]


def solve(residuals, start, low, high, limit):
    start = np.clip(start, low + 1e-6, high - 1e-6)
    return least_squares(residuals, start, bounds=(low, high), max_nfev=limit, x_scale='jac', diff_step=1e-3)


def lift_fingers(key):
    """손바닥은 그대로 두고 누르던 손가락 1~n번의 각도만 새로 푼다."""
    string, position, count = key.split('-')
    pressed, count = POSES[key], int(count)
    problem = hover_problem(string, position, 0)
    size = 4 * count
    aim = aims(pressed)

    def residuals(values):
        lifted = np.concatenate([values, pressed[size:]])
        return np.concatenate([problem.residuals(lifted), AIM * (aims(lifted) - aim).ravel()])

    starts = [POSES[f'{string}-open-0'][:size], pressed[:size] + np.tile([-12.0, 0.0, 0.0, 15.0], count)]
    starts.append(np.tile([30.0, -5.0, 80.0, 30.0], count) + np.repeat(np.arange(count), 4) * np.tile([15.0, 10.0, 0, 0], count))
    best = None
    for start in starts:
        found = solve(residuals, start, LB[:size], UB[:size], 200)
        lifted = np.concatenate([found.x, pressed[size:]])
        low = np.maximum(0.0, 8.0 - np.array(rises(pressed, lifted, count)))  # 거의 들리지 않는 답은 버린다
        score = found.cost + 5.0 * float(low @ low)
        if best is None or score < best[0]:
            best = (score, lifted)
    return best[1]


class Frame:
    """현 하나의 손 틀. 변수 = 누른 손가락 16 + 든 손가락 16 + 엄지·손목·손 전체 16."""

    low = np.concatenate([LB[:16], LB[:16], LB[16:]])
    high = np.concatenate([UB[:16], UB[:16], UB[16:]])
    weights = (0.9, 0.55, 0.45, 0.45, 1.0)  # 0~4번까지 누른 다섯 상태를 함께 만족시킨다

    def __init__(self, string):
        self.string = string
        self.problems = [hover_problem(string, FRAME_POSITION, count) for count in range(5)]
        self.problems[0].z_thumb = self.problems[4].z_thumb

    @staticmethod
    def state(values, count):
        return np.concatenate([values[: 4 * count], values[16 + 4 * count : 32], values[32:]])

    def residuals(self, values):
        states = [w * problem.residuals(self.state(values, n)) for n, (problem, w) in enumerate(zip(self.problems, self.weights))]
        turned = aims(self.state(values, 0)) - aims(self.state(values, 4))
        return np.concatenate([*states, AIM * turned.ravel()])

    def solve(self):
        pressed = POSES[f'{self.string}-{FRAME_POSITION}-4']
        start = np.concatenate([pressed[:16], POSES[f'{self.string}-open-0'][:16], POSES[f'{self.string}-{FRAME_POSITION}-3'][16:]])
        for contact_weight in (4.0, 12.0):  # 자세를 먼저 잡고, 누르는 자리를 더 단단히 맞춘다
            for problem in self.problems:
                problem.cw = contact_weight
            start = solve(self.residuals, start, self.low, self.high, 100).x
        return self.state(start, 4), self.state(start, 0)


def contact_gap(string, solution):
    problem = LeftProblem(string, FRAME_POSITION, 4)
    report = ik.report(problem, solution)
    return max(report[f'f{finger}_err'] for finger in range(1, 5))


def palm(solution):
    angles, placement = unpack(solution)
    wrist = SK.fk(angles, REST_ROOT)[BI['hand']]
    return placement[:3, :3] @ SMAT @ wrist[:3, :3]


def rounded(values, fields=None):
    return [round(float(v), 6 if fields and fields[i].startswith('hand.rot') else 3) for i, v in enumerate(values)]


def main():
    fields = json.loads((OUT.parent / 'leftHandPoses.json').read_text('utf8'))['fields']
    frames, previous = {}, None
    for string in STRINGS:
        pressed, lifted = Frame(string).solve()
        turn = '' if previous is None else ' · 앞 현과 손바닥 방향 차이 %.1f°' % np.degrees(
            np.arccos(np.clip((np.trace(palm(previous).T @ palm(pressed)) - 1) / 2, -1, 1)))
        print(f'{string}현 손 틀: 누르는 자리 오차 최대 {contact_gap(string, pressed):.2f}mm · 드는 높이 '
              + '/'.join(f'{rise:.0f}' for rise in rises(pressed, lifted, 4)) + f'mm{turn}', flush=True)
        frames[f'{string}-{FRAME_POSITION}'] = (pressed, lifted)
        previous = pressed

    lifted_poses, heights = {}, []
    for key, pressed in POSES.items():
        count = int(key[-1])
        if count == 0:
            continue
        lifted_poses[key] = lift_fingers(key)
        heights += [(rise, key, k + 1) for k, rise in enumerate(rises(pressed, lifted_poses[key], count))]
    print('운지마다 든 손가락의 높이: 가장 낮은 것 %.1fmm (%s의 %d번), 중앙값 %.1fmm' % (*min(heights), np.median([h[0] for h in heights])))

    line = lambda key, values: f'    {json.dumps(key)}: {json.dumps(values)}'  # noqa: E731
    frame_lines = [
        f'    {json.dumps(key)}: {{\n      "pressed": {json.dumps(rounded(pressed, fields))},\n      "lifted": {json.dumps(rounded(lifted[:16]))}\n    }}'
        for key, (pressed, lifted) in frames.items()
    ]
    lift_lines = [line(key, rounded(values[: 4 * int(key[-1])])) for key, values in lifted_poses.items()]
    OUT.write_text(
        '{\n  "about": "연주하는 왼손의 자세. solveMotionPoses.py가 푼 값이고 단위와 순서는 leftHandPoses.json과 같다. '
        'frames: 현마다 손 틀 하나(pressed = 1~4번을 모두 누른 자세 32개, lifted = 모두 든 손가락 각도 16개). '
        'lifted: 운지마다 누르던 손가락 1~n번을 든 각도(손가락마다 4개)",\n'
        '  "frames": {\n' + ',\n'.join(frame_lines) + '\n  },\n  "lifted": {\n' + ',\n'.join(lift_lines) + '\n  }\n}\n',
        'utf8',
    )
    print(f'저장: {OUT.name}')


if __name__ == '__main__':
    main()
