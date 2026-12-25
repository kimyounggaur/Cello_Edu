import type { ComponentType } from 'react';
import { HAND_3D_DOWNLOAD_MB } from '../../../lib/hands';
import { PIECE_GROUPS } from '../../../lib/pieces';
import { BOARD_MARKER_COUNT, HAPTICS, LABEL_SYSTEMS, SLOW_RATE, TEMPO, TONE, VOLUME, scaleTotalSec } from './appFacts';
import { B3_INFO, DEFAULT_OPTIONS } from './layout';
import {
  POSITIONS,
  SCALES,
  STRINGS,
  allPlacementsForPc,
  displayName,
  noteFor,
  placementToNoteInfo,
  scaleStepMidi,
  stringById,
} from '../../../lib/celloData';
import {
  HeaderAnatomy,
  HeaderLabelMenu,
  InstallAndroid,
  InstallDesktop,
  InstallIos,
  LayoutSheet,
  MiniBarStates,
  OfflineCache,
  OfflineSteps,
  StartManual,
  StartMap,
  StartSteps,
  StartTabs,
  TabsAnatomy,
  ThemeCompare,
} from './FigsBasics';
import {
  FbMarker,
  FbOpen,
  FbPositions,
  FbSamePitch,
  FbScreen,
  FbTapFlow,
  SheetAnatomy,
  SheetClose,
  SheetFacts,
  SheetScroll,
} from './FigsBoard';
import {
  CheatGestures,
  CheatMap,
  CheatSymbols,
  CheatTasks,
  TeachPrep,
  TeachShare,
  TeachTimeline,
  TroubleCovered,
  TroubleImages,
  TroubleNoSound,
  TroubleStorage,
} from './FigsHelp';
import {
  A11yDialog,
  A11yFocusOrder,
  A11yKeys,
  A11yLimits,
  A11yNames,
  LabelsAccidental,
  LabelsCompare,
  LabelsStale,
  LabelsSwitch,
  LabelsWhere,
  SoundEnvelope,
  SoundHaptics,
  SoundMute,
  SoundPath,
  SoundVolume,
} from './FigsSettings';
import {
  FinderFlow,
  FinderGrid,
  FinderRead,
  FinderScreenFig,
  FinderTable,
  MoreAString,
  MoreOverview,
  MoreReset,
  MoreSettings,
  MoreTrainer,
  PracticeFeedback,
  PracticeFlow,
  PracticeLimit,
  PracticeMetrics,
  PracticeScreenFig,
  ScalesBow,
  ScalesFingers,
  ScalesIntervals,
  ScalesScore,
  ScalesScreenFig,
  ScalesStageFig,
  ScalesSteps,
  ScalesTempo,
} from './FigsTabs';
import {
  HandsAlt,
  HandsChips,
  HandsExpand,
  HandsFingerNames,
  HandsFingers,
  HandsPhoto,
  HandsPhotoBoth,
  HandsSmall,
  V3dCameras,
  V3dEnter,
  V3dFallback,
  V3dGestures,
  V3dPlay,
  V3dToggles,
} from './FigsHands';

/**
 * 삽화 등록부. 본문 블록은 여기의 이름(FigureId)으로 삽화를 가리킨다.
 *  - alt: 화면 낭독기가 읽는 그림 설명 (그림 안의 글자는 낭독기에서 숨기므로 여기에 핵심을 담는다)
 *  - caption: 그림 아래 설명. 글 속 표시(굵게 등)를 쓸 수 있다.
 */
export interface FigureDef {
  alt: string;
  caption: string;
  Art: ComponentType;
}

/** 그림 설명(alt)에 들어갈 숫자와 이름은 앱 데이터에서 만든다. 손으로 쓰면 앱이 바뀔 때 어긋나기 쉽다. */
const finderTableAlt = Array.from({ length: 12 }, (_, pc) => {
  const info = placementToNoteInfo(allPlacementsForPc(pc)[0]);
  return `${displayName(pc, 'solfegeFixed')} ${info.string.ko} ${info.finger === 0 ? '개방' : `${info.finger}번`}`;
}).join(', ');

const aStringAlt = POSITIONS.map((position) => {
  const a = stringById('A');
  const names = ([1, 2, 3, 4] as const).map((finger) => displayName(noteFor(a, position, finger).pc, 'solfegeFixed'));
  return `${position.label} 포지션 ${names.join(' ')}`;
}).join(', ');

const scaleFingersAlt = SCALES.map((scale) => {
  const names = scale.steps.map((step) => `${step.finger}번 ${displayName(scaleStepMidi(step), 'solfegeFixed')}`);
  return `${scale.name.split(' ')[0]} ${names.join(' ')}`;
}).join('. ');

const stringNames = STRINGS.map((string) => string.ko).join('·');

const BASICS = {
  'start-map': {
    alt: '앱 첫 화면에 번호 1부터 4를 붙인 그림. 1은 위쪽 헤더, 2는 가운데 본문, 3은 미니 컨트롤, 4는 아래쪽 탭입니다.',
    caption: '**앱의 네 구역.** 번호는 바로 아래 목록과 같아요.',
    Art: StartMap,
  },
  'start-steps': {
    alt: '세 칸 그림. 1 A현 버튼을 눌러 소리 듣기, 2 지판의 동그라미를 눌러 보기, 3 올라온 카드에서 손 모양과 숫자 확인하기.',
    caption: '**1분 코스.** 소리 → 동그라미 → 카드 순서로 눌러 보세요.',
    Art: StartSteps,
  },
  'start-tabs': {
    alt: '아래쪽 탭 다섯 개의 쓰임. 지판은 눌러서 듣고 손 모양 보기, 찾기는 계이름으로 자리 찾기, 연습은 퀴즈, 음계는 장조 따라 연주, 더보기는 포지션 표와 설정입니다.',
    caption: '**다섯 개의 탭.** 처음에는 지판 탭 하나만 써도 충분해요.',
    Art: StartTabs,
  },
  'start-manual': {
    alt: '헤더의 매뉴얼 버튼을 누르면 매뉴얼 창이 열리는 그림. 창 위쪽에 검색 버튼과 닫기 버튼, 그 아래에 장 목차 칩, 본문 맨 아래에 앱에서 열어 보기 버튼이 있습니다.',
    caption: '**매뉴얼 창.** 1 헤더의 버튼으로 열고, 2 돋보기로 찾고, 3 장 끝의 버튼으로 앱에 돌아가요.',
    Art: StartManual,
  },
  'install-android': {
    alt: '안드로이드 크롬에서 설치하는 세 단계. 점 세 개 메뉴 열기, 앱 설치 또는 홈 화면에 추가 누르기, 홈 화면의 지판온 아이콘으로 열기.',
    caption: '**안드로이드 (크롬).** 메뉴 이름은 크롬 버전에 따라 조금 달라요.',
    Art: InstallAndroid,
  },
  'install-ios': {
    alt: '아이폰 사파리에서 설치하는 세 단계. 아래쪽 공유 버튼 누르기, 홈 화면에 추가 누르기, 홈 화면의 지판온 아이콘으로 열기.',
    caption: '**아이폰·아이패드 (사파리).** 다른 브라우저 앱에서는 메뉴가 다를 수 있어요.',
    Art: InstallIos,
  },
  'install-desktop': {
    alt: '컴퓨터 크롬이나 엣지에서 설치하는 세 단계. 주소창 끝의 설치 아이콘 누르기, 설치 누르기, 앱 창으로 따로 열리기.',
    caption: '**컴퓨터 (크롬·엣지).** 주소창에 설치 아이콘이 보일 때만 가능해요.',
    Art: InstallDesktop,
  },
  'offline-cache': {
    alt: '인터넷 없이 보이는 범위. 앱 화면과 소리 코드는 처음 열 때 저장되고, 손 모양 그림은 본 만큼만, 3D 보기는 한 번 열면 모든 음이 저장되며, 글꼴은 저장되지 않아 기기 기본 글꼴로 보입니다.',
    caption: '**무엇이 저장될까요?** 앱 본체는 미리, 그림은 열어 본 만큼, 3D는 한 번 열면 모두 저장돼요.',
    Art: OfflineCache,
  },
  'offline-steps': {
    alt: '오프라인 준비 세 단계. 인터넷에 연결해 앱을 한 번 열기, 수업에 쓸 음의 손 모양을 한 번씩 열어 보기, 비행기 모드에서도 본 자리는 그대로 열리기.',
    caption: '**수업 전 준비.** 연결된 곳에서 미리 한 번씩 열어 두세요.',
    Art: OfflineSteps,
  },
  'layout-header': {
    alt: '헤더를 왼쪽부터 보여 주는 그림. 1 룰북 버튼, 2 매뉴얼 버튼, 3 음 이름 표기 선택, 4 테마 전환 버튼. 왼쪽 끝에는 앱 이름 지판온이 있습니다.',
    caption: '**헤더.** 앱 이름 오른쪽에 도움말 버튼 둘, 표기 선택, 테마 버튼이 있어요.',
    Art: HeaderAnatomy,
  },
  'layout-labels': {
    alt: '표기 선택을 열었을 때의 네 가지 항목. 도레미, CDE, 다라마, 이동도이고 각각 C, D, E가 어떻게 보이는지 예시가 함께 나옵니다.',
    caption: '**표기 선택.** 같은 C·D·E가 표기마다 어떻게 보이는지 비교해 보세요.',
    Art: HeaderLabelMenu,
  },
  'layout-theme': {
    alt: '같은 지판 화면을 어두운 테마와 밝은 테마로 나란히 비교한 그림. 헤더 오른쪽 끝의 달 모양 버튼으로 바꿉니다.',
    caption: '**테마.** 처음에는 어두운 테마예요. 밝은 교실이나 빔프로젝터에서는 밝은 테마가 읽기 편할 수 있어요.',
    Art: ThemeCompare,
  },
  'layout-minibar': {
    alt: '미니 컨트롤의 세 가지 상태. 음을 고르기 전에는 재생 버튼이 흐리고 선택한 음 없음이 보이고, 고른 뒤에는 재생 버튼이 켜지고 음 이름이 보이며, 무음으로 바꾸면 소리 버튼이 무음으로 바뀝니다.',
    caption: '**미니 컨트롤.** 1 다시 듣기, 2 소리·무음 전환, 3 지금 고른 음이에요.',
    Art: MiniBarStates,
  },
  'layout-tabs': {
    alt: '화면 맨 아래의 탭 바. 1 탭 하나를 누르면 화면이 바뀌고, 2 지금 보는 탭은 둥근 배경으로 표시됩니다.',
    caption: '**탭 바.** 가운데 아이콘과 글자가 있는 둥근 배경이 지금 화면이에요.',
    Art: TabsAnatomy,
  },
  'layout-sheet': {
    alt: '지판에서 음을 고르면 아래쪽 미니 컨트롤과 탭 바를 덮으며 음 상세 시트가 올라오는 그림. 왼쪽은 올라오기 전, 오른쪽은 올라온 뒤입니다.',
    caption: '**시트가 올라오면** 아래쪽 컨트롤과 탭 바가 가려져요. 시트를 닫으면 다시 보여요.',
    Art: LayoutSheet,
  },
} satisfies Record<string, FigureDef>;

const BOARD = {
  'fb-screen': {
    alt: '지판 탭 화면에 번호 1부터 5를 붙인 그림. 1 안내 문구, 2 A현 버튼, 3 현 이름 C·G·D·A, 4 왼쪽의 포지션 안내 글자, 5 눌러서 소리를 듣는 동그라미.',
    caption: '**지판 탭의 다섯 가지.** 번호는 아래 목록과 같아요.',
    Art: FbScreen,
  },
  'fb-marker': {
    alt: '지판의 동그라미 읽는 법. 위쪽 숫자는 손가락 번호이고 0은 개방현, 아래쪽 글자는 음 이름입니다. 흰 건반 음은 밝은 동그라미, 올림표나 내림표가 붙은 음은 어두운 동그라미, 고른 음은 크고 금색 테두리가 있습니다.',
    caption: '**동그라미 하나가 소리 하나.** 안의 숫자와 글자, 색깔과 크기에 뜻이 있어요.',
    Art: FbMarker,
  },
  'fb-open': {
    alt: '화면 위쪽의 A현 버튼을 누르면 A현 개방현, A3 라, 220.00 헤르츠 소리가 난다는 그림.',
    caption: '**A현 버튼.** 현을 손가락으로 누르지 않은 소리(개방현)를 바로 들어요.',
    Art: FbOpen,
  },
  'fb-positions': {
    alt: '포지션 다섯 개와 각 포지션에서 1번부터 4번 손가락이 놓이는 반음 칸을 나타낸 표. 반음 0은 개방현이고, 하프는 1번 손가락이 반음 1, 1포지션은 2, 2포지션은 3, 3포지션은 5, 4포지션은 7입니다.',
    caption: '**포지션은 "1번 손가락의 자리".** 한 포지션에서 1~4번 손가락이 반음 네 칸을 맡아요.',
    Art: FbPositions,
  },
  'fb-tap-flow': {
    alt: '동그라미를 누르면 일어나는 네 가지. 소리가 나고, 진동이 오고, 지판에서 강조되고, 음 상세 카드가 올라옵니다.',
    caption: '**한 번 누르면 네 가지가 한꺼번에** 일어나요.',
    Art: FbTapFlow,
  },
  'fb-same-pitch': {
    alt: 'B3 시를 고른 지판. A현 위쪽의 동그라미와 D현 아래쪽의 동그라미, 두 곳이 모두 커지고 금색 테두리가 생겼습니다.',
    caption: '**같은 소리는 함께 켜져요.** 1과 2는 둘 다 B3(시)예요.',
    Art: FbSamePitch,
  },
  'sheet-anatomy': {
    alt: '음 상세 시트에 번호 1부터 7을 붙인 그림. 1 위쪽 손잡이, 2 현과 포지션과 손가락 번호와 음 이름이 있는 제목, 3 소리 듣기 금색 버튼, 4 손 모양 그림, 5 자리 이름과 누르는 손가락·떠 있는 손가락 글자, 6 크게 보기 버튼, 7 주파수와 반음 위치와 계이름 숫자 카드.',
    caption: '**음 상세 시트의 일곱 부분.** 번호는 아래 목록과 같아요.',
    Art: SheetAnatomy,
  },
  'sheet-close': {
    alt: '시트를 닫는 방법. 맨 위 손잡이를 누르면 닫히고, Esc 키와 아래로 밀기와 시트 바깥 누르기는 닫히지 않습니다.',
    caption: '**닫는 방법은 하나.** 맨 위의 가로 막대(손잡이)를 눌러요.',
    Art: SheetClose,
  },
  'sheet-facts': {
    alt: '숫자 카드 세 개의 뜻. 1 주파수는 1초에 소리가 떠는 횟수, 2 반음 위치는 개방현에서 몇 반음 위인지, 3 계이름은 도레미 이름입니다. 예로 A3 개방현 220헤르츠에서 반음 둘 위가 B3 246.94헤르츠입니다.',
    caption: '**숫자 카드 읽기.** 개방현 A3에서 반음 2칸 올라가면 B3예요.',
    Art: SheetFacts,
  },
  'sheet-scroll': {
    alt: '시트가 화면 아래쪽 절반쯤만 올라와 있고, 시트 안쪽을 위아래로 밀면 아래의 숫자 카드까지 볼 수 있다는 그림.',
    caption: '**시트 안쪽은 스크롤돼요.** 가려진 아래쪽은 위로 밀어 올려 보세요.',
    Art: SheetScroll,
  },
} satisfies Record<string, FigureDef>;

const HANDS = {
  'hands-photo': {
    alt: 'A현 하프 포지션 2번 손가락, 곧 B3를 내는 왼손 모양 그림. 앱에 들어 있는 이미지입니다.',
    caption: '**앱의 손 모양 그림 (B3).** 처음 볼 때 내려받아요.',
    Art: HandsPhoto,
  },
  'hands-small': {
    alt: '시트 가운데의 작은 손 모양 영역. 1 손 모양 그림, 2 자리 이름, 3 누르는 손가락과 떠 있는 손가락, 4 크게 보기 버튼.',
    caption: '**작은 손 모양.** 시트를 열면 바로 보이는 부분이에요.',
    Art: HandsSmall,
  },
  'hands-fingers': {
    alt: '손가락 번호별로 누르는 손가락과 떠 있는 손가락을 나타낸 표. N번 손가락 자리에서는 1번부터 N번 손가락이 모두 누르고 나머지는 떠 있으며, 개방현에서는 모두 떠 있습니다.',
    caption: '**N번 자리에서는 1~N번이 모두 눌러요.** 개방현은 전부 떠 있어요.',
    Art: HandsFingers,
  },
  'hands-names': {
    alt: '손가락 번호와 이름. 1번 검지, 2번 중지, 3번 약지, 4번 새끼 손가락.',
    caption: '**손가락 번호.** 엄지는 번호가 없어요.',
    Art: HandsFingerNames,
  },
  'hands-expand': {
    alt: '작은 손 모양에서 크게 보기 버튼을 누르면 더 큰 그림과 선택 칩이 있는 큰 화면으로 바뀌는 모습.',
    caption: '**크게 보기.** 누르면 그림이 커지고 선택 칩이 나타나요. 다시 누르면 작아져요.',
    Art: HandsExpand,
  },
  'hands-chips': {
    alt: '큰 화면 위쪽의 칩. 1 왼손과 양손 그림 종류 선택, 2 3D로 보기 버튼.',
    caption: '**그림 종류 칩.** 1 왼손·양손, 2 3D로 보기.',
    Art: HandsChips,
  },
  'hands-photo-both': {
    alt: '양손 모드의 그림. 같은 음을 낼 때 활을 잡은 오른손까지 함께 보이는 가로로 긴 그림.',
    caption: '**양손.** 활을 잡은 오른손까지 함께 보여요.',
    Art: HandsPhotoBoth,
  },
  'hands-alt': {
    alt: 'B3를 내는 다른 운지 세 가지. 추천인 A현 하프 포지션 2번, 같은 현에서 포지션이 다른 A현 1포지션 1번, 다른 현에서 같은 소리가 나는 D현 4포지션 3번.',
    caption: '**같은 소리, 다른 자리.** 칩을 누르면 그림이 그 운지로 바뀌어요.',
    Art: HandsAlt,
  },
  'v3d-enter': {
    alt: '3D 보기를 여는 세 단계. 3D로 보기 칩 누르기, 모델을 받는 동안 기다리기, 끌어서 돌려 보기.',
    caption: `**3D 보기 열기.** 처음 한 번만 약 ${HAND_3D_DOWNLOAD_MB}MB를 내려받아요.`,
    Art: V3dEnter,
  },
  'v3d-gestures': {
    alt: '3D 모델을 다루는 세 가지 손짓. 끌면 회전, 두 손가락을 벌리고 오므리면 확대와 축소, 마우스 휠로 확대와 축소. 화면 이동은 막혀 있습니다.',
    caption: '**손짓 세 가지.** 옮기기(이동)는 막아 두었어요.',
    Art: V3dGestures,
  },
  'v3d-play': {
    alt: '이 음 연주 보기의 세 순간. 손가락이 줄 위에 들려 있다가 내려와 누르고, 활이 내림활로 한 번 지나가고, 마지막 모습으로 멈춥니다.',
    caption: '**이 음 연주 보기.** 한 활을 천천히 긋는 동안 두 손을 함께 봐요.',
    Art: V3dPlay,
  },
  'v3d-cameras': {
    alt: '보는 위치 다섯 가지. 1 왼손, 2 오른손, 3 왼손과 오른손을 나란히 보여 주는 양손, 4 전체, 5 연주하는 사람이 위에서 내려다보는 내 눈. 칩을 누르면 카메라가 해당 부분으로 옮겨 갑니다.',
    caption: '**보는 위치.** 1 왼손, 2 오른손(활), 3 양손, 4 전체, 5 내 눈.',
    Art: V3dCameras,
  },
  'v3d-toggles': {
    alt: '켜고 끄는 칩 두 개. 소리 나는 현은 켜면 소리 나는 현이 강조되고, 오른손·활은 켜면 활을 잡은 오른손이 함께 보입니다. 둘 다 처음에는 켜져 있습니다.',
    caption: '**두 개의 켜기/끄기 칩.** 처음에는 둘 다 켜져 있어요.',
    Art: V3dToggles,
  },
  'v3d-fallback': {
    alt: '3D 보기가 잘 안 될 때 나오는 안내 세 가지. 준비 중, 이 기기에서는 3D를 쓸 수 없어 그림으로 보여 주는 경우, 모델을 받지 못해 인터넷 연결을 확인하고 다시 눌러야 하는 경우.',
    caption: '**3D가 안 될 때.** 그림 보기는 언제나 그대로 쓸 수 있어요.',
    Art: V3dFallback,
  },
} satisfies Record<string, FigureDef>;

const labelRowsAlt = LABEL_SYSTEMS.map((system) => {
  const a = stringById('A');
  const p1 = POSITIONS.find((item) => item.id === 'p1') ?? POSITIONS[1];
  const names = ([1, 2, 3, 4] as const).map((finger) =>
    displayName(noteFor(a, p1, finger).pc, system.id, DEFAULT_OPTIONS),
  );
  return `${system.name} ${names.join(' ')}`;
}).join(', ');
const accidentalAlt = LABEL_SYSTEMS.map((system) => {
  const sharp = displayName(10, system.id, { prefer: 'sharp', tonicPc: 0 });
  const flat = displayName(10, system.id, { prefer: 'flat', tonicPc: 0 });
  return sharp === flat ? `${system.name}은 내림표를 골라도 ${sharp} 그대로` : `${system.name} ${sharp}과 ${flat}`;
}).join(', ');

const TABS = {
  'finder-screen': {
    alt: '찾기 탭의 처음 화면에 번호 1부터 4를 붙인 그림. 1 제목과 설명, 2 계이름 열두 칸, 3 먼저 찾을 음을 선택하라는 안내 줄, 4 아래의 작은 지판.',
    caption: '**찾기 탭의 처음 모습.** 번호는 아래 목록과 같아요.',
    Art: FinderScreenFig,
  },
  'finder-grid': {
    alt: '찾을 음을 고르는 열두 칸. 도, 도♯, 레, 레♯, 미, 파, 파♯, 솔, 솔♯, 라, 라♯, 시 순서로 네 칸씩 세 줄이며, 각 칸에 굵은 글씨로 고른 표기, 작은 글씨로 영어 이름이 있습니다.',
    caption: '**열두 칸 읽기.** 1 굵은 글자는 고른 표기, 2 작은 글자는 영어 이름이에요.',
    Art: FinderGrid,
  },
  'finder-flow': {
    alt: '시 칸을 누르면 아래 안내 줄이 초급 추천 A현 2번 손가락 B3 시로 바뀌는 모습. 1 시 칸, 2 바뀐 안내 줄.',
    caption: '**음을 고르면 안내 줄이 바뀌어요.** 1 음 선택, 2 초급 추천 자리.',
    Art: FinderFlow,
  },
  'finder-read': {
    alt: '시를 고른 작은 지판. 1 가장 큰 금색 테두리 동그라미는 초급 추천인 A현 2번 손가락 B3, 2 조금 작은 금색 테두리 동그라미는 한 옥타브 낮은 G현 4번 손가락 B2입니다.',
    caption: '**지판의 표시 읽기.** 1 가장 큰 동그라미는 추천 자리, 2 금색 테두리는 같은 이름의 다른 높이예요.',
    Art: FinderRead,
  },
  'finder-table': {
    alt: `12음의 초급 추천 자리 표. ${finderTableAlt}.`,
    caption: '**12음의 초급 추천 자리.** 강조한 칸은 개방현이에요.',
    Art: FinderTable,
  },
  'practice-screen': {
    alt: '연습 탭 위쪽에 번호 1부터 4를 붙인 그림. 1 문제 문장, 2 안내 문구, 3 연속과 정확도 점수 칩, 4 문제 음 이름의 동그라미가 금색 테두리로 켜진 지판.',
    caption: '**연습 탭.** 번호는 아래 목록과 같아요.',
    Art: PracticeScreenFig,
  },
  'practice-flow': {
    alt: '연습 한 판의 네 단계. 문제를 읽고, 지판의 동그라미를 눌러 답하고, 소리가 나며 안내 문구가 바뀌고, 시도가 기록됩니다.',
    caption: '**한 판의 흐름.** 네 단계가 눌러 보는 순간 모두 일어나요.',
    Art: PracticeFlow,
  },
  'practice-feedback': {
    alt: '연습 탭에 나오는 안내 문구 다섯 가지. 정확히 맞았을 때, 현만 맞았을 때, 음 이름은 맞고 자리가 다를 때, 다른 음을 눌렀을 때, 가장 낮은 C현 개방현을 눌렀을 때. 정확히 맞았을 때의 문구는 지금 버전에서는 만나기 어렵습니다.',
    caption: '**안내 문구 다섯 가지.** 오른쪽 동그라미는 눌러 본 곳이에요.',
    Art: PracticeFeedback,
  },
  'practice-metrics': {
    alt: '최근 열 번의 시도를 맞음과 틀림 표시로 늘어놓은 그림. 열 번 중 여덟 번이 맞아 정확도 80퍼센트이고, 끝에서부터 이어서 맞힌 세 번이 연속 3입니다.',
    caption: '**점수 계산의 예.** 정확도는 맞힌 비율, 연속은 끝에서부터 이어서 맞힌 수예요.',
    Art: PracticeMetrics,
  },
  'practice-limit': {
    alt: '같은 소리 B3를 가리키는 두 가지 자리 이름. 문제는 1포지션 A현 1번 손가락, 지판의 동그라미는 하프 포지션 A현 2번 손가락이며 소리는 같습니다. 앱은 소리가 아니라 자리 이름을 견주므로 현은 맞아요라고 나옵니다.',
    caption: '**지금 버전의 한계.** 소리는 같은데 자리 이름이 달라서 정답으로 처리되지 않아요.',
    Art: PracticeLimit,
  },
  'scales-screen': {
    alt: `음계 탭에 번호 1부터 8을 붙인 그림. 1 무엇을 켤지 고르는 버튼 네 개(${PIECE_GROUPS.map(({ label }) => label).join(', ')}), 2 그 안에서 하나를 고르는 칸과 설명, 3 템포 슬라이더, 4 느리게와 반복 칩, 5 양손 3D로 보기 칩, 6 지금 켜는 음의 이름과 손가락과 활 방향, 7 처음으로·앞 음·전체 듣기·다음 음 버튼, 8 여덟 개의 단계 칸.`,
    caption: '**음계 탭.** 번호는 아래 목록과 같아요.',
    Art: ScalesScreenFig,
  },
  'scales-score': {
    alt: '노래 비행기를 켜는 중의 연주 칸. 지금 켜는 음과 재생 버튼 아래에 계이름 악보가 한 줄에 두 마디씩 네 줄 있습니다. 1 지금 켜는 음의 밝은 칸, 2 두 박짜리 음이라 두 배로 넓은 칸, 3 마디가 시작되는 세로줄.',
    caption: '**계이름 악보.** 칸이 넓을수록 긴 음이에요. 번호는 아래 목록과 같아요.',
    Art: ScalesScore,
  },
  'scales-steps': {
    alt: '단계 칸 하나를 누르면 그 음만 한 번 울리고, 아래 지판에서 그 자리의 동그라미가 크게 켜지는 모습. 1 눌린 단계 칸, 2 켜진 동그라미.',
    caption: '**단계 칸을 누르면** 그 음만 울리고, 지판에서 그 자리가 켜져요.',
    Art: ScalesSteps,
  },
  'scales-3d': {
    alt: '양손 3D를 펼친 연주 칸. 위쪽 칸에는 지판을 누르는 왼손이 크게 보이는데 번호가 붙은 1, 2, 3번 손가락은 줄을 누르고 4번은 들려 있으며, 누른 자리부터 아래로 줄이 금빛입니다. 아래쪽 칸에는 첼로 몸통과 활을 쥔 오른손과 팔이 내림활로 움직입니다. 그 아래에 왼손, 오른손, 양손, 전체, 내 눈 칩과 재생 버튼이 있습니다.',
    caption: '**양손 3D.** 위는 왼손, 아래는 활과 오른손이에요. 실제 화면에서는 3D 손이 움직여요.',
    Art: ScalesStageFig,
  },
  'scales-bow': {
    alt: '내림활과 올림활의 방향. 첼로를 마주 보았을 때 오른손은 줄의 왼쪽에 있고, 내림활에서는 손이 줄에서 멀어지며 손잡이 쪽에서 활끝 쪽을 쓰고, 올림활에서는 손이 줄로 다가오며 활끝 쪽에서 손잡이 쪽을 씁니다. 내림활 기호는 ⊓, 올림활 기호는 V입니다.',
    caption: '**활의 두 방향.** 첼로를 마주 본 모습이라, 오른손이 왼쪽에 있어요.',
    Art: ScalesBow,
  },
  'scales-fingers': {
    alt: `세 음계의 손가락 번호. 음계마다 두 현에 걸쳐 0, 1, 3, 4번 손가락으로 네 음씩 연주합니다. ${scaleFingersAlt}.`,
    caption: '**음계마다 0·1·3·4번.** 2번 손가락은 이 음계들에서 쓰지 않아요.',
    Art: ScalesFingers,
  },
  'scales-intervals': {
    alt: '세 음계의 음 사이 간격. 모두 온음 온음 반음 온음 온음 온음 반음 순서이며, 3번째에서 4번째 음 사이와 7번째에서 8번째 음 사이가 반음입니다.',
    caption: '**음 사이 간격.** 금색 칩이 반음, 나머지는 온음이에요.',
    Art: ScalesIntervals,
  },
  'scales-tempo': {
    alt: `템포별로 여덟 음을 막대로 나타낸 그림. 여덟 음을 다 듣는 데 템포 ${TEMPO.min}은 약 ${scaleTotalSec(TEMPO.min)}초, ${TEMPO.initial}은 약 ${scaleTotalSec(TEMPO.initial)}초, ${TEMPO.max}는 약 ${scaleTotalSec(TEMPO.max)}초, ${TEMPO.initial}에서 느리게를 켜면 약 ${scaleTotalSec(TEMPO.initial * SLOW_RATE)}초 걸립니다. 아래에는 세 번째 음 뒤에 멈췄다가 네 번째 음부터 이어지는 모습이 있습니다.`,
    caption: '**템포와 전체 듣기.** 막대 하나가 음 하나이고, 색은 활의 방향(금색이 내림활)이에요.',
    Art: ScalesTempo,
  },
  'more-overview': {
    alt: '더보기 탭의 세 카드가 위에서 아래로 이어지는 그림. 1 포지션 트레이너, 2 검증 메모, 3 모바일 설정.',
    caption: '**더보기 탭의 세 카드.** 화면을 아래로 밀면서 봐요.',
    Art: MoreOverview,
  },
  'more-trainer': {
    alt: `포지션 트레이너 카드. 1 ½부터 IV까지 포지션 버튼 다섯 개, 2 ${stringNames} 이름, 3 각 현의 1번부터 4번 손가락이 내는 음 이름.`,
    caption: '**포지션 트레이너.** 버튼을 누르면 표가 그 포지션으로 바뀌어요.',
    Art: MoreTrainer,
  },
  'more-astring': {
    alt: `A현에서 포지션을 올릴 때 1번부터 4번 손가락의 음. ${aStringAlt}. 포지션이 하나 오를 때마다 반음 1칸, 1칸, 2칸, 2칸씩 높아집니다.`,
    caption: '**A현으로 보는 포지션 이동.** 같은 손 모양이 통째로 위로 올라가요.',
    Art: MoreAString,
  },
  'more-settings': {
    alt: '모바일 설정 카드. 1 표기(올림표·내림표) 선택, 2 볼륨 슬라이더, 3 음소거 체크, 4 햅틱 체크(처음에는 켜짐), 5 모션 줄이기 체크, 6 진도 초기화 버튼.',
    caption: '**모바일 설정 여섯 가지.** 번호는 아래 목록과 같아요.',
    Art: MoreSettings,
  },
  'more-reset': {
    alt: '진도 초기화를 누르면 연속과 정확도 기록이 지워지고, 표기·볼륨·음소거·햅틱·템포·테마 설정은 그대로 남습니다. 확인 창 없이 바로 지워지며 되돌릴 수 없습니다.',
    caption: '**진도 초기화가 지우는 것.** 설정은 건드리지 않아요.',
    Art: MoreReset,
  },
} satisfies Record<string, FigureDef>;

const SETTINGS = {
  'labels-compare': {
    alt: `A현 1포지션의 1번부터 4번 손가락 음을 네 가지 표기로 적은 표. ${labelRowsAlt}.`,
    caption: '**같은 음, 네 가지 이름.** 소리와 손가락 자리는 같고 글자만 달라요.',
    Art: LabelsCompare,
  },
  'labels-switch': {
    alt: `헤더의 표기 선택 상자와 네 가지 선택지(${LABEL_SYSTEMS.map((system) => system.name).join(', ')}). 1 표기 선택 상자, 2 선택지 목록. CDE를 고르면 동그라미의 계이름 ${displayName(B3_INFO.pc, 'solfegeFixed', DEFAULT_OPTIONS)}가 ${displayName(B3_INFO.pc, 'en', DEFAULT_OPTIONS)}로 바뀝니다.`,
    caption: '**표기는 헤더에서 바꿔요.** 고르면 동그라미 이름이 바로 바뀌어요.',
    Art: LabelsSwitch,
  },
  'labels-where': {
    alt: '표기를 따라가는 곳과 늘 그대로인 곳. 따라가는 곳은 지판의 동그라미 이름, 찾기의 열두 칸과 안내 줄, 음계의 단계 칸 이름, 더보기의 포지션 표, 그리고 같은 동그라미를 다시 눌러야 바뀌는 음 상세 시트와 미니 막대입니다. 늘 그대로인 곳은 항상 도레미로 나오는 연습의 문제와 안내 문구, 영어 이름과 옥타브 번호로 적는 음 높이, 룰북과 매뉴얼의 설명 글입니다.',
    caption: '**표기가 따라가는 곳과 늘 그대로인 곳.**',
    Art: LabelsWhere,
  },
  'labels-accidental': {
    alt: `같은 검은 건반 음을 올림표와 내림표로 적은 표. ${accidentalAlt}.`,
    caption: '**♯과 ♭.** 이동도는 ♭을 골라도 ♯ 모양(#) 그대로예요.',
    Art: LabelsAccidental,
  },
  'labels-stale': {
    alt: '표기를 바꾼 뒤 시트가 바뀌는 순서. 1 음을 눌러 시트가 열려 있음, 2 표기를 CDE로 바꾸면 동그라미 이름은 바뀌지만 시트는 그대로, 3 같은 동그라미를 다시 누르면 시트도 새 표기로 바뀜.',
    caption: '**시트는 다시 눌러야 바뀌어요.** 동그라미 이름은 바로 바뀌어요.',
    Art: LabelsStale,
  },
  'sound-path': {
    alt: `소리가 만들어지는 네 단계. 동그라미를 누르면 음의 높이(A4=${TONE.referenceHz}Hz 기준)를 계산하고, 삼각파를 만들고, ${TONE.lowpassHz}Hz 위의 높은 소리를 깎고, 볼륨만큼 키워서 ${TONE.durationSec}초에 걸쳐 서서히 줄입니다.`,
    caption: '**소리가 나오는 길.** 눌린 음의 높이에서 스피커까지 네 걸음이에요.',
    Art: SoundPath,
  },
  'sound-envelope': {
    alt: `한 번 누를 때 소리 크기의 변화 그래프. ${TONE.attackSec}초 만에 가장 커지고, ${TONE.decaySec}초쯤에는 절반 안팎으로 줄고, ${TONE.durationSec}초에 끝납니다.`,
    caption: '**한 번의 소리.** 확 커졌다가 서서히 사라져요.',
    Art: SoundEnvelope,
  },
  'sound-volume': {
    alt: `볼륨 슬라이더는 ${VOLUME.min}에서 ${VOLUME.max}까지이고 처음은 ${VOLUME.initial}입니다. ${VOLUME.max}을 100퍼센트로 보면 ${VOLUME.initial}은 25퍼센트, −24는 6퍼센트, ${VOLUME.min}은 2퍼센트 크기입니다. 앱의 볼륨 칸에는 숫자가 보이지 않습니다.`,
    caption: '**볼륨 칸.** −36에 가까울수록 거의 들리지 않아요.',
    Art: SoundVolume,
  },
  'sound-mute': {
    alt: '미니 막대의 소리/무음 버튼과 더보기의 음소거 체크칸은 같은 스위치입니다. 소리가 켜져 있으면 소리 버튼과 빈 체크칸, 꺼져 있으면 무음 버튼과 체크된 칸으로 함께 바뀝니다.',
    caption: '**소리/무음은 한 스위치예요.** 어느 쪽에서 바꿔도 같이 바뀌어요.',
    Art: SoundMute,
  },
  'sound-haptics': {
    alt: `진동 패턴. 동그라미를 누를 때 ${HAPTICS.tap[0]}밀리초, 연습에서 맞았을 때 ${HAPTICS.correct[0]}밀리초, 틀렸을 때 ${HAPTICS.wrong[0]}밀리초 진동·${HAPTICS.wrong[1]}밀리초 쉼·${HAPTICS.wrong[2]}밀리초 진동입니다. 진동을 지원하지 않는 기기에서는 느낌이 없습니다.`,
    caption: '**진동 패턴.** 누를 때 짧게, 연습 결과에 따라 달라져요.',
    Art: SoundHaptics,
  },
  'a11y-keys': {
    alt: '키보드 조작. Tab은 다음 버튼, Shift와 Tab은 이전 버튼으로 옮기고, Enter 또는 Space로 동그라미나 버튼을 누릅니다. Esc는 룰북과 매뉴얼을 닫지만(검색창이 열려 있으면 검색부터) 음 상세 시트는 닫지 않습니다.',
    caption: '**키보드 조작 다섯 가지.** Esc는 시트를 닫지 않아요.',
    Art: A11yKeys,
  },
  'a11y-focus-order': {
    alt: `Tab 키로 옮겨 가는 순서. 1 헤더(룰북, 매뉴얼, 표기, 테마), 2 A현 버튼, 3 지판 동그라미 ${BOARD_MARKER_COUNT}개(C현, G현, D현, A현 순서), 4 미니 컨트롤, 5 열려 있을 때의 음 상세 시트, 6 탭 다섯 개.`,
    caption: '**Tab 순서.** 지판의 동그라미가 가장 길어요.',
    Art: A11yFocusOrder,
  },
  'a11y-dialog': {
    alt: '룰북이나 매뉴얼이 열리면 뒤쪽 화면이 잠기고, Tab은 창 안에서만 돌고, 닫으면 열었던 버튼으로 포커스가 돌아옵니다.',
    caption: '**룰북·매뉴얼 창의 약속.** 열 때, 쓰는 동안, 닫을 때.',
    Art: A11yDialog,
  },
  'a11y-names': {
    alt: `지판 동그라미의 이름은 현, 손가락, 음 높이, 계이름 순서로 읽힙니다. 예: ${B3_INFO.label}. 계이름은 고른 표기를 따릅니다.`,
    caption: '**동그라미의 이름.** 화면 낭독기는 이 순서로 말해요.',
    Art: A11yNames,
  },
  'a11y-limits': {
    alt: '접근성의 알려진 한계 네 가지와 지금 쓸 수 있는 방법. 시트를 닫으면 포커스가 맨 위로 가는 것, Esc로 시트가 닫히지 않는 것, 포지션·찾기 버튼이 선택 상태를 알려 주지 않는 것, 모션 줄이기 칸은 3D에만 적용되는 것.',
    caption: '**알려진 한계 네 가지**와 지금 쓸 수 있는 방법이에요.',
    Art: A11yLimits,
  },
} satisfies Record<string, FigureDef>;

const HELP = {
  'trouble-nosound': {
    alt: '소리가 안 날 때 확인할 순서 다섯 가지. 1 미니 막대가 무음이면 소리로 바꾸기, 2 더보기의 볼륨 올리기, 3 폰의 무음 스위치·미디어 볼륨·블루투스 연결 확인, 4 동그라미를 한 번 더 누르기, 5 앱을 닫았다가 다시 열기(그래도 안 되면 다른 브라우저).',
    caption: '**소리가 안 날 때 점검 순서.** 위에서부터 하나씩 확인해요.',
    Art: TroubleNoSound,
  },
  'trouble-images': {
    alt: '손 모양 그림과 3D에 관한 앱의 안내 문구 세 가지와 해 볼 일. 그림을 불러오지 못했을 때는 연결을 확인하고 시트를 닫았다가 그 동그라미를 다시 누르기, 3D 보기를 불러오지 못했을 때는 3D로 보기 버튼을 다시 누르기, 3D를 쓸 수 없는 기기에서는 그림으로 보기.',
    caption: '**안내 문구와 해 볼 일.** 위쪽 문구는 앱에 나오는 그대로예요.',
    Art: TroubleImages,
  },
  'trouble-covered': {
    alt: '음 상세 시트가 열려 있을 때와 닫은 뒤의 화면 비교. 1 시트 위로 보이는 동그라미는 그대로 눌러지고, 2 맨 위 손잡이를 누르면 시트가 닫히며, 닫으면 3 미니 막대와 4 아래 탭이 다시 나타납니다.',
    caption: '**시트가 가린 것과 닫은 뒤.** 닫으면 미니 막대와 탭이 돌아와요.',
    Art: TroubleCovered,
  },
  'trouble-storage': {
    alt: '설정(표기, 볼륨, 소리, 햅틱, 템포, 테마)과 진도(연속, 정확도, 시도 기록)는 이 기기의 이 브라우저 안에 저장됩니다. 사이트 데이터를 지웠을 때, 시크릿 창에서 열었을 때, 다른 기기나 다른 브라우저에서 열었을 때는 처음 모습이나 빈 기록으로 보입니다. 설치한 앱과 브라우저 탭은 기록이 따로 저장될 수도 있습니다.',
    caption: '**기록이 저장되는 곳.** 이 기기의 이 브라우저 안이에요.',
    Art: TroubleStorage,
  },
  'teach-timeline': {
    alt: '10분 수업 흐름 예시. 0~2분 소리 듣기, 2~4분 손 모양 보기, 4~6분 음 찾기, 6~8분 연습 탭 해 보기, 8~10분 음계 따라 하기.',
    caption: '**10분 수업 흐름 예시.** 반의 속도에 맞춰 시간을 바꿔 써요.',
    Art: TeachTimeline,
  },
  'teach-prep': {
    alt: `수업 전에 확인할 여섯 가지. 인터넷이 되는 곳에서 앱을 한 번 열어 두기, 쓸 음의 손 모양 그림을 한 번씩 열어 두기, 3D는 아무 음이나 한 번 열어 두기(약 ${HAND_3D_DOWNLOAD_MB}MB를 한 번만 받으면 모든 음 저장), 소리·볼륨·무음 확인, 밝은 교실이면 라이트 테마, 학생에게 익숙한 표기 고르기.`,
    caption: '**수업 전 확인 여섯 가지.**',
    Art: TeachPrep,
  },
  'teach-share': {
    alt: '앱 주소 뒤에 #manual, #manual/finder, #manual/practice, #manual/trouble, #manual/cheat를 붙이면 각각 매뉴얼 처음, 찾기 탭, 연습 탭, 문제 해결, 한눈에 보기 장이 바로 열립니다.',
    caption: '**주소로 장을 바로 열기.** 학생에게 링크로 보낼 수 있어요.',
    Art: TeachShare,
  },
  'cheat-gestures': {
    alt: '다섯 가지 손동작. 톡 누르기(동그라미·버튼), 위아래로 밀기(시트와 매뉴얼의 긴 내용), 끌어서 돌리기(3D 손 모양), 두 손가락 벌리기·오므리기(3D 확대·축소, 컴퓨터는 마우스 휠), 시트 맨 위 손잡이 누르기(시트 닫기).',
    caption: '**손동작 다섯 가지.**',
    Art: CheatGestures,
  },
  'cheat-tasks': {
    alt: '하고 싶은 일과 하는 곳. 음 소리 듣기는 지판 탭의 동그라미, 손 모양 보기는 동그라미를 누른 뒤 시트, 3D로 돌려 보기는 시트의 3D로 보기, 계이름으로 찾기는 찾기 탭, 퀴즈는 연습 탭, 음계 따라 하기는 음계 탭, 표기 바꾸기는 헤더의 표기 선택, 볼륨·무음은 더보기와 미니 막대, 왜 그 손가락인지는 헤더의 룰북, 사용법은 헤더의 매뉴얼.',
    caption: '**하고 싶은 일 → 하는 곳.**',
    Art: CheatTasks,
  },
  'cheat-symbols': {
    alt: '화면의 표시 읽는 법. 흰 동그라미는 눌러서 소리를 듣는 자리(위는 손가락 번호, 아래는 계이름), 작고 어두운 동그라미는 올림표나 내림표가 붙은 음, 0번은 개방현, 금빛 테두리는 지금 고른 음이나 같은 소리가 나는 다른 자리, 지판 왼쪽의 ½ I II III는 포지션 표시입니다.',
    caption: '**화면의 표시 읽는 법.**',
    Art: CheatSymbols,
  },
  'cheat-map': {
    alt: '무엇이 무엇을 여는지 정리한 지도. 헤더의 룰북과 매뉴얼은 각자의 창을 열고, 표기는 모든 계이름을, 테마는 화면 밝기를 바꿉니다. 아래 탭 다섯 개는 화면을 바꿉니다. 지판의 동그라미를 누르면 시트가 열리고, 시트에서 손 모양 그림과 3D로 이어집니다.',
    caption: '**누르면 무엇이 열리나.**',
    Art: CheatMap,
  },
} satisfies Record<string, FigureDef>;

export const FIGURES = { ...BASICS, ...BOARD, ...HANDS, ...TABS, ...SETTINGS, ...HELP } satisfies Record<
  string,
  FigureDef
>;

export type FigureId = keyof typeof FIGURES;

export const FIGURE_IDS = Object.keys(FIGURES) as FigureId[];
