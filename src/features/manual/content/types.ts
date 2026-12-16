import type { ChapterId } from '../chapters';
import type { Block } from '../types';

/** 한 장의 본문. 제목·요약·검색어는 chapters.ts에 있다. */
export interface ChapterBody {
  id: ChapterId;
  blocks: Block[];
}
