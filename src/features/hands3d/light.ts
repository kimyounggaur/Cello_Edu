/** 무대의 빛: 왼쪽 앞에서 드는 따뜻한 주광(그림자), 뒤에서 가장자리를 밝히는 빛, 부드러운 조명판으로 만든 반사 환경 */
import {
  BackSide,
  Color,
  DirectionalLight,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  Vector3,
  type WebGLRenderer,
} from 'three';

/** [폭, 높이, 색, 세기, 자리] */
const PANELS: [number, number, string, number, [number, number, number]][] = [
  [7, 7, '#fff3e2', 4.6, [-6, 5, 6]],
  [3, 8, '#dfe9ff', 2.2, [8, 2, 1]],
  [8, 3, '#ffffff', 1.5, [0, 9, -2]],
  [5, 6, '#ffe2bd', 1.6, [2, 3, -9]],
  [16, 16, '#7d6a58', 0.45, [0, -9, 0]],
];

function studio(renderer: WebGLRenderer) {
  const room = new Scene();
  const glow = (color: string, power: number) => new Color(color).multiplyScalar(power);
  room.add(
    new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({ color: glow('#d9cdbd', 0.26), side: BackSide })),
  );
  for (const [width, height, color, power, at] of PANELS) {
    const material = new MeshBasicMaterial({ color: glow(color, power), side: DoubleSide });
    const panel = new Mesh(new PlaneGeometry(width, height), material);
    panel.position.set(...at);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.02);
  generator.dispose();
  room.traverse((node) => {
    const { geometry, material } = node as Mesh;
    geometry?.dispose();
    (material as MeshBasicMaterial | undefined)?.dispose();
  });
  return target;
}

/** 빛을 장면에 달고, 치울 때 부를 함수를 돌려준다. */
export function lightStage(scene: Scene, renderer: WebGLRenderer) {
  const environment = studio(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.62;

  const key = new DirectionalLight('#fff0dc', 2.5);
  key.target.position.set(-0.12, -0.4, 0);
  key.position.copy(key.target.position).add(new Vector3(-0.55, 0.62, 0.95));
  key.castShadow = true;
  const { shadow } = key;
  shadow.mapSize.set(2048, 2048);
  Object.assign(shadow.camera, { left: -0.52, right: 0.52, top: 0.44, bottom: -0.44, near: 0.4, far: 2.4 });
  Object.assign(shadow, { bias: -0.0004, normalBias: 0.0016, radius: 3 });
  const back = new DirectionalLight('#ffd9ad', 1.1);
  back.position.set(0.7, 0.4, -0.9);
  scene.add(key, key.target, back);

  return () => {
    environment.dispose();
    key.dispose();
    back.dispose();
  };
}
