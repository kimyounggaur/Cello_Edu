import type { LabelSystem } from '../../lib/celloData';

/** 지판 마커 표기에 영향을 주는 사용자 설정. App이 한 번 만들어 모든 화면에 내려준다. */
export type MarkerOptions = {
  labelSystem: LabelSystem;
  prefer: 'sharp' | 'flat';
  tonicPc: number;
};
