import { type CSSProperties, useEffect, useRef } from 'react';
import type { Piece } from '../../lib/pieces';
import type { PlannedNote } from '../performance/score';
import { beatText, placeText, shortPlace } from './noteText';

/**
 * 마디로 나눈 계이름 악보. 칸의 너비가 음의 길이이고, 칸을 누르면 그 음만 켠다.
 * 연주를 따라 지금 마디가 가운데에 오도록 스스로 넘어간다.
 */
export function PieceScore({
  piece,
  plan,
  current,
  isActive,
  nameOf,
  onStep,
  oneLine,
  smooth,
}: {
  piece: Piece;
  plan: PlannedNote[];
  /** 지금 켜는 음의 번호 */
  current: number;
  /** 켜진 칸으로 보일지 */
  isActive: (index: number) => boolean;
  nameOf: (midi: number) => string;
  onStep: (index: number) => void;
  /** 3D 무대를 함께 볼 때: 한 줄만 보여 준다 */
  oneLine: boolean;
  smooth: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const starts = piece.bars.map((_, i) => piece.bars.slice(0, i).flat().length);
  const now = starts.filter((start) => start <= current).length - 1;

  useEffect(() => {
    const [frame, bar] = [box.current, box.current?.children[now] as HTMLElement | undefined];
    if (!frame || !bar) return;
    const top = bar.offsetTop - (frame.clientHeight - bar.offsetHeight) / 2;
    frame.scrollTo?.({ top, behavior: smooth ? 'smooth' : 'auto' });
  }, [now, piece, oneLine, smooth]);

  const lengths = piece.bars.flat().map(({ beats }) => beats);
  const widest = Math.max(...piece.bars.map((bar) => bar.reduce((sum, { beats }) => sum + beats, 0)));
  // 칸에 글자가 들어갈 만큼 넓을 때만 한 줄에 두 마디를 놓는다.
  const roomy = piece.group === 'song' && Math.min(...lengths) >= 1;
  return (
    <div
      ref={box}
      className="piece-score"
      data-one-line={oneLine}
      data-roomy={roomy}
      role="group"
      aria-label="계이름 악보"
      style={{ '--units': widest * 2 } as CSSProperties}
    >
      {piece.bars.map((bar, i) => (
        <div key={starts[i]} className="piece-bar">
          {bar.map(({ beats }, k) => {
            const index = starts[i] + k;
            const note = plan[index];
            const active = isActive(index);
            const name = nameOf(note.info.midi);
            return (
              <button
                key={index}
                type="button"
                className={active ? 'piece-note active' : 'piece-note'}
                aria-current={active ? 'step' : undefined}
                aria-label={`${index + 1}번째 ${name}, ${placeText(note)}, ${beatText(beats)}`}
                style={{ gridColumn: `span ${beats * 2}` }}
                onClick={() => onStep(index)}
              >
                <strong>{name}</strong>
                <span>{beats < 1 ? `${note.info.string.id}·${note.info.finger}` : shortPlace(note)}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
