import { HAND_CAMERAS, type HandCameraName } from './views';

/** 3D의 보는 위치를 고르는 칩들. 같은 칩을 다시 누르면 처음 각도로 돌아간다. */
export function CameraChips({
  camera,
  disabled,
  onCamera,
}: {
  camera: HandCameraName;
  disabled: boolean;
  onCamera: (name: HandCameraName) => void;
}) {
  return (
    <div className="chip-row" role="group" aria-label="보는 위치">
      {(Object.keys(HAND_CAMERAS) as HandCameraName[]).map((name) => (
        <button
          key={name}
          type="button"
          className="chip"
          aria-pressed={camera === name}
          disabled={disabled}
          onClick={() => onCamera(name)}
        >
          {HAND_CAMERAS[name].label}
        </button>
      ))}
    </div>
  );
}
