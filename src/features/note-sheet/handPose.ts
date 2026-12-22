/**
 * 손 모양 3D 모델의 운지(자세)를 바꾸는 부분. WebGL 없이 돌아가서 테스트가 실제 모델 파일로 확인한다.
 *
 * 모델 파일 하나에 첼로, 뼈대 달린 왼손, 활을 든 오른손과 운지 84개의 시간표가 들어 있다(scripts/hands/buildHandModel.mjs).
 *  - 맨 위 노드의 extras.poses가 운지 id 84개이고, 시간표(extras.clip)의 t초가 t번째 운지다.
 *  - 소리 나는 현의 금빛 재질(SoundingString)은 첫 운지의 현에만 끼워져 있어, 운지가 바뀌면 옮겨 끼운다.
 */
import { AnimationClip, AnimationMixer, type Material, type Mesh, type Object3D } from 'three';

const STRING_IDS = ['C', 'G', 'D', 'A'] as const;
const GLOWING_MATERIAL = 'SoundingString';

export interface HandPoser {
  /** 운지 하나를 장면에 적용한다. id는 `{현}-{포지션}-{손가락}`. 모델에 없는 id면 던진다. */
  show: (assetId: string) => void;
  /** 소리 나는 현(손가락~브릿지)의 금빛 표시를 켜고 끈다. */
  setSoundingHighlight: (on: boolean) => void;
}

const findMesh = (root: Object3D, name: string) => root.getObjectByName(name) as Mesh | undefined;

export function createHandPoser(model: Object3D, clips: AnimationClip[]): HandPoser {
  const root = model.getObjectByName('CelloFingering');
  const poses = (root?.userData.poses ?? []) as string[];
  const clip = AnimationClip.findByName(clips, root?.userData.clip as string);
  if (!clip || poses.length === 0) throw new Error('3D 모델에 운지 시간표가 없어요');

  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip).play();

  const strings = STRING_IDS.map((id) => ({
    id,
    sounding: findMesh(model, `String_${id}_Sounding`),
    plain: findMesh(model, `String_${id}`)?.material as Material | undefined,
  }));
  const glowing = strings
    .map(({ sounding }) => sounding?.material as Material | undefined)
    .find((material) => material?.name === GLOWING_MATERIAL);

  let stringId = '';
  let highlighted = true;
  const paintStrings = () => {
    for (const { id, sounding, plain } of strings) {
      const material = highlighted && id === stringId ? glowing : plain;
      if (sounding && material) sounding.material = material;
    }
  };

  return {
    show(assetId) {
      const index = poses.indexOf(assetId);
      if (index < 0) throw new Error(`3D 모델에 없는 운지예요: ${assetId}`);
      action.time = index;
      mixer.update(0);
      model.updateMatrixWorld(true);
      [stringId] = assetId.split('-');
      paintStrings();
    },
    setSoundingHighlight(on) {
      highlighted = on;
      paintStrings();
    },
  };
}
