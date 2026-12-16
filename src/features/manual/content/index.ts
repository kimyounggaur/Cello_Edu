import { CHAPTER_IDS, type ChapterId } from '../chapters';
import type { Block } from '../types';
import { BASICS } from './basics';
import { HELP } from './help';
import { SCREENS } from './screens';
import { SETTINGS } from './settings';
import { TABS } from './tabs';
import type { ChapterBody } from './types';

const ALL: ChapterBody[] = [...BASICS, ...SCREENS, ...TABS, ...SETTINGS, ...HELP];

/** 장 이름 → 본문 블록. 본문이 없는 장은 빈 목록이며, 테스트가 이를 잡아 낸다. */
export const BODIES = Object.fromEntries(
  CHAPTER_IDS.map((id) => [id, ALL.find((chapter) => chapter.id === id)?.blocks ?? []]),
) as Record<ChapterId, Block[]>;
