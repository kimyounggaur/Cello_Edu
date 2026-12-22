import { useEffect, useState } from 'react';
import type { Player } from '../performance/player';
import type { PlannedNote } from '../performance/score';
import { CameraChips } from './CameraChips';
import { useHandScene } from './useHandScene';
import type { HandCameraName } from './views';

export interface ScaleStageProps {
  plan: PlannedNote[];
  player: Player;
  /** 스크린리더용 이름. 예) "다장조 음계를 켜는 두 손의 3D 모델" */
  label: string;
  onUnavailable: (message: string) => void;
}

/** 음계를 켜는 두 손. three.js를 쓰므로 항상 lazy3D로 불러온다. */
export default function ScaleStage({ plan, player, label, onUnavailable }: ScaleStageProps) {
  const instead = '소리와 지판 표시로 따라 해 보세요.';
  const { host, scene } = useHandScene({ plan, framing: 'play', onUnavailable, instead });
  const [camera, setCamera] = useState<HandCameraName>('both');

  useEffect(() => {
    if (!scene) return undefined;
    const draw = () => scene.perform(player.hands());
    draw();
    return player.onFrame(draw);
  }, [scene, player]);

  return (
    <div className="hand-3d">
      <div className="hand-3d-stage scale-stage">
        <div ref={host} className="hand-3d-canvas" role="img" aria-label={label} />
        {!scene && (
          <p className="hand-3d-status" role="status">
            3D 모델을 불러오는 중…
          </p>
        )}
      </div>
      <CameraChips
        camera={camera}
        disabled={!scene}
        onCamera={(name) => {
          setCamera(name);
          scene?.setCamera(name);
        }}
      />
    </div>
  );
}
