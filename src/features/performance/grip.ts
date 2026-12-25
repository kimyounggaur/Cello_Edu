/** 손 틀: 왼손이 자리 잡은 현 · 포지션 · 벌림. 이름은 `C-p4`이고, 1포지션의 앞벌림은 `C-p1f`, 뒤벌림은 `C-p1b`다. */
import {
  type Finger,
  type NoteInfo,
  type PositionId,
  STRETCH_MARKS,
  type Stretch,
  type StringId,
  positionById,
  semitoneFor,
} from '../../lib/celloData';

export interface Grip {
  string: StringId;
  position: PositionId;
  stretch?: Stretch;
}

const NAME = /^([CGDA])-(?:(half|p[1-4])|(p1)([fb]))$/;

export const gripName = ({ string, position, stretch }: Grip) =>
  `${string}-${position}${stretch ? STRETCH_MARKS[stretch] : ''}`;

export function parseGrip(name: string): Grip {
  const match = NAME.exec(name);
  if (!match) throw new Error(`손 틀이 없어요: ${name}`);
  const [, string, closed, open, mark] = match;
  const stretch = (Object.keys(STRETCH_MARKS) as Stretch[]).find((key) => STRETCH_MARKS[key] === mark);
  return { string: string as StringId, position: (closed ?? open) as PositionId, ...(stretch && { stretch }) };
}

/** 음 하나를 짚는 손 틀. 개방현은 1포지션에 둔 손으로 켠다. */
export const gripFor = ({ string, position, stretch }: Pick<NoteInfo, 'string' | 'position' | 'stretch'>) =>
  gripName({ string: string.id, position: position.id === 'open' ? 'p1' : position.id, stretch });

/** 두 손 틀에서 그 손가락이 짚는 자리가 같은가. 같으면 틀을 바꾸는 동안에도 떼지 않고 누르고 있을 수 있다. */
export function sameSpot(a: string, b: string, finger: Finger) {
  if (a === b) return true;
  const [from, to] = [parseGrip(a), parseGrip(b)];
  const stop = ({ position, stretch }: Grip) => semitoneFor(positionById(position), finger, stretch);
  return from.string === to.string && stop(from) === stop(to);
}

/** 두 손 틀의 포지션이 몇 반음 떨어져 있는지 */
export function shiftBetween(a: string, b: string) {
  const first = (name: string) => positionById(parseGrip(name).position).firstFingerSemitone;
  return Math.abs(first(a) - first(b));
}
