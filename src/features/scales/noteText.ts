import { type NoteInfo, STRETCH_NAMES } from '../../lib/celloData';
import { FINGER_NAMES } from '../../lib/hands';
import type { BowDirection, PlannedNote } from '../performance/score';

export const BOW_LABELS: Record<BowDirection, string> = { down: '내림활', up: '올림활' };

/** 1포지션의 닫힌 손이 아닐 때만 적는 말. 예) "앞벌림", "4포지션" */
const handShape = ({ position, stretch }: NoteInfo) =>
  stretch ? STRETCH_NAMES[stretch] : position.id === 'p1' || position.id === 'open' ? '' : position.ko;

/** "C현 · 1번 손가락(검지)", 개방현은 "C현 · 개방현". 손 모양을 함께 적을 때는 한 줄에 들어가게 "D현 · 앞벌림 2번(중지)" */
export function placeText({ info }: Pick<PlannedNote, 'info'>) {
  const { string, finger } = info;
  if (finger === 0) return `${string.ko} · 개방현`;
  const shape = handShape(info);
  return `${string.ko} · ${shape ? `${shape} ${finger}번` : `${finger}번 손가락`}(${FINGER_NAMES[finger]})`;
}

/** 악보 칸에 적는 짧은 자리. 예) "D현 3", "D현 앞벌림 2", "A현 IV 1" */
export function shortPlace({ info }: Pick<PlannedNote, 'info'>) {
  const { string, position, stretch, finger } = info;
  const shape = stretch ? STRETCH_NAMES[stretch] : position.id === 'p1' || finger === 0 ? '' : position.label;
  return [string.ko, shape, finger].filter((part) => part !== '').join(' ');
}

const BEAT_NAMES = ['', '한', '두', '세', '네'];
/** 음의 길이. 예) "반 박", "한 박", "한 박 반", "두 박" */
export function beatText(beats: number) {
  const whole = Math.floor(beats);
  if (whole === 0) return '반 박';
  return `${BEAT_NAMES[whole] ?? whole} 박${beats > whole ? ' 반' : ''}`;
}
