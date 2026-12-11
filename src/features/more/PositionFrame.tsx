import { type Position, STRINGS, displayName, noteFor } from '../../lib/celloData';
import type { MarkerOptions } from '../fingerboard/types';

export function PositionFrame({ position, markerOptions }: { position: Position; markerOptions: MarkerOptions }) {
  return (
    <div className="position-frame">
      {STRINGS.map((string) => (
        <div key={string.id} className="frame-row">
          <strong>{string.ko}</strong>
          <div className="finger-row">
            {([1, 2, 3, 4] as const).map((finger) => {
              const note = noteFor(string, position, finger);
              return (
                <span key={finger}>
                  <b>{finger}</b>
                  {displayName(note.pc, markerOptions.labelSystem, markerOptions)}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
