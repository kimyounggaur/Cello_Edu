import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, ChevronLeft, ChevronRight, Pause, Play, SkipBack } from 'lucide-react';
import {
  type FingerboardMarker,
  displayName,
  isReaching,
  markerId,
  placementToNoteInfo,
  scientificPitch,
} from '../../lib/celloData';
import { HAND_3D_DOWNLOAD_MB } from '../../lib/hands';
import { PIECES, PIECE_GROUPS, notesOf } from '../../lib/pieces';
import { useSettings } from '../../store/useSettings';
import { Fingerboard } from '../fingerboard/Fingerboard';
import type { MarkerOptions } from '../fingerboard/types';
import { lazy3D } from '../hands3d/lazy3D';
import { SLOW_RATE } from '../performance/player';
import { planPiece } from '../performance/score';
import { usePlayer } from '../performance/usePlayer';
import { useReducedMotion } from '../performance/useReducedMotion';
import { NowPlaying } from './NowPlaying';
import { PieceScore } from './PieceScore';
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
  const [pieceId, setPieceId] = useState(PIECES[0].id);
  const piece = PIECES.find((candidate) => candidate.id === pieceId) ?? PIECES[0];
  const plan = useMemo(() => planPiece(piece), [piece]);
  const { player, view } = usePlayer(plan);
  // 조에 맞게 읽는다: 이동도의 "도"는 이 곡의 으뜸음이고, ♯과 ♭도 조표를 따른다.
  const options = useMemo(
    () => ({ ...markerOptions, prefer: piece.prefer, tonicPc: piece.tonicPc }),
    [markerOptions, piece],
  );
  // 지판에도 이 곡이 쓰는 손가락을 적는다. 다른 탭의 초급 추천 운지는 하프 포지션이 먼저라 번호가 다르다.
  // 같은 자리를 두 손가락으로 짚는 곡에서는 지금 켜는 쪽을 적고, 벌려도 제자리인 손가락은 닫힌 손과 같은 운지로 본다.
  const places = useMemo(
    () =>
      notesOf(piece).map((placement) =>
        placementToNoteInfo(isReaching(placement) ? placement : { ...placement, stretch: undefined }, options),
      ),
    [piece, options],
  );
  const fingerings = useMemo(() => {
    const inOrder = [...places].reverse().concat(places[view.index] ?? places[0]);
    return new Map(inOrder.map((info) => [markerId(info.string.id, info.semitone), info]));
  }, [places, view.index]);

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

  const nameOf = (midi: number) => displayName(midi, options.labelSystem, options);
  const note = plan[view.index] ?? plan[0];
  const count = `${view.index + 1} / ${plan.length}`;
  const started = view.status !== 'idle';
  // 지판의 동그라미를 눌렀으면 같은 소리의 칸을, 아니면 지금 켜는 칸을 켠다.
  const isActive = (index: number) =>
    selectedMidi === null ? started && index === view.index : plan[index].info.midi === selectedMidi;
  const group = PIECE_GROUPS.find(({ id }) => id === piece.group) ?? PIECE_GROUPS[0];

  const choose = (id: string) => {
    setSelectedMidi(null);
    setPieceId(id);
  };
  /** 재생기를 움직이는 버튼은 모두 이것을 거친다. 지판에서 손으로 고른 음의 표시를 지우고, 지금 켜는 자리를 보여 준다. */
  const command = (action: () => void) => () => {
    setSelectedMidi(null);
    action();
  };

  const score = piece.group !== 'scale' && (
    <PieceScore
      piece={piece}
      plan={plan}
      current={view.index}
      isActive={isActive}
      nameOf={nameOf}
      onStep={(index) => command(() => player.step(index))()}
      oneLine={show3d}
      smooth={!reducedMotion}
    />
  );
  // 노래는 으뜸음을 도로 읽는 계이름이 귀에 익다. 고정도로 보고 있으면 그렇게 읽는 방법을 알려 준다.
  const singable =
    piece.group === 'song' &&
    options.labelSystem === 'solfegeFixed' &&
    plan
      .slice(0, 4)
      .map(({ info }) => displayName(info.midi, 'solfegeMovable', options))
      .join(' ');

  return (
    <section className="page-stack scales-page" aria-labelledby="scales-title">
      <div className="section-head">
        <h2 id="scales-title">음계와 노래 따라 연주</h2>
        <p>두 손을 보며 음계와 쉬운 노래를 켜요.</p>
      </div>
      <div className="control-card">
        <div className="segmented" role="group" aria-label="무엇을 켤지">
          {PIECE_GROUPS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={id === group.id ? 'active' : undefined}
              aria-pressed={id === group.id}
              onClick={() => choose(PIECES.find((candidate) => candidate.group === id)?.id ?? PIECES[0].id)}
            >
              {label}
            </button>
          ))}
        </div>
        <label>
          <span className="sr-only">{group.label}</span>
          <select value={piece.id} onChange={(event) => choose(event.target.value)}>
            {PIECES.filter((candidate) => candidate.group === group.id).map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <p className="piece-hint">{piece.hint}</p>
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
        <NowPlaying
          note={note}
          name={nameOf(note.info.midi)}
          count={count}
          showBeats={plan.some(({ beats }) => beats !== 1)}
        />
        {show3d && score}
        {show3d && (
          <ScaleStage
            plan={plan}
            player={player}
            label={`두 손이 켜는 3D 모델: ${piece.name}`}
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
        {!show3d && score}
        {singable && (
          <p className="player-note">맨 위의 표기를 이동도로 바꾸면 “{singable}…”처럼 으뜸음을 도로 읽어요.</p>
        )}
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

      {piece.group === 'scale' && (
        <div className="scale-steps" aria-label="음계 단계">
          {plan.map(({ info }, index) => (
            <button
              key={index}
              type="button"
              className={isActive(index) ? 'scale-step active' : 'scale-step'}
              aria-current={isActive(index) ? 'step' : undefined}
              onClick={command(() => player.step(index))}
            >
              <span>{index + 1}</span>
              <strong>{scientificPitch(info.midi, options.prefer)}</strong>
              <em>{nameOf(info.midi)}</em>
            </button>
          ))}
        </div>
      )}
      <Fingerboard
        markerOptions={options}
        selectedMidi={selectedMidi}
        selectedPlace={started && selectedMidi === null ? markerId(note.info.string.id, note.info.semitone) : null}
        fingerings={fingerings}
        onMarker={(marker) => {
          player.pause();
          onMarker(marker);
        }}
        compact={plan.every(({ info }) => info.semitone <= 7)}
      />
    </section>
  );
}
