import { useState } from 'react';
import { Play } from 'lucide-react';
import { type FingerboardMarker, SCALES, displayName, scaleStepMidi, scientificPitch } from '../../lib/celloData';
import { playSequence } from '../../lib/audio';
import { useSettings } from '../../store/useSettings';
import { Fingerboard } from '../fingerboard/Fingerboard';
import type { MarkerOptions } from '../fingerboard/types';

export function ScalesPage({
  markerOptions,
  selectedMidi,
  setSelectedMidi,
  onMarker,
}: {
  markerOptions: MarkerOptions;
  selectedMidi: number | null;
  setSelectedMidi: (midi: number | null) => void;
  onMarker: (marker: FingerboardMarker) => void;
}) {
  const settings = useSettings();
  const [scaleId, setScaleId] = useState(SCALES[0].id);
  const scale = SCALES.find((candidate) => candidate.id === scaleId) ?? SCALES[0];
  const midis = scale.steps.map(scaleStepMidi);

  return (
    <section className="page-stack" aria-labelledby="scales-title">
      <div className="section-head">
        <h2 id="scales-title">음계 따라 연주</h2>
        <p>1포지션 친화 운지 0·1·3·4 패턴으로 다·사·라장조를 익힙니다.</p>
      </div>
      <div className="control-card">
        <label>
          음계
          <select value={scaleId} onChange={(event) => setScaleId(event.target.value)}>
            {SCALES.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          템포 {settings.bpm}
          <input
            type="range"
            min="48"
            max="132"
            value={settings.bpm}
            onChange={(event) => settings.setBpm(Number(event.target.value))}
          />
        </label>
        <button className="primary-button" type="button" onClick={() => playSequence(midis, settings.bpm)}>
          <Play size={18} aria-hidden />
          전체 듣기
        </button>
      </div>
      <div className="scale-steps" aria-label="음계 단계">
        {midis.map((midi, index) => (
          <button
            key={`${midi}-${index}`}
            type="button"
            className={selectedMidi === midi ? 'scale-step active' : 'scale-step'}
            onClick={() => setSelectedMidi(midi)}
          >
            <span>{index + 1}</span>
            <strong>{scientificPitch(midi, markerOptions.prefer)}</strong>
            <em>{displayName(midi, markerOptions.labelSystem, markerOptions)}</em>
          </button>
        ))}
      </div>
      <Fingerboard markerOptions={markerOptions} selectedMidi={selectedMidi} onMarker={onMarker} compact />
    </section>
  );
}
