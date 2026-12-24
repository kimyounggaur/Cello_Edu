import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, ChevronLeft, ChevronRight, Pause, Play, SkipBack } from 'lucide-react';
import { type FingerboardMarker, SCALES, displayName, markerId, scientificPitch } from '../../lib/celloData';
import { HAND_3D_DOWNLOAD_MB } from '../../lib/hands';
import { useSettings } from '../../store/useSettings';
import { Fingerboard } from '../fingerboard/Fingerboard';
import type { MarkerOptions } from '../fingerboard/types';
import { lazy3D } from '../hands3d/lazy3D';
import { SLOW_RATE } from '../performance/player';
import { planScale, scaleNotes } from '../performance/score';
import { usePlayer } from '../performance/usePlayer';
import { useReducedMotion } from '../performance/useReducedMotion';
import { NowPlaying } from './NowPlaying';
import { BOW_LABELS, placeText } from './noteText';
import './scales.css';

const ScaleStage = lazy3D((screens) => screens.ScaleStage);

/** 3D를 켜 두었을 때, 소리가 나기 전에 손이 준비하는 시간(초) */
const LEAD = 0.45;

const PLAY_LABELS = { idle: '전체 듣기', playing: '일시정지', paused: '이어 듣기', ended: '전체 듣기' } as const;

export function ScalesPage({
  markerOptions,
  selectedMidi,
  setSelectedMidi,
  onMarker,
  covered = false,
}: {
  markerOptions: MarkerOptions;
  selectedMidi: number | null;
  setSelectedMidi: (midi: number | null) => void;
  onMarker: (marker: FingerboardMarker) => void;
  /** 매뉴얼이나 룰북이 화면을 덮고 있는가. 덮이면 연주를 멈춘다. */
  covered?: boolean;
}) {
  const { bpm, setBpm, muted } = useSettings();
  const [scaleId, setScaleId] = useState(SCALES[0].id);
  const scale = SCALES.find((candidate) => candidate.id === scaleId) ?? SCALES[0];
  const plan = useMemo(() => planScale(scale), [scale]);
  const { player, view } = usePlayer(plan);
  // 지판에도 이 음계가 쓰는 손가락(0·1·3·4)을 적는다. 다른 탭의 초급 추천 운지는 하프 포지션이 먼저라 번호가 다르다.
  const fingerings = useMemo(
    () => new Map(scaleNotes(scale, markerOptions).map((info) => [markerId(info.string.id, info.semitone), info])),
    [scale, markerOptions],
  );

  const [slow, setSlow] = useState(false);
  const [loop, setLoop] = useState(false);
  const [show3d, setShow3d] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();
  const [moveAnyway, setMoveAnyway] = useState(false);
  const reduce = reducedMotion && !moveAnyway;

  useEffect(() => player.setTempo(bpm, slow), [player, bpm, slow]);
  useEffect(() => player.setLoop(loop), [player, loop]);
  useEffect(() => player.setHands({ lead: show3d ? LEAD : 0, reduce }), [player, show3d, reduce]);
  useEffect(() => {
    if (covered) player.pause();
  }, [player, covered]);

  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // 3D를 열면 무대와 재생 버튼이 한 화면에 들어오게 올려 준다.
    if (show3d) card.current?.scrollIntoView?.({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [show3d, reducedMotion]);

  const nameOf = (midi: number) => displayName(midi, markerOptions.labelSystem, markerOptions);
  const note = plan[view.index] ?? plan[0];
  const count = `${view.index + 1} / ${plan.length}`;
  const started = view.status !== 'idle';

  /** 재생기를 움직이는 버튼은 모두 이것을 거친다. 지판에서 손으로 고른 음의 표시를 지우고, 지금 켜는 자리를 보여 준다. */
  const command = (action: () => void) => () => {
    setSelectedMidi(null);
    action();
  };

  return (
    <section className="page-stack scales-page" aria-labelledby="scales-title">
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
          템포 {slow ? `${bpm * SLOW_RATE} (${bpm}의 절반)` : bpm}
          <input type="range" min="48" max="132" value={bpm} onChange={(event) => setBpm(Number(event.target.value))} />
        </label>
        <div className="chip-row">
          <button type="button" className="chip" aria-pressed={slow} onClick={() => setSlow(!slow)}>
            느리게 ½
          </button>
          <button type="button" className="chip" aria-pressed={loop} onClick={() => setLoop(!loop)}>
            반복
          </button>
          <button
            type="button"
            className="chip chip-accent"
            aria-expanded={show3d}
            onPointerEnter={ScaleStage.preload}
            onFocus={ScaleStage.preload}
            onClick={() => {
              setNotice(null);
              setShow3d(!show3d);
            }}
          >
            <Box size={16} aria-hidden />
            {show3d ? '3D 접기' : `양손 3D로 보기 · 약 ${HAND_3D_DOWNLOAD_MB}MB`}
          </button>
        </div>
      </div>

      <div ref={card} className="player-card" role="group" aria-label="연주">
        <NowPlaying note={note} name={nameOf(note.info.midi)} count={count} />
        {show3d && (
          <ScaleStage
            plan={plan}
            player={player}
            label={`${scale.name.split(' ')[0]} 음계를 켜는 두 손의 3D 모델`}
            onUnavailable={(message) => {
              setShow3d(false);
              setNotice(message);
            }}
          />
        )}
        <div className="transport">
          <button type="button" className="icon-button" aria-label="처음으로" onClick={command(player.reset)}>
            <SkipBack size={20} aria-hidden />
          </button>
          <button type="button" className="icon-button" aria-label="앞 음" onClick={command(player.previous)}>
            <ChevronLeft size={24} aria-hidden />
          </button>
          <button type="button" className="primary-button" onClick={command(player.toggle)}>
            {view.status === 'playing' ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
            {PLAY_LABELS[view.status]}
          </button>
          <button type="button" className="icon-button" aria-label="다음 음" onClick={command(player.next)}>
            <ChevronRight size={24} aria-hidden />
          </button>
        </div>
        {show3d && reducedMotion && (
          <div className="player-note">
            <p>모션 줄이기가 켜져 있어 음마다 자세만 바뀌어요.</p>
            <button type="button" className="chip" aria-pressed={moveAnyway} onClick={() => setMoveAnyway(!moveAnyway)}>
              움직임 보기
            </button>
          </div>
        )}
        {notice && (
          <p className="player-note" role="status">
            {notice}
          </p>
        )}
        {started && (muted || view.silent) && (
          <p className="player-note" role="status">
            {muted
              ? '지금은 무음이에요. 아래 막대의 “무음”을 누르면 소리가 나요.'
              : '이 기기에서 소리를 켜지 못해 화면으로만 보여 드려요.'}
          </p>
        )}
        {/* 한 음씩 보거나 멈췄을 때만 읽어 준다. 연주 중에 읽으면 소리를 가린다. */}
        <p className="sr-only" role="status">
          {view.status === 'paused'
            ? `${count} ${nameOf(note.info.midi)}, ${placeText(note)}, ${BOW_LABELS[note.bow]}`
            : ''}
        </p>
      </div>

      <div className="scale-steps" aria-label="음계 단계">
        {plan.map(({ info }, index) => {
          // 지판의 동그라미를 눌렀으면 같은 소리의 칸을, 아니면 지금 켜는 칸을 켠다.
          const active = selectedMidi === null ? started && index === view.index : info.midi === selectedMidi;
          return (
            <button
              key={`${info.midi}-${index}`}
              type="button"
              className={active ? 'scale-step active' : 'scale-step'}
              aria-current={active ? 'step' : undefined}
              onClick={command(() => player.step(index))}
            >
              <span>{index + 1}</span>
              <strong>{scientificPitch(info.midi, markerOptions.prefer)}</strong>
              <em>{nameOf(info.midi)}</em>
            </button>
          );
        })}
      </div>
      <Fingerboard
        markerOptions={markerOptions}
        selectedMidi={selectedMidi}
        selectedPlace={started && selectedMidi === null ? markerId(note.info.string.id, note.info.semitone) : null}
        fingerings={fingerings}
        onMarker={(marker) => {
          player.pause();
          onMarker(marker);
        }}
        compact
      />
    </section>
  );
}
