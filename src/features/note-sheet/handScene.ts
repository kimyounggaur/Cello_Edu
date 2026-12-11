/**
 * 손 모양 3D 장면(three.js). 3D로 보기를 눌렀을 때에만 이 파일(과 three.js)이 따로 내려온다.
 *
 * 모델(GLB)의 약속은 handModels.test.ts가 84개 파일 모두에서 확인한다:
 *  - 노드 `LeftHand`·`RightHand`·`Bow`, 카메라 `Cam_LeftHand`·`Cam_RightHand`·`Cam_Overview`(정사각 비율)
 *  - 지금 누르는 현은 `String_X`(너트~손가락) + `String_X_Sounding`(손가락~브릿지, 금빛 재질) + `String_X_After`
 *  - meshopt 압축(필수) → GLTFLoader에 MeshoptDecoder가 꼭 필요하다.
 *  엄격한 CSP 때문에 손이 하얗게만 보이면 GLTFLoader 대신 TextureLoader로 텍스처를 읽도록 바꾼다(docs/hands-assets.md).
 */
import {
  ACESFilmicToneMapping,
  Box3,
  type Material,
  type Mesh,
  type Object3D,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type HandCameraName = 'left' | 'right' | 'overview';

export const HAND_CAMERAS: Record<HandCameraName, { node: string; label: string; focus: string[] }> = {
  left: { node: 'Cam_LeftHand', label: '왼손', focus: ['LeftHand'] },
  right: { node: 'Cam_RightHand', label: '오른손', focus: ['RightHand', 'Bow'] },
  overview: { node: 'Cam_Overview', label: '전체', focus: [] },
};

export interface HandScene {
  /** GLB의 카메라 위치로 옮긴다(손 클로즈업 · 오른손 · 전체). */
  setCamera: (name: HandCameraName) => void;
  /** 소리 나는 현의 금빛 표시를 켜고 끈다. */
  setSoundingHighlight: (on: boolean) => void;
  /** 오른손과 활을 보이거나 숨긴다. */
  setRightHandVisible: (visible: boolean) => void;
  dispose: () => void;
}

/** 이 파일이 쓰는 three.js의 크기·시간 한도를 한곳에 모은 값. */
const MAX_PIXEL_RATIO = 2;

/** 이름으로 노드를 찾는다. 없으면 undefined. */
export const findNode = (root: Object3D, name: string): Object3D | undefined => root.getObjectByName(name);

function firstMesh(node: Object3D | undefined): Mesh | undefined {
  let found: Mesh | undefined;
  node?.traverse((child) => {
    if (!found && (child as Mesh).isMesh) found = child as Mesh;
  });
  return found;
}

/**
 * 소리 나는 현의 금빛 표시를 켜고 끈다.
 * `String_X_Sounding`을 숨기면 손가락~브릿지 구간의 현이 통째로 사라지므로(그 구간 현은 이 노드뿐이다),
 * 끌 때는 같은 현의 평범한 재질(`String_X`)로 바꿔 끼운다.
 */
export function createSoundingToggle(root: Object3D, stringId: string): (on: boolean) => void {
  const soundingMesh = firstMesh(findNode(root, `String_${stringId}_Sounding`));
  const plainMesh = firstMesh(findNode(root, `String_${stringId}`));
  if (!soundingMesh || !plainMesh) return () => undefined;
  const glowing = soundingMesh.material;
  const plain = plainMesh.material;
  return (on) => {
    soundingMesh.material = on ? glowing : plain;
  };
}

function boundsOf(root: Object3D, names: string[]): Box3 {
  const box = new Box3();
  const targets = names.map((name) => findNode(root, name)).filter((node): node is Object3D => Boolean(node));
  if (targets.length === 0) return box.setFromObject(root);
  for (const node of targets) box.union(new Box3().setFromObject(node));
  return box;
}

interface CameraPreset {
  position: Vector3;
  target: Vector3;
  /** 모델 카메라의 세로 화각(도). */
  fov: number;
  /** 모델 카메라의 가로세로 비율(모두 1). */
  aspect: number;
}

/**
 * GLB 카메라를 그대로 쓰되, OrbitControls가 돌 중심(target)은 "카메라가 보는 방향으로, 대상까지의 깊이만큼" 간 점으로 잡는다.
 * 그래야 처음 화면이 렌더 이미지(PNG)와 같은 구도이면서 손을 중심으로 돌려 볼 수 있다.
 */
export function presetFromModelCamera(root: Object3D, name: HandCameraName): CameraPreset | undefined {
  const config = HAND_CAMERAS[name];
  const node = findNode(root, config.node) as PerspectiveCamera | undefined;
  if (!node) return undefined;
  root.updateWorldMatrix(true, true);
  const position = node.getWorldPosition(new Vector3());
  const forward = node.getWorldDirection(new Vector3()).normalize();
  const center = boundsOf(root, config.focus).getCenter(new Vector3());
  const depth = Math.max(center.clone().sub(position).dot(forward), 0.05);
  return {
    position,
    target: position.clone().addScaledVector(forward, depth),
    fov: node.fov,
    aspect: node.aspect || 1,
  };
}

/**
 * 캔버스 비율이 모델 카메라(정사각)보다 세로로 길면 가로가 잘리므로, 가로 화각이 유지되도록 세로 화각을 키운다.
 * 가로로 넓으면 세로 화각을 그대로 둔다(더 많이 보일 뿐 잘리지 않는다).
 */
export function fitFov(presetFov: number, presetAspect: number, canvasAspect: number): number {
  if (canvasAspect >= presetAspect) return presetFov;
  const half = (presetFov * Math.PI) / 360;
  const horizontalHalf = Math.atan(Math.tan(half) * presetAspect);
  return (2 * Math.atan(Math.tan(horizontalHalf) / canvasAspect) * 180) / Math.PI;
}

function disposeMaterial(material: Material) {
  for (const value of Object.values(material)) {
    if (value && typeof value === 'object' && 'isTexture' in value) (value as { dispose: () => void }).dispose();
  }
  material.dispose();
}

function disposeObject(root: Object3D) {
  root.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach(disposeMaterial);
  });
}

export interface CreateHandSceneOptions {
  container: HTMLElement;
  modelUrl: string;
  /** 지금 누르는 현(C·G·D·A) — 소리 나는 현 표시를 찾는 데 쓴다. */
  stringId: string;
  /** WebGL 컨텍스트를 잃었을 때(메모리 부족 등) 알려 준다. */
  onContextLost?: () => void;
  /** 화면을 떠나거나 음이 바뀌면 받던 모델 요청을 멈춘다. */
  signal?: AbortSignal;
}

/**
 * 모델을 불러와 container 안에 캔버스를 만든다. 실패하면(WebGL 불가, 네트워크, 파일 오류) 그대로 던진다.
 * 그리기는 필요할 때만 한다(회전·크기 변경·스위치) — 가만히 있는 동안은 GPU를 쓰지 않는다.
 */
export async function createHandScene(options: CreateHandSceneOptions): Promise<HandScene> {
  const { container, modelUrl, stringId, onContextLost, signal } = options;

  // 1) WebGL 확인 — 불가능하면 여기서 바로 던져 PNG로 물러나게 한다(모델 1MB를 받지 않는다).
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setClearAlpha(0);
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.01, 20);
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false; // 가만히 있을 때 그리기를 멈추려면 감쇠 애니메이션이 없어야 한다.
  controls.enablePan = false;
  controls.minDistance = 0.08;
  controls.maxDistance = 3;

  let model: Object3D | undefined;
  let disposed = false;
  let frame = 0;
  let activePreset: CameraPreset | undefined;

  const render = () => {
    frame = 0;
    if (!disposed) renderer.render(scene, camera);
  };
  const requestRender = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(render);
  };

  const resize = () => {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    if (activePreset) camera.fov = fitFov(activePreset.fov, activePreset.aspect, camera.aspect);
    camera.updateProjectionMatrix();
    requestRender();
  };

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);
  controls.addEventListener('change', requestRender);
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (frame) cancelAnimationFrame(frame);
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    controls.removeEventListener('change', requestRender);
    controls.dispose();
    if (model) disposeObject(model);
    environment.dispose();
    pmrem.dispose();
    renderer.dispose();
    // 컨텍스트 분실 리스너는 위에서 이미 떼었으므로 onContextLost가 불리지 않는다.
    renderer.forceContextLoss();
    canvas.remove();
  };

  try {
    // 2) 모델 불러오기 — 직접 fetch해서 화면을 떠나면 요청을 멈출 수 있게 한다(서비스 워커 캐시도 그대로 탄다).
    const response = await fetch(modelUrl, { signal });
    if (!response.ok) throw new Error(`3D 모델을 받지 못했어요 (HTTP ${response.status})`);
    const buffer = await response.arrayBuffer();
    if (disposed || signal?.aborted) throw new DOMException('취소됨', 'AbortError');
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(buffer, '');
    if (disposed || signal?.aborted) throw new DOMException('취소됨', 'AbortError');
    model = gltf.scene;
    scene.add(model);
    model.updateMatrixWorld(true);

    const setSounding = createSoundingToggle(model, stringId);
    const rightHandNodes = ['RightHand', 'RightHand_Nails', 'Bow'].map((name) => findNode(model as Object3D, name));

    const setCamera = (name: HandCameraName) => {
      const preset = model ? presetFromModelCamera(model, name) : undefined;
      if (!preset) return;
      activePreset = preset;
      camera.position.copy(preset.position);
      controls.target.copy(preset.target);
      camera.fov = fitFov(preset.fov, preset.aspect, camera.aspect);
      camera.updateProjectionMatrix();
      controls.update();
      requestRender();
    };

    resize();
    setCamera('left');

    return {
      setCamera,
      setSoundingHighlight: (on) => {
        setSounding(on);
        requestRender();
      },
      setRightHandVisible: (visible) => {
        for (const node of rightHandNodes) if (node) node.visible = visible;
        requestRender();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
