import { useSyncExternalStore } from 'react';
import { useSettings } from '../../store/useSettings';

const deviceSetting = () => window.matchMedia?.('(prefers-reduced-motion: reduce)');
const readDevice = () => deviceSetting()?.matches ?? false;
const followDevice = (listener: () => void) => {
  const query = deviceSetting();
  query?.addEventListener('change', listener);
  return () => query?.removeEventListener('change', listener);
};

/** 움직임을 줄여 달라고 했는지: 더보기의 "모션 줄이기"나 기기의 동작 줄이기 설정 가운데 하나라도 켜져 있으면 true. */
export function useReducedMotion() {
  const chosen = useSettings((settings) => settings.reduceMotion);
  return useSyncExternalStore(followDevice, readDevice) || chosen;
}
