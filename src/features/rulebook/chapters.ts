import type { TabId } from '../../app/tabs';

export const CHAPTER_IDS = [
  'quickstart',
  'reading',
  'strings',
  'fingers',
  'positions',
  'extensions',
  'same-pitch',
  'names',
  'hand-views',
  'physics',
  'glossary',
] as const;

export type ChapterId = (typeof CHAPTER_IDS)[number];

export interface ChapterMeta {
  id: ChapterId;
  /** 목차 칩과 장 제목에 쓰는 짧은 이름 */
  title: string;
  /** 장 제목 아래의 한 줄 설명 */
  lead: string;
  /** 장 끝의 "앱에서 해보기" 버튼. 누르면 룰북을 닫고 그 탭으로 간다. */
  tryIt?: { label: string; tab: TabId };
}

export const CHAPTERS: readonly ChapterMeta[] = [
  {
    id: 'quickstart',
    title: '처음 1분',
    lead: '설명보다 소리가 먼저예요. 세 번만 눌러 보면 이 앱이 무엇을 연결해 주는지 보입니다.',
    tryIt: { label: '지판에서 눌러 보기', tab: 'fingerboard' },
  },
  {
    id: 'reading',
    title: '화면 읽는 법',
    lead: '지판은 어느 쪽이 위이고, 동그라미 속 숫자와 글자는 무엇인지 알아봐요.',
    tryIt: { label: '지판에서 눌러 보기', tab: 'fingerboard' },
  },
  {
    id: 'strings',
    title: '현과 조율',
    lead: '네 개의 현은 어떤 소리로 맞춰져 있고, 서로 어떤 관계일까요?',
    tryIt: { label: '지판에서 개방현 들어 보기', tab: 'fingerboard' },
  },
  {
    id: 'fingers',
    title: '손가락과 닫힌 손',
    lead: '손가락 번호와, 첼로 왼손의 가장 기본 모양인 "닫힌 자세"를 배워요.',
    tryIt: { label: '음계에서 0·1·3·4 연습하기', tab: 'scales' },
  },
  {
    id: 'positions',
    title: '포지션',
    lead: '손을 지판 위아래로 옮기는 자리, ½ · I · II · III · IV를 그림으로 봐요.',
    tryIt: { label: '포지션 트레이너 열기', tab: 'more' },
  },
  {
    id: 'extensions',
    title: '앞벌림 · 뒤벌림',
    lead: '손 모양을 조금 넓혀서 온음을 만드는 방법이에요.',
    tryIt: { label: '음계 탭의 벌림 보기', tab: 'scales' },
  },
  {
    id: 'same-pitch',
    title: '같은 음, 여러 자리',
    lead: '같은 소리를 다른 현이나 다른 포지션에서도 낼 수 있어요.',
    tryIt: { label: '찾기에서 모든 자리 보기', tab: 'finder' },
  },
  {
    id: 'names',
    title: '음이름과 계이름',
    lead: 'C D E, 다 라 마, 도 레 미는 같은 음을 부르는 서로 다른 이름이에요.',
    tryIt: { label: '지판에서 이름 확인하기', tab: 'fingerboard' },
  },
  {
    id: 'hand-views',
    title: '손 모양 화면',
    lead: '음을 누르면 나오는 손 사진과 3D 화면을 읽는 법이에요.',
    tryIt: { label: '지판에서 손 모양 보기', tab: 'fingerboard' },
  },
  {
    id: 'physics',
    title: '지판의 원리',
    lead: '줄을 나누는 표시가 없는 지판에서 왜 이런 자리가 생기는지 알아봐요.',
  },
  {
    id: 'glossary',
    title: '용어 사전',
    lead: '처음 듣는 말을 그림과 함께 한 줄로 모았어요.',
  },
];

export const chapterIndex = (id: ChapterId) => CHAPTERS.findIndex((chapter) => chapter.id === id);
