/**
 * 3D 모델 속의 두 손 · 활 · 현 · 소매를 움직이는 부분. WebGL 없이 돌아가서 테스트가 실제 모델 파일로 확인한다.
 *
 * 모델 파일에는 첼로와 공용 손(오른손) 하나가 있다. 왼손은 그 손을 복제해 뒤집어 쓰고, 활과 소매는 여기서 만든다.
 * 두 손의 상태는 몇 개의 숫자(HandsSpot)로만 다룬다. 자세를 섞는 일은 모두 그 숫자에서 하므로 손끝과 활의 접촉이 깨지지 않는다.
 */
import { type Material, type Mesh, type Object3D, Skeleton, type SkinnedMesh, Sphere, Vector3 } from 'three';
import type { PositionId, StringId } from '../../lib/celloData';
import type { Pose } from '../performance/player';
import type { PlannedNote } from '../performance/score';
import type { HandsState } from '../performance/timeline';
import { createBow } from './bowModel';
import { type BowSpot, armAt, bowSpotOf, placeBow } from './bowPath';
import { STRING_IDS, pointToGltf, stringBends } from './celloGeometry';
import { type ShapeDriver, createHandBones } from './handBones';
import { type LeftSpot, createLeftHand, frameOf, parseGrip } from './leftHand';
import { type HandsSpot, landing, moveSeconds, reachAt } from './reach';
import { createRightHand } from './rightHand';
import { type SleevePath, createSleeve } from './sleeve';
import type { Anchor } from './views';

const GLOWING_MATERIAL = 'SoundingString';
/** 왼 어깨의 자리(m). 앉은 어른을 기준으로 잡았다. */
const LEFT_SHOULDER = new Vector3(0.1, -0.065, -0.15);
/** 손 하나를 넉넉히 감싸는 공의 반지름(m) */
const HAND_RADIUS = 0.21;
/** 활을 잡은 손의 가운데(활 좌표, m) */
const GRIP_CENTER = new Vector3(0.055, 0.02, 0);
/** 현이 꺾이는 점들. 모델의 노드 이름 `String_X_…` */
const BEND_NODES = ['Stop1', 'Stop2', 'Stop3', 'Stop4', 'Start'];

/** finger번까지 눌렀을 때 현이 꺾이는 점 다섯(3D 좌표). 장면마다 다시 셈하지 않게 모아 둔다. */
const bends = new Map<string, Vector3[]>();
function bendsOf(id: StringId, position: PositionId, finger: number) {
  const key = `${id}-${position}-${finger}`;
  let points = bends.get(key);
  if (!points) {
    points = stringBends(id, position, finger).map((point) => new Vector3(...pointToGltf(point)));
    bends.set(key, points);
  }
  return points;
}

const armOf = ({ string, place }: BowSpot) => ({ string, place });

/** 연주 시간표의 상태 → 두 손이 있는 곳 */
export function spotOf({ grip, lifts, bow, arm }: HandsState): HandsSpot {
  const [from, to] = [parseGrip(grip.from), parseGrip(grip.to)];
  // 포지션이 다른 두 틀 사이를 옮기는 길은 아직 풀지 않았다(지금의 음계는 모두 1포지션이다).
  const string = from.position === to.position ? from.string + (to.string - from.string) * grip.travel : to.string;
  return { left: { position: to.position, string, lifts }, bow: bowSpotOf(bow), arm: armOf(bowSpotOf(arm)) };
}

/** 음 하나의 정지 자세: 손가락은 누르고 활은 한가운데를 댄 모습 */
export function stillSpot({ info, grip }: PlannedNote): HandsSpot {
  const bow = { string: STRING_IDS.indexOf(info.string.id), place: 0.5, hop: 0 };
  const lifts = [1, 2, 3, 4].map((finger) => Number(finger > info.finger)) as LeftSpot['lifts'];
  return { left: { ...parseGrip(grip), lifts }, bow, arm: armOf(bow) };
}

export const skinnedMeshIn = (root: Object3D) => {
  let mesh: SkinnedMesh | undefined;
  root.traverse((node) => {
    if ((node as SkinnedMesh).isSkinnedMesh) mesh = node as SkinnedMesh;
  });
  if (!mesh) throw new Error('3D 모델에 손이 없어요');
  return mesh;
};

/** 손을 하나 더 만든다. 정점 자료는 함께 쓰고 뼈대만 따로다. */
function twinOf(root: Object3D) {
  const copy = root.clone(true);
  const [from, to]: [Object3D[], Object3D[]] = [[], []];
  root.traverse((node) => from.push(node));
  copy.traverse((node) => to.push(node));
  const same = new Map(from.map((node, i) => [node, to[i]]));
  const [source, mesh] = [skinnedMeshIn(root), skinnedMeshIn(copy)];
  const bones = source.skeleton.bones.map((bone) => same.get(bone) as typeof bone);
  mesh.bind(new Skeleton(bones, source.skeleton.boneInverses), source.bindMatrix);
  mesh.morphTargetInfluences = [...(source.morphTargetInfluences ?? [])];
  return copy;
}

/** 두 소매가 보이는 데까지: 0 팔꿈치 앞 ~ 1 어깨 */
export type SleeveReach = Record<'left' | 'right', number>;
export type HandRig = ReturnType<typeof createHandRig>;

export function createHandRig(model: Object3D) {
  const nodeOf = (name: string) => {
    const node = model.getObjectByName(name);
    if (!node) throw new Error(`3D 모델에 ${name}이(가) 없어요`);
    return node;
  };

  // ── 두 손 · 활 · 소매 ──
  const rightRoot = nodeOf('MasterHand_R');
  const { drivers } = rightRoot.userData as { drivers: ShapeDriver[] };
  const leftRoot = twinOf(rightRoot);
  leftRoot.name = 'LeftHand';
  const bow = createBow();
  bow.matrixAutoUpdate = false;
  bow.add(rightRoot);
  const handOf = (root: Object3D) => createHandBones(skinnedMeshIn(root), drivers);
  const left = createLeftHand(handOf(leftRoot), leftRoot);
  const right = createRightHand(handOf(rightRoot), rightRoot);
  const sleeves = { left: createSleeve({ left: true }), right: createSleeve({ left: false }) };
  model.add(leftRoot, bow, sleeves.left.mesh, sleeves.right.mesh);

  // three.js가 구해 두는 경계는 첫 자세에 머물러 있어, 그대로 두면 손이 화면에서 사라질 수 있다.
  // 손을 감싸는 공을 손과 함께 움직이는 메시 좌표에 두면 늘 맞고, 손이 없는 칸에서는 그리지 않는다.
  model.updateMatrixWorld(true);
  for (const { bones, where } of [left, right]) {
    const { mesh } = bones;
    mesh.boundingSphere = new Sphere(mesh.worldToLocal(where('middle-finger-phalanx-proximal')), HAND_RADIUS);
  }

  const path: SleevePath = {
    wrist: new Vector3(),
    forearm: new Vector3(),
    side: new Vector3(),
    shoulder: new Vector3(),
  };
  const dress = (hand: typeof left | typeof right, sleeve: typeof sleeves.left, reach: number) => {
    hand.where('wrist', path.wrist);
    hand.where('forearm', path.forearm);
    path.side.setFromMatrixColumn(hand.bones.bone('forearm').matrixWorld, 0);
    sleeve.follow(path, reach);
  };

  // ── 현 ──
  const strings = STRING_IDS.map((id) => {
    const sounding = nodeOf(`String_${id}_Sounding`) as Mesh;
    return {
      id,
      sounding,
      plain: (nodeOf(`String_${id}`) as Mesh).material as Material,
      points: BEND_NODES.map((name) => nodeOf(`String_${id}_${name}`)),
    };
  });
  const glowing = strings
    .map(({ sounding }) => sounding.material as Material)
    .find(({ name }) => name === GLOWING_MATERIAL);
  if (!glowing) throw new Error('3D 모델에 금빛 현의 재질이 없어요');
  /** 현은 손끝이 내려온 만큼 눌린다. 손이 옆 현으로 옮겨 가는 동안에는 펴져 있다. */
  const press = ({ string, position, lifts }: LeftSpot) => {
    strings.forEach(({ id, points }, i) => {
      points.forEach((point, j) => point.position.copy(bendsOf(id, position, 0)[j]));
      if (Math.abs(string - i) > 0.02) return;
      const { touch } = frameOf(i, position);
      lifts.forEach((lift, f) => {
        const push = 1 - lift / touch[f];
        if (push > 0) points.forEach((point, j) => point.position.lerp(bendsOf(id, position, f + 1)[j], push));
      });
    });
  };

  let sounding: StringId | null = null;
  let highlighted = true;
  const paint = () => {
    for (const { id, sounding: mesh, plain } of strings)
      mesh.material = highlighted && id === sounding ? glowing : plain;
  };
  const ring = (id: StringId | null) => {
    if (id === sounding) return;
    sounding = id;
    paint();
  };

  // ── 두 손을 놓기 ──
  let shown: HandsSpot | undefined;
  /** 두 소매가 보이는 데까지 */
  let reaches: SleeveReach = { left: 0.3, right: 1 };
  const place = (spot: HandsSpot) => {
    shown = spot;
    left.wear(spot.left);
    press(spot.left);
    path.shoulder.copy(LEFT_SHOULDER);
    dress(left, sleeves.left, reaches.left);

    placeBow(spot.bow, bow.matrix);
    bow.updateMatrixWorld(true);
    // 손은 활에 붙어 있고, 손목이 굽은 정도와 어깨는 조금 앞서 가는 팔을 따른다.
    const hold = armAt(spot.bow);
    const ahead = armAt(spot.arm);
    right.wear({ ...hold, joints: [...ahead.joints.slice(0, 2), ...hold.joints.slice(2)] });
    path.shoulder.fromArray(ahead.shoulder);
    dress(right, sleeves.right, reaches.right);
    model.updateMatrixWorld();
  };

  /** 출발한 곳. hold()로 붙잡아 둔다. */
  let origin: HandsSpot | undefined;
  return {
    left,
    right,
    bow,
    sleeves,
    place,
    /** 지금 보이는 두 손 */
    get shown() {
      return shown;
    },
    /** 금빛으로 표시한 현 */
    get glowing() {
      return highlighted ? sounding : null;
    },
    /** 활을 잡은 손의 자리와, 활이 현을 축으로 기운 각도. 손을 가까이 보는 시점이 여기에 붙는다. */
    grip(): Anchor {
      const { elements } = bow.matrixWorld;
      return { point: GRIP_CENTER.clone().applyMatrix4(bow.matrixWorld), lean: Math.atan2(-elements[2], elements[0]) };
    },

    /** 음 하나의 정지 자세를 보여 준다. */
    show(note: PlannedNote) {
      place(stillSpot(note));
      ring(note.info.string.id);
    },

    /**
     * 연주 중의 한 순간을 보여 준다. 첫 소리가 나기 전(reach가 있을 때)에는 붙잡아 둔 자리에서 첫 음의 자리로 가는 길이다.
     * @param keepPressed 이미 누르고 있는 손가락을 떼지 않고 이어 갈지
     */
    perform({ state, reach }: Pick<Pose, 'state' | 'reach'>, keepPressed = true) {
      const now = spotOf(state);
      place(
        reach && origin ? reachAt(origin, now, spotOf(reach.goal), reach.passed, reach.total, { keepPressed }) : now,
      );
      ring(state.sounding);
    },

    /** 재생기가 길을 주지 않을 때(처음으로 · 음계 바꾸기): 붙잡아 둔 자리에서 state까지 스스로 이어 간다. */
    settle(state: HandsState, passed: number, total: number) {
      const goal = spotOf(state);
      place(origin ? reachAt(origin, landing(goal, passed, total), goal, passed, total, { keepPressed: true }) : goal);
      ring(state.sounding);
    },

    /** 지금 보이는 자리를 출발점으로 붙잡아 두고, state까지 가는 데 걸릴 시간(초)을 돌려준다. */
    hold(state: HandsState) {
      origin = shown;
      return origin ? moveSeconds(origin, spotOf(state)) : 0;
    },

    setSoundingHighlight(on: boolean) {
      highlighted = on;
      paint();
    },
    setSleeveReach(next: SleeveReach) {
      reaches = next;
      if (shown) place(shown);
    },
    setRightHandVisible(visible: boolean) {
      bow.visible = visible;
      sleeves.right.mesh.visible = visible;
    },
  };
}
