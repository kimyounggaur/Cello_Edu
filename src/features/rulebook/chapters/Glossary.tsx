import type { ReactNode } from 'react';
import { POSITIONS, freqOfMidi, midiAt, stringById } from '../../../lib/celloData';
import { type ChapterId, chapterIndex } from '../chapters';
import { Sec } from '../parts';
import {
  BackExtensionIcon,
  BowMarksIcon,
  BridgeIcon,
  ClosedHandIcon,
  EnharmonicIcon,
  FifthIcon,
  FingerNumbersIcon,
  FrequencyIcon,
  FrontExtensionIcon,
  HalfPositionIcon,
  NutIcon,
  OctaveIcon,
  OpenStringIcon,
  PositionIcon,
  RecommendedIcon,
  SemitoneIcon,
  WholeToneIcon,
} from '../figures/TermIcons';

interface TermItem {
  name: string;
  icon: ReactNode;
  /** 이 말을 처음 자세히 다룬 장 */
  chapter: ChapterId;
  text: ReactNode;
}

/** 용어 하나: 작은 그림 + 이름 + 한두 문장. 끝의 숫자는 처음 자세히 다룬 장이다. */
function Terms({ items }: { items: TermItem[] }) {
  return (
    <ul className="rb-terms">
      {items.map(({ name, icon, chapter, text }) => (
        <li key={name} className="rb-term">
          {icon}
          <div>
            <h5>{name}</h5>
            <p>
              {text} <span className="rb-term-ref">{chapterIndex(chapter) + 1}장</span>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const positionLabels = POSITIONS.map((position) => position.label).join(' · ');
const openA = freqOfMidi(midiAt(stringById('A'), 0)).toFixed(2);
const fifthRatio = (2 ** (7 / 12)).toFixed(1);

const INSTRUMENT_TERMS: TermItem[] = [
  {
    name: '개방현',
    icon: <OpenStringIcon />,
    chapter: 'strings',
    text: '손가락으로 누르지 않고 줄 전체로 내는 소리예요. 앱의 지판에서는 손가락 번호 자리에 0이 적혀요.',
  },
  {
    name: '너트',
    icon: <NutIcon />,
    chapter: 'reading',
    text: '지판의 맨 위, 줄이 시작되는 곳이에요. 앱 지판에서도 맨 위가 너트예요.',
  },
  {
    name: '브리지',
    icon: <BridgeIcon />,
    chapter: 'strings',
    text: '줄이 끝나는 몸통 쪽의 받침이에요. 손가락으로 누른 줄은 눌린 곳에서 브리지까지만 울려요.',
  },
  {
    name: '손가락 번호',
    icon: <FingerNumbersIcon />,
    chapter: 'fingers',
    text: '왼손 검지 1 · 중지 2 · 약지 3 · 새끼 4예요. 엄지는 지판 뒤를 받쳐서 번호가 없어요.',
  },
  {
    name: '내림활 · 올림활',
    icon: <BowMarksIcon />,
    chapter: 'strings',
    text: '손잡이 쪽에서 활끝 쪽으로 그으면 내림활(⊓), 활끝에서 손잡이 쪽으로 그으면 올림활(V)이에요. 악보에서도 이 기호로 적어요.',
  },
];

const DISTANCE_TERMS: TermItem[] = [
  {
    name: '반음',
    icon: <SemitoneIcon />,
    chapter: 'fingers',
    text: '건반에서 이웃한 두 소리 사이, 지판에서는 한 칸이에요. 가장 작은 거리예요.',
  },
  {
    name: '온음',
    icon: <WholeToneIcon />,
    chapter: 'fingers',
    text: '반음 두 칸이에요. 도에서 레처럼 사이에 건반 하나가 끼어 있어요.',
  },
  {
    name: '닫힌 손',
    icon: <ClosedHandIcon />,
    chapter: 'fingers',
    text: '네 손가락이 반음씩 이웃해서 놓이는 가장 기본 모양이에요. 앱의 지판과 음 카드는 이 모양을 기준으로 그려요.',
  },
  {
    name: '포지션',
    icon: <PositionIcon />,
    chapter: 'positions',
    text: `왼손을 지판 어디쯤에 두었는지예요. 1번 손가락이 놓이는 자리가 기준이고, 앱에는 ${positionLabels}가 있어요.`,
  },
  {
    name: '하프 포지션',
    icon: <HalfPositionIcon />,
    chapter: 'positions',
    text: '1번 손가락이 너트에서 반음 한 칸 아래에 놓이는, 가장 낮은 포지션이에요.',
  },
  {
    name: '앞벌림',
    icon: <FrontExtensionIcon />,
    chapter: 'extensions',
    text: '1번은 그대로 두고 2·3·4번을 반음씩 앞(몸통 쪽)으로 보내서 1번과 2번 사이를 한 칸 비우는 모양이에요.',
  },
  {
    name: '뒤벌림',
    icon: <BackExtensionIcon />,
    chapter: 'extensions',
    text: '1번만 반음 뒤(너트 쪽)로 보내서 1번과 2번 사이를 한 칸 비우는 모양이에요.',
  },
  {
    name: '추천 자리',
    icon: <RecommendedIcon />,
    chapter: 'same-pitch',
    text: '같은 소리를 낼 수 있는 자리가 여럿일 때 앱이 지판과 음 카드에 먼저 보여 주는 한 자리예요. 가장 낮은 포지션이 추천이에요.',
  },
];

const SOUND_TERMS: TermItem[] = [
  {
    name: '완전5도',
    icon: <FifthIcon />,
    chapter: 'strings',
    text: `반음 7칸 떨어진 두 소리예요. 이웃한 두 현의 개방현끼리가 바로 이 간격이고, 진동수는 약 ${fifthRatio}배예요.`,
  },
  {
    name: '옥타브',
    icon: <OctaveIcon />,
    chapter: 'names',
    text: '같은 이름의 소리 중 반음 12칸 위예요. 진동수가 정확히 2배이고, 이름 뒤의 숫자가 1 커져요.',
  },
  {
    name: '이명동음',
    icon: <EnharmonicIcon />,
    chapter: 'names',
    text: '이름만 다르고 같은 소리예요. C♯과 D♭은 같은 검은 건반이에요.',
  },
  {
    name: '진동수',
    icon: <FrequencyIcon />,
    chapter: 'physics',
    text: `줄이 1초 동안 떠는 횟수이고 단위는 Hz예요. 클수록 높은 소리이고, 개방현 A는 ${openA} Hz예요.`,
  },
];

export function Glossary() {
  return (
    <>
      <p>
        모르는 말이 나오면 여기서 찾아보세요. 가나다순이 아니라 배우는 순서로 모았고, 설명 끝의 숫자는 그 말을 처음
        자세히 다룬 장이에요.
      </p>
      <Sec title="악기와 손">
        <Terms items={INSTRUMENT_TERMS} />
      </Sec>
      <Sec title="거리와 손 자리">
        <Terms items={DISTANCE_TERMS} />
      </Sec>
      <Sec title="소리의 관계">
        <Terms items={SOUND_TERMS} />
      </Sec>
    </>
  );
}
