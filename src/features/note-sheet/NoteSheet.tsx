import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { type NoteInfo, STRETCH_NAMES } from '../../lib/celloData';
import { playMidi } from '../../lib/audio';
import { handAssetId } from '../../lib/hands';
import { HandPanel } from './HandPanel';

export function NoteSheet({ info, onClose }: { info: NoteInfo | null; onClose: () => void }) {
  if (!info) return null;
  // 시트를 닫으면 본체가 사라져 "크게 보기" 상태도 처음(작게)으로 돌아간다.
  return <NoteSheetBody info={info} onClose={onClose} />;
}

function NoteSheetBody({ info, onClose }: { info: NoteInfo; onClose: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const sheetRef = useRef<HTMLElement>(null);
  const changeExpanded = (next: boolean) => {
    setExpanded(next);
    // 크기가 바뀌면 시트 맨 위(음 이름)부터 다시 보여 준다 — 아래로 스크롤한 채 남아 있으면 내용이 어긋나 보인다.
    if (sheetRef.current) sheetRef.current.scrollTop = 0;
  };
  return (
    <aside ref={sheetRef} className="note-sheet" data-expanded={expanded} aria-label="선택한 음 상세 정보">
      <button type="button" className="sheet-handle" aria-label="음 상세 닫기" onClick={onClose} />
      <div className="sheet-grid">
        <div>
          <p className="eyebrow">
            {info.string.ko} · {info.position.ko}
            {info.stretch && ` · ${STRETCH_NAMES[info.stretch]}`}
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
      {/* 작은 시트(화면의 45%)에서도 손 모양이 첫 화면에 보이도록 수치 카드보다 위에 둔다.
          key: 다른 음을 누르면 고른 운지·그림 종류·3D 상태가 모두 처음으로 돌아간다. */}
      <HandPanel key={handAssetId(info)} info={info} expanded={expanded} onExpandedChange={changeExpanded} />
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
