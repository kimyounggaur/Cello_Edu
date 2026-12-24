/**
 * 공용 손의 뼈대에 자세를 입힌다. 두 손이 같은 손 파일을 쓰고, 왼손은 leftHand.ts가 뒤집어 놓는다.
 *
 * 관절 이름과 축은 WebXR 규칙이다: 손끝 쪽이 -Z, 손등 쪽이 +Y. 손바닥 쪽으로 굽는 것이 X축의 음수 회전이다.
 * 뼈만 돌리면 굽힌 마디가 꺼져 보이므로, 모델에 든 보정 모양 68개를 각도에 맞춰 섞는다(규칙은 모델의 extras.drivers).
 */
import { type Bone, MathUtils, Quaternion, type SkinnedMesh, Vector3 } from 'three';

export const FINGERS = ['index', 'middle', 'ring', 'pinky'] as const;

/**
 * 손 하나의 관절 각도 25개(도). 편 손에서 돌아간 만큼이다.
 * [손목 굽힘, 손목 옆 꺾임, 약지·새끼 손허리 굽힘, 엄지 뿌리 x·y·z, 엄지 가운데, 엄지 끝, 검지~새끼마다 (뿌리 굽힘, 벌림, 가운데 마디, 끝마디)]
 */
export type JointAngles = readonly number[];
export const JOINT_COUNT = 25;
/** 손가락 각도가 시작하는 자리. 손가락마다 네 개씩이다. */
export const FINGER_ANGLES = 9;

type Axis = 'x' | 'y' | 'z';
const LAYOUT: [joint: string, axis: Axis][] = [
  ['wrist', 'x'],
  ['wrist', 'y'],
  ['ring-finger-metacarpal', 'x'],
  ['pinky-finger-metacarpal', 'x'],
  ['thumb-metacarpal', 'x'],
  ['thumb-metacarpal', 'y'],
  ['thumb-metacarpal', 'z'],
  ['thumb-phalanx-proximal', 'x'],
  ['thumb-phalanx-distal', 'x'],
  ...FINGERS.flatMap((finger): [string, Axis][] => [
    [`${finger}-finger-phalanx-proximal`, 'x'],
    [`${finger}-finger-phalanx-proximal`, 'y'],
    [`${finger}-finger-phalanx-intermediate`, 'x'],
    [`${finger}-finger-phalanx-distal`, 'x'],
  ]),
];

/** 굽힘 보정 모양 하나의 세기를 정하는 규칙. 각도(도)는 편 손에서 잰다. */
export type ShapeDriver = { shape: string } & (
  | { type: 'ramp'; joint: string; axis: Axis; degrees: number[]; key: number }
  | { type: 'ramp-min'; joints: [string, string]; axis: Axis; degrees: number[]; key: number }
  | { type: 'product'; a: [string, Axis, number]; b: [string, Axis, number] }
);

/** degrees를 직선으로 이은 꺾은선에서 key번째 각도의 몫. 그 각도에서 1이고 이웃 각도에서 0이다. 끝을 조금 넘기면 1.12까지 는다. */
export function rampShare(angle: number, degrees: number[], key: number) {
  const last = degrees.length - 1;
  const sign = Math.sign(degrees[last]);
  const value = angle * sign;
  const at = (index: number) => degrees[index] * sign;
  if (value <= 0) return 0;
  if (value >= at(last)) return key === last ? Math.min(value / at(last), 1.12) : 0;
  const upper = degrees.findIndex((_, index) => value <= at(index));
  const share = (value - at(upper - 1)) / (at(upper) - at(upper - 1));
  if (key === upper) return share;
  return key === upper - 1 ? 1 - share : 0;
}

export type HandBones = ReturnType<typeof createHandBones>;

export function createHandBones(mesh: SkinnedMesh, drivers: ShapeDriver[]) {
  const joints = new Map(
    mesh.skeleton.bones.map((bone) => [bone.name, { bone, rest: bone.quaternion.clone(), turn: new Vector3() }]),
  );
  const jointOf = (name: string) => {
    const joint = joints.get(name);
    if (!joint) throw new Error(`손 모델에 ${name} 관절이 없어요`);
    return joint;
  };
  const angles = LAYOUT.map(([name, axis]) => ({ turn: jointOf(name).turn, axis }));
  const moving = [...new Set(LAYOUT.map(([name]) => name))].map(jointOf);
  const strengths = mesh.morphTargetInfluences ?? [];
  const shapes = drivers.map((driver) => {
    const index = mesh.morphTargetDictionary?.[driver.shape];
    if (index === undefined) throw new Error(`손 모델에 보정 모양 ${driver.shape}이(가) 없어요`);
    return { index, strength: strengthOf(driver) };
  });

  function strengthOf(driver: ShapeDriver): () => number {
    if (driver.type === 'product') {
      const share = ([name, axis, full]: [string, Axis, number]) => {
        const { turn } = jointOf(name);
        return () => MathUtils.clamp(turn[axis] / full, 0, 1.2);
      };
      const [a, b] = [share(driver.a), share(driver.b)];
      return () => a() * b();
    }
    const { axis, degrees, key } = driver;
    if (driver.type === 'ramp') {
      const { turn } = jointOf(driver.joint);
      return () => rampShare(turn[axis], degrees, key);
    }
    // 이웃한 두 손가락이 함께 굽은 만큼(덜 굽은 쪽)
    const [a, b] = driver.joints.map((name) => jointOf(name).turn);
    const sign = Math.sign(degrees[degrees.length - 1]);
    return () => rampShare(sign * Math.min(a[axis] * sign, b[axis] * sign), degrees, key);
  }

  const [rotation, direction] = [new Quaternion(), new Vector3()];
  return {
    mesh,
    bone: (name: string): Bone => jointOf(name).bone,

    /** 관절을 돌리고 보정 모양을 맞춘다. 손 전체를 놓는 일은 하지 않는다. */
    bend(pose: JointAngles) {
      angles.forEach(({ turn, axis }, index) => (turn[axis] = pose[index]));
      for (const { bone, rest, turn } of moving) {
        const angle = turn.length();
        bone.quaternion.copy(rest);
        if (angle < 1e-9) continue;
        direction.copy(turn).divideScalar(angle);
        bone.quaternion.multiply(rotation.setFromAxisAngle(direction, MathUtils.degToRad(angle)));
      }
      for (const { index, strength } of shapes) strengths[index] = strength();
    },
  };
}
