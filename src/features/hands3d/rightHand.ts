/** 오른손: 활에 매달려 함께 움직인다. root는 활의 자식이어야 한다. */
import { Matrix4, type Object3D, Quaternion, Vector3 } from 'three';
import type { ArmPose } from './bowPath';
import type { HandBones } from './handBones';

export function createRightHand(bones: HandBones, root: Object3D) {
  root.matrixAutoUpdate = false;
  const wrist = bones.bone('wrist');
  const [at, turn, unit] = [new Vector3(), new Quaternion(), new Vector3(1, 1, 1)];
  const [inverse, place, parent] = [new Matrix4(), new Matrix4(), new Matrix4()];
  return {
    bones,
    root,
    wear({ at: position, turn: rotation, joints }: Pick<ArmPose, 'at' | 'turn' | 'joints'>) {
      bones.bend(joints);
      root.matrix.identity();
      root.updateMatrixWorld(true);
      if (root.parent) parent.copy(root.parent.matrixWorld).invert();
      inverse.multiplyMatrices(parent, wrist.matrixWorld).invert();
      place.compose(at.fromArray(position), turn.fromArray(rotation), unit);
      root.matrix.multiplyMatrices(place, inverse);
      root.updateMatrixWorld(true);
    },
    where: (joint: string, out = new Vector3()) => out.setFromMatrixPosition(bones.bone(joint).matrixWorld),
  };
}
export type RightHand = ReturnType<typeof createRightHand>;
