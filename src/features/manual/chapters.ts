import type { TabId } from '../../app/tabs';

/**
 * 매뉴얼의 장 목록. 장 순서가 목차 순서다.
 * 본문(블록)은 content/ 아래에 있고, 여기에는 목차에 필요한 정보만 둔다.
 */
export const CHAPTER_IDS = [
  'start',
  'install',
  'layout',
  'fingerboard',
  'sheet',
  'hands',
  'viewer3d',
  'finder',
  'practice',
  'scales',
  'more',
  'labels',
  'sound',
  'a11y',
  'trouble',
  'teach',
  'cheat',
] as const;

export type ChapterId = (typeof CHAPTER_IDS)[number];

export interface ChapterMeta {
  id: ChapterId;
  /** 목차 칩과 장 제목에 쓰는 짧은 이름 */
  title: string;
  /** 장 제목 아래의 한 줄 설명 */
  lead: string;
  /** 장 끝의 "앱에서 열어 보기" 버튼. 누르면 매뉴얼을 닫고 그 탭으로 간다. */
  tryIt?: { label: string; tab: TabId };
  /** 검색에만 쓰는 낱말(철자가 다른 말, 줄임말, 영어 이름 등) */
  keywords?: string;
}

export const CHAPTER_META: readonly ChapterMeta[] = [
  {
    id: 'start',
    title: '처음 시작하기',
    lead: '앱을 열고 1분 안에 소리, 숫자, 손 모양까지 한 바퀴 돌아봐요.',
    tryIt: { label: '지판에서 눌러 보기', tab: 'fingerboard' },
    keywords: '시작 처음 입문 메뉴얼 사용법 설명서 도움말',
  },
  {
    id: 'install',
    title: '설치와 오프라인',
    lead: '홈 화면에 앱처럼 설치하는 방법과, 인터넷이 없어도 쓸 수 있는 범위를 알려 드려요.',
    keywords: '설치 홈 화면 추가 PWA 앱 오프라인 인터넷 없이 비행기 모드 안드로이드 아이폰 iOS 크롬 사파리 캐시',
  },
  {
    id: 'layout',
    title: '화면 구성',
    lead: '위쪽 헤더, 가운데 본문, 아래쪽 미니 컨트롤과 탭이 각각 무엇을 하는지 한눈에 봐요.',
    tryIt: { label: '화면 둘러보기', tab: 'fingerboard' },
    keywords: '헤더 탭 하단 미니 컨트롤 테마 다크 라이트 어두운 밝은',
  },
  {
    id: 'fingerboard',
    title: '지판 탭',
    lead: '동그라미를 눌러 소리를 듣고, 현·손가락·음 이름을 한 번에 확인해요.',
    tryIt: { label: '지판에서 눌러 보기', tab: 'fingerboard' },
    keywords: '지판 마커 동그라미 개방현 포지션 현 A현 눌러',
  },
  {
    id: 'sheet',
    title: '음 상세 시트',
    lead: '동그라미를 누르면 아래에서 올라오는 카드의 구성과 닫는 방법이에요.',
    tryIt: { label: '지판에서 시트 열어 보기', tab: 'fingerboard' },
    keywords: '시트 카드 상세 주파수 Hz 반음 닫기 핸들 바텀시트',
  },
  {
    id: 'hands',
    title: '손 모양 보기',
    lead: '그림으로 누르는 손가락과 떠 있는 손가락을 확인하고, 같은 소리를 내는 다른 운지도 비교해요.',
    tryIt: { label: '지판에서 손 모양 보기', tab: 'fingerboard' },
    keywords: '손 모양 사진 왼손 양손 운지 다른 운지 추천 크게 보기',
  },
  {
    id: 'viewer3d',
    title: '3D로 돌려 보기',
    lead: '손 모양을 3D로 불러와 끌어서 돌려 보고, 3D가 안 될 때의 대체 화면도 알아봐요.',
    tryIt: { label: '지판에서 3D 보기', tab: 'fingerboard' },
    keywords: '3D 삼차원 회전 돌리기 확대 핀치 카메라 WebGL 모델 활 양손 연주 보기 움직임',
  },
  {
    id: 'finder',
    title: '찾기 탭',
    lead: '계이름을 고르면 그 음이 지판 어디에 있는지 한꺼번에 보여 줘요.',
    tryIt: { label: '찾기 탭 열기', tab: 'finder' },
    keywords: '찾기 음 찾기 계이름 위치 초급 추천',
  },
  {
    id: 'practice',
    title: '연습 탭',
    lead: '퀴즈를 보고 지판을 눌러 답하면 바로 피드백과 점수가 나와요.',
    tryIt: { label: '연습 탭 열기', tab: 'practice' },
    keywords: '연습 퀴즈 문제 정답 오답 연속 정확도 점수 피드백',
  },
  {
    id: 'scales',
    title: '음계 탭',
    lead: '음계와 벌림, 자리 옮기기, 쉬운 노래를 두 손이 켜는 모습을 보며 따라 연주해요.',
    tryIt: { label: '음계 탭 열기', tab: 'scales' },
    keywords:
      '음계 장조 스케일 템포 BPM 전체 듣기 일시정지 이어 듣기 느리게 반복 한 음씩 양손 3D 내림활 올림활 활 방향 다장조 사장조 라장조 내림나장조 벌림 앞벌림 뒤벌림 자리 옮기기 포지션 이동 시프트 노래 동요 악보 박자 비행기 나비야 작은별 환희의 송가 아리랑',
  },
  {
    id: 'more',
    title: '더보기 탭',
    lead: '포지션 표와 설정(표기, 볼륨, 햅틱, 진도 초기화)이 모여 있어요.',
    tryIt: { label: '더보기 탭 열기', tab: 'more' },
    keywords: '더보기 설정 포지션 트레이너 볼륨 햅틱 초기화 올림표 내림표',
  },
  {
    id: 'labels',
    title: '음 이름 표기',
    lead: '도레미·CDE·다라마·이동도 중 익숙한 표기로 바꿔서 봐요.',
    keywords: '표기 도레미 CDE 다라마 이동도 계이름 음이름 라벨 고정도 이동도',
  },
  {
    id: 'sound',
    title: '소리와 진동',
    lead: '소리가 나는 원리, 볼륨과 무음, 진동이 쓰이는 곳을 알아봐요.',
    keywords: '소리 볼륨 무음 음소거 진동 햅틱 합성음 스피커 이어폰',
  },
  {
    id: 'a11y',
    title: '키보드와 접근성',
    lead: '키보드와 화면 낭독기로 쓰는 법, 움직임 줄이기 설정 안내예요.',
    keywords: '키보드 접근성 화면 낭독 스크린리더 Tab Enter Esc 모션 줄이기 포커스',
  },
  {
    id: 'trouble',
    title: '문제 해결',
    lead: '소리가 안 날 때, 그림이나 3D가 안 뜰 때 같은 자주 겪는 일을 해결해요.',
    keywords: '문제 해결 오류 안 돼요 소리 안 나요 사진 안 떠요 느려요 업데이트 FAQ',
  },
  {
    id: 'teach',
    title: '수업에서 쓰기',
    lead: '10분 수업 흐름 예시와 수업 전에 확인할 것을 정리했어요.',
    tryIt: { label: '지판 열기', tab: 'fingerboard' },
    keywords: '수업 교사 강사 교실 빔프로젝터 학생 준비 체크리스트 10분',
  },
  {
    id: 'cheat',
    title: '한눈에 보기',
    lead: '손짓 모음과 "하고 싶은 일 → 어디서 하는지" 표예요.',
    keywords: '요약 치트시트 한눈에 손짓 제스처 단축 빠른 찾기',
  },
];

export const chapterIndex = (id: ChapterId) => CHAPTER_META.findIndex((chapter) => chapter.id === id);

export const isChapterId = (value: string): value is ChapterId => (CHAPTER_IDS as readonly string[]).includes(value);

/** 헤더의 "매뉴얼" 버튼을 눌렀을 때, 지금 보고 있는 탭에 맞는 장으로 연다. */
export const CHAPTER_FOR_TAB: Record<TabId, ChapterId> = {
  fingerboard: 'fingerboard',
  finder: 'finder',
  practice: 'practice',
  scales: 'scales',
  more: 'more',
};

/** 주소의 #manual 또는 #manual/장이름 을 읽는다. 매뉴얼 주소가 아니면 null. */
export function parseManualHash(hash: string): ChapterId | null {
  const match = /^#manual(?:\/([a-z0-9-]+))?\/?$/.exec(hash);
  if (!match) return null;
  const id = match[1];
  return id && isChapterId(id) ? id : CHAPTER_IDS[0];
}
