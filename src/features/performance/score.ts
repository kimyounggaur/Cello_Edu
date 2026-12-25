/**
 * 연주 계획: 음의 순서를 "어느 운지로, 어느 현을, 어느 쪽 활로" 켤지로 옮긴다.
 * 3D도 소리도 모르는 순수한 데이터라서 손 모델이 바뀌어도 그대로 쓴다.
 */
import { type FingeringFinger, type NoteInfo, placementToNoteInfo } from '../../lib/celloData';
import { handAssetId } from '../../lib/hands';
import { type Piece, notesOf } from '../../lib/pieces';
import { gripFor, parseGrip } from './grip';

/** 내림활(프로그 → 활끝)과 올림활(활끝 → 프로그) */
export type BowDirection = 'down' | 'up';

export interface PlannedNote {
  info: NoteInfo;
  /** 운지 id. 예) `C-p1-3` */
  assetId: string;
  /** 왼손이 유지하는 손 틀(grip.ts). 같은 틀에서는 손바닥이 움직이지 않고 손가락만 오르내린다. */
  grip: string;
  /** 누르고 있는 손가락: 1번부터 이 번호까지. 개방현을 켜는 동안에도 곧 다시 짚을 손가락은 누르고 기다린다. */
  pressed: FingeringFinger;
  bow: BowDirection;
  /** 길이(박) */
  beats: number;
}

type InfoOptions = Parameters<typeof placementToNoteInfo>[1];

/** 곧 돌아올 손가락을 누르고 기다리는 동안(박). 이보다 길면 떼고 쉰다. */
const WAIT = 2;

/**
 * 한 음에 한 활씩, 내림활부터 번갈아 켠다.
 *  - 개방현을 켜는 동안 왼손은 다음에 짚을 자리로 미리 간다. 다음에 짚을 음이 없으면 있던 자리에 머문다.
 *  - 다른 현의 개방현을 잠깐 켜고 같은 자리로 돌아오면, 다시 쓸 손가락은 떼지 않는다.
 */
export function planPiece(piece: Piece, options?: InfoOptions): PlannedNote[] {
  const notes = notesOf(piece).map(({ beats, ...placement }) => ({
    info: placementToNoteInfo(placement, options),
    beats,
  }));
  const plan = notes.map(({ info, beats }, index): PlannedNote => ({
    info,
    assetId: handAssetId(info),
    grip: gripFor(info),
    pressed: info.finger,
    bow: index % 2 === 0 ? 'down' : 'up',
    beats,
  }));

  let ahead: PlannedNote | undefined;
  for (const note of [...plan].reverse()) {
    if (note.info.finger > 0) ahead = note;
    else if (ahead) note.grip = ahead.grip;
  }
  plan.forEach((note, i) => {
    if (note.info.finger > 0 || i === 0) return;
    const before = plan[i - 1];
    const next = plan.findIndex(({ info }, k) => k > i && info.finger > 0);
    if (next < 0) {
      note.grip = before.grip;
      return;
    }
    // 이 음부터 다시 짚을 때까지, 앞에서부터 이어진 개방현의 길이
    let first = i;
    while (plan[first - 1]?.info.finger === 0) first -= 1;
    const wait = plan.slice(first, next).reduce((sum, { beats }) => sum + beats, 0);
    const { string, stretch } = parseGrip(note.grip);
    // 벌린 손의 1번은 펴서 넓게 닿으므로, 누르고 있으면 옆 현의 소리를 막는다.
    if (string !== note.info.string.id && !stretch && before.grip === note.grip && wait <= WAIT)
      note.pressed = Math.min(before.pressed, plan[next].info.finger) as FingeringFinger;
  });
  return plan;
}

/** 음 하나를 내림활로 켠다. 개방현은 1포지션에 둔 손으로 켠다. */
export function planNote(info: NoteInfo): PlannedNote[] {
  return [{ info, assetId: handAssetId(info), grip: gripFor(info), pressed: info.finger, bow: 'down', beats: 1 }];
}
