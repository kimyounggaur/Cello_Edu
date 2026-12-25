import { PerspectiveCamera, Vector3 } from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { POSITIONS } from '../../lib/celloData';
import { PIECES } from '../../lib/pieces';
import { cuesIn, handsIn } from '../../test/cues';
import { openHandModel } from '../../test/handModel';
import { STRING_IDS, openStringAt, pointToGltf } from './celloGeometry';
import { FINGERS } from './handBones';
import { type HandRig, createHandRig } from './handRig';
import { placeOf } from './leftHand';
import { FIXED, type View, carryView, fovFor, leftAnchor, splitPanes, viewOf } from './views';

describe('splitPanes', () => {
  test.each([
    [0, 0],
    [1, 1],
    [3, 3],
    [10, 3],
    [3, 10],
  ])('%i×%i처럼 너무 작은 캔버스에서는 빈 배열을 돌려준다', (width, height) => {
    expect(splitPanes(width, height)).toEqual([]);
  });

  test.each([
    [4, 4],
    [360, 420],
    [800, 400],
  ])('%i×%i에서는 두 칸 모두 양수 크기이고 캔버스 경계 안에 있다', (width, height) => {
    const panes = splitPanes(width, height);
    expect(panes).toHaveLength(2);
    for (const [x, y, w, h] of panes) {
      expect(w).toBeGreaterThan(0);
      expect(h).toBeGreaterThan(0);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(width);
      expect(y + h).toBeLessThanOrEqual(height);
    }
  });
});

/** 화면에 보이는 자리. 가운데가 (0, 0)이고 가장자리가 ±1이다. */
function onScreen(point: Vector3, view: View, aspect: number) {
  const camera = new PerspectiveCamera(fovFor(view, aspect), aspect, 0.05, 8);
  camera.up.copy(view.up);
  camera.position.copy(view.position);
  camera.lookAt(view.target);
  camera.updateMatrixWorld(true);
  const { x, y } = point.clone().project(camera);
  return { x, y, edge: Math.max(Math.abs(x), Math.abs(y)) };
}
/** 폰의 위아래 칸, 폰을 가로로 눕힌 칸, 넓은 화면 */
const ASPECTS = [0.75, 1.3, 2.2];

describe('시점', () => {
  let rig: HandRig;
  beforeAll(async () => {
    rig = createHandRig((await openHandModel()).scene);
  });
  const tips = () => FINGERS.map((finger) => rig.left.where(`${finger}-finger-tip`));

  test.each(PIECES)('$name: 왼손의 손끝과 활을 쥔 손이 어떤 화면 비율에서도 늘 자기 칸 안에 있다', (piece) => {
    const cues = cuesIn(piece, 0.8);
    const anchor = leftAnchor(cues.map(({ note }) => note.grip));
    const [left, leftPane, bow] = [viewOf('left', anchor), viewOf('leftPane', anchor), viewOf('bow')];
    const most = { tips: 0, grip: 0, wrist: 0 };
    for (let beat = -0.5; beat < cues[cues.length - 1].end; beat += 0.2) {
      rig.perform({ state: handsIn(cues, beat, 0.8) });
      for (const aspect of ASPECTS) {
        const edges = tips().flatMap((tip) => [left, leftPane].map((view) => onScreen(tip, view, aspect).edge));
        most.tips = Math.max(most.tips, ...edges);
        most.grip = Math.max(most.grip, onScreen(rig.grip().point, bow, aspect).edge);
        most.wrist = Math.max(most.wrist, onScreen(rig.right.where('wrist'), bow, aspect).edge);
      }
    }
    expect(most.tips).toBeLessThan(0.95);
    expect(most.grip).toBeLessThan(0.95);
    expect(most.wrist).toBeLessThan(0.97);
  });

  test.each([...POSITIONS.map(({ id }) => id), 'p1f', 'p1b'])(
    '%s: 왼손 시점이 손을 따라 올라가고 내려가서, 네 현의 손끝이 모두 화면 가운데에 든다',
    (shape) => {
      STRING_IDS.forEach((id, string) => {
        const grip = `${id}-${shape}`;
        rig.place({
          left: { ...placeOf(grip), lifts: [0, 0, 0, 0] },
          bow: { string, place: 0.5, hop: 0 },
          arm: { string, place: 0.5 },
        });
        for (const tip of tips()) expect(onScreen(tip, viewOf('left', leftAnchor([grip])), 1).edge).toBeLessThan(0.75);
      });
    },
  );

  test('자리를 옮기는 곡에서는 손이 오가는 만큼 넓게 본다. 한 포지션에 머물면 그대로다', () => {
    expect(leftAnchor(['D-p1', 'A-p1'])).toEqual({ point: new Vector3(), lean: 0, spread: 0 });
    const [fourth, both] = [leftAnchor(['A-p4']), leftAnchor(['A-p1', 'A-p4'])];
    expect(fourth.point.y).toBeLessThan(both.point.y); // 브릿지 쪽으로 내려간다
    expect(both.point.y).toBeLessThan(0);
    expect(both.spread).toBeGreaterThan(0.1);
  });

  test('활 잡은 손을 가까이 보는 시점은 어느 현에서나 같은 모습이다(활이 기운 만큼 함께 돈다)', () => {
    const seen = STRING_IDS.map((_, string) => {
      rig.place({
        left: { string: 0, first: 2, stretch: 0, lifts: [1, 1, 1, 1] },
        bow: { string, place: 0.5, hop: 0 },
        arm: { string, place: 0.5 },
      });
      const view = viewOf('grip', rig.grip());
      return ['index-finger-tip', 'pinky-finger-tip', 'thumb-tip', 'middle-finger-phalanx-proximal'].map((joint) =>
        onScreen(rig.right.where(joint), view, 1),
      );
    });
    seen.forEach((points) =>
      points.forEach(({ x, y, edge }, i) => {
        expect(edge).toBeLessThan(0.9);
        expect(Math.hypot(x - seen[0][i].x, y - seen[0][i].y)).toBeLessThan(0.25);
      }),
    );
  });

  test('정면에서는 현이 왼쪽부터 C·G·D·A로, 연주자의 눈에는 A·D·G·C로 보인다', () => {
    const order = (view: View) => {
      const x = Object.fromEntries(
        STRING_IDS.map((id) => [id, onScreen(new Vector3(...pointToGltf(openStringAt(id, -120))), view, 1).x]),
      );
      return [...STRING_IDS].sort((a, b) => x[a] - x[b]).join('');
    };
    for (const name of ['left', 'leftPane', 'bow', 'overview'] as const) expect(order(viewOf(name)), name).toBe('CGDA');
    expect(order(viewOf('eye'))).toBe('ADGC');
  });

  test('시점을 옮기면 돌려 보던 각도와 거리는 그대로이고, 보던 것과의 자리도 같다', () => {
    const anchor = { point: new Vector3(0.1, -0.2, 0.05), lean: 0.4, spread: 0 };
    const [from, to] = [viewOf('grip', FIXED), viewOf('grip', anchor)];
    carryView([from.position, from.target], FIXED, anchor);
    expect(from.position.distanceTo(to.position)).toBeLessThan(1e-9);
    expect(from.target.distanceTo(to.target)).toBeLessThan(1e-9);
  });
});
