/// <reference types="node" />
/**
 * 계약 테스트 — 손 모양 에셋 패키지(매니페스트)와 celloData.ts가 같은 말을 하는지 확인한다.
 * 에셋을 새로 받았거나 celloData의 음·운지 데이터를 고쳤을 때, 둘이 어긋나면 여기서 바로 깨진다.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test, vi } from 'vitest';
import manifest from '../data/hands/manifest.json';
import { HANDS_IMAGE_VERSION, HANDS_MODEL_VERSION } from '../data/hands/assetVersion.generated';
import {
  POSITIONS,
  STRINGS,
  allPlacementsForPc,
  displayName,
  placementsForMidi,
  fingerboardMarkers,
  freqOfMidi,
  normalizePc,
  placementToNoteInfo,
  positionById,
  scientificPitch,
  semitoneFor,
  stringById,
  type AnyPlacement,
  type Finger,
  type PositionId,
  type StringId,
} from './celloData';
import {
  FINGER_NAMES,
  HAND_3D_DOWNLOAD_MB,
  handAltText,
  handAssetId,
  handFingerStates,
  handFingerSummary,
  handImageUrl,
  handModelUrl,
  handOptions,
  handPlaceLabel,
  handPostureUrl,
  hasHandImage,
} from './hands';
import { PIECES, notesOf, readNote } from './pieces';

/** 이 음(MIDI)을 내는 운지 중 기본(추천) 운지 — 개방현이 있으면 개방현, 없으면 가장 낮은 포지션. */
function allPlacementsForMidi(midi: number): AnyPlacement[] {
  const open = STRINGS.filter((string) => string.midi === midi).map((string): AnyPlacement => ({
    string: string.id,
    position: 'open',
    finger: 0,
    semitone: 0,
    midi,
  }));
  return [...open, ...placementsForMidi(midi)];
}

// vitest는 저장소 루트에서 실행된다. (jsdom 환경의 import.meta.url은 file: 주소가 아니다)
const PUBLIC = `${resolve(process.cwd(), 'public')}/`;
const FINGERS = [1, 2, 3, 4] as const;
const placements = manifest.placements;

/** 손 모양 에셋이 있어야 하는 모든 (현, 포지션, 손가락) — celloData에서 직접 만든다. */
const expectedIds = [
  ...STRINGS.map((string) => `${string.id}-open-0`),
  ...STRINGS.flatMap((string) =>
    POSITIONS.flatMap((position) => FINGERS.map((finger) => `${string.id}-${position.id}-${finger}`)),
  ),
];

/** 매니페스트가 반음 기호를 '올림/내림' 두 표기로 적는 규칙(예: 도♯/레♭, C#2/Db2)을 celloData로 재현한다. */
const bothSpellings = (sharp: string, flat: string) => (sharp === flat ? sharp : `${sharp}/${flat}`);

describe('매니페스트 ↔ celloData', () => {
  test('매니페스트는 version 1이고 조율·현 길이가 문서와 같다', () => {
    expect(manifest.version).toBe(1);
    expect(manifest.tuning).toBe(STRINGS.map((string) => string.sci).join(' '));
    expect(manifest.stringLengthMm).toBe(695);
  });

  test('항목 id가 (현×포지션×손가락) 전체 84개와 정확히 일치한다', () => {
    expect(placements).toHaveLength(84);
    expect(placements.map((placement) => placement.id).sort()).toEqual([...expectedIds].sort());
    expect(new Set(placements.map((placement) => placement.id)).size).toBe(84);
  });

  describe.each(placements.map((placement) => [placement.id, placement] as const))('%s', (_id, placement) => {
    const string = stringById(placement.string as StringId);
    const isOpen = placement.position === 'open';
    const position = isOpen ? undefined : positionById(placement.position as PositionId);
    const finger = placement.finger as 0 | Finger;
    const semitone = position ? semitoneFor(position, finger as Finger) : 0;
    const midi = string.midi + semitone;
    const pc = normalizePc(midi);

    test('id가 필드와 일치한다', () => {
      expect(placement.id).toBe(`${placement.string}-${placement.position}-${placement.finger}`);
    });

    test('반음 위치·MIDI·주파수가 같다', () => {
      expect(placement.semitone).toBe(semitone);
      expect(placement.midi).toBe(midi);
      expect(placement.frequencyHz).toBeCloseTo(freqOfMidi(midi), 2);
    });

    test('음 표기(국제·계이름·한글)가 같다', () => {
      expect(placement.scientific).toBe(bothSpellings(scientificPitch(midi, 'sharp'), scientificPitch(midi, 'flat')));
      expect(placement.solfegeFixed).toBe(
        bothSpellings(
          displayName(pc, 'solfegeFixed', { prefer: 'sharp' }),
          displayName(pc, 'solfegeFixed', { prefer: 'flat' }),
        ),
      );
      expect(placement.koLetter).toBe(
        bothSpellings(
          displayName(pc, 'koLetter', { prefer: 'sharp' }),
          displayName(pc, 'koLetter', { prefer: 'flat' }),
        ),
      );
    });

    test('한글 이름(현·포지션·손가락)이 같다', () => {
      expect(placement.stringKo).toBe(string.ko);
      expect(placement.positionKo).toBe(position ? `${position.ko}(${position.label})` : '개방현');
      expect(placement.fingerKo).toBe(finger === 0 ? '개방현' : `${finger}번(${FINGER_NAMES[finger]})`);
    });

    test('누르는 손가락·떠 있는 손가락 규칙(1~N번 누름)이 같다', () => {
      const states = handFingerStates(finger);
      expect(placement.pressingFingers).toEqual(states.pressing);
      expect(placement.hoveringFingers).toEqual(states.hovering);
    });

    test('손끝 위치 오차가 0.5mm 이하(개방현은 없음)', () => {
      if (isOpen) expect(placement.fingertipErrorMaxMm).toBeNull();
      else expect(placement.fingertipErrorMaxMm).toBeLessThanOrEqual(0.5);
    });
  });
});

describe('앱이 실제로 조회하는 음은 모두 손 모양 에셋이 있다', () => {
  const available = new Set(placements.map((placement) => placement.id));

  test('12개 음이름의 모든 운지 후보', () => {
    for (let pc = 0; pc < 12; pc += 1) {
      for (const placement of allPlacementsForPc(pc)) {
        expect(available.has(handAssetId(placementToNoteInfo(placement)))).toBe(true);
      }
    }
  });

  test('따라 켜는 곡의 음 가운데 벌린 손이 아닌 것. 벌린 손은 그림이 없다고 알려 준다', () => {
    for (const info of PIECES.flatMap(notesOf).map((note) => placementToNoteInfo(note)))
      expect(available.has(handAssetId(info)), info.label).toBe(hasHandImage(info));
  });

  test('지판 마커 44개(기본)와 compact 32개 마커가 가리키는 추천 운지', () => {
    for (const options of [{}, { maxSemitone: 7 }]) {
      for (const marker of fingerboardMarkers(options)) {
        expect(available.has(handAssetId(marker.info))).toBe(true);
      }
    }
  });
});

describe('파일이 실제로 있다', () => {
  test('왼손·양손 이미지 168장과 현별 자세 이미지 8장', () => {
    const missing: string[] = [];
    for (const placement of placements) {
      for (const view of ['left', 'both']) {
        const path = `hands/${view}/${placement.id}.webp`;
        if (!existsSync(PUBLIC + path)) missing.push(path);
      }
    }
    for (const string of STRINGS) {
      for (const view of ['right', 'overview']) {
        const path = `hands/${view}/${string.id}.webp`;
        if (!existsSync(PUBLIC + path)) missing.push(path);
      }
    }
    expect(missing).toEqual([]);
  });

  test('3D 모델은 파일 하나이고, 버튼에 적은 내려받기 크기(모델 + three.js 조각 약 0.2MB)와 맞는다', () => {
    expect(readdirSync(`${PUBLIC}models/hands`)).toEqual(['cello-hands.glb']);
    const megabytes = statSync(`${PUBLIC}models/hands/cello-hands.glb`).size / 1024 / 1024;
    expect(Math.abs(megabytes + 0.2 - HAND_3D_DOWNLOAD_MB)).toBeLessThan(0.25);
  });

  test('이미지 한 장은 모바일 화면에서 가볍다(왼손 ≤ 60KB, 양손 ≤ 120KB)', () => {
    for (const placement of placements) {
      expect(statSync(`${PUBLIC}hands/left/${placement.id}.webp`).size).toBeLessThanOrEqual(60 * 1024);
      expect(statSync(`${PUBLIC}hands/both/${placement.id}.webp`).size).toBeLessThanOrEqual(120 * 1024);
    }
  });
});

describe('주소 규칙', () => {
  test('버전 해시는 8자리 16진수다', () => {
    expect(HANDS_IMAGE_VERSION).toMatch(/^[0-9a-f]{8}$/);
    expect(HANDS_MODEL_VERSION).toMatch(/^[0-9a-f]{8}$/);
  });

  test('이미지·자세·모델 주소', () => {
    expect(handImageUrl('left', 'A-p1-2')).toBe(`/hands/left/A-p1-2.webp?v=${HANDS_IMAGE_VERSION}`);
    expect(handImageUrl('both', 'D-open-0')).toBe(`/hands/both/D-open-0.webp?v=${HANDS_IMAGE_VERSION}`);
    expect(handPostureUrl('overview', 'G')).toBe(`/hands/overview/G.webp?v=${HANDS_IMAGE_VERSION}`);
    expect(handModelUrl()).toBe(`/models/hands/cello-hands.glb?v=${HANDS_MODEL_VERSION}`);
  });

  test('VITE_HANDS_GLB_BASE를 정하면 모델만 그쪽에서 받는다', () => {
    vi.stubEnv('VITE_HANDS_GLB_BASE', 'https://cdn.example.com/cello-hands/');
    try {
      expect(handModelUrl()).toBe(`https://cdn.example.com/cello-hands/cello-hands.glb?v=${HANDS_MODEL_VERSION}`);
      expect(handImageUrl('left', 'C-half-1')).toContain('/hands/left/');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  test('handAssetId는 NoteInfo에서 파일명 규칙대로 만든다', () => {
    const open = placementToNoteInfo({ string: 'D', position: 'open', finger: 0, semitone: 0, midi: 50 });
    expect(handAssetId(open)).toBe('D-open-0');
    const p1 = placementToNoteInfo({ string: 'A', position: 'p1', finger: 2, semitone: 3, midi: 60 });
    expect(handAssetId(p1)).toBe('A-p1-2');
    // 벌린 손의 운지는 닫힌 손의 그림과 이름이 겹치지 않는다.
    expect(handAssetId(placementToNoteInfo(readNote('A2f')))).toBe('A-p1f-2');
    expect(handAssetId(placementToNoteInfo(readNote('D1b')))).toBe('D-p1b-1');
  });
});

describe('손가락 상태·대체 텍스트', () => {
  test('개방현은 전부 떠 있고, N번 자리는 1~N번이 누른다', () => {
    expect(handFingerStates(0)).toEqual({ pressing: [], hovering: [1, 2, 3, 4] });
    expect(handFingerStates(1)).toEqual({ pressing: [1], hovering: [2, 3, 4] });
    expect(handFingerStates(3)).toEqual({ pressing: [1, 2, 3], hovering: [4] });
    expect(handFingerStates(4)).toEqual({ pressing: [1, 2, 3, 4], hovering: [] });
  });

  test('손가락 상태 문장: 누르는 손가락과 떠 있는 손가락을 말로 풀어 쓴다(조사는 모두 받침 없는 이름이라 가/는)', () => {
    expect(handFingerSummary(0)).toEqual({
      pressing: '없음 (개방현)',
      hovering: '1번 검지·2번 중지·3번 약지·4번 새끼',
    });
    expect(handFingerSummary(2)).toEqual({ pressing: '1번 검지·2번 중지', hovering: '3번 약지·4번 새끼' });
    expect(handFingerSummary(4)).toEqual({ pressing: '1번 검지·2번 중지·3번 약지·4번 새끼', hovering: '없음' });
    // 손가락 이름이 바뀌어도 받침 때문에 문장이 어색해지지 않게, 이름은 모두 모음으로 끝나야 한다.
    for (const name of Object.values(FINGER_NAMES)) expect(/[가-힣]/.test(name)).toBe(true);
    for (const name of Object.values(FINGER_NAMES)) expect((name.charCodeAt(name.length - 1) - 0xac00) % 28).toBe(0);
  });

  test('그림 설명과 자리 이름', () => {
    const info = (position: 'open' | PositionId, finger: 0 | Finger) =>
      placementToNoteInfo({
        string: 'A',
        position,
        finger,
        semitone: position === 'open' ? 0 : semitoneFor(positionById(position), finger as Finger),
        midi: 57,
      } as Parameters<typeof placementToNoteInfo>[0]);

    expect(handPlaceLabel(info('open', 0))).toBe('A현 개방현');
    expect(handPlaceLabel(info('p1', 2))).toBe('A현 1포지션 2번 손가락(중지) 자리');
    expect(handPlaceLabel(info('half', 1))).toBe('A현 하프 포지션 1번 손가락(검지) 자리');
    expect(handPlaceLabel(placementToNoteInfo(readNote('D2f')))).toBe('D현 1포지션 앞벌림 2번 손가락(중지) 자리');
    expect(handAltText(info('open', 0))).toBe('A현 개방현의 왼손 모양');
    expect(handAltText(info('p4', 4))).toBe('A현 4포지션 4번 손가락(새끼) 자리의 왼손 모양');
    expect(handAltText(info('p1', 2), 'both')).toBe(
      'A현 1포지션 2번 손가락(중지) 자리의 양손 모양 — 왼손은 지판, 오른손은 활',
    );
  });
});

describe('같은 소리의 다른 운지(handOptions)', () => {
  const pitches = [...new Set(manifest.placements.map((placement) => placement.midi))].sort((a, b) => a - b);

  test('음은 32개이고, 한 음에 운지는 1~4개다', () => {
    expect(pitches).toHaveLength(32);
    for (const midi of pitches) {
      const info = placementToNoteInfo(allPlacementsForMidi(midi)[0]);
      const count = handOptions(info).length;
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThanOrEqual(4);
    }
  });

  test('모든 음의 운지를 합치면 84개 에셋 전부이고, 같은 음끼리만 묶인다', () => {
    const union = new Set<string>();
    for (const midi of pitches) {
      const info = placementToNoteInfo(allPlacementsForMidi(midi)[0]);
      const options = handOptions(info);
      // 첫 번째는 시트가 가리키는 기본 운지
      expect(options[0].id).toBe(handAssetId(info));
      expect(options[0].recommended).toBe(true);
      expect(options.filter((option) => option.recommended)).toHaveLength(1);
      // 중복 없음
      expect(new Set(options.map((option) => option.id)).size).toBe(options.length);
      for (const option of options) {
        const entry = manifest.placements.find((placement) => placement.id === option.id);
        expect(entry, `${option.id}가 매니페스트에 있어야 한다`).toBeDefined();
        expect(entry?.midi, `${option.id}는 같은 음이어야 한다`).toBe(midi);
        union.add(option.id);
      }
    }
    expect(union.size).toBe(84);
    expect([...union].sort()).toEqual(manifest.placements.map((placement) => placement.id).sort());
  });

  test('지판 마커가 직접 가리키는 기본 운지는 35개뿐이다(나머지는 칩으로만 보인다)', () => {
    const direct = new Set<string>();
    for (const maxSemitone of [10, 7]) {
      for (const marker of fingerboardMarkers({ maxSemitone })) direct.add(handAssetId(marker.info));
    }
    expect(direct.size).toBe(35);
  });

  test('개방현 소리는 개방현이 맨 앞, 같은 소리를 내는 다른 현의 운지가 뒤따른다', () => {
    const openA = placementToNoteInfo({ string: 'A', position: 'open', finger: 0, semitone: 0, midi: 57 });
    expect(handOptions(openA).map((option) => option.id)).toEqual(['A-open-0', 'D-p3-3', 'D-p4-1']);
    expect(handOptions(openA).map((option) => option.label)).toEqual([
      'A현 개방현',
      'D현 3포지션 3번',
      'D현 4포지션 1번',
    ]);
  });

  test('벌린 운지는 맨 앞에 두고, 같은 소리를 내는 닫힌 손의 운지를 이어 적는다', () => {
    const options = handOptions(placementToNoteInfo(readNote('D4f'))); // G♯3
    expect(options.map(({ id }) => id)).toEqual(['D-p1f-4', 'D-p2-4', 'D-p3-2']);
    expect(options[0].label).toBe('D현 1포지션 앞벌림 4번');
  });

  test('시트가 가리키는 운지가 같은 소리 목록에 없어도 맨 앞에 포함한다', () => {
    const odd = placementToNoteInfo({ string: 'C', position: 'p4', finger: 1, semitone: 7, midi: 43 });
    const options = handOptions(odd);
    expect(options[0].id).toBe('C-p4-1');
    expect(options.some((option) => option.id === 'G-open-0')).toBe(true);
  });
});
