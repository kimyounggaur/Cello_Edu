import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, CircleHelp, Moon, Sun } from 'lucide-react';
import { type FingerboardMarker, type LabelSystem, type NoteInfo, selfTest } from '../lib/celloData';
import { playMidi, setAudioPreferences } from '../lib/audio';
import { buildQuizQuestion, evaluatePlacementAnswer } from '../lib/practice';
import { vibrate } from '../lib/haptics';
import { useProgress } from '../store/useProgress';
import { useSettings } from '../store/useSettings';
import { FingerboardPage } from '../features/fingerboard/FingerboardPage';
import type { MarkerOptions } from '../features/fingerboard/types';
import { FinderPage } from '../features/finder/FinderPage';
import { PracticePage } from '../features/practice/PracticePage';
import { ScalesPage } from '../features/scales/ScalesPage';
import { MorePage } from '../features/more/MorePage';
import { MiniControls } from '../features/note-sheet/MiniControls';
import { NoteSheet } from '../features/note-sheet/NoteSheet';
import { CHAPTER_FOR_TAB } from '../features/manual/chapters';
import { Manual } from '../features/manual/Manual';
import { useManual } from '../features/manual/useManual';
import { Rulebook } from '../features/rulebook/Rulebook';
import { useRulebook } from '../features/rulebook/useRulebook';
import { type TabId, tabs } from './tabs';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('fingerboard');
  const [selectedInfo, setSelectedInfo] = useState<NoteInfo | null>(null);
  const [highlightPc, setHighlightPc] = useState<number | null>(null);
  const [highlightMidi, setHighlightMidi] = useState<number | null>(null);
  const [practiceFeedback, setPracticeFeedback] = useState<string>('먼저 A현 개방현을 눌러 소리를 들어보세요.');
  const settings = useSettings();
  const addAttempt = useProgress((state) => state.addAttempt);
  const rulebook = useRulebook();
  const manual = useManual();

  const goTab = (id: TabId) => {
    setActiveTab(id);
    setHighlightPc(id === 'finder' ? highlightPc : null);
  };

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  useEffect(() => {
    setAudioPreferences({ muted: settings.muted, volume: settings.volume });
  }, [settings.muted, settings.volume]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      const result = selfTest();
      result.logs.forEach((line) => console.info(`[celloData] ${line}`));
      console.info(`[celloData] ${result.ok ? 'PASS' : 'FAIL'}`);
    }
  }, []);

  // 설정이 바뀔 때만 새 객체를 만든다. 지판의 마커 계산(useMemo)이 렌더마다 다시 돌지 않게 하려는 것.
  const markerOptions = useMemo<MarkerOptions>(
    () => ({ labelSystem: settings.labelSystem, prefer: settings.accidental, tonicPc: settings.tonicPc }),
    [settings.labelSystem, settings.accidental, settings.tonicPc],
  );

  const handleMarker = (marker: FingerboardMarker) => {
    setSelectedInfo(marker.info);
    setHighlightMidi(marker.info.midi);
    vibrate('tap', settings.haptics);
    void playMidi(marker.info.midi);

    if (activeTab === 'practice') {
      const question = buildQuizQuestion('note-to-place', 11, 0);
      const placement = marker.placements[0];
      if (placement) {
        const result = evaluatePlacementAnswer(question, placement);
        addAttempt({ mode: question.mode, pc: question.pc, correct: result.status === 'correct' });
        setPracticeFeedback(result.message);
        vibrate(result.status === 'correct' ? 'correct' : 'wrong', settings.haptics);
      } else {
        setPracticeFeedback('개방현은 좋아요. 이번 문제는 손가락 자리에서 찾아보세요.');
      }
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Cello Fingering Master</p>
          <h1>지판온</h1>
        </div>
        <div className="header-actions">
          <button
            className="pill-button rulebook-button"
            type="button"
            aria-haspopup="dialog"
            aria-label="룰북 열기"
            onClick={() => rulebook.openRulebook()}
          >
            <BookOpen size={18} aria-hidden />
            <span>룰북</span>
          </button>
          <button
            className="pill-button manual-button"
            type="button"
            aria-haspopup="dialog"
            aria-label="매뉴얼 열기"
            onClick={() => manual.openManual(CHAPTER_FOR_TAB[activeTab], activeTab)}
          >
            <CircleHelp size={18} aria-hidden />
            <span>매뉴얼</span>
          </button>
          <label className="select-wrap" aria-label="라벨 표시 방식">
            <span className="sr-only">라벨 표시 방식</span>
            <select
              value={settings.labelSystem}
              onChange={(event) => settings.setLabelSystem(event.target.value as LabelSystem)}
            >
              <option value="solfegeFixed">도레미</option>
              <option value="en">CDE</option>
              <option value="koLetter">다라마</option>
              <option value="solfegeMovable">이동도</option>
            </select>
            <ChevronDown size={16} aria-hidden />
          </label>
          <button
            className="icon-button"
            type="button"
            aria-label={settings.theme === 'dark' ? '밝은 테마로 전환' : '어두운 테마로 전환'}
            onClick={() => settings.setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
          >
            {settings.theme === 'dark' ? <Moon size={18} aria-hidden /> : <Sun size={18} aria-hidden />}
          </button>
        </div>
      </header>

      <main className="app-main">
        {activeTab === 'fingerboard' && (
          <FingerboardPage
            markerOptions={markerOptions}
            selectedMidi={highlightMidi}
            highlightedPc={highlightPc}
            onMarker={handleMarker}
          />
        )}
        {activeTab === 'finder' && (
          <FinderPage
            markerOptions={markerOptions}
            selectedPc={highlightPc}
            onPc={(pc) => {
              setHighlightPc(pc);
              setHighlightMidi(null);
            }}
            onMarker={handleMarker}
          />
        )}
        {activeTab === 'practice' && (
          <PracticePage
            markerOptions={markerOptions}
            feedback={practiceFeedback}
            selectedMidi={highlightMidi}
            onMarker={handleMarker}
          />
        )}
        {activeTab === 'scales' && (
          <ScalesPage
            markerOptions={markerOptions}
            selectedMidi={highlightMidi}
            setSelectedMidi={setHighlightMidi}
            onMarker={handleMarker}
            covered={rulebook.open || manual.open}
          />
        )}
        {activeTab === 'more' && <MorePage markerOptions={markerOptions} />}
      </main>

      <MiniControls selectedInfo={selectedInfo} />
      <NoteSheet info={selectedInfo} onClose={() => setSelectedInfo(null)} />

      <nav className="bottom-tabs" aria-label="주요 화면">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              className={tab.id === activeTab ? 'tab active' : 'tab'}
              aria-current={tab.id === activeTab ? 'page' : undefined}
              onClick={() => goTab(tab.id)}
            >
              <Icon size={21} aria-hidden />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {rulebook.open && (
        <Rulebook
          chapter={rulebook.chapter}
          onChapter={rulebook.setChapter}
          onClose={rulebook.closeRulebook}
          onGoTab={(id) => {
            goTab(id);
            rulebook.closeRulebook();
          }}
        />
      )}

      {manual.open && (
        <Manual
          chapter={manual.chapter}
          contextTab={manual.contextTab}
          onChapter={manual.showChapter}
          onClose={() => manual.closeManual()}
          onGoTab={(id) => {
            goTab(id);
            manual.closeManual();
          }}
          onRulebook={(id) => manual.closeManual(() => rulebook.openRulebook(id))}
        />
      )}
    </div>
  );
}
