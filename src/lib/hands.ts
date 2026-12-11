/**
 * 손 모양 에셋(왼손 운지 PNG→WebP, 3D GLB)을 찾는 규칙.
 *
 * 에셋 id는 `{현}-{포지션}-{손가락}` — celloData의 NoteInfo(string.id, position.id, finger)에서 그대로 만들어진다.
 * 예) A현 1포지션 2번 손가락 = `A-p1-2`, D현 개방현 = `D-open-0`.
 * 매니페스트(src/data/hands/manifest.json)는 앱 번들에 넣지 않는다. 규칙은 hands.test.ts가 매니페스트와 대조해 보장한다.
 */
import { HANDS_IMAGE_VERSION, HANDS_MODEL_VERSION } from '../data/hands/assetVersion.generated';
import type { Finger, FingeringFinger, NoteInfo, StringId } from './celloData';

export type HandAssetId = string;

/** left: 왼손 클로즈업, both: 양손+첼로 */
export type HandImageView = 'left' | 'both';
/** right: 오른손(활) 자세, overview: 전신 자세 — 현마다 1장 */
export type HandPostureView = 'right' | 'overview';

/** 3D 모델 1개의 대략적인 크기(MB). 불러오기 전에 안내하는 용도. 실제 값은 1.09~1.10MiB. */
export const HAND_MODEL_APPROX_MB = 1.1;

export const FINGER_NAMES: Record<Finger, string> = { 1: '검지', 2: '중지', 3: '약지', 4: '새끼' };

const FINGERS: readonly Finger[] = [1, 2, 3, 4];

export function handAssetId(info: Pick<NoteInfo, 'string' | 'position' | 'finger'>): HandAssetId {
  return `${info.string.id}-${info.position.id}-${info.finger}`;
}

export function handImageUrl(view: HandImageView, id: HandAssetId): string {
  return `/hands/${view}/${id}.webp?v=${HANDS_IMAGE_VERSION}`;
}

export function handPostureUrl(view: HandPostureView, stringId: StringId): string {
  return `/hands/${view}/${stringId}.webp?v=${HANDS_IMAGE_VERSION}`;
}

/**
 * 3D 모델 주소. 기본은 같은 사이트의 /models/hands/ 이고,
 * `VITE_HANDS_GLB_BASE`(예: https://cdn.example.com/cello-hands)를 정하면 그쪽에서 받는다.
 * 모델 파일을 저장소 밖(CDN·Blob)으로 옮길 때 코드 수정 없이 쓰려는 설정이다.
 */
export function handModelUrl(id: HandAssetId): string {
  const base = import.meta.env.VITE_HANDS_GLB_BASE?.trim();
  const prefix = base ? base.replace(/\/+$/, '') : '/models/hands';
  return `${prefix}/${id}.glb?v=${HANDS_MODEL_VERSION}`;
}

/** 왼손 손가락별 상태. N번 손가락 자리는 1~N번이 모두 현을 누르고, 나머지는 지판 위에 떠 있다(개방현은 전부 떠 있음). */
export function handFingerStates(finger: FingeringFinger): { pressing: Finger[]; hovering: Finger[] } {
  return {
    pressing: FINGERS.filter((candidate) => candidate <= finger),
    hovering: FINGERS.filter((candidate) => candidate > finger),
  };
}

const joinFingers = (fingers: Finger[]) => fingers.map((finger) => `${finger}번 ${FINGER_NAMES[finger]}`).join('·');

/** 손 모양 이미지의 대체 텍스트(스크린리더용). 손가락 상태를 말로 풀어 쓴다. */
export function handAltText(info: Pick<NoteInfo, 'string' | 'position' | 'finger'>): string {
  const { pressing, hovering } = handFingerStates(info.finger);
  if (info.finger === 0) {
    return `${info.string.ko} 개방현. 왼손은 현을 누르지 않고 네 손가락 모두 지판 위에 떠 있습니다.`;
  }
  const head = `${info.string.ko} ${info.position.ko} ${info.finger}번 손가락(${FINGER_NAMES[info.finger]}) 자리.`;
  const pressed = `${joinFingers(pressing)}이 현을 누릅니다.`;
  const floating = hovering.length > 0 ? ` ${joinFingers(hovering)}은 떠 있습니다.` : '';
  return `${head} ${pressed}${floating}`;
}
