/** 테스트에서 곡 하나를 재생기와 같은 방법으로 늘어놓는다. */
import { type Piece, PIECES } from '../lib/pieces';
import { shareBow } from '../features/performance/bowing';
import { type PlannedNote, planPiece } from '../features/performance/score';
import { type Cue, handsAt, soundEnd } from '../features/performance/timeline';

export const pieceNamed = (id: string): Piece => {
  const piece = PIECES.find((candidate) => candidate.id === id);
  if (!piece) throw new Error(`곡이 없다: ${id}`);
  return piece;
};

/** 음들을 박에 맞춰 늘어놓고 활을 나눈다. */
export function cuesOf(plan: PlannedNote[], secondsPerBeat: number): Cue[] {
  let total = 0;
  const cues = plan.map((note): Cue => ({ note, start: total, end: (total += note.beats) }));
  const strokes = shareBow(
    cues.map((cue, i) => ({
      bow: cue.note.bow,
      seconds: (soundEnd(cue, cues[i + 1], secondsPerBeat) - cue.start) * secondsPerBeat,
    })),
  );
  return cues.map((cue, i) => ({ ...cue, stroke: strokes[i] }));
}

export const cuesIn = (piece: Piece, secondsPerBeat: number) => cuesOf(planPiece(piece), secondsPerBeat);

/** 그 박의 두 손. 재생기처럼 앞뒤의 음 넷만 보고 셈한다. */
export function handsIn(cues: Cue[], beat: number, secondsPerBeat: number) {
  const next = cues.findIndex(({ start }) => start > beat);
  const now = Math.max(0, (next < 0 ? cues.length : next) - 1);
  return handsAt(cues.slice(Math.max(0, now - 1), now + 3), beat, secondsPerBeat);
}
