import { useMemo } from 'react';
import type { FingerboardMarker } from '../../lib/celloData';
import { buildQuizQuestion } from '../../lib/practice';
import { useProgress } from '../../store/useProgress';
import { Fingerboard } from '../fingerboard/Fingerboard';
import type { MarkerOptions } from '../fingerboard/types';

export function PracticePage({
  markerOptions,
  feedback,
  selectedMidi,
  onMarker,
}: {
  markerOptions: MarkerOptions;
  feedback: string;
  selectedMidi: number | null;
  onMarker: (marker: FingerboardMarker) => void;
}) {
  const question = useMemo(() => buildQuizQuestion('note-to-place', 11, 0), []);
  const progress = useProgress();
  const accuracy =
    progress.attempts.length === 0
      ? 0
      : Math.round((progress.attempts.filter((attempt) => attempt.correct).length / progress.attempts.length) * 100);

  return (
    <section className="page-stack" aria-labelledby="practice-title">
      <div className="quiz-card">
        <p className="eyebrow">오늘의 퀴즈</p>
        <h2 id="practice-title">{question.prompt}</h2>
        <p>{feedback}</p>
        <div className="metrics">
          <span>연속 {progress.streak}</span>
          <span>정확도 {accuracy}%</span>
        </div>
      </div>
      <Fingerboard
        markerOptions={markerOptions}
        selectedMidi={selectedMidi}
        highlightedPc={question.pc}
        onMarker={onMarker}
      />
    </section>
  );
}
