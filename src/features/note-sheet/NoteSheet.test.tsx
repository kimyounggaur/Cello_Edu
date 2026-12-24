import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { type NoteInfo, noteInfoAt } from '../../lib/celloData';
import { NoteSheet } from './NoteSheet';

// 에셋 파일이 바뀌어도 이 테스트의 주소 비교가 깨지지 않게 버전 해시를 고정한다.
vi.mock('../../data/hands/assetVersion.generated', () => ({ HANDS_IMAGE_VERSION: 'tv', HANDS_MODEL_VERSION: 'tv' }));

const noop = () => undefined;
// C4: 앱의 기본(추천) 운지는 A현 하프 포지션 3번, 같은 소리의 다른 운지는 A현 1포지션 2번·A현 2포지션 1번·D현 4포지션 4번
const c4 = (): NoteInfo => noteInfoAt('A', 3);
// G4: A현 4포지션 4번이 유일한 운지(같은 소리의 다른 운지 없음)
const g4 = (): NoteInfo => noteInfoAt('A', 10);
const openA = (): NoteInfo => noteInfoAt('A', 0);

const getImage = () => screen.getByRole('img', { name: /모양/ }) as HTMLImageElement;
const expandSheet = () => fireEvent.click(screen.getByRole('button', { name: /크게 보기/ }));

beforeEach(() => {
  // jsdom에는 WebGL이 없다. 3D 보기가 "쓸 수 없음"으로 물러나는 길을 시험할 때 getContext가 시끄럽지 않게 한다.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('음 상세 시트의 손 모양 패널', () => {
  test('작게 보기(기본): 왼손 그림과 손가락 설명, 다른 운지 개수 안내', () => {
    render(<NoteSheet info={c4()} onClose={noop} />);

    expect(getImage().getAttribute('src')).toBe('/hands/left/A-half-3.webp?v=tv');
    expect(getImage().alt).toBe('A현 하프 포지션 3번 손가락(약지) 자리의 왼손 모양');
    const panel = screen.getByRole('region', { name: '손 모양' });
    expect(within(panel).getByText('A현 하프 포지션 3번 손가락(약지) 자리')).toBeInTheDocument();
    expect(within(panel).getByText('1번 검지·2번 중지·3번 약지')).toBeInTheDocument();
    expect(within(panel).getByText('4번 새끼')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /크게 보기 · 다른 운지 3가지/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    // 작게 볼 때는 도구와 운지 칩이 없다
    expect(screen.queryByRole('button', { name: /3D로 보기/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '같은 소리를 내는 운지' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('선택한 음 상세 정보')).toHaveAttribute('data-expanded', 'false');
  });

  test('손 모양 패널은 음 이름·소리 듣기 아래, 수치 카드 위에 놓인다(작은 시트의 첫 화면에서 보이게)', () => {
    render(<NoteSheet info={c4()} onClose={noop} />);
    const play = screen.getByRole('button', { name: /소리 듣기/ });
    const panel = screen.getByRole('region', { name: '손 모양' });
    const facts = screen.getByText('주파수').closest('dl') as HTMLElement;
    expect(play.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(panel.compareDocumentPosition(facts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('크게/작게 보기를 바꾸면 시트를 맨 위로 되돌린다', () => {
    render(<NoteSheet info={c4()} onClose={noop} />);
    const sheet = screen.getByLabelText('선택한 음 상세 정보');
    sheet.scrollTop = 80;
    expandSheet();
    expect(sheet.scrollTop).toBe(0);
    sheet.scrollTop = 120;
    fireEvent.click(screen.getByRole('button', { name: '작게 보기' }));
    expect(sheet.scrollTop).toBe(0);
  });

  test('다른 운지가 없는 음은 버튼이 "크게 보기"만 남고, 펼치면 그 사실을 알려 준다', () => {
    render(<NoteSheet info={g4()} onClose={noop} />);
    expect(screen.getByRole('button', { name: '크게 보기' })).toBeInTheDocument();
    expandSheet();
    expect(screen.getByText('이 소리를 내는 운지는 이것뿐이에요')).toBeInTheDocument();
  });

  test('시트 위쪽의 기존 정보(음 이름·주파수·소리 듣기)는 그대로다', () => {
    render(<NoteSheet info={c4()} onClose={noop} />);
    expect(screen.getByRole('heading', { name: '3번 손가락' })).toBeInTheDocument();
    expect(screen.getByText('C4 / 도')).toBeInTheDocument();
    expect(screen.getByText('261.63 Hz')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /소리 듣기/ })).toBeInTheDocument();
  });

  test('손잡이를 누르면 시트가 닫힌다', () => {
    const onClose = vi.fn();
    render(<NoteSheet info={c4()} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: '음 상세 닫기' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('크게 보기: 그림 종류·3D 버튼·같은 소리의 다른 운지가 나타나고, 작게 보기로 돌아온다', () => {
    render(<NoteSheet info={c4()} onClose={noop} />);
    expandSheet();

    expect(screen.getByLabelText('선택한 음 상세 정보')).toHaveAttribute('data-expanded', 'true');
    const kinds = screen.getByRole('group', { name: '그림 종류' });
    expect(within(kinds).getByRole('button', { name: '왼손' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(kinds).getByRole('button', { name: '양손' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /3D로 보기 · 약 2MB/ })).toBeInTheDocument();

    const options = screen.getByRole('group', { name: '같은 소리를 내는 운지' });
    const chips = within(options).getAllByRole('button');
    expect(chips.map((chip) => chip.textContent)).toEqual([
      'A현 하프 포지션 3번 추천',
      'A현 1포지션 2번',
      'A현 2포지션 1번',
      'D현 4포지션 4번',
    ]);
    expect(chips[0]).toHaveAttribute('aria-pressed', 'true');
    expect(chips[1]).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: '작게 보기' }));
    expect(screen.getByLabelText('선택한 음 상세 정보')).toHaveAttribute('data-expanded', 'false');
    expect(screen.queryByRole('group', { name: '그림 종류' })).not.toBeInTheDocument();
  });

  test('다른 운지 칩을 누르면 그림·설명·손가락 상태가 그 운지로 바뀐다(소리는 같다)', () => {
    render(<NoteSheet info={c4()} onClose={noop} />);
    expandSheet();
    fireEvent.click(screen.getByRole('button', { name: 'D현 4포지션 4번' }));

    expect(getImage().getAttribute('src')).toBe('/hands/left/D-p4-4.webp?v=tv');
    expect(getImage().alt).toBe('D현 4포지션 4번 손가락(새끼) 자리의 왼손 모양');
    const panel = screen.getByRole('region', { name: '손 모양' });
    expect(within(panel).getByText('1번 검지·2번 중지·3번 약지·4번 새끼')).toBeInTheDocument();
    expect(within(panel).getByText('없음')).toBeInTheDocument(); // 떠 있는 손가락 없음
    expect(screen.getByRole('button', { name: 'D현 4포지션 4번' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /A현 하프 포지션 3번 추천/ })).toHaveAttribute('aria-pressed', 'false');
    // 시트 위쪽의 음 정보는 그대로(같은 C4)
    expect(screen.getByText('C4 / 도')).toBeInTheDocument();
  });

  test('양손 그림으로 바꾸면 양손 이미지와 설명이 나온다', () => {
    render(<NoteSheet info={c4()} onClose={noop} />);
    expandSheet();
    fireEvent.click(screen.getByRole('button', { name: '양손' }));
    expect(getImage().getAttribute('src')).toBe('/hands/both/A-half-3.webp?v=tv');
    expect(getImage().alt).toContain('양손 모양');
    expect(screen.getByRole('button', { name: '양손' })).toHaveAttribute('aria-pressed', 'true');
    // 다시 작게 보면 왼손 그림으로 돌아온다(작은 시트에는 가로로 긴 양손 그림이 들어가지 않는다)
    fireEvent.click(screen.getByRole('button', { name: '작게 보기' }));
    expect(getImage().getAttribute('src')).toBe('/hands/left/A-half-3.webp?v=tv');
  });

  test('개방현: 누르는 손가락이 없고 네 손가락이 떠 있다', () => {
    render(<NoteSheet info={openA()} onClose={noop} />);
    expect(getImage().getAttribute('src')).toBe('/hands/left/A-open-0.webp?v=tv');
    const panel = screen.getByRole('region', { name: '손 모양' });
    expect(within(panel).getByText('없음 (개방현)')).toBeInTheDocument();
    expect(within(panel).getByText('1번 검지·2번 중지·3번 약지·4번 새끼')).toBeInTheDocument();
  });

  test('그림을 못 받으면(오프라인 등) 안내 문구와 다시 시도 버튼이 나오고, 누르면 같은 그림을 다시 시도한다', () => {
    render(<NoteSheet info={c4()} onClose={noop} />);
    const src = getImage().getAttribute('src');
    fireEvent.error(getImage());
    expect(screen.getByText(/손 모양 그림을 불러오지 못했어요/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /모양/ })).not.toBeInTheDocument();
    expect(screen.getByText('1번 검지·2번 중지·3번 약지')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(getImage().getAttribute('src')).toBe(src);
  });

  test('다른 음을 누르면(같은 시트가 열린 채) 고른 운지와 그림 종류가 처음으로 돌아간다', () => {
    const { rerender } = render(<NoteSheet info={c4()} onClose={noop} />);
    expandSheet();
    fireEvent.click(screen.getByRole('button', { name: 'D현 4포지션 4번' }));
    fireEvent.click(screen.getByRole('button', { name: '양손' }));

    rerender(<NoteSheet info={g4()} onClose={noop} />);
    expect(getImage().getAttribute('src')).toBe('/hands/left/A-p4-4.webp?v=tv');
    expect(screen.getByRole('button', { name: '왼손' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'A현 4포지션 4번 추천' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('시트를 닫았다가 다시 열면 작게 보기로 시작한다', () => {
    const { rerender } = render(<NoteSheet info={c4()} onClose={noop} />);
    expandSheet();
    expect(screen.getByLabelText('선택한 음 상세 정보')).toHaveAttribute('data-expanded', 'true');

    rerender(<NoteSheet info={null} onClose={noop} />);
    expect(screen.queryByLabelText('선택한 음 상세 정보')).not.toBeInTheDocument();
    rerender(<NoteSheet info={c4()} onClose={noop} />);
    expect(screen.getByLabelText('선택한 음 상세 정보')).toHaveAttribute('data-expanded', 'false');
  });

  test('WebGL을 쓸 수 없는 환경에서는 3D 대신 안내 문구가 나오고 그림으로 되돌아간다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // three.js가 WebGL 생성 실패를 console.error로도 알린다
    render(<NoteSheet info={c4()} onClose={noop} />);
    expandSheet();
    expect(screen.getByRole('group', { name: '그림 종류' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /3D로 보기/ }));

    // 이름이 바뀌는 명령 버튼이라 aria-pressed를 쓰지 않는다. 3D 중에는 왼손/양손 그림 칩이 숨는다.
    const back = screen.getByRole('button', { name: '그림으로 보기' });
    expect(back).not.toHaveAttribute('aria-pressed');
    expect(screen.queryByRole('group', { name: '그림 종류' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/3D 보기를 쓸 수 없어요/)).toBeInTheDocument(), { timeout: 8000 });
    // 그림으로 물러났다
    expect(getImage().getAttribute('src')).toBe('/hands/left/A-half-3.webp?v=tv');
    expect(screen.getByRole('button', { name: /3D로 보기/ })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '그림 종류' })).toBeInTheDocument();
    expect(warn).toHaveBeenCalled();
  }, 15000);
});
