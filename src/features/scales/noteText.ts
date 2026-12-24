import { FINGER_NAMES } from '../../lib/hands';
import type { BowDirection, PlannedNote } from '../performance/score';

export const BOW_LABELS: Record<BowDirection, string> = { down: '내림활', up: '올림활' };

/** "C현 · 1번 손가락(검지)", 개방현은 "C현 · 개방현" */
export function placeText({ info }: PlannedNote) {
  const { string, finger } = info;
  return `${string.ko} · ${finger === 0 ? '개방현' : `${finger}번 손가락(${FINGER_NAMES[finger]})`}`;
}
