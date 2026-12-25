import { useEffect, useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { NoteInfo } from '../../lib/celloData';
import { handPlaceLabel, hasHandImage } from '../../lib/hands';
import { CameraChips } from '../hands3d/CameraChips';
import { useHandScene } from '../hands3d/useHandScene';
import type { HandCameraName } from '../hands3d/views';
import type { PlayerStatus } from '../performance/player';
import { planNote } from '../performance/score';
import { MOTION } from '../performance/timeline';
import { usePlayer } from '../performance/usePlayer';

export interface HandViewer3DProps {
  /** 보여 줄 운지. 바뀌어도 모델을 다시 받지 않고 자세만 바꾼다. */
  info: NoteInfo;
  /** WebGL을 쓸 수 없거나 모델을 못 받았을 때. 부모가 그림(PNG)으로 물러난다. */
  onUnavailable: (message: string) => void;
}

/** 음 하나를 켜는 빠르기. 한 활을 1.5초에 걸쳐 천천히 긋는다. */
const NOTE_BPM = 40;
/** 소리가 나기 전에 손이 준비하는 시간(초). 가운데에 대 둔 활을 들어 프로그 쪽으로 가져가고, 손가락을 들었다 내린다. */
const LEAD = MOTION.reach.far;

const PLAY_LABELS: Record<PlayerStatus, string> = {
  idle: '이 음 연주 보기',
  playing: '멈추기',
  paused: '이어 보기',
  ended: '다시 보기',
};

/** 3D 보기. three.js를 쓰므로 이 파일은 항상 lazy3D로 불러온다(처음 화면 번들에 들어가지 않는다). */
export default function HandViewer3D({ info, onUnavailable }: HandViewer3DProps) {
  const plan = useMemo(() => planNote(info), [info]);
  const { player, view } = usePlayer(plan);
  const instead = hasHandImage(info) ? '그림으로 보여 드릴게요.' : '누르는 손가락을 글로 확인해 주세요.';
  const { host, scene } = useHandScene({ plan, framing: 'still', onUnavailable, instead });
  const [camera, setCamera] = useState<HandCameraName>('left');
  const [soundingOn, setSoundingOn] = useState(true);
  const [rightHandOn, setRightHandOn] = useState(true);
  const [hintVisible, setHintVisible] = useState(true);
  const ready = scene !== null;

  useEffect(() => {
    // 움직임을 보려고 누르는 버튼이라, 모션 줄이기가 켜져 있어도 그대로 움직인다.
    player.setHands({ lead: LEAD, reduce: false });
    player.setTempo(NOTE_BPM, false);
  }, [player]);
  useEffect(() => {
    if (!scene) return undefined;
    return player.onFrame(() => {
      // 연주하지 않을 때는 그 운지의 정지 자세를 그대로 둔다(장면이 스스로 보여 준다).
      if (player.getView().status !== 'idle') scene.perform(player.hands());
    });
  }, [scene, player]);

  const look = (name: HandCameraName) => {
    setCamera(name);
    scene?.setCamera(name);
  };
  const togglePlay = () => {
    if (view.status !== 'playing' && (camera === 'left' || camera === 'right')) look('both'); // 두 손이 함께 보이게
    player.toggle();
  };

  return (
    <div className="hand-3d">
      <div className="hand-3d-stage">
        <div
          ref={host}
          className="hand-3d-canvas"
          role="img"
          aria-label={`${handPlaceLabel(info)}의 3D 모델.${camera === 'both' ? '' : ' 끌어서 돌려 볼 수 있어요.'}`}
          onPointerDown={() => setHintVisible(false)}
        />
        {!ready && (
          <p className="hand-3d-status" role="status">
            3D 모델을 불러오는 중…
          </p>
        )}
        {ready && hintVisible && camera !== 'both' && (
          <p className="hand-3d-hint" aria-hidden="true">
            끌어서 돌려 보세요
          </p>
        )}
      </div>
      <div className="hand-3d-tools">
        <button type="button" className="chip hand-3d-play" disabled={!ready} onClick={togglePlay}>
          {view.status === 'playing' ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
          {PLAY_LABELS[view.status]}
        </button>
        <CameraChips camera={camera} disabled={!ready} onCamera={look} />
        <div className="chip-row">
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={soundingOn}
              disabled={!ready}
              onChange={(event) => {
                setSoundingOn(event.target.checked);
                scene?.setSoundingHighlight(event.target.checked);
              }}
            />
            소리 나는 현
          </label>
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={rightHandOn}
              disabled={!ready}
              onChange={(event) => {
                setRightHandOn(event.target.checked);
                scene?.setRightHandVisible(event.target.checked);
              }}
            />
            오른손·활
          </label>
        </div>
      </div>
    </div>
  );
}
