/** 3D 보기의 시점: 어디서 어디를 얼마나 넓게 보는지. 그리지 않으므로 테스트가 실제 모델로 확인한다. */
import { Box3, type Mesh, type Object3D, type PerspectiveCamera, type SkinnedMesh, Sphere, Vector3 } from 'three';

export type HandCameraName = 'left' | 'right' | 'both' | 'overview';
/** 카메라 하나로 보는 시점. 양손(both)은 화면을 둘로 나눠 두 시점을 함께 그린다. */
export type SingleView = Exclude<HandCameraName, 'both'>;

export const HAND_CAMERAS: Record<HandCameraName, { label: string }> = {
  left: { label: '왼손' },
  right: { label: '오른손' },
  both: { label: '양손' },
  overview: { label: '전체' },
};

/** 모델에 들어 있는 카메라. 손 모양 그림(PNG)과 같은 구도다. */
export const MODEL_CAMERAS: Record<SingleView, { node: string; focus: string[] }> = {
  left: { node: 'Cam_LeftHand', focus: ['LeftHand'] },
  right: { node: 'Cam_RightHand', focus: ['RightHand', 'Bow'] },
  overview: { node: 'Cam_Overview', focus: [] },
};

export interface View {
  position: Vector3;
  /** 돌려 볼 때의 중심 */
  target: Vector3;
  /** target 깊이에서 화면에 꼭 들어와야 하는 폭과 높이(m) */
  width: number;
  height: number;
}

/** 화면 비율이 어떻든 view가 정한 폭과 높이가 모두 들어오는 세로 화각(도) */
export function fovFor({ position, target, width, height }: View, aspect: number) {
  const seen = Math.max(height, width / aspect);
  return (2 * Math.atan(seen / 2 / position.distanceTo(target)) * 180) / Math.PI;
}

/**
 * 이름 붙은 노드들을 감싸는 상자(이름이 없으면 모델 전체).
 * 뼈대 달린 메시는 관절의 자리로 어림한다 — three.js가 구해 두는 상자는 처음 자세 그대로 남고, 다시 구하려면 정점을 모두 계산해야 한다.
 */
function boundsOf(root: Object3D, names: string[]): Box3 {
  const box = new Box3();
  const point = new Vector3();
  const targets = names.map((name) => root.getObjectByName(name)).filter((node): node is Object3D => Boolean(node));
  for (const target of targets.length > 0 ? targets : [root]) {
    target.traverse((node) => {
      const { isSkinnedMesh, skeleton } = node as SkinnedMesh;
      if (isSkinnedMesh) for (const bone of skeleton.bones) box.expandByPoint(bone.getWorldPosition(point));
      else if ((node as Mesh).isMesh) box.union(new Box3().setFromObject(node));
    });
  }
  return box;
}

/**
 * 모델의 카메라를 그대로 쓰되, 돌려 볼 중심(target)은 "카메라가 보는 방향으로, 대상까지의 깊이만큼" 간 점으로 잡는다.
 * 그래야 처음 화면이 손 모양 그림과 같은 구도이면서 손을 중심으로 돌려 볼 수 있다.
 */
export function modelView(root: Object3D, name: SingleView): View {
  const { node: nodeName, focus } = MODEL_CAMERAS[name];
  const node = root.getObjectByName(nodeName) as PerspectiveCamera | undefined;
  if (!node) throw new Error(`3D 모델에 ${nodeName}이(가) 없어요`);
  root.updateWorldMatrix(true, true);
  const position = node.getWorldPosition(new Vector3());
  const forward = node.getWorldDirection(new Vector3()).normalize();
  const center = boundsOf(root, focus).getCenter(new Vector3());
  const depth = Math.max(center.sub(position).dot(forward), 0.05);
  const height = 2 * depth * Math.tan((node.fov * Math.PI) / 360);
  return { position, target: position.clone().addScaledVector(forward, depth), width: height * node.aspect, height };
}

/**
 * 연주하는 왼손을 보는 방향: C현 쪽 옆, 조금 위에서 내려다본다.
 * 앞에서 곧장 보면 손가락이 서로 가려, 어느 손가락이 들리고 닿는지 보이지 않는다.
 */
const LEFT_DIRECTION = new Vector3(-0.73, 0.49, 0.48).normalize();
const LEFT_DISTANCE = 0.62;
const SKIN = 0.012; // 관절에서 살갗까지

/** 왼손 관절의 자리(팔뚝은 빼고). 여러 자세의 점을 모아 leftHandView에 넘기면 그 자세들이 모두 들어오는 시점이 된다. */
export function leftHandPoints(root: Object3D): Vector3[] {
  const points: Vector3[] = [];
  root.getObjectByName('L_wrist')?.traverse((node) => points.push(node.getWorldPosition(new Vector3())));
  return points;
}

/**
 * 왼손 전체(팔뚝 끝까지)를 감싸는 공. 자세를 바꾼 뒤 follow를 부르면 손을 따라간다.
 * three.js가 구해 두는 공은 첫 자세에 머물러 있어서, 그것으로 화면 밖인지 가리면 보여야 할 손이 사라진다.
 */
export function leftHandBall(root: Object3D) {
  const palm = root.getObjectByName('L_middle-finger-metacarpal');
  if (!palm) throw new Error('3D 모델에 왼손 뼈대가 없어요');
  const ball = new Sphere(new Vector3(), 0.22);
  const follow = () => void palm.getWorldPosition(ball.center);
  follow();
  return { ball, follow };
}

/** 연주하는 왼손: 손가락이 현에서 들리고 닿는 것이 옆에서 보이는 시점 */
export function leftHandView(points: Vector3[]): View {
  const right = new Vector3(0, 1, 0).cross(LEFT_DIRECTION).normalize();
  const up = LEFT_DIRECTION.clone().cross(right);
  const seen = new Box3().setFromPoints(
    points.map((point) => new Vector3(point.dot(right), point.dot(up), point.dot(LEFT_DIRECTION))),
  );
  const center = seen.getCenter(new Vector3());
  const size = seen.getSize(new Vector3());
  const target = right.multiplyScalar(center.x).addScaledVector(up, center.y).addScaledVector(LEFT_DIRECTION, center.z);
  return {
    target,
    position: target.clone().addScaledVector(LEFT_DIRECTION, LEFT_DISTANCE),
    width: (size.x + 2 * SKIN) * 1.12,
    height: (size.y + 2 * SKIN) * 1.06,
  };
}

/** 활을 보는 방향과 거리(m), 손이 오가는 범위(m) */
const BOW_OFFSET = new Vector3(-0.25, 0.32, 1.05);
const BOW_RANGE = { width: 0.88, height: 0.4 };
/** 활이 닿는 점에서 손 쪽(프로그 쪽)으로 이만큼 옮긴 곳을 가운데로 둔다. */
const TOWARD_HAND = 0.29;

/** 연주하는 오른손과 활: 활을 긋는 동안 손이 오가는 길이 모두 들어오는 시점. contacts는 활이 닿는 현들의 점이다. */
export function bowView(contacts: Vector3[]): View {
  const target = new Box3().setFromPoints(contacts).getCenter(new Vector3());
  target.x -= TOWARD_HAND;
  return { target, position: target.clone().add(BOW_OFFSET), ...BOW_RANGE };
}

/** 양손 보기의 두 칸 [x, y, 폭, 높이]. WebGL처럼 아래가 0이다. 넓은 화면은 좌우로, 아니면 위아래로 나눈다. */
export function splitPanes(width: number, height: number): [number, number, number, number][] {
  if (width < 4 || height < 4) return [];
  if (width / height >= 1.6) {
    const left = Math.round(width * 0.42);
    return [
      [0, 0, left - 1, height],
      [left + 1, 0, width - left - 1, height],
    ];
  }
  const top = Math.round(height * 0.56);
  return [
    [0, height - top + 1, width, top - 1],
    [0, 0, width, height - top - 1],
  ];
}
