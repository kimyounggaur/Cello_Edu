import { Play } from 'lucide-react';
import { type FingerboardMarker, stringById } from '../../lib/celloData';
import { playMidi } from '../../lib/audio';
import { Fingerboard } from './Fingerboard';
import type { MarkerOptions } from './types';

export function FingerboardPage({
  markerOptions,
  selectedMidi,
  highlightedPc,
  onMarker,
}: {
  markerOptions: MarkerOptions;
  selectedMidi: number | null;
  highlightedPc: number | null;
  onMarker: (marker: FingerboardMarker) => void;
}) {
  return (
    <section className="page-stack" aria-labelledby="fingerboard-title">
      <div className="hero-strip">
        <div>
          <h2 id="fingerboard-title">먼저 A현 개방현을 눌러 소리를 들어보세요.</h2>
          <p>현, 손가락, 음이름, 계이름, 소리가 한 번에 연결됩니다.</p>
        </div>
        <button className="pill-button" type="button" onClick={() => playMidi(stringById('A').midi)}>
          <Play size={17} aria-hidden />
          A현
        </button>
      </div>
      <Fingerboard
        markerOptions={markerOptions}
        selectedMidi={selectedMidi}
        highlightedPc={highlightedPc}
        onMarker={onMarker}
      />
    </section>
  );
}
