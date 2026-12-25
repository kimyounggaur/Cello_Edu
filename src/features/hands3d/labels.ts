/**
 * 왼손 위에 얹는 글자: 누른 손가락의 번호와 현의 이름.
 * 그림에 딸린 표시라서 화면낭독기에는 숨긴다(같은 내용을 화면의 글이 읽어 준다).
 */
import { type PerspectiveCamera, Vector3 } from 'three';
import type { StringId } from '../../lib/celloData';
import type { Lifts } from '../performance/timeline';
import { STRING_IDS, STRING_LINES, pointToGltf } from './celloGeometry';
import { FINGERS } from './handBones';
import type { LeftHand } from './leftHand';

/** 글자를 얹을 칸: 그 칸을 그린 카메라와, 무대에서 차지하는 자리(px, 위가 0) */
export interface LabelPane {
  camera: PerspectiveCamera;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 이보다 덜 들린 손가락에 번호를 붙인다. */
const LOW = 0.35;
/** 번호 동그라미의 지름과, 칸 가장자리에서 글자까지의 간격(px) */
const TAG = 21;
const EDGE = 14;

type Spot = [x: number, y: number];
const apart = ([x, y]: Spot, [a, b]: Spot) => Math.hypot(x - a, y - b);

export function createLabels(container: HTMLElement, hand: LeftHand) {
  const layer = document.createElement('div');
  layer.className = 'hand-3d-labels';
  layer.setAttribute('aria-hidden', 'true');
  const label = (text: string, className: string) => {
    const element = document.createElement('b');
    element.className = className;
    element.textContent = text;
    element.hidden = true;
    layer.append(element);
    return element;
  };
  const tags = FINGERS.map((_, i) => label(String(i + 1), 'hand-3d-finger'));
  const names = STRING_IDS.map((id) => label(id, 'hand-3d-string'));
  container.append(layer);

  const ends = STRING_IDS.map((id) => {
    const [nut, bridge] = [STRING_LINES[id].nut, STRING_LINES[id].bridge].map((p) => new Vector3(...pointToGltf(p)));
    return { nut, toward: bridge.sub(nut).normalize() };
  });
  const [tip, knuckle, point] = [new Vector3(), new Vector3(), new Vector3()];

  return {
    /** 장면을 그린 뒤마다 부른다. pane이 없으면 글자를 모두 감춘다. */
    update(pane: LabelPane | null, lifts: Lifts, glowing: StringId | null) {
      const { camera, left, top, width, height } = pane ?? { left: 0, top: 0, width: 0, height: 0 };
      const project = (at: Vector3): Spot => {
        at.project(camera as PerspectiveCamera);
        return [((at.x + 1) / 2) * width, ((1 - at.y) / 2) * height];
      };
      const put = (element: HTMLElement, spot: Spot | null) => {
        element.hidden = !spot;
        if (!spot) return;
        const [x, y] = [left + spot[0], top + spot[1]];
        element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      };

      // 번호는 손끝 바로 앞에 둔다. 멀리서 봐서 서로 겹치면 지금 소리를 정하는 손가락만 적는다.
      const spots = FINGERS.map((finger): Spot => {
        if (!pane) return [0, 0];
        const [x, y] = project(hand.where(`${finger}-finger-tip`, tip));
        const [a, b] = project(hand.where(`${finger}-finger-phalanx-distal`, knuckle));
        const length = Math.hypot(x - a, y - b) || 1;
        const reach = (Math.min(1, length / 14) * 17) / length;
        return [x + (x - a) * reach, y + (y - b) * reach];
      });
      const crowded = [1, 2, 3].some((i) => apart(spots[i], spots[i - 1]) < TAG);
      const stopping = lifts.reduce((last, lift, i) => (lift <= LOW ? i : last), -1);
      tags.forEach((tag, i) => put(tag, pane && lifts[i] <= LOW && (!crowded || i === stopping) ? spots[i] : null));

      // 현의 이름은 너트 가까이, 네 현이 모두 칸 안에 들어오는 첫 자리에 나란히 적는다.
      let row: Spot[] | null = null;
      for (let along = -0.012; pane && !row && along < 0.4; along += 0.004) {
        const spotsAt = ends.map(({ nut, toward }) => project(point.copy(toward).multiplyScalar(along).add(nut)));
        const fits = ([x, y]: Spot) => x > EDGE && x < width - EDGE && y > EDGE && y < height - EDGE;
        if (spotsAt.every(fits)) row = spotsAt;
      }
      if (row) {
        const length = apart(row[3], row[0]) || 1;
        const gap = Math.max(17, length / 3) / length;
        const [dx, dy] = [(row[3][0] - row[0][0]) * gap, (row[3][1] - row[0][1]) * gap];
        const center = [0, 1].map((k) => row!.reduce((sum, spot) => sum + spot[k], 0) / row!.length);
        row = row.map((_, i): Spot => [center[0] + dx * (i - 1.5), center[1] + dy * (i - 1.5)]);
      }
      names.forEach((name, i) => {
        put(name, row && row[i]);
        name.classList.toggle('glowing', STRING_IDS[i] === glowing);
      });
    },
    dispose: () => layer.remove(),
  };
}
