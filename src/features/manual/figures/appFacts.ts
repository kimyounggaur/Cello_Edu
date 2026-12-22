import type { LabelSystem } from '../../../lib/celloData';

/**
 * 삽화와 본문이 앱 소스에서 가져다 쓰는 숫자 모음.
 *
 * 앱의 소리·진동·설정·서비스 워커 값은 여기에 한 번 적어 두고, 삽화는 이 값을 읽어 그린다.
 * 앱 쪽 숫자가 바뀌면 drift.test.ts가 "여기 값과 앱 소스가 다르다"고 알려 주므로,
 * 그때 이 파일과 매뉴얼 본문을 함께 고친다.
 */

/** src/lib/audio.ts — 한 음을 내는 방식 */
export const TONE = {
  wave: 'triangle',
  lowpassHz: 1200,
  attackSec: 0.03,
  decaySec: 0.18,
  durationSec: 0.62,
  scaleDurationSec: 0.5,
  peakGain: 0.42,
  holdGain: 0.2,
  referenceHz: 440,
} as const;

/** src/store/useSettings.ts · src/features/more/MorePage.tsx — 볼륨 칸(dB) */
export const VOLUME = { min: -36, max: 0, initial: -12 } as const;

/** src/lib/haptics.ts — 진동 패턴(밀리초, 짝수 번째 칸은 쉬는 시간) */
export const HAPTICS = {
  tap: [10],
  correct: [35],
  wrong: [30, 40, 30],
} as const;

/** src/lib/audio.ts playSequence — 전체 듣기의 음 사이 간격 */
export const SEQUENCE_GAP = { minMs: 220, ratio: 0.85 } as const;

/** 템포(분당 박 수) 값. 슬라이더 범위는 src/features/scales/ScalesPage.tsx, 처음 값은 src/store/useSettings.ts */
export const TEMPO = { min: 48, max: 132, initial: 76 } as const;

/** playSequence가 음과 음 사이에 기다리는 시간(밀리초). audio.ts와 같은 식이다. */
export const sequenceGapMs = (bpm: number) =>
  Math.max(SEQUENCE_GAP.minMs, Math.round((60_000 / bpm) * SEQUENCE_GAP.ratio));

/** 음계 한 옥타브의 음 개수 */
export const SCALE_NOTES = 8;

/** 전체 듣기에서 첫 음이 시작된 뒤 마지막 음이 시작되기까지 걸리는 시간(초) */
export const sequenceSpanSec = (bpm: number) => ((SCALE_NOTES - 1) * sequenceGapMs(bpm)) / 1000;

/** 마지막 음이 울리는 것까지 들었을 때 전체 듣기가 걸리는 시간(초, 반올림) */
export const sequenceTotalSec = (bpm: number) => Math.round(sequenceSpanSec(bpm) + TONE.scaleDurationSec);

/** public/sw.js — 오프라인에 남기는 손 모양 그림의 개수 상한과, 저장된 화면으로 넘어가기까지 기다리는 시간 */
export const OFFLINE = { handImages: 240, networkTimeoutSec: 4 } as const;

/** 지판 탭의 동그라미 개수(키보드 Tab 정지점의 수) */
export const BOARD_MARKER_COUNT = 44;

/** 헤더의 표기 선택 상자(App.tsx)에 나오는 순서와 이름 */
export const LABEL_SYSTEMS: ReadonlyArray<{ id: LabelSystem; name: string; sub: string }> = [
  { id: 'solfegeFixed', name: '도레미', sub: '고정도' },
  { id: 'en', name: 'CDE', sub: '영어 음이름' },
  { id: 'koLetter', name: '다라마', sub: '한글 음이름' },
  { id: 'solfegeMovable', name: '이동도', sub: '으뜸음 기준' },
];
