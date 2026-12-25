import { describe, expect, test } from 'vitest';
import { noteInfoAt, placementToNoteInfo } from '../../lib/celloData';
import { PIECES, type Piece, readNote } from '../../lib/pieces';
import { pieceNamed } from '../../test/cues';
import { type PlannedNote, planNote, planPiece } from './score';

/** 짧게 적은 음들로 곡을 하나 만든다. */
const tune = (notes: string): Piece => ({ ...pieceNamed('Cmaj1'), bars: [notes.split(' ').map(readNote)] });
/** "음 손틀 누른손가락" */
const read = (plan: PlannedNote[]) => plan.map(({ assetId, grip, pressed }) => `${assetId} ${grip} ${pressed}`);

describe('연주 계획', () => {
  test('내림활부터 번갈아 켠다', () => {
    for (const piece of PIECES)
      planPiece(piece).forEach(({ bow }, i) => expect(bow, piece.id).toBe(i % 2 === 0 ? 'down' : 'up'));
  });

  test('개방현을 켜는 동안 왼손은 다음에 짚을 자리로 미리 간다. 뒤에 짚을 음이 없으면 있던 자리에 머문다', () => {
    expect(read(planPiece(tune('C0 C1 C3 G0 G2f A0')))).toEqual([
      'C-open-0 C-p1 0',
      'C-p1-1 C-p1 1',
      'C-p1-3 C-p1 3',
      'G-open-0 G-p1f 0',
      'G-p1f-2 G-p1f 2',
      'A-open-0 G-p1f 0',
    ]);
  });

  test('다른 현의 개방현을 잠깐 켜고 같은 자리로 돌아오면, 다시 쓸 손가락은 누른 채로 기다린다', () => {
    const waiting = (notes: string) => planPiece(tune(notes)).map(({ pressed }) => pressed);
    expect(waiting('D4 A0 D4')).toEqual([4, 4, 4]);
    expect(waiting('D4 A0 A0 D1')).toEqual([4, 1, 1, 1]); // 다시 쓸 손가락만
    expect(waiting('D4 A0 A0 A0 D4')).toEqual([4, 0, 0, 0, 4]); // 두 박이 넘으면 떼고 쉰다
    expect(waiting('D4 A0 A1')).toEqual([4, 0, 1]); // 다른 자리로 간다
    expect(waiting('D4 D0 D4')).toEqual([4, 0, 4]); // 그 현의 개방현이면 떼야 소리가 난다
    expect(waiting('D4f A0 D4f')).toEqual([4, 0, 4]); // 벌린 손의 1번은 옆 현에 닿는다
  });

  test('음 하나는 내림활로, 그 음의 손 틀에서 켠다. 개방현은 1포지션에 둔 손으로', () => {
    expect(read(planNote(noteInfoAt('G', 0)))).toEqual(['G-open-0 G-p1 0']);
    expect(read(planNote(placementToNoteInfo(readNote('A1b'))))).toEqual(['A-p1b-1 A-p1b 1']);
    expect(planNote(placementToNoteInfo(readNote('A3@p4')))[0]).toMatchObject({ grip: 'A-p4', bow: 'down', beats: 1 });
  });
});
