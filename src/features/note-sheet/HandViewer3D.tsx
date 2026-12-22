import { useEffect, useRef, useState } from 'react';
import { handModelUrl } from '../../lib/hands';
import { HAND_CAMERAS, type HandCameraName, type HandScene, createHandScene } from './handScene';

export interface HandViewer3DProps {
  /** 보여 줄 운지. 바뀌어도 모델을 다시 받지 않고 자세만 바꾼다. */
  assetId: string;
  /** 스크린리더용 이름. 예) "A현 1포지션 2번 손가락(중지) 자리" */
  label: string;
  /** WebGL을 쓸 수 없거나 모델을 못 받았을 때. 부모가 그림(PNG)으로 물러난다. */
  onUnavailable: (message: string) => void;
}

const NO_WEBGL = '이 기기(브라우저)에서는 3D 보기를 쓸 수 없어요. 그림으로 보여 드릴게요.';
const NO_MODEL = '3D 모델을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 보세요.';

/** 3D 보기. three.js를 쓰므로 이 파일은 항상 React.lazy로 불러온다(처음 화면 번들에 들어가지 않는다). */
export default function HandViewer3D({ assetId, label, onUnavailable }: HandViewer3DProps) {
  const canvasHost = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HandScene | null>(null);
  const onUnavailableRef = useRef(onUnavailable);
  useEffect(() => {
    // 부모가 새 함수를 넘겨도 3D 장면을 다시 만들지 않도록, 최신 함수만 ref에 보관한다.
    onUnavailableRef.current = onUnavailable;
  }, [onUnavailable]);

  const [firstAssetId] = useState(assetId); // 장면은 한 번만 만든다. 그 뒤의 운지는 아래 setPose가 맡는다.
  const [ready, setReady] = useState(false);
  const [camera, setCamera] = useState<HandCameraName>('left');
  const [soundingOn, setSoundingOn] = useState(true);
  const [rightHandOn, setRightHandOn] = useState(true);
  const [hintVisible, setHintVisible] = useState(true);

  useEffect(() => {
    const container = canvasHost.current;
    if (!container) return undefined;
    const controller = new AbortController();
    let created: HandScene | undefined;

    createHandScene({
      container,
      modelUrl: handModelUrl(),
      assetId: firstAssetId,
      signal: controller.signal,
      onContextLost: () => onUnavailableRef.current(NO_WEBGL),
    })
      .then((handScene) => {
        if (controller.signal.aborted) {
          handScene.dispose();
          return;
        }
        created = handScene;
        sceneRef.current = handScene;
        setReady(true);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.warn('[hands] 3D 보기를 열지 못했어요', error);
        onUnavailableRef.current(error instanceof Error && /WebGL/i.test(error.message) ? NO_WEBGL : NO_MODEL);
      });

    return () => {
      controller.abort();
      created?.dispose();
      sceneRef.current = null;
    };
  }, [firstAssetId]);

  useEffect(() => {
    if (ready) sceneRef.current?.setPose(assetId);
  }, [ready, assetId]);
  useEffect(() => {
    if (ready) sceneRef.current?.setCamera(camera);
  }, [ready, camera]);
  useEffect(() => {
    if (ready) sceneRef.current?.setSoundingHighlight(soundingOn);
  }, [ready, soundingOn]);
  useEffect(() => {
    if (ready) sceneRef.current?.setRightHandVisible(rightHandOn);
  }, [ready, rightHandOn]);

  return (
    <div className="hand-3d">
      <div className="hand-3d-stage">
        <div
          ref={canvasHost}
          className="hand-3d-canvas"
          role="img"
          aria-label={`${label}의 3D 모델. 끌어서 돌려 볼 수 있어요.`}
          onPointerDown={() => setHintVisible(false)}
        />
        {!ready && (
          <p className="hand-3d-status" role="status">
            3D 모델을 불러오는 중…
          </p>
        )}
        {ready && hintVisible && (
          <p className="hand-3d-hint" aria-hidden="true">
            끌어서 돌려 보세요
          </p>
        )}
      </div>
      <div className="hand-3d-tools">
        <div className="chip-row" role="group" aria-label="보는 위치">
          {(Object.keys(HAND_CAMERAS) as HandCameraName[]).map((name) => (
            <button
              key={name}
              type="button"
              className="chip"
              aria-pressed={camera === name}
              disabled={!ready}
              onClick={() => setCamera(name)}
            >
              {HAND_CAMERAS[name].label}
            </button>
          ))}
        </div>
        <div className="chip-row">
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={soundingOn}
              disabled={!ready}
              onChange={(e) => setSoundingOn(e.target.checked)}
            />
            소리 나는 현
          </label>
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={rightHandOn}
              disabled={!ready}
              onChange={(e) => setRightHandOn(e.target.checked)}
            />
            오른손·활
          </label>
        </div>
      </div>
    </div>
  );
}
