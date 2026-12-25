import type { BowDirection, PlannedNote } from '../performance/score';
import { BOW_LABELS, beatText, placeText } from './noteText';

/** 악보의 활 기호: 내림활 ⊓, 올림활 V */
function BowMark({ bow }: { bow: BowDirection }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      aria-hidden="true"
    >
      <path d={bow === 'down' ? 'M2 14V3h12v11' : 'M2 2l6 12 6-12'} />
    </svg>
  );
}

/** 지금 켜는 음을 큰 글자로: 계이름, 자리, 활 방향 */
export function NowPlaying({
  note,
  name,
  count,
  showBeats = false,
}: {
  note: PlannedNote;
  /** 고른 표기로 적은 음 이름. 예) "도" */
  name: string;
  /** "3 / 8" */
  count: string;
  /** 음마다 길이가 다른 곡에서 길이를 함께 적는다. */
  showBeats?: boolean;
}) {
  return (
    <div className="now-playing">
      <strong className="now-name">{name}</strong>
      <div>
        <p className="now-place">{placeText(note)}</p>
        <p className="now-bow">
          <BowMark bow={note.bow} />
          {BOW_LABELS[note.bow]}
          {showBeats && ` · ${beatText(note.beats)}`}
        </p>
      </div>
      <span className="now-count">{count}</span>
    </div>
  );
}
