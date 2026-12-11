import type { ComponentType } from 'react';
import type { ChapterId } from './chapters';
import { Quickstart } from './chapters/Quickstart';
import { Extensions } from './chapters/Extensions';
import { Fingers } from './chapters/Fingers';
import { Glossary } from './chapters/Glossary';
import { HandViews } from './chapters/HandViews';
import { Names } from './chapters/Names';
import { Physics } from './chapters/Physics';
import { Positions } from './chapters/Positions';
import { Reading } from './chapters/Reading';
import { SamePitch } from './chapters/SamePitch';
import { Strings } from './chapters/Strings';

/** 장 id → 그 장의 본문. 장마다 글과 삽화를 한 파일에 모아 둔다. */
export const BODIES: Record<ChapterId, ComponentType> = {
  quickstart: Quickstart,
  reading: Reading,
  strings: Strings,
  fingers: Fingers,
  positions: Positions,
  extensions: Extensions,
  'same-pitch': SamePitch,
  names: Names,
  'hand-views': HandViews,
  physics: Physics,
  glossary: Glossary,
};
