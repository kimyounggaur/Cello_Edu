import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { Photo } from './Photo';

afterEach(cleanup);

describe('Photo', () => {
  test('사진이 열리면 장식 이미지로만 보이고(alt 비움 · 보조기기에서 숨김) 설명은 둘러싼 Figure가 맡는다', () => {
    const { container } = render(<Photo src="/hands/left/a.png" />);
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute('src', '/hands/left/a.png');
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText(/불러오지 못했어요/)).not.toBeInTheDocument();
  });

  test('사진을 받지 못하면(오프라인 등) 빈 칸 대신 짧은 안내를 보여 준다', () => {
    const { container } = render(<Photo src="/hands/left/never-seen.png" ratio="tall" />);
    fireEvent.error(container.querySelector('img')!);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/사진을 불러오지 못했어요/)).toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('rb-photo-tall');
  });

  test('안내 문구는 쓰는 곳의 낱말에 맞춰 바꿀 수 있다', () => {
    const { container } = render(
      <Photo src="/hands/left/never-seen.png" errorText="손 모양 그림을 불러오지 못했어요." />,
    );
    fireEvent.error(container.querySelector('img')!);

    expect(screen.getByText('손 모양 그림을 불러오지 못했어요.')).toBeInTheDocument();
    expect(screen.queryByText(/사진/)).not.toBeInTheDocument();
  });
});
