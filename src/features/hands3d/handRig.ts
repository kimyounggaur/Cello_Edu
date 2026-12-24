/**
 * 3D 모델 속의 손·활·현을 움직이는 부분. WebGL 없이 돌아가서 테스트가 실제 모델 파일로 확인한다.
 *
 * 모델 파일 하나에 첼로, 뼈대 달린 왼손, 활을 든 오른손이 있고, 자세는 시간표(애니메이션) 세 개에 들어 있다(scripts/hands/).
 *  - Fingerings: t초가 t번째 운지(extras.poses)의 정지 자세다. 현의 꺾임, 활의 자리, 카메라도 여기 있다.
 *  - Lifted: 같은 순서로, 누르던 손가락을 제자리 위로 든 모습이다. 두 시간표를 섞으면 손가락이 오르내린다.
 *  - Frames: 현마다 하나인 손 틀(extras.frames.ids). 짝수 초가 네 손가락을 모두 누른 모습, 그다음 홀수 초가 모두 든 모습이다.
 * 시간을 흘려 재생하면 엉뚱한 자세를 지나가므로, 필요한 칸의 값을 꺼내 직접 섞는다.
 */
import { AnimationClip, type KeyframeTrack, type Material, type Mesh, type Object3D, Quaternion, Vector3 } from 'three';
import type { StringId } from '../../lib/celloData';
import type { HandsState } from '../performance/timeline';
import { type Placement, createBowPath } from './bowPath';

const STRING_IDS: StringId[] = ['C', 'G', 'D', 'A'];
const GLOWING_MATERIAL = 'SoundingString';
const FINGER_BONES = ['index', 'middle', 'ring', 'pinky'].map((name) => `L_${name}-finger-phalanx-`);

interface ModelInfo {
  poses: string[];
  clip: string;
  lifted: string;
  frames: { clip: string; ids: string[] };
}

/** 트랙 하나를 "몇 번째 칸의 값"으로 읽는다. */
const vectorAt = (track: KeyframeTrack, key: number, out: Vector3) => out.fromArray(track.values, key * 3);
const quaternionAt = (track: KeyframeTrack, key: number, out: Quaternion) => out.fromArray(track.values, key * 4);

interface Joint {
  node: Object3D;
  /** 0~3 = 검지~새끼의 마디, -1 = 손바닥·엄지·손목 */
  finger: number;
  /** 시간표마다의 회전 트랙. Lifted에는 손가락 마디만 있다. */
  tracks: Map<AnimationClip, KeyframeTrack>;
  held: Quaternion;
}

/** 왼손의 모습 하나: 관절 회전과 손 전체의 자리를 어느 시간표의 몇 번째 칸에서 읽을지 */
interface Grip {
  pressed: { clip: AnimationClip; key: number };
  lifted: { clip: AnimationClip; key: number };
  /** 보정 모양의 세기를 읽을 운지. 손 틀은 뼈만으로 모양이 맞아 쓰지 않는다. */
  shapes: number | null;
}

export interface HandRig {
  /** 운지 하나의 정지 자세를 장면에 적용한다. id는 `{현}-{포지션}-{손가락}`. 모델에 없는 id면 던진다. */
  show: (assetId: string) => void;
  /**
   * 연주 중의 한 순간을 적용한다. settle이 1보다 작으면 hold()로 붙잡아 둔 모습에서 그만큼만 옮겨 간다
   * (음을 건너뛰거나 처음으로 돌아갈 때 손이 순간 이동하지 않게).
   */
  perform: (state: HandsState, settle?: number) => void;
  hold: () => void;
  /** 소리 나는 현(손가락~브릿지)의 금빛 표시를 켜고 끈다. */
  setSoundingHighlight: (on: boolean) => void;
  /** 현마다 활이 닿는 점(월드 좌표) */
  bowContacts: Record<StringId, Vector3>;
}

export function createHandRig(model: Object3D, clips: AnimationClip[]): HandRig {
  const info = model.getObjectByName('CelloFingering')?.userData as ModelInfo | undefined;
  const clipOf = (name?: string) => {
    const clip = name === undefined ? undefined : AnimationClip.findByName(clips, name);
    if (!clip) throw new Error('3D 모델에 운지 시간표가 없어요');
    return clip;
  };
  const [fingerings, lifted, frames] = [clipOf(info?.clip), clipOf(info?.lifted), clipOf(info?.frames?.clip)];
  const { poses, frames: frameInfo } = info as ModelInfo;

  const nodeOf = (name: string) => {
    const node = model.getObjectByName(name);
    if (!node) throw new Error(`3D 모델에 ${name}이(가) 없어요`);
    return node;
  };
  const trackOf = (clip: AnimationClip, name: string) => {
    const track = clip.tracks.find((candidate) => candidate.name === name);
    if (!track) throw new Error(`3D 모델의 ${clip.name}에 ${name}이(가) 없어요`);
    return track;
  };
  const keyOf = (assetId: string) => {
    const key = poses.indexOf(assetId);
    if (key < 0) throw new Error(`3D 모델에 없는 운지예요: ${assetId}`);
    return key;
  };

  // ── 움직이는 것들 ──
  const joints: Joint[] = fingerings.tracks
    .filter(({ name }) => name.startsWith('L_') && name.endsWith('.quaternion'))
    .map(({ name }) => {
      const nodeName = name.slice(0, name.lastIndexOf('.'));
      const finger = FINGER_BONES.findIndex((prefix) => nodeName.startsWith(prefix));
      const used = finger < 0 ? [fingerings, frames] : [fingerings, frames, lifted];
      const tracks = new Map(used.map((clip) => [clip, trackOf(clip, name)]));
      return { node: nodeOf(nodeName), finger, tracks, held: new Quaternion() };
    });
  const forearm = {
    node: nodeOf('L_forearm'),
    tracks: new Map([fingerings, frames].map((clip) => [clip, trackOf(clip, 'L_forearm.position')])),
    held: new Vector3(),
  };
  const stringPoints = fingerings.tracks
    .filter(({ name }) => name.startsWith('String_'))
    .map((track) => ({ node: nodeOf(track.name.slice(0, track.name.lastIndexOf('.'))), track }));
  const cameras = fingerings.tracks
    .filter(({ name }) => name.startsWith('Cam_'))
    .map((track) => ({ node: nodeOf(track.name.slice(0, track.name.lastIndexOf('.'))), track }));
  const strengths = (nodeOf('LeftHand') as Mesh).morphTargetInfluences ?? [];
  const strengthTrack = trackOf(fingerings, 'LeftHand.morphTargetInfluences');

  const bowRig = nodeOf('BowRig');
  const bowPosition = trackOf(fingerings, 'BowRig.position');
  const bowRotation = trackOf(fingerings, 'BowRig.quaternion');
  const bowHeld: Placement = { position: new Vector3(), quaternion: new Quaternion() };
  const bowPath = createBowPath(
    Object.fromEntries(
      STRING_IDS.map((id) => {
        const key = keyOf(`${id}-open-0`);
        const position = vectorAt(bowPosition, key, new Vector3());
        return [id, { position, quaternion: quaternionAt(bowRotation, key, new Quaternion()) }];
      }),
    ) as Record<StringId, Placement>,
  );

  const strings = STRING_IDS.map((id) => ({
    id,
    sounding: model.getObjectByName(`String_${id}_Sounding`) as Mesh | undefined,
    plain: (model.getObjectByName(`String_${id}`) as Mesh | undefined)?.material as Material | undefined,
  }));
  const glowing = strings
    .map(({ sounding }) => sounding?.material as Material | undefined)
    .find((material) => material?.name === GLOWING_MATERIAL);

  let sounding: string | null = null;
  let highlighted = true;
  const paintStrings = () => {
    for (const { id, sounding: mesh, plain } of strings) {
      const material = highlighted && id === sounding ? glowing : plain;
      if (mesh && material) mesh.material = material;
    }
  };

  const grips = new Map<string, Grip>();
  const gripOf = (id: string): Grip => {
    let grip = grips.get(id);
    if (!grip) {
      const frame = frameInfo.ids.indexOf(id);
      if (frame >= 0) {
        const [pressed, up] = [2 * frame, 2 * frame + 1].map((key) => ({ clip: frames, key }));
        grip = { pressed, lifted: up, shapes: null };
      } else {
        const key = keyOf(id);
        grip = { pressed: { clip: fingerings, key }, lifted: { clip: lifted, key }, shapes: key };
      }
      grips.set(id, grip);
    }
    return grip;
  };

  const [here, there, raised] = [new Quaternion(), new Quaternion(), new Quaternion()];
  const [va, vb] = [new Vector3(), new Vector3()];
  /** 손 틀 하나에서 손가락들이 lifts만큼 들렸을 때의 관절 회전 */
  const jointAt = ({ finger, tracks }: Joint, grip: Grip, lifts: HandsState['lifts'], out: Quaternion) => {
    quaternionAt(tracks.get(grip.pressed.clip)!, grip.pressed.key, out);
    const lift = finger < 0 ? 0 : lifts[finger];
    return lift > 0 ? out.slerp(quaternionAt(tracks.get(grip.lifted.clip)!, grip.lifted.key, raised), lift) : out;
  };
  const forearmAt = ({ pressed }: Grip, out: Vector3) => vectorAt(forearm.tracks.get(pressed.clip)!, pressed.key, out);
  const strengthAt = ({ shapes }: Grip, i: number) =>
    shapes === null ? 0 : strengthTrack.values[shapes * strengths.length + i];

  return {
    bowContacts: bowPath.contacts,

    show(assetId) {
      const key = keyOf(assetId);
      const grip = gripOf(assetId);
      for (const joint of joints) jointAt(joint, grip, [0, 0, 0, 0], joint.node.quaternion);
      forearmAt(grip, forearm.node.position);
      for (let i = 0; i < strengths.length; i += 1) strengths[i] = strengthAt(grip, i);
      for (const { node, track } of [...stringPoints, ...cameras]) vectorAt(track, key, node.position);
      vectorAt(bowPosition, key, bowRig.position);
      quaternionAt(bowRotation, key, bowRig.quaternion);
      [sounding] = assetId.split('-');
      paintStrings();
      model.updateMatrixWorld(true);
    },

    perform(state, settle = 1) {
      const { travel } = state.grip;
      const [from, to] = [gripOf(state.grip.from), gripOf(state.grip.to)];
      for (const joint of joints) {
        const { quaternion } = joint.node;
        jointAt(joint, to, state.lifts, there);
        if (travel < 1) quaternion.slerpQuaternions(jointAt(joint, from, state.lifts, here), there, travel);
        else quaternion.copy(there);
        if (settle < 1) quaternion.slerpQuaternions(joint.held, here.copy(quaternion), settle);
      }
      forearm.node.position.lerpVectors(forearmAt(from, va), forearmAt(to, vb), travel);
      if (settle < 1) forearm.node.position.lerp(forearm.held, 1 - settle);
      for (let i = 0; i < strengths.length; i += 1)
        strengths[i] = strengthAt(from, i) * (1 - travel) + strengthAt(to, i) * travel;

      const [bent, next] = [keyOf(state.strings.from), keyOf(state.strings.to)];
      for (const { node, track } of stringPoints)
        node.position.lerpVectors(vectorAt(track, bent, va), vectorAt(track, next, vb), state.strings.mix);

      bowPath.place(state.bow, bowRig);
      if (settle < 1) {
        // 멀리 옮길 때는 현을 긁지 않게 살짝 들었다가 놓는다.
        const far = bowHeld.position.distanceTo(bowRig.position) > 0.03;
        bowRig.position.lerp(bowHeld.position, 1 - settle);
        bowRig.quaternion.slerpQuaternions(bowHeld.quaternion, here.copy(bowRig.quaternion), settle);
        if (far)
          bowRig.position.addScaledVector(
            va.set(0, 1, 0).applyQuaternion(bowRig.quaternion),
            0.03 * Math.sin(Math.PI * settle),
          );
      }

      if (sounding !== state.sounding) {
        ({ sounding } = state);
        paintStrings();
      }
      model.updateMatrixWorld(true);
    },

    hold() {
      for (const { node, held } of joints) held.copy(node.quaternion);
      forearm.held.copy(forearm.node.position);
      bowHeld.position.copy(bowRig.position);
      bowHeld.quaternion.copy(bowRig.quaternion);
    },

    setSoundingHighlight(on) {
      highlighted = on;
      paintStrings();
    },
  };
}
