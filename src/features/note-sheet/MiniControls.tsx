import { Volume2, VolumeX } from 'lucide-react';
import type { NoteInfo } from '../../lib/celloData';
import { playMidi } from '../../lib/audio';
import { useSettings } from '../../store/useSettings';

export function MiniControls({ selectedInfo }: { selectedInfo: NoteInfo | null }) {
  const settings = useSettings();
  return (
    <div className="mini-controls" aria-label="미니 컨트롤">
      <button
        type="button"
        className="mini-button"
        onClick={() => selectedInfo && playMidi(selectedInfo.midi)}
        disabled={!selectedInfo}
      >
        <Volume2 size={17} aria-hidden />
        재생
      </button>
      <button type="button" className="mini-button" onClick={() => settings.setMuted(!settings.muted)}>
        {settings.muted ? <VolumeX size={17} aria-hidden /> : <Volume2 size={17} aria-hidden />}
        {settings.muted ? '무음' : '소리'}
      </button>
      <span className="mini-status">{selectedInfo ? selectedInfo.label : '선택한 음 없음'}</span>
    </div>
  );
}
