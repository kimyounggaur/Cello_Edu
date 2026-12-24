/**
 * 활이 놓이는 자리 계산. 활과 오른손은 한 덩어리(BowRig)라서, 활털의 어디가 어느 현에 닿는지만 정하면 자리가 정해진다.
 *
 * 현을 바꿀 때는 지금 현에 닿은 채로 기울어 두 현에 함께 닿고, 거기서부터는 새 현에 닿은 채로 마저 기운다.
 * 그래서 넘어가는 동안에도 활털이 울리는 현에서 떨어지거나 다른 현을 파고들지 않는다.
 */
import { Quaternion, Vector3 } from 'three';
import type { StringId } from '../../lib/celloData';
import type { HandsState } from '../performance/timeline';

/** BowRig 좌표(m): x축이 프로그 → 활끝이고 활털은 y=0 평면이다. 활털의 양 끝. */
export const HAIR = { frog: 0.0663, tip: 0.7265 };
/** 활을 현에서 떼어 옮길 때 뜨는 높이(m) */
const HOP_HEIGHT = 0.03;
const ORDER: StringId[] = ['C', 'G', 'D', 'A'];

export interface Placement {
  position: Vector3;
  quaternion: Quaternion;
}

/** @param middle 현마다, 활털 한가운데가 그 현에 닿았을 때의 BowRig 자리 */
export function createBowPath(middle: Record<StringId, Placement>) {
  const center = new Vector3((HAIR.frog + HAIR.tip) / 2, 0, 0);
  const contacts = Object.fromEntries(
    ORDER.map((id) => [id, center.clone().applyQuaternion(middle[id].quaternion).add(middle[id].position)]),
  ) as Record<StringId, Vector3>;

  const between = new Vector3();
  const axis = new Vector3();
  const normal = new Vector3();
  const turn = (from: StringId, to: StringId, u: number, out: Quaternion) =>
    out.slerpQuaternions(middle[from].quaternion, middle[to].quaternion, u);

  /** 두 현에 함께 닿는 순간의 기울기(0~1). 활털 평면에서 잰 다음 현의 높이가 0이 되는 곳을 반씩 좁혀 찾는다. */
  const meeting = new Map<string, number>();
  const meetingOf = (from: StringId, to: StringId) => {
    const key = from + to;
    const known = meeting.get(key);
    if (known !== undefined) return known;
    const rotation = new Quaternion();
    let [low, high] = [0, 1];
    for (let i = 0; i < 24; i += 1) {
      const u = (low + high) / 2;
      normal.set(0, 1, 0).applyQuaternion(turn(from, to, u, rotation));
      if (between.subVectors(contacts[to], contacts[from]).dot(normal) < 0) low = u;
      else high = u;
    }
    meeting.set(key, low);
    return low;
  };

  return {
    contacts,
    /** 활의 상태 → BowRig의 자리(out에 쓴다) */
    place({ from, to, tilt, place, hop }: HandsState['bow'], out: Placement) {
      const { position, quaternion } = out;
      let lift = hop;
      if (from === to) {
        quaternion.copy(middle[to].quaternion);
        position.copy(contacts[to]);
        axis.set(1, 0, 0).applyQuaternion(quaternion);
      } else {
        const neighbours = Math.abs(ORDER.indexOf(from) - ORDER.indexOf(to)) === 1;
        const both = neighbours ? meetingOf(from, to) : 0.5;
        const u = tilt < 0.5 ? 2 * tilt * both : both + (2 * tilt - 1) * (1 - both);
        turn(from, to, u, quaternion);
        axis.set(1, 0, 0).applyQuaternion(quaternion);
        if (neighbours) {
          const along = between.subVectors(contacts[to], contacts[from]).dot(axis);
          if (u <= both) position.copy(contacts[from]).addScaledVector(axis, along * u);
          else position.copy(contacts[to]).addScaledVector(axis, along * (u - 1));
        } else {
          // 떨어져 있는 현으로는 사이의 현을 건드리지 않게 들어서 옮긴다.
          position.lerpVectors(contacts[from], contacts[to], u);
          lift = Math.max(lift, Math.sin(Math.PI * u));
        }
      }
      position.addScaledVector(axis, -(HAIR.frog + place * (HAIR.tip - HAIR.frog)));
      if (lift > 0) position.addScaledVector(normal.set(0, 1, 0).applyQuaternion(quaternion), lift * HOP_HEIGHT);
      return out;
    },
  };
}
