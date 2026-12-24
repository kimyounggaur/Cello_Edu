import { useEffect, useState, useSyncExternalStore } from 'react';
import { performanceSound } from '../../lib/audio';
import { Player } from './player';
import type { PlannedNote } from './score';

/** 화면 하나가 쓰는 연주 재생기. 화면을 떠나면 끝내고, 앱이 뒤로 가면 멈춘다. */
export function usePlayer(plan: PlannedNote[]) {
  const [player] = useState(() => new Player(plan, performanceSound));
  const view = useSyncExternalStore(player.subscribe, player.getView);

  useEffect(() => player.setPlan(plan), [player, plan]);
  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.hidden) player.pause();
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      player.dispose();
    };
  }, [player]);

  return { player, view };
}
