import { Play } from 'lucide-react';
import type { NoteInfo } from '../../lib/celloData';
import { playMidi } from '../../lib/audio';

export function NoteSheet({ info, onClose }: { info: NoteInfo | null; onClose: () => void }) {
  if (!info) return null;
  return (
    <aside className="note-sheet" aria-label="선택한 음 상세 정보">
      <button type="button" className="sheet-handle" aria-label="음 상세 닫기" onClick={onClose} />
      <div className="sheet-grid">
        <div>
          <p className="eyebrow">
            {info.string.ko} · {info.position.ko}
          </p>
          <h2>{info.finger === 0 ? '개방현' : `${info.finger}번 손가락`}</h2>
          <p className="big-note">
            {info.scientific} / {info.solfege}
          </p>
        </div>
        <button
          className="round-play"
          type="button"
          onClick={() => playMidi(info.midi)}
          aria-label={`${info.label} 소리 듣기`}
        >
          <Play size={24} aria-hidden />
        </button>
      </div>
      <dl className="fact-row">
        <div>
          <dt>주파수</dt>
          <dd>{info.frequencyHz.toFixed(2)} Hz</dd>
        </div>
        <div>
          <dt>반음 위치</dt>
          <dd>+{info.semitone}</dd>
        </div>
        <div>
          <dt>계이름</dt>
          <dd>{info.solfege}</dd>
        </div>
      </dl>
    </aside>
  );
}
