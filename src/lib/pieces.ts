/**
 * 음계 탭에서 따라 켜는 것들: 음계, 벌림, 자리 옮기기, 쉬운 노래.
 *
 * 음은 `현 손가락 [f|b] [@포지션] [:박]`으로 적는다. 적지 않으면 닫힌 손, 1포지션, 한 박이다.
 *   D0 = D현 개방현 · D3 = D현 1포지션 3번 · D2f = 앞벌림 2번 · D1b = 뒤벌림 1번 · A1@p4 = A현 4포지션 1번 · A0:2 = 두 박
 * 벌린 손으로 켜는 동안에는 자리가 바뀌지 않는 손가락에도 f나 b를 붙인다(손은 벌린 채로 있다).
 *
 * 노래는 저작권이 끝난 가락만 쓰고 가사는 싣지 않는다(출처: docs/music-data-sources.md).
 */
import {
  type AccidentalPreference,
  type AnyPlacement,
  type Finger,
  type PositionId,
  SCALES,
  STRETCH_MARKS,
  type Scale,
  type Stretch,
  type StringId,
  midiAt,
  positionById,
  semitoneFor,
  stringById,
} from './celloData';

export type PieceGroup = 'scale' | 'stretch' | 'shift' | 'song';
export const PIECE_GROUPS: { id: PieceGroup; label: string }[] = [
  { id: 'scale', label: '음계' },
  { id: 'stretch', label: '벌림' },
  { id: 'shift', label: '자리 옮기기' },
  { id: 'song', label: '노래' },
];

export type PieceNote = AnyPlacement & { beats: number };

export interface Piece {
  id: string;
  group: PieceGroup;
  name: string;
  /** 고르는 칸 아래에 적는 한두 줄: 무엇을 보면 되는지 */
  hint: string;
  tonicPc: number;
  /** 조표에 맞는 표기 */
  prefer: AccidentalPreference;
  /** 마디. 음계와 연습은 묶음이다. */
  bars: PieceNote[][];
}

const TOKEN = /^([CGDA])([0-4])([fb]?)(?:@(half|p[1-4]))?(?::(\d+(?:\.\d+)?))?$/;
const stretchOf = (mark: string) =>
  (Object.keys(STRETCH_MARKS) as Stretch[]).find((key) => STRETCH_MARKS[key] === mark);

export function readNote(token: string): PieceNote {
  const match = TOKEN.exec(token);
  if (!match) throw new Error(`음을 읽을 수 없어요: ${token}`);
  const [, id, digit, mark, place = 'p1', length = '1'] = match;
  const string = stringById(id as StringId);
  const beats = Number(length);
  if (digit === '0') return { string: string.id, position: 'open', finger: 0, semitone: 0, midi: string.midi, beats };
  const finger = Number(digit) as Finger;
  const position = place as PositionId;
  const stretch = stretchOf(mark);
  const semitone = semitoneFor(positionById(position), finger, stretch);
  const midi = midiAt(string, semitone);
  return { string: string.id, position, finger, ...(stretch && { stretch }), semitone, midi, beats };
}

const readBars = (text: string) => text.split('|').map((bar) => bar.trim().split(/\s+/).map(readNote));

const fromScale = ({ id, name, tonicPc, steps }: Scale): Piece => ({
  id,
  group: 'scale',
  name,
  hint: '한 현에서 0·1·3·4번 손가락으로 네 음씩 올라가요.',
  tonicPc,
  prefer: 'sharp',
  bars: [steps.map(({ string, finger }) => readNote(`${string}${finger}`))],
});

const piece = (group: PieceGroup, tonicPc: number, id: string, name: string, hint: string, notes: string): Piece => ({
  id,
  group,
  name,
  hint,
  tonicPc,
  prefer: tonicPc === 10 ? 'flat' : 'sharp',
  bars: readBars(notes),
});

export const PIECES: Piece[] = [
  ...SCALES.map(fromScale),

  piece(
    'stretch',
    2,
    'stretch-forward',
    '앞벌림 열고 닫기 · D현',
    '1번은 그대로 누르고, 엄지와 2·3·4번이 함께 반음 앞으로 가요. 솔이 솔♯이 돼요.',
    'D1 D3 D4 | D1 D2f D4f | D1 D3 D4 | D1 D2f D4f | A0:3',
  ),
  piece(
    'stretch',
    10,
    'stretch-back',
    '뒤벌림 뻗고 돌아오기 · D현',
    '엄지와 2·3·4번은 그대로 두고, 1번만 펴서 반음 뒤로 뻗어요. 미가 미♭이 돼요.',
    'D4 D2 D1 | D4 D2 D1b | D4b D2b D1 | D4 D2 D1b | D0:3',
  ),
  piece(
    'stretch',
    2,
    'Dmaj2',
    '라장조 (D Major) · 2옥타브 · 앞벌림',
    'C현과 G현은 앞벌림 1·2·4번, D현과 A현은 닫힌 손 1·3·4번이에요.',
    'C1f C2f C4f | G0 G1f G2f G4f | D0 D1 D3 D4 | A0 A1 A3 A4',
  ),
  piece(
    'stretch',
    10,
    'Bbmaj1',
    '내림나장조 (B♭ Major) · 1옥타브 · 뒤벌림',
    'D현의 미♭과 A현의 시♭은 1번을 뒤로 뻗어 짚어요.',
    'G2 G4 | D0 D1b D2b D4b | A0 A1b',
  ),

  piece(
    'shift',
    7,
    'shift-first-fourth',
    'I ↔ IV 오가기 · A현',
    '손가락은 힘만 빼고 현을 스치며, 엄지와 팔이 함께 가요. 옮기는 동안에는 소리를 쉬어요.',
    'A1 A1@p4 A1 A1@p4 | A4 A4@p4 A4 A4@p4',
  ),
  piece(
    'shift',
    7,
    'Gmaj2',
    '사장조 (G Major) · 2옥타브 · I → IV',
    'A현에서 4번(레)까지 켠 뒤 4포지션으로 옮겨 1번(미)부터 이어 가요.',
    'G0 G1 G3 G4 | D0 D1 D3 D4 | A0 A1 A2 A4 | A1@p4 A3@p4 A4@p4',
  ),

  piece(
    'song',
    2,
    'airplane',
    '비행기',
    '라장조. D현의 0·1·3번과 A현 개방현만 써요. 원곡은 미국 동요 “메리의 어린 양”이에요.',
    `D3 D1 D0 D1 | D3 D3 D3:2 | D1 D1 D1:2 | D3 A0 A0:2 |
     D3 D1 D0 D1 | D3 D3 D3:2 | D1 D1 D3 D1 | D0:4`,
  ),
  piece(
    'song',
    2,
    'butterfly',
    '나비야',
    '라장조. D현에서 0·1·3·4번을 차례로 써요. 독일 민요예요.',
    `A0 D3 D3:2 | D4 D1 D1:2 | D0 D1 D3 D4 | A0 A0 A0:2 |
     A0 D3 D3 D3 | D4 D1 D1:2 | D0 D3 A0 A0 | D3 D3 D3:2 |
     D1 D1 D1 D1 | D1 D3 D4:2 | D3 D3 D3 D3 | D3 D4 A0:2 |
     A0 D3 D3:2 | D4 D1 D1:2 | D0 D3 A0 A0 | D3 D3 D3:2`,
  ),
  piece(
    'song',
    2,
    'twinkle',
    '작은별',
    '라장조. D현에서 A현으로 건너가는 연습이 돼요. 프랑스 민요예요.',
    `D0 D0 A0 A0 | A1 A1 A0:2 | D4 D4 D3 D3 | D1 D1 D0:2 |
     A0 A0 D4 D4 | D3 D3 D1:2 | A0 A0 D4 D4 | D3 D3 D1:2 |
     D0 D0 A0 A0 | A1 A1 A0:2 | D4 D4 D3 D3 | D1 D1 D0:2`,
  ),
  piece(
    'song',
    2,
    'ode-to-joy',
    '환희의 송가',
    '라장조. 길이가 다른 음에 활을 나눠 쓰고, G현 1번까지 내려가요. 베토벤 교향곡 9번의 가락이에요.',
    `D3 D3 D4 A0 | A0 D4 D3 D1 | D0 D0 D1 D3 | D3:1.5 D1:0.5 D1:2 |
     D3 D3 D4 A0 | A0 D4 D3 D1 | D0 D0 D1 D3 | D1:1.5 D0:0.5 D0:2 |
     D1 D1 D3 D0 | D1 D3:0.5 D4:0.5 D3 D0 | D1 D3:0.5 D4:0.5 D3 D1 | D0 D1 G1:2 |
     D3 D3 D4 A0 | A0 D4 D3 D1 | D0 D0 D1 D3 | D1:1.5 D0:0.5 D0:2`,
  ),
  piece(
    'song',
    7,
    'arirang',
    '아리랑',
    '사장조, 3박자. D현의 0·1·4번과 A현의 0·1·4번만 써요. 꾸밈음은 한 음으로 줄였어요.',
    `D0:1.5 D1:0.5 D0:0.5 D1:0.5 | D4:1.5 A0:0.5 D4:0.5 A0:0.5 | A1 A0 D4:0.5 D1:0.5 | D0:1.5 D1:0.5 D0:0.5 D1:0.5 |
     D4:1.5 A0:0.5 D4:0.5 A0:0.5 | A1:0.5 A0:0.5 D4:0.5 D1:0.5 D0:0.5 D1:0.5 | D4:1.5 A0:0.5 D4 | D4:3 |
     A4:2 A4 | A4 A1 A0 | A1 A0 D4:0.5 D1:0.5 | D0:1.5 D1:0.5 D0:0.5 D1:0.5 |
     D4:1.5 A0:0.5 D4:0.5 A0:0.5 | A1:0.5 A0:0.5 D4:0.5 D1:0.5 D0:0.5 D1:0.5 | D4:1.5 A0:0.5 D4 | D4:3`,
  ),
];

export const notesOf = (chosen: Piece) => chosen.bars.flat();
