import { CheckCircle2, CircleHelp } from 'lucide-react';
import { type FingerboardMarker, allPlacementsForPc, displayName, placementToNoteInfo } from '../../lib/celloData';
import { Fingerboard } from '../fingerboard/Fingerboard';
import type { MarkerOptions } from '../fingerboard/types';

const chromaticPcs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export function FinderPage({
  markerOptions,
  selectedPc,
  onPc,
  onMarker,
}: {
  markerOptions: MarkerOptions;
  selectedPc: number | null;
  onPc: (pc: number) => void;
  onMarker: (marker: FingerboardMarker) => void;
}) {
  const placements = selectedPc === null ? [] : allPlacementsForPc(selectedPc);
  const recommended = placements[0];

  return (
    <section className="page-stack" aria-labelledby="finder-title">
      <div className="section-head">
        <h2 id="finder-title">음에서 손가락 자리 찾기</h2>
        <p>계이름을 누르면 가능한 위치와 초급 추천 위치가 지판에 표시됩니다.</p>
      </div>
      <div className="note-grid" role="group" aria-label="찾을 음 선택">
        {chromaticPcs.map((pc) => (
          <button
            key={pc}
            type="button"
            className={selectedPc === pc ? 'note-choice active' : 'note-choice'}
            aria-pressed={selectedPc === pc}
            onClick={() => onPc(pc)}
          >
            <strong>{displayName(pc, markerOptions.labelSystem, markerOptions)}</strong>
            <span>{displayName(pc, 'en', markerOptions)}</span>
          </button>
        ))}
      </div>
      {recommended ? (
        <div className="callout">
          <CheckCircle2 size={20} aria-hidden />
          <p>
            초급 추천: <strong>{placementToNoteInfo(recommended, markerOptions).label}</strong>
          </p>
        </div>
      ) : (
        <div className="callout muted">
          <CircleHelp size={20} aria-hidden />
          <p>먼저 찾을 음을 선택하세요.</p>
        </div>
      )}
      <Fingerboard
        markerOptions={markerOptions}
        highlightedPc={selectedPc}
        selectedMidi={recommended?.midi ?? null}
        onMarker={onMarker}
        compact
      />
    </section>
  );
}
