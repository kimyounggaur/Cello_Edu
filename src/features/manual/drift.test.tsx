import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import swSource from '../../../public/sw.js?raw';
import appSource from '../../app/App.tsx?raw';
import { SCALES, fingerboardMarkers, freqOfMidi } from '../../lib/celloData';
import { handModelUrl } from '../../lib/hands';
import { vibrate } from '../../lib/haptics';
import audioSource from '../../lib/audio.ts?raw';
import { PIECES } from '../../lib/pieces';
import { buildQuizQuestion, evaluatePlacementAnswer } from '../../lib/practice';
import { useSettings } from '../../store/useSettings';
import App from '../../app/App';
import finderSource from '../finder/FinderPage.tsx?raw';
import moreSource from '../more/MorePage.tsx?raw';
import viewerSource from '../note-sheet/HandViewer3D.tsx?raw';
import { planPiece } from '../performance/score';
import scalesSource from '../scales/ScalesPage.tsx?raw';
import {
  BOARD_MARKER_COUNT,
  HAPTICS,
  LABEL_SYSTEMS,
  OFFLINE,
  SCALE_NOTES,
  TEMPO,
  TONE,
  VOLUME,
} from './figures/appFacts';

/**
 * 매뉴얼이 말하는 앱의 숫자와 화면 글이 앱 소스와 어긋나지 않았는지 살핀다.
 *
 * 앱의 숫자는 figures/appFacts.ts에 한 번 적혀 있고, 삽화와 본문이 거기서 읽어 간다.
 * 이 파일의 검사가 깨졌다면 앱이 바뀐 것이다. appFacts.ts와 매뉴얼의 해당 설명을 함께 고친다.
 */

vi.mock('../../data/hands/assetVersion.generated', () => ({ HANDS_IMAGE_VERSION: 'dr', HANDS_MODEL_VERSION: 'dr' }));

describe('소리(src/lib/audio.ts)', () => {
  test('음색·필터·소리 곡선이 매뉴얼의 소리 장과 같다', () => {
    expect(audioSource).toContain(`oscillator.type = '${TONE.wave}'`);
    expect(audioSource).toContain(`filter.frequency.setValueAtTime(${TONE.lowpassHz}, now)`);
    expect(audioSource).toContain(`loudness * ${TONE.peakGain}), now + ${TONE.attackSec})`);
    expect(audioSource).toContain(`loudness * ${TONE.holdGain}), now + ${TONE.decaySec})`);
  });

  test('누를 때 한 음의 길이가 같다', () => {
    expect(audioSource.match(new RegExp(`duration = ${TONE.durationSec}\\b`, 'g'))).toHaveLength(2);
  });

  test('처음 볼륨과 가온 라(A4) 기준음이 같다', () => {
    expect(audioSource).toContain(`let volume = ${VOLUME.initial};`);
    expect(freqOfMidi(69)).toBe(TONE.referenceHz);
  });
});

describe('진동(src/lib/haptics.ts)', () => {
  const vibrateSpy = vi.fn(() => true);

  beforeEach(() => {
    Object.defineProperty(navigator, 'vibrate', { value: vibrateSpy, configurable: true, writable: true });
  });

  afterEach(() => {
    vibrateSpy.mockClear();
    Reflect.deleteProperty(navigator, 'vibrate');
  });

  test('누를 때·맞았을 때·틀렸을 때의 진동 패턴이 같다', () => {
    vibrate('tap', true);
    vibrate('correct', true);
    vibrate('wrong', true);
    expect(vibrateSpy.mock.calls).toEqual([[[...HAPTICS.tap]], [[...HAPTICS.correct]], [[...HAPTICS.wrong]]]);
  });

  test('햅틱을 끄면 진동하지 않는다', () => {
    vibrate('tap', false);
    expect(vibrateSpy).not.toHaveBeenCalled();
  });
});

describe('설정과 슬라이더', () => {
  test('처음 설정값이 매뉴얼에 적힌 대로다', () => {
    const initial = useSettings.getInitialState();
    expect(initial).toMatchObject({
      labelSystem: 'solfegeFixed',
      accidental: 'sharp',
      tonicPc: 0,
      volume: VOLUME.initial,
      muted: false,
      bpm: TEMPO.initial,
      haptics: true,
      reduceMotion: false,
      theme: 'dark',
    });
  });

  test('볼륨과 템포 슬라이더의 범위가 같다', () => {
    expect(moreSource).toContain(`min="${VOLUME.min}"`);
    expect(moreSource).toContain(`max="${VOLUME.max}"`);
    expect(scalesSource).toContain(`min="${TEMPO.min}"`);
    expect(scalesSource).toContain(`max="${TEMPO.max}"`);
  });

  test('음계는 한 옥타브 여덟 음이고, 첫 음은 내림활이다', () => {
    for (const scale of PIECES.slice(0, SCALES.length)) {
      const plan = planPiece(scale);
      expect(plan).toHaveLength(SCALE_NOTES);
      expect(plan.map((note) => note.bow)).toEqual(['down', 'up', 'down', 'up', 'down', 'up', 'down', 'up']);
    }
  });

  test('음계 탭의 버튼과 안내 글이 매뉴얼에 적은 글과 같다', () => {
    for (const label of [
      '느리게 ½',
      '반복',
      '양손 3D로 보기 · 약',
      '전체 듣기',
      '일시정지',
      '이어 듣기',
      '움직임 보기',
    ])
      expect(scalesSource, label).toContain(label);
    for (const label of ['처음으로', '앞 음', '다음 음']) expect(scalesSource).toContain(`aria-label="${label}"`);
    for (const label of ['이 음 연주 보기', '다시 보기']) expect(viewerSource).toContain(`'${label}'`);
  });
});

describe('오프라인(public/sw.js)', () => {
  test('저장하는 손 모양 그림의 개수 상한과 네트워크 기다리는 시간이 같다', () => {
    expect(swSource).toContain(`const MAX_HAND_IMAGES = ${OFFLINE.handImages};`);
    expect(swSource).toContain(`const NETWORK_TIMEOUT_MS = ${OFFLINE.networkTimeoutSec * 1000};`);
  });

  test('3D 모델을 저장한다("한 번 열어 두면 모든 음을 인터넷 없이 3D로 볼 수 있어요"라고 적었다)', () => {
    expect(swSource).toMatch(/startsWith\('\/models\/hands\/'\)\) \{\s*event\.respondWith\(cacheFirst\(/);
    // 주소에 운지가 들어 있지 않아야 한 번 받은 파일로 모든 음이 열린다.
    expect(handModelUrl()).toMatch(/^\/models\/hands\/cello-hands\.glb\?/);
  });
});

describe('화면에 보이는 글과 구조', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => cleanup());

  test('헤더의 표기 선택 상자가 매뉴얼의 표기 장과 같은 순서·이름이다', () => {
    render(<App />);
    const select = screen.getByRole('combobox');
    const options = Array.from(select.querySelectorAll('option')).map((option) => [option.value, option.textContent]);
    expect(options).toEqual(LABEL_SYSTEMS.map((system) => [system.id, system.name]));
  });

  test('지판 탭의 동그라미는 BOARD_MARKER_COUNT개이고 모두 키보드로 멈추는 버튼이다', () => {
    const { container } = render(<App />);
    const markers = container.querySelectorAll('g[role="button"]');
    expect(markers).toHaveLength(BOARD_MARKER_COUNT);
    for (const marker of markers) expect(marker).toHaveAttribute('tabindex', '0');
  });

  test('앱이 처음 보여 주는 안내 글이 매뉴얼에 따옴표로 적은 글과 같다', () => {
    expect(appSource).toContain("'먼저 A현 개방현을 눌러 소리를 들어보세요.'");
    expect(appSource).toContain("'개방현은 좋아요. 이번 문제는 손가락 자리에서 찾아보세요.'");
    expect(finderSource).toContain('<p>먼저 찾을 음을 선택하세요.</p>');
  });
});

describe('알려진 한계 — 고쳐지면 매뉴얼의 "지금은 ~" 안내를 함께 고친다', () => {
  test('연습 탭: 지판의 어떤 동그라미를 눌러도 "맞았어요(correct)"가 나오지 않는다', () => {
    // 앱은 연습 탭에서 동그라미의 첫 번째 자리(placements[0])를 문제 B3(A현 1번 손가락)와 견준다.
    // 지판의 B3 동그라미는 하프 포지션 2번 손가락이라 자리 이름이 달라서, 어느 것을 눌러도 정답이 되지 않는다.
    const question = buildQuizQuestion('note-to-place', 11, 0);
    const statuses = fingerboardMarkers().flatMap((marker) => {
      const placement = marker.placements[0];
      return placement ? [evaluatePlacementAnswer(question, placement).status] : [];
    });
    expect(statuses.length).toBeGreaterThan(30);
    expect(
      statuses,
      '연습 탭이 "correct"를 낼 수 있게 됐어요. 매뉴얼(연습 장·문제 해결 장·소리와 진동 장·삽화)의 "맞아도 정답 표시가 안 나와요" 안내를 고치세요.',
    ).not.toContain('correct');
  });

  test('모션 줄이기 칸: 음계 탭의 양손 3D에만 쓰인다', () => {
    const sources = import.meta.glob(['../../**/*.{ts,tsx}', '!../../**/*.test.{ts,tsx}', '!../manual/**'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const users = Object.keys(sources)
      .filter((name) => sources[name].includes('reduceMotion'))
      .map((name) => name.split('/').pop())
      .sort();
    expect(
      users,
      '모션 줄이기 설정을 쓰는 곳이 달라졌어요. 매뉴얼(더보기·음계·키보드와 접근성 장·삽화)의 "양손 3D에만 적용돼요" 안내를 고치세요.',
    ).toEqual(['MorePage.tsx', 'useReducedMotion.ts', 'useSettings.ts']);
    const readers = Object.keys(sources)
      .filter((name) => /useReducedMotion\(\)/.test(sources[name]) && !name.endsWith('/useReducedMotion.ts'))
      .map((name) => name.split('/').pop());
    expect(readers).toEqual(['ScalesPage.tsx']);
  });
});
