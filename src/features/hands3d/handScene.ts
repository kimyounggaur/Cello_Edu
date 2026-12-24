/**
 * 손 모양 3D 장면(three.js). 3D를 눌렀을 때에만 이 파일(과 three.js)이 따로 내려온다.
 *
 * 모델 파일은 하나이고 운지 84개와 연주 자세가 모두 들어 있다. 한 번 받으면 자세는 handRig.ts가 그 자리에서 바꾼다.
 * 모델(GLB)의 약속은 handRig.test.ts가 확인한다:
 *  - 노드 `LeftHand`(뼈대)·`RightHand`·`Bow`(둘 다 `BowRig` 아래), 카메라 `Cam_LeftHand`·`Cam_RightHand`·`Cam_Overview`(정사각 비율)
 *  - 현마다 `String_X`(너트~손가락) + `String_X_Sounding`(손가락~브릿지) + `String_X_After`
 *  - meshopt 압축(필수) → GLTFLoader에 MeshoptDecoder가 꼭 필요하다.
 *  엄격한 CSP 때문에 손이 하얗게만 보이면 GLTFLoader 대신 TextureLoader로 텍스처를 읽도록 바꾼다(docs/hands-assets.md).
 */
import {
  ACESFilmicToneMapping,
  type Material,
  type Mesh,
  type Object3D,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  type SkinnedMesh,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Pose } from '../performance/player';
import type { PlannedNote } from '../performance/score';
import { glide, handsAt } from '../performance/timeline';
import { createHandRig } from './handRig';
import {
  type HandCameraName,
  MODEL_CAMERAS,
  type SingleView,
  type View,
  bowView,
  fovFor,
  leftHandBall,
  leftHandPoints,
  leftHandView,
  modelView,
  splitPanes,
} from './views';

export interface HandScene {
  /**
   * 보여 줄 음들을 바꾼다. 모델을 다시 받지 않는다.
   * 음 상세(still)에서는 그 운지의 정지 자세로 바뀌고, 돌려 보던 각도와 거리는 그대로 둔 채 손이 옮겨 간 만큼 시점이 따라간다.
   * 음계(play)에서는 그 음들을 켜는 두 손이 모두 들어오게 시점을 새로 맞춘다. 자세는 재생기가 다음에 부르는 perform이 바꾼다.
   */
  setPlan: (plan: PlannedNote[]) => void;
  /** 연주 중의 한 순간을 그린다. 자세가 건너뛰었으면(epoch가 바뀌면) 지금 모습에서 잠깐 사이에 이어 붙인다. */
  perform: (pose: Pose) => void;
  /** 보는 위치를 바꾼다. 같은 위치를 다시 고르면 처음 각도로 돌아간다. */
  setCamera: (name: HandCameraName) => void;
  /** 소리 나는 현의 금빛 표시를 켜고 끈다. */
  setSoundingHighlight: (on: boolean) => void;
  /** 오른손과 활을 보이거나 숨긴다. */
  setRightHandVisible: (visible: boolean) => void;
  dispose: () => void;
}

const MAX_PIXEL_RATIO = 2;
const MIN_PIXEL_RATIO = 0.75;
/** 건너뛴 자세를 이어 붙이는 시간(ms) */
const SETTLE_MS = 240;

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
    (mesh as Partial<SkinnedMesh>).skeleton?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach(disposeMaterial);
  });
}

export interface CreateHandSceneOptions {
  container: HTMLElement;
  modelUrl: string;
  /** 보여 줄 음들. 처음에는 첫 음의 정지 자세다. */
  plan: PlannedNote[];
  /**
   * still: 음 상세의 3D 보기. 왼손·오른손 시점이 손 모양 그림과 같은 구도다.
   * play: 음계의 무대. 왼손·오른손 시점도 연주하는 손이 오가는 범위에 맞춘다.
   */
  framing: 'still' | 'play';
  /** WebGL 컨텍스트를 잃었을 때(메모리 부족 등) 알려 준다. */
  onContextLost?: () => void;
  /** 화면을 떠나면 받던 모델 요청을 멈춘다. */
  signal?: AbortSignal;
}

/**
 * 모델을 불러와 container 안에 캔버스를 만든다. 실패하면(WebGL 불가, 네트워크, 파일 오류) 그대로 던진다.
 * 그리기는 필요할 때만 한다(연주·회전·크기 변경·스위치) — 가만히 있는 동안은 GPU를 쓰지 않는다.
 */
export async function createHandScene(options: CreateHandSceneOptions): Promise<HandScene> {
  const { container, modelUrl, framing, onContextLost, signal } = options;

  // 1) WebGL 확인 — 불가능하면 여기서 바로 던져 그림으로 물러나게 한다(모델을 받지 않는다).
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
  const paneCameras = [new PerspectiveCamera(35, 1, 0.01, 20), new PerspectiveCamera(35, 1, 0.01, 20)];
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false; // 가만히 있을 때 그리기를 멈추려면 감쇠 애니메이션이 없어야 한다.
  controls.enablePan = false;
  controls.minDistance = 0.08;
  controls.maxDistance = 3;

  let model: Object3D | undefined;
  let disposed = false;
  let frame = 0;
  let settling = 0;
  let cameraName: HandCameraName = 'left';
  /** 지금 시점이 화면에 담아야 하는 범위. 화면 크기가 바뀌면 화각을 다시 구한다. */
  let framed: View | undefined;
  /** 양손 보기의 두 칸(왼손, 오른손·활) */
  let paneViews: View[] = [];
  let [width, height] = [1, 1];
  /** 왼손을 감싸는 공을 손이 있는 곳으로 옮긴다. */
  let followHand = () => {};

  const aim = (target: PerspectiveCamera, view: View, aspect: number) => {
    target.aspect = aspect;
    target.fov = fovFor(view, aspect);
    target.updateProjectionMatrix();
  };

  const render = () => {
    if (disposed) return;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    followHand();
    if (cameraName !== 'both') {
      renderer.setViewport(0, 0, width, height);
      renderer.render(scene, camera);
      return;
    }
    renderer.setScissorTest(true);
    splitPanes(width, height).forEach(([x, y, w, h], index) => {
      const view = paneViews[index];
      if (!view || w <= 0 || h <= 0) return;
      const pane = paneCameras[index];
      pane.position.copy(view.position);
      pane.lookAt(view.target);
      aim(pane, view, w / h);
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.render(scene, pane);
    });
    renderer.setScissorTest(false);
  };
  const requestRender = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(render);
  };

  const resize = () => {
    width = Math.max(container.clientWidth, 1);
    height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    if (framed) aim(camera, framed, width / height);
    render(); // 크기를 바꾸면 캔버스가 비워지므로 바로 다시 그린다(한 장면이라도 비어 보이지 않게).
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
    cancelAnimationFrame(frame);
    cancelAnimationFrame(settling);
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    controls.removeEventListener('change', requestRender);
    controls.dispose();
    if (model) disposeObject(model);
    environment.dispose();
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
    const loaded = model;
    const hand = leftHandBall(loaded);
    followHand = hand.follow;
    loaded.traverse((node) => {
      // 뼈대 달린 메시는 three.js가 화면 밖인지 잘못 가린다. 왼손은 손을 따라가는 공으로 가리고(양손 보기의 활 칸에서는 그리지 않게),
      // 꺾이는 현은 늘 그린다.
      const mesh = node as SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      if (mesh.name.startsWith('LeftHand')) mesh.boundingSphere = hand.ball;
      else mesh.frustumCulled = false;
    });
    scene.add(loaded);
    const rig = createHandRig(loaded, gltf.animations);
    const bowRig = loaded.getObjectByName('BowRig'); // 활과 오른손 한 덩어리

    /** 지금 보이는 자세를 다시 적용한다(시점을 재느라 손을 움직여 본 뒤에). */
    let repose = () => rig.show(options.plan[0].assetId);
    /** 연주하는 두 손을 보는 시점. 음마다 손을 놓아 보고, 그 자리가 모두 들어오게 잡는다. */
    const fitPanes = (plan: PlannedNote[]) => {
      const points = plan.flatMap((note) => {
        rig.perform(handsAt([{ note, start: 0, end: 1 }], 0.5, 1));
        return leftHandPoints(loaded);
      });
      const strings = new Set(plan.map((note) => note.info.string.id));
      paneViews = [leftHandView(points), bowView([...strings].map((id) => rig.bowContacts[id]))];
      repose();
    };
    fitPanes(options.plan);

    const viewOf = (name: SingleView): View => {
      if (framing === 'play' && name !== 'overview') return paneViews[name === 'left' ? 0 : 1];
      return modelView(loaded, name);
    };
    const setCamera = (name: HandCameraName) => {
      cameraName = name;
      const both = name === 'both';
      controls.enabled = !both;
      // 양손 보기는 돌려 볼 수 없으니, 무대를 위아래로 밀면 화면이 그대로 넘어가게 둔다.
      canvas.style.touchAction = both ? 'pan-y' : 'none';
      if (!both) {
        framed = viewOf(name);
        camera.position.copy(framed.position);
        controls.target.copy(framed.target);
        aim(camera, framed, width / height);
        controls.update();
      }
      requestRender();
    };

    /** 지금 시점의 모델 카메라 자리. 왼손 시점은 포지션을 따라, 오른손 시점은 현을 따라 옮겨 다닌다. */
    const spotOf = (name: SingleView) =>
      loaded.getObjectByName(MODEL_CAMERAS[name].node)?.getWorldPosition(new Vector3()) ?? new Vector3();
    const setPlan = (plan: PlannedNote[]) => {
      if (framing === 'play') {
        fitPanes(plan);
        setCamera(cameraName);
        return;
      }
      const name = cameraName;
      const before = name === 'both' ? undefined : spotOf(name);
      repose = () => rig.show(plan[0].assetId);
      fitPanes(plan);
      if (before && name !== 'both') {
        const moved = spotOf(name).sub(before);
        camera.position.add(moved);
        controls.target.add(moved);
        controls.update();
      }
      requestRender();
    };

    // 3) 연주 — 재생기가 화면을 그릴 때마다 부른다. 부를 때마다 바로 그려서 소리와 한 장면도 어긋나지 않게 한다.
    let epoch: number | undefined;
    let settleStart = -Infinity;
    const pace = { last: 0, sum: 0, count: 0 };
    /** 기기가 버거워하면(초당 25장 미만) 해상도를 낮춘다. 저전력 모드의 초당 30장은 그대로 둔다. */
    const watchPace = (now: number) => {
      const gap = now - pace.last;
      pace.last = now;
      if (gap > 400) Object.assign(pace, { sum: 0, count: 0 });
      else if (gap > 0) Object.assign(pace, { sum: pace.sum + gap, count: pace.count + 1 });
      if (pace.count < 30) return;
      const slow = pace.sum / pace.count > 40;
      Object.assign(pace, { sum: 0, count: 0 });
      const ratio = renderer.getPixelRatio();
      if (!slow || ratio <= MIN_PIXEL_RATIO) return;
      renderer.setPixelRatio(Math.max(MIN_PIXEL_RATIO, ratio * 0.75));
    };
    const perform = (pose: Pose) => {
      if (disposed) return;
      const { state } = pose;
      const now = performance.now();
      cancelAnimationFrame(settling);
      if (pose.epoch !== epoch) {
        rig.hold();
        settleStart = pose.smooth ? now : -Infinity;
        epoch = pose.epoch;
      }
      const settle = glide((now - settleStart) / SETTLE_MS);
      rig.perform(state, settle);
      repose = () => rig.perform(state);
      watchPace(now);
      render();
      // 멈춰 있을 때 자세를 건너뛰면(처음으로 등) 재생기가 다시 부르지 않으므로 이어 붙이기가 끝날 때까지 스스로 그린다.
      if (settle < 1) settling = requestAnimationFrame(() => perform(pose));
    };

    setCamera(framing === 'play' ? 'both' : 'left');
    resize();

    return {
      setPlan,
      perform,
      setCamera,
      setSoundingHighlight: (on) => {
        rig.setSoundingHighlight(on);
        requestRender();
      },
      setRightHandVisible: (visible) => {
        if (bowRig) bowRig.visible = visible;
        requestRender();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
