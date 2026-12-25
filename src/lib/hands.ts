/**
 * 손 모양 에셋(왼손 운지 그림, 3D 모델)을 찾는 규칙.
 *
 * 에셋 id는 `{현}-{포지션}-{손가락}` — celloData의 NoteInfo(string.id, position.id, finger)에서 그대로 만들어진다.
 * 예) A현 1포지션 2번 손가락 = `A-p1-2`, D현 개방현 = `D-open-0`. 벌린 손은 `D-p1f-2`처럼 적고, 그림 없이 3D로만 보여 준다.
 * 매니페스트(src/data/hands/manifest.json)는 앱 번들에 넣지 않는다. 규칙은 hands.test.ts가 매니페스트와 대조해 보장한다.
 */
import { HANDS_IMAGE_VERSION, HANDS_MODEL_VERSION } from '../data/hands/assetVersion.generated';
import {
  type AnyPlacement,
  type Finger,
  type FingeringFinger,
  type NoteInfo,
  STRETCH_MARKS,
  STRETCH_NAMES,
  type StringId,
  openPlacementsForPc,
  placementToNoteInfo,
  placementsForMidi,
  sortPlacements,
} from './celloData';

export type HandAssetId = string;

/** left: 왼손 클로즈업, both: 양손+첼로 */
export type HandImageView = 'left' | 'both';
/** right: 오른손(활) 자세, overview: 전신 자세 — 현마다 1장 */
export type HandPostureView = 'right' | 'overview';

/**
 * "3D로 보기" 버튼 옆에 적는 내려받기 크기(MB): 3D 모델 하나(1.8MB) + three.js 조각(gzip 0.2MB).
 * 처음 한 번만 받으면 운지 84개를 모두 볼 수 있다. 모델 크기가 바뀌면 같이 갱신한다(hands.test.ts가 확인한다).
 */
export const HAND_3D_DOWNLOAD_MB = 2;

export const FINGER_NAMES: Record<Finger, string> = { 1: '검지', 2: '중지', 3: '약지', 4: '새끼' };

const FINGERS: readonly Finger[] = [1, 2, 3, 4];

export function handAssetId({
  string,
  position,
  finger,
  stretch,
}: Pick<NoteInfo, 'string' | 'position' | 'finger' | 'stretch'>): HandAssetId {
  return `${string.id}-${position.id}${stretch ? STRETCH_MARKS[stretch] : ''}-${finger}`;
}

/** 손 모양 그림이 있는 운지인가. 벌린 손은 그림이 없어 3D로만 보여 준다. */
export const hasHandImage = ({ stretch }: Pick<NoteInfo, 'stretch'>) => stretch === undefined;

export function handImageUrl(view: HandImageView, id: HandAssetId): string {
  return `/hands/${view}/${id}.webp?v=${HANDS_IMAGE_VERSION}`;
}

export function handPostureUrl(view: HandPostureView, stringId: StringId): string {
  return `/hands/${view}/${stringId}.webp?v=${HANDS_IMAGE_VERSION}`;
}

/**
 * 3D 모델 주소. 운지 84개가 모두 든 파일 하나다. 기본은 같은 사이트의 /models/hands/ 이고,
 * `VITE_HANDS_GLB_BASE`(예: https://cdn.example.com/cello-hands)를 정하면 그쪽에서 받는다.
 * 모델 파일을 저장소 밖(CDN·Blob)으로 옮길 때 코드 수정 없이 쓰려는 설정이다.
 */
export function handModelUrl(): string {
  const base = import.meta.env.VITE_HANDS_GLB_BASE?.trim();
  const prefix = base ? base.replace(/\/+$/, '') : '/models/hands';
  return `${prefix}/cello-hands.glb?v=${HANDS_MODEL_VERSION}`;
}

/** 왼손 손가락별 상태. N번 손가락 자리는 1~N번이 모두 현을 누르고, 나머지는 지판 위에 떠 있다(개방현은 전부 떠 있음). */
export function handFingerStates(finger: FingeringFinger): { pressing: Finger[]; hovering: Finger[] } {
  return {
    pressing: FINGERS.filter((candidate) => candidate <= finger),
    hovering: FINGERS.filter((candidate) => candidate > finger),
  };
}

const joinFingers = (fingers: Finger[]) => fingers.map((finger) => `${finger}번 ${FINGER_NAMES[finger]}`).join('·');

/** 손가락 상태를 말로 푼 두 줄. 화면에 보이는 글과 스크린리더가 읽는 글이 같도록 한 곳에서 만든다. */
export function handFingerSummary(finger: FingeringFinger): { pressing: string; hovering: string } {
  const { pressing, hovering } = handFingerStates(finger);
  return {
    pressing: pressing.length > 0 ? joinFingers(pressing) : '없음 (개방현)',
    hovering: hovering.length > 0 ? joinFingers(hovering) : '없음',
  };
}

/** "1포지션", 벌린 손은 "1포지션 앞벌림" */
const shapeName = ({ position, stretch }: Pick<NoteInfo, 'position' | 'stretch'>) =>
  stretch ? `${position.ko} ${STRETCH_NAMES[stretch]}` : position.ko;

/** "A현 1포지션 2번 손가락(중지) 자리", 개방현은 "A현 개방현". */
export function handPlaceLabel(info: Pick<NoteInfo, 'string' | 'position' | 'finger' | 'stretch'>): string {
  if (info.finger === 0) return `${info.string.ko} 개방현`;
  return `${info.string.ko} ${shapeName(info)} ${info.finger}번 손가락(${FINGER_NAMES[info.finger]}) 자리`;
}

/** 손 모양 그림의 대체 텍스트(스크린리더용). 손가락 상태는 화면의 글이 따로 읽어 주므로 그림만 설명한다. */
export function handAltText(
  info: Pick<NoteInfo, 'string' | 'position' | 'finger'>,
  view: HandImageView = 'left',
): string {
  const place = handPlaceLabel(info);
  return view === 'both' ? `${place}의 양손 모양 — 왼손은 지판, 오른손은 활` : `${place}의 왼손 모양`;
}

/** 같은 소리를 내는 운지 하나. 손 모양 에셋 1개에 대응한다. */
export interface HandOption {
  id: HandAssetId;
  /** 칩에 적는 짧은 이름. 예) "D현 4포지션 3번", "A현 개방현" */
  label: string;
  /** 시트가 가리키는 음의 기본(초급 추천) 운지인가 */
  recommended: boolean;
  info: NoteInfo;
}

const shortLabel = (info: NoteInfo) =>
  info.finger === 0 ? `${info.string.ko} 개방현` : `${info.string.ko} ${shapeName(info)} ${info.finger}번`;

/**
 * 같은 소리(MIDI)를 내는 모든 운지. 첫 번째가 시트가 보여 주는 기본 운지이고, 나머지는 현·포지션이 다른 대안이다.
 * 지판 마커가 가리키는 기본 운지는 35개뿐이라, 84개 손 모양을 모두 보려면 이 목록이 필요하다.
 */
export function handOptions(info: NoteInfo): HandOption[] {
  const placements: AnyPlacement[] = [
    ...openPlacementsForPc(info.pc).filter((placement) => placement.midi === info.midi),
    ...placementsForMidi(info.midi),
  ];
  const selfId = handAssetId(info);
  const options = sortPlacements(placements).map((placement): HandOption => {
    const optionInfo = placementToNoteInfo(placement);
    const id = handAssetId(optionInfo);
    return { id, label: shortLabel(optionInfo), recommended: id === selfId, info: optionInfo };
  });
  // 기본 운지를 맨 앞으로(나머지는 낮은 포지션 순서를 유지한다). 기본 운지가 목록에 없으면 그대로 맨 앞에 끼운다.
  const self = options.find((option) => option.recommended) ?? {
    id: selfId,
    label: shortLabel(info),
    recommended: true,
    info,
  };
  return [self, ...options.filter((option) => !option.recommended)];
}
