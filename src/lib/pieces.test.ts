import { describe, expect, test } from 'vitest';
import { SCALES, displayName, scaleStepMidi } from './celloData';
import { PIECES, PIECE_GROUPS, notesOf, readNote } from './pieces';

const pieceOf = (id: string) => PIECES.find((piece) => piece.id === id)!;
/** 으뜸음을 도로 읽은 계이름. 마디는 띄어 쓴다. */
const sung = (id: string) => {
  const { bars, tonicPc } = pieceOf(id);
  return bars.map((bar) => bar.map(({ midi }) => displayName(midi, 'solfegeMovable', { tonicPc })).join('')).join(' ');
};

describe('음을 적는 법', () => {
  test('현 · 손가락 · 벌림 · 포지션 · 박을 읽는다', () => {
    expect(readNote('D0')).toEqual({ string: 'D', position: 'open', finger: 0, semitone: 0, midi: 50, beats: 1 });
    expect(readNote('D2f:0.5')).toEqual({
      string: 'D',
      position: 'p1',
      finger: 2,
      stretch: 'forward',
      semitone: 4,
      midi: 54,
      beats: 0.5,
    });
    expect(readNote('A1b')).toMatchObject({ stretch: 'back', semitone: 1, midi: 58 });
    expect(readNote('A1@p4:1.5')).toMatchObject({ position: 'p4', semitone: 7, midi: 64, beats: 1.5 });
  });

  test('잘못 적은 음은 조용히 넘어가지 않는다', () => {
    for (const token of ['E1', 'D5', 'D1@p9', 'D1:', ''])
      expect(() => readNote(token), token).toThrow('읽을 수 없어요');
  });
});

describe('따라 켜는 것들', () => {
  test('id가 겹치지 않고, 묶음마다 하나 이상 있다', () => {
    expect(new Set(PIECES.map(({ id }) => id)).size).toBe(PIECES.length);
    for (const { id } of PIECE_GROUPS) expect(PIECES.some(({ group }) => group === id)).toBe(true);
  });

  test('한 옥타브 음계 셋은 celloData의 음계와 같다', () => {
    for (const scale of SCALES)
      expect(notesOf(pieceOf(scale.id)).map(({ midi }) => midi)).toEqual(scale.steps.map(scaleStepMidi));
  });

  test('두 옥타브 음계와 내림나장조는 온·온·반·온·온·온·반으로 올라간다', () => {
    const steps = (id: string) =>
      notesOf(pieceOf(id)).flatMap(({ midi }, i, all) => (i ? [midi - all[i - 1].midi] : []));
    const major = [2, 2, 1, 2, 2, 2, 1];
    expect(steps('Dmaj2')).toEqual([...major, ...major]);
    expect(steps('Gmaj2')).toEqual([...major, ...major]);
    expect(steps('Bbmaj1')).toEqual(major);
    for (const id of ['Dmaj2', 'Gmaj2', 'Bbmaj1']) expect(notesOf(pieceOf(id))[0].midi % 12).toBe(pieceOf(id).tonicPc);
  });

  test('벌림 음계는 정해진 자리에서만 손을 벌린다', () => {
    const moved = (id: string) =>
      notesOf(pieceOf(id))
        .filter(({ stretch, finger }) => (stretch === 'forward' ? finger > 1 : stretch === 'back' && finger === 1))
        .map(
          ({ string, finger, midi }) => `${string}${finger} ${displayName(midi, 'en', { prefer: pieceOf(id).prefer })}`,
        );
    expect(moved('Dmaj2')).toEqual(['C2 E', 'C4 F#', 'G2 B', 'G4 C#']);
    expect(moved('Bbmaj1')).toEqual(['D1 Eb', 'A1 Bb']);
  });

  // docs/music-data-sources.md에 적은 자료와 견준 계이름이다.
  test('노래의 가락', () => {
    expect(sung('airplane')).toBe('미레도레 미미미 레레레 미솔솔 미레도레 미미미 레레미레 도');
    expect(sung('butterfly')).toBe(
      '솔미미 파레레 도레미파 솔솔솔 솔미미미 파레레 도미솔솔 미미미 레레레레 레미파 미미미미 미파솔 솔미미 파레레 도미솔솔 미미미',
    );
    expect(sung('twinkle')).toBe(
      '도도솔솔 라라솔 파파미미 레레도 솔솔파파 미미레 솔솔파파 미미레 도도솔솔 라라솔 파파미미 레레도',
    );
    expect(sung('ode-to-joy')).toBe(
      '미미파솔 솔파미레 도도레미 미레레 미미파솔 솔파미레 도도레미 레도도 레레미도 레미파미도 레미파미레 도레솔 미미파솔 솔파미레 도도레미 레도도',
    );
    expect(sung('arirang')).toBe(
      '솔라솔라 도레도레 미레도라 솔라솔라 도레도레 미레도라솔라 도레도 도 솔솔 솔미레 미레도라 솔라솔라 도레도레 미레도라솔라 도레도 도',
    );
  });

  test('노래는 마디마다 박이 꽉 차고, 모두 1포지션 닫힌 손이다', () => {
    for (const { id, bars } of PIECES.filter(({ group }) => group === 'song')) {
      const meter = id === 'arirang' ? 3 : 4;
      bars.forEach((bar, i) =>
        expect(
          bar.reduce((sum, { beats }) => sum + beats, 0),
          `${id} ${i + 1}마디`,
        ).toBe(meter),
      );
      for (const { position, stretch } of bars.flat()) {
        expect(['open', 'p1']).toContain(position);
        expect(stretch).toBeUndefined();
      }
    }
  });
});
