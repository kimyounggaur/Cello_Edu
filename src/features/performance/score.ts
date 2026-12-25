/**
 * 연주 계획: 음의 순서를 "어느 운지로, 어느 현을, 어느 쪽 활로" 켤지로 옮긴다.
 * 3D도 소리도 모르는 순수한 데이터라서 손 모델이 바뀌어도 그대로 쓴다.
 */
import { type NoteInfo, type Scale, placementToNoteInfo, scaleStepMidi } from '../../lib/celloData';
import { handAssetId } from '../../lib/hands';

/** 내림활(프로그 → 활끝)과 올림활(활끝 → 프로그) */
export type BowDirection = 'down' | 'up';

export interface PlannedNote {
  info: NoteInfo;
  /** 운지 id. 예) `C-p1-3` */
  assetId: string;
  /** 왼손이 유지하는 손 틀. `{현}-{포지션}`(예: `C-p1`). 같은 틀에서는 손바닥이 움직이지 않고 손가락만 오르내린다. */
  grip: string;
  bow: BowDirection;
}

/** 음계의 음들을 그 음계가 쓰는 운지로. 음계 탭의 음계는 모두 1포지션이다(scaleStepMidi와 같은 약속). */
export function scaleNotes(scale: Scale, options?: Parameters<typeof placementToNoteInfo>[1]): NoteInfo[] {
  return scale.steps.map((step) => {
    const { string, finger } = step;
    const midi = scaleStepMidi(step);
    return finger === 0
      ? placementToNoteInfo({ string, position: 'open', finger, semitone: 0, midi }, options)
      : placementToNoteInfo({ string, position: 'p1', finger, semitone: finger + 1, midi }, options);
  });
}

/** 음계 하나를 한 음에 한 활씩, 내림활부터 번갈아 켠다. */
export function planScale(scale: Scale): PlannedNote[] {
  return scaleNotes(scale).map((info, index) => ({
    info,
    assetId: handAssetId(info),
    grip: `${info.string.id}-p1`,
    bow: index % 2 === 0 ? 'down' : 'up',
  }));
}

/** 음 하나를 내림활로 켠다. 개방현은 1포지션에 둔 손으로 켠다. */
export function planNote(info: NoteInfo): PlannedNote[] {
  const position = info.position.id === 'open' ? 'p1' : info.position.id;
  return [{ info, assetId: handAssetId(info), grip: `${info.string.id}-${position}`, bow: 'down' }];
}
