/**
 * 두 손의 3D 장면(three.js). 3D를 눌렀을 때에만 이 파일(과 three.js)이 따로 내려온다.
 *
 * 모델 파일은 하나이고 첼로와 공용 손(피부 사진 포함)이 들어 있다. 한 번 받으면 자세는 handRig.ts가 그 자리에서 바꾼다.
 * 모델(GLB)의 약속은 handRig.test.ts가 확인한다:
 *  - 노드 `MasterHand_R`(공용 손 하나. 왼손은 뒤집어 쓴다)와 그 extras의 보정 모양 규칙(drivers)
 *  - 현마다 `String_X`(너트~손가락) + `String_X_Sounding`(손가락~브릿지) + `String_X_After`와, 현이 꺾이는 점들
 *  - meshopt 압축(필수) → GLTFLoader에 MeshoptDecoder가 꼭 필요하다.
 *  엄격한 CSP 때문에 손이 하얗게만 보이면 GLTFLoader 대신 TextureLoader로 텍스처를 읽도록 바꾼다(docs/hands-assets.md).
 */
import {
  ACESFilmicToneMapping,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  type SkinnedMesh,
  type Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Pose } from '../performance/player';
import type { PlannedNote } from '../performance/score';
import { paintBow } from './bowModel';
import { type HandRig, type SleeveReach, createHandRig } from './handRig';
import { type LabelPane, createLabels } from './labels';
import { lightStage } from './light';
import { createQuality } from './quality';
import { type Shade, wearSkin } from './skin';
import {
  type Anchor,
  FIXED,
  type HandCameraName,
  type SingleView,
  type View,
  carryView,
  fovFor,
  leftAnchor,
  splitPanes,
  viewOf,
} from './views';

export interface HandScene {
  /**
   * 보여 줄 음들을 바꾼다. 모델을 다시 받지 않는다.
   * 음 상세(still)에서는 그 운지의 정지 자세로 바뀌고, 돌려 보던 각도와 거리는 그대로 둔 채 손이 옮겨 간 만큼 시점이 따라간다.
   * 음계(play)에서는 시점만 맞춘다. 자세는 재생기가 다음에 부르는 perform이 바꾼다.
   */
  setPlan: (plan: PlannedNote[]) => void;
  /** 연주 중의 한 순간을 그린다. 자세가 건너뛰었으면(epoch가 바뀌면) 지금 모습에서 이어 간다. */
  perform: (pose: Pose) => void;
  /** 보는 위치를 바꾼다. 같은 위치를 다시 고르면 처음 각도로 돌아간다. */
  setCamera: (name: HandCameraName) => void;
  /** 소리 나는 현의 금빛 표시를 켜고 끈다. */
  setSoundingHighlight: (on: boolean) => void;
  /** 오른손과 활을 보이거나 숨긴다. */
  setRightHandVisible: (visible: boolean) => void;
  dispose: () => void;
}

/**
 * 시점마다 두 소매를 어디까지 보여 줄지(0 팔꿈치 앞 ~ 1 어깨). 왼손을 가까이 볼 때는 소매가 화면을 가리지 않게,
 * 연주자의 눈에서는 어깨가 눈앞을 막지 않게 팔꿈치 앞에서 흐려진다.
 */
const SLEEVES: Record<HandCameraName, SleeveReach> = {
  left: { left: 0.3, right: 1 },
  right: { left: 0.3, right: 1 },
  both: { left: 0.3, right: 1 },
  overview: { left: 1, right: 1 },
  eye: { left: 0, right: 0 },
};
/** 손가락 번호와 현의 이름을 적는 시점 */
const LABELLED: HandCameraName[] = ['left', 'both', 'eye'];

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

/** 두 손에 피부를 입힌다. 자세가 바뀔 때마다 부를 함수들을 돌려준다. */
function dressHands({ left, right, bow }: HandRig, anisotropy: number) {
  const { map, normalMap } = left.bones.mesh.material as MeshStandardMaterial;
  for (const photo of [map, normalMap]) if (photo) photo.anisotropy = anisotropy;
  const at = (x: number, y: number, z: number) => (out: Vector3) => out.set(x, y, z);
  const onBow = (x: number, y: number) => (out: Vector3) => out.set(x, y, 0).applyMatrix4(bow.matrixWorld);
  // 왼손은 목이, 오른손은 활대와 프로그가 그늘을 드리운다. 두 손의 셰이더가 같아지도록 개수를 맞춘다(먼 곳의 것은 닿지 않는다).
  const neck: Shade[] = [
    [at(0, 0.04, -0.019), at(0, -0.33, -0.019), 15.5, 17],
    [at(0, 4, 0), at(0, 4.01, 0), 1, 1],
  ];
  const held: Shade[] = [
    [onBow(-0.015, 0.026), onBow(0.19, 0.023), 5.6, 5.4],
    [onBow(0.02, 0.009), onBow(0.06, 0.009), 8, 8],
  ];
  return [wearSkin(left.bones, neck), wearSkin(right.bones, held)];
}

export interface CreateHandSceneOptions {
  container: HTMLElement;
  modelUrl: string;
  /** 보여 줄 음들. 처음에는 첫 음의 정지 자세다. */
  plan: PlannedNote[];
  /**
   * still: 음 상세의 3D 보기. 오른손 시점은 활 잡은 손을 가까이 보여 준다.
   * play: 음계의 무대. 오른손 시점은 활을 긋는 동안 손이 오가는 범위를 모두 보여 준다.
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
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.setClearAlpha(0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // 자세가 바뀔 때만 다시 그린다(시점만 돌릴 때는 그대로다)
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(20, 1, 0.05, 8);
  const paneCameras = [new PerspectiveCamera(20, 1, 0.05, 8), new PerspectiveCamera(20, 1, 0.05, 8)];
  const putOutLights = lightStage(scene, renderer);

  let model: Object3D | undefined;
  let controls: OrbitControls | undefined;
  let labels: ReturnType<typeof createLabels> | undefined;
  let disposed = false;
  let frame = 0;
  let settling = 0;
  let cameraName: HandCameraName = 'left';
  /** 지금 시점이 화면에 담아야 하는 범위. 화면 크기가 바뀌면 화각을 다시 구한다. */
  let framed: View | undefined;
  /** 양손 보기의 두 칸(왼손, 활) */
  let paneViews: View[] = [];
  let [width, height] = [1, 1];
  /** 장면을 그린 뒤 그 칸에 글자를 얹는다. */
  let write = (_pane: LabelPane | null) => {};

  const aim = (target: PerspectiveCamera, view: View, aspect: number) => {
    target.aspect = aspect;
    target.fov = fovFor(view, aspect);
    target.updateProjectionMatrix();
  };

  const render = () => {
    if (disposed) return;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (cameraName !== 'both') {
      renderer.setViewport(0, 0, width, height);
      renderer.render(scene, camera);
      write(LABELLED.includes(cameraName) ? { camera, left: 0, top: 0, width, height } : null);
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
      if (index === 0) write({ camera: pane, left: x, top: height - y - h, width: w, height: h });
    });
    renderer.setScissorTest(false);
  };
  const requestRender = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(render);
  };

  const quality = createQuality(window.devicePixelRatio || 1, () => renderer.setPixelRatio(quality.ratio));
  renderer.setPixelRatio(quality.ratio);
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
  const observer = new ResizeObserver(resize);

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    cancelAnimationFrame(settling);
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    controls?.dispose();
    labels?.dispose();
    if (model) disposeObject(model);
    putOutLights();
    renderer.dispose();
    // 컨텍스트 분실 리스너는 위에서 이미 떼었으므로 onContextLost가 불리지 않는다.
    renderer.forceContextLoss();
    canvas.remove();
  };
  const checkCancelled = () => {
    if (disposed || signal?.aborted) throw new DOMException('취소됨', 'AbortError');
  };

  try {
    // 2) 모델 불러오기 — 직접 fetch해서 화면을 떠나면 요청을 멈출 수 있게 한다(서비스 워커 캐시도 그대로 탄다).
    const response = await fetch(modelUrl, { signal });
    if (!response.ok) throw new Error(`3D 모델을 받지 못했어요 (HTTP ${response.status})`);
    const buffer = await response.arrayBuffer();
    checkCancelled();
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    model = (await loader.parseAsync(buffer, '')).scene;
    checkCancelled();
    model.traverse((node) => {
      const mesh = node as SkinnedMesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // 꺾이는 현은 늘 그린다. three.js가 구해 두는 경계는 첫 모습에 머물러 있어 화면 밖인지 잘못 가린다.
      if (mesh.isSkinnedMesh && mesh.name.startsWith('String_')) mesh.frustumCulled = false;
    });
    scene.add(model);
    const rig = createHandRig(model);
    paintBow(rig.bow);
    const shadeSkin = dressHands(rig, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
    const letters = createLabels(container, rig.left);
    labels = letters;
    write = (pane) => letters.update(pane, rig.shown?.left.lifts ?? [1, 1, 1, 1], rig.glowing);

    // 3) 시점 — 왼손 시점은 손이 오가는 자리들을 모두 담고, 활 잡은 손의 시점은 활을 따라다닌다.
    let { plan } = options;
    const anchorOf = (name: HandCameraName): Anchor => {
      if (name === 'left' || name === 'both') return leftAnchor(plan.map(({ grip }) => grip));
      return name === 'right' && framing === 'still' ? rig.grip() : FIXED;
    };
    let anchor = FIXED;
    const viewNamed = (name: SingleView) =>
      viewOf(name === 'right' ? (framing === 'still' ? 'grip' : 'bow') : name, anchorOf(name));
    const setPanes = () => {
      paneViews = [viewOf('leftPane', anchorOf('both')), viewOf('bow')];
    };
    /** 손이 옮겨 간 만큼 시점을 옮긴다. */
    const follow = () => {
      if (cameraName === 'both' || !controls) return;
      const next = anchorOf(cameraName);
      if (next.point.equals(anchor.point) && next.lean === anchor.lean && next.spread === anchor.spread) return;
      carryView([camera.position, controls.target], anchor, next);
      anchor = next;
      framed = viewNamed(cameraName);
      aim(camera, framed, width / height);
      controls.update();
    };
    /** 자세가 바뀐 뒤마다: 피부의 그늘과 시점을 맞추고, 그림자를 다시 그리게 한다. */
    const settled = (shadows = true) => {
      for (const update of shadeSkin) update();
      if (shadows) renderer.shadowMap.needsUpdate = true;
      follow();
    };

    const setCamera = (name: HandCameraName) => {
      cameraName = name;
      controls?.dispose();
      controls = undefined;
      rig.setSleeveReach(SLEEVES[name]);
      settled();
      if (name === 'both') {
        // 양손 보기는 돌려 볼 수 없으니, 무대를 위아래로 밀면 화면이 그대로 넘어가게 둔다.
        canvas.style.touchAction = 'pan-y';
      } else {
        framed = viewNamed(name);
        anchor = anchorOf(name);
        camera.up.copy(framed.up);
        camera.position.copy(framed.position);
        aim(camera, framed, width / height);
        // 돌려 보는 축(화면의 위쪽)은 만들 때 정해지므로 시점마다 새로 만든다.
        controls = new OrbitControls(camera, canvas);
        controls.enableDamping = false; // 가만히 있을 때 그리기를 멈추려면 감쇠 애니메이션이 없어야 한다.
        controls.enablePan = false;
        const distance = framed.position.distanceTo(framed.target);
        controls.minDistance = distance * 0.35;
        controls.maxDistance = Math.min(distance * 2, 6);
        controls.target.copy(framed.target);
        controls.addEventListener('change', requestRender);
        controls.update();
      }
      requestRender();
    };

    const setPlan = (next: PlannedNote[]) => {
      plan = next;
      setPanes();
      if (framing === 'still') {
        cancelAnimationFrame(settling);
        rig.show(plan[0]);
        settled();
      } else follow();
      requestRender();
    };

    // 4) 연주 — 재생기가 화면을 그릴 때마다 부른다. 부를 때마다 바로 그려서 소리와 한 장면도 어긋나지 않게 한다.
    let epoch: number | undefined;
    /** 재생기가 길(reach)을 주지 않는 이동(처음으로 · 음계 바꾸기)을 스스로 잇는 동안 */
    let move: { start: number; seconds: number } | undefined;
    let count = 0;
    const perform = (pose: Pose) => {
      if (disposed) return;
      cancelAnimationFrame(settling);
      const now = performance.now();
      if (pose.epoch !== epoch) {
        const seconds = rig.hold(pose.state);
        // 처음 그리는 장면은 이어 붙일 앞 모습이 없다.
        move = pose.smooth && !pose.reach && epoch !== undefined ? { start: now, seconds } : undefined;
        ({ epoch } = pose);
      }
      const passed = move ? (now - move.start) / 1000 : 0;
      if (move && passed < move.seconds) {
        rig.settle(pose.state, passed, move.seconds);
        // 멈춰 있을 때는 재생기가 다시 부르지 않으므로 다 옮길 때까지 스스로 그린다.
        settling = requestAnimationFrame(() => perform(pose));
      } else {
        move = undefined;
        // 음 하나를 볼 때는 누르고 있던 손가락도 들었다가 내려, 어떻게 짚는지 보여 준다.
        rig.perform(pose, framing === 'play');
      }
      quality.beat(now);
      count += 1;
      settled(count % quality.shadowEvery === 0);
      render();
    };

    setPanes();
    rig.show(plan[0]);
    await renderer.compileAsync(scene, camera); // 셰이더를 만드는 동안 화면이 멎지 않게, 첫 장면을 그리기 전에 기다린다
    checkCancelled();
    setCamera(framing === 'play' ? 'both' : 'left');
    resize();
    observer.observe(container);

    return {
      setPlan,
      perform,
      setCamera,
      setSoundingHighlight: (on) => {
        rig.setSoundingHighlight(on);
        requestRender();
      },
      setRightHandVisible: (visible) => {
        rig.setRightHandVisible(visible);
        settled();
        requestRender();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
