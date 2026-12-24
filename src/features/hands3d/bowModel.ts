/**
 * 첼로 활의 모양. 치수(src/data/hands/bowShape.json, mm)대로 그린다.
 * 활 좌표: x = 프로그 → 활끝, y = 활털 → 활대, z = 손끝이 닿는 바깥면(브릿지 쪽). 활털의 아랫면이 y=0이다.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  Vector2,
  Vector3,
} from 'three';
import dimensions from '../../data/hands/bowShape.json';

const MM = 0.001;
const { hair, stick, button, leather, winding, frog, ferrule, eye } = dimensions;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const range = (from: number, to: number, steps: number) =>
  Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** 활대의 높이와 굵기. 가운데가 활털 쪽으로 휘어 있고, 활끝으로 갈수록 가늘다. */
export const stickY = (x: number) => {
  const t = clamp01((x - 70) / (stick.x1 - 72));
  return stick.y0 + (stick.y1 - stick.y0) * t - stick.camber * Math.sin(Math.PI * t) ** stick.power;
};
export const stickRadius = (x: number) =>
  stick.r0 + (stick.r1 - stick.r0) * clamp01((x - stick.taper0) / (stick.x1 - stick.taper0));
export const hairHalf = (x: number) =>
  hair.half0 + (hair.half1 - hair.half0) * clamp01((x - hair.x0) / (hair.x1 - hair.x0));

type Ring = [x: number, y: number, radius: number];

/** 고리들을 이은 둥근 관 */
function tube(rings: Ring[], sides = 28) {
  const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
  const columns = sides + 1;
  rings.forEach(([x, y, radius], i) => {
    for (let j = 0; j <= sides; j += 1) {
      const angle = (j / sides) * Math.PI * 2;
      position.push(x * MM, (y + Math.sin(angle) * radius) * MM, Math.cos(angle) * radius * MM);
      uv.push(x / 60, j / sides);
    }
    if (i === 0) return;
    for (let j = 0; j < sides; j += 1) {
      const p = (i - 1) * columns + j;
      const q = p + columns;
      index.push(p, q, p + 1, p + 1, q, q + 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // 한 바퀴 돌아 만나는 두 줄의 법선을 맞춰 이음매가 보이지 않게 한다.
  const { normal } = geometry.attributes;
  const [first, last] = [new Vector3(), new Vector3()];
  rings.forEach((_, i) => {
    const [a, b] = [i * columns, i * columns + sides];
    first.fromBufferAttribute(normal, a).add(last.fromBufferAttribute(normal, b)).normalize();
    for (const k of [a, b]) normal.setXYZ(k, first.x, first.y, first.z);
  });
  return geometry;
}

/** 옆모습(x, y)을 두께만큼 밀어낸 덩어리. halfAt(y)로 높이마다 두께가 달라진다. */
function slab(outline: [number, number][], halfAt: (y: number) => number) {
  const geometry = new ExtrudeGeometry(new Shape(outline.map(([x, y]) => new Vector2(x, y))), {
    depth: 2,
    bevelEnabled: true,
    bevelThickness: 0.35,
    bevelSize: 0,
    bevelSegments: 1,
    steps: 1,
    curveSegments: 1,
  });
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    position.setXYZ(i, x * MM, y * MM, (z > 1 ? 1 : -1) * halfAt(y) * MM);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const arc = (cx: number, cy: number, radius: number, from: number, to: number, steps: number) =>
  range(from, to, steps).map((degrees): [number, number] => [
    cx + radius * Math.cos(radians(degrees)),
    cy + radius * Math.sin(radians(degrees)),
  ]);

/** 프로그의 두께: 높이마다 적어 둔 값을 직선으로 잇는다. */
export function frogHalf(y: number) {
  const { half } = frog;
  const upper = half.findIndex(([height], i) => i > 0 && y <= height);
  if (upper < 0) return half[half.length - 1][1];
  const [[y0, h0], [y1, h1]] = [half[upper - 1], half[upper]];
  return h0 + (h1 - h0) * clamp01((y - y0) / (y1 - y0));
}

/** 프로그의 옆모습. 뒤꿈치는 둥글고, 앞은 엄지가 닿는 모서리 아래로 파여 있다. */
export function frogOutline(): [number, number][] {
  const [throatX, throatY, throatRadius] = frog.throat;
  return [
    ...arc(frog.x0 + frog.heel, frog.bottom + frog.heel, frog.heel, 180, 270, 14),
    [frog.x1 - 0.3, frog.bottom],
    ...arc(throatX, throatY, throatRadius, -98, -262, 28),
    [frog.x1, frog.top - 3],
    [frog.x1, frog.top],
    [frog.x0 + 1, frog.top],
  ];
}

/** 활털: 납작한 띠 */
function hairBand() {
  const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
  range(hair.x0 - 2, hair.x1, 60).forEach((x, i) => {
    for (const [side, y] of [
      [-1, 0],
      [1, 0],
      [1, hair.thick],
      [-1, hair.thick],
    ]) {
      position.push(x * MM, y * MM, side * hairHalf(x) * MM);
      uv.push(x / 40, (side + 1) / 2);
    }
    if (i === 0) return;
    const [p, q] = [(i - 1) * 4, i * 4];
    for (let a = 0; a < 4; a += 1) {
      const b = (a + 1) % 4;
      index.push(p + a, q + a, p + b, p + b, q + a, q + b);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const flat = geometry.toNonIndexed(); // 모서리를 각지게
  flat.computeVertexNormals();
  return flat;
}

/** 페룰(은고리): 아래가 평평한 반달 모양 */
function ferruleBand() {
  const { x0, x1, y0, y1, half } = ferrule;
  const outline = range(0, 180, 16).map((degrees) => {
    const angle = radians(degrees);
    return new Vector2(half * Math.cos(angle), 0.4 + (y1 - 0.4) * Math.sin(angle) ** 0.6);
  });
  outline.push(new Vector2(-half, y0 + 0.8), new Vector2(0.8 - half, y0));
  outline.push(new Vector2(half - 0.8, y0), new Vector2(half, y0 + 0.8));
  const geometry = new ExtrudeGeometry(new Shape(outline), {
    depth: x1 - x0 - 0.6,
    bevelEnabled: true,
    bevelThickness: 0.3,
    bevelSize: 0.25,
    bevelSegments: 2,
  });
  geometry.rotateY(Math.PI / 2);
  geometry.translate(x0 + 0.3, 0, 0);
  geometry.scale(MM, MM, MM);
  return geometry;
}

/** 활끝(머리) */
function head() {
  const neck = stickY(stick.x1 - 18);
  const outline = [
    [hair.x1 - 18, neck - 3.6],
    [hair.x1 - 9, neck - 6.2],
    [hair.x1 - 4.2, neck - 12],
    [hair.x1 - 2.4, 6],
    [hair.x1 - 1.6, 0.9],
    [hair.x1 + 11.5, 0.2],
    [hair.x1 + 12.6, 6],
    [hair.x1 + 10.8, 14],
    [hair.x1 + 7.2, 21.5],
    [hair.x1 + 2.5, 26.2],
    [hair.x1 - 6, 27.4],
    [hair.x1 - 18, neck + 3.6],
  ].map(([x, y]) => new Vector3(x, y, 0));
  const curve = new CatmullRomCurve3(outline, true, 'catmullrom', 0.35);
  const points = curve.getPoints(90).map(({ x, y }): [number, number] => [x, y]);
  return slab(points, (y) => 2.7 + 2.6 * clamp01((24 - y) / 24) ** 1.5);
}

function plate(width: number, height: number, depth: number, x: number, y: number) {
  const geometry = new BoxGeometry(width * MM, height * MM, depth * MM);
  geometry.translate(x * MM, y * MM, 0);
  return geometry;
}

/** 활 하나. 활대·프로그·활털이 달린 묶음이고, 오른손은 handRig가 여기에 매단다. */
export function createBow() {
  const bow = new Group();
  bow.name = 'Bow';
  const wood = new MeshPhysicalMaterial({
    name: 'Wood',
    color: '#8a4526',
    roughness: 0.38,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
  });
  const ebony = new MeshPhysicalMaterial({
    color: '#17130f',
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });
  const silver = new MeshStandardMaterial({ color: '#d6d3cc', metalness: 1, roughness: 0.28 });
  const skin = new MeshStandardMaterial({ color: '#241a14', roughness: 0.78 });
  const pearl = new MeshPhysicalMaterial({
    color: '#e8eef0',
    roughness: 0.22,
    clearcoat: 1,
    iridescence: 1,
    iridescenceIOR: 1.6,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 420,
  });
  const strands = new MeshStandardMaterial({ name: 'Hair', color: '#e6dcc3', roughness: 0.72, side: DoubleSide });
  const ivory = new MeshStandardMaterial({ color: '#ece5d3', roughness: 0.4 });
  const add = (geometry: BufferGeometry, material: Material, name = '') => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    bow.add(mesh);
  };

  // 활대, 손가락이 닿는 가죽, 은실, 나사 단추
  const shaft = range(stick.x0, stick.x1 - 18, 90).map((x): Ring => [x, stickY(x), stickRadius(x)]);
  add(tube([[stick.x0, stick.y0, 0.01], ...shaft], 24), wood);
  const grip = range(leather.x0, leather.x1, 10).map((x, i): Ring => {
    const edge = i === 0 || i === 10 ? 0.8 : 1;
    return [x, stickY(x), stickRadius(x) + leather.add * edge];
  });
  const [gripStart, gripEnd] = [leather.x0, leather.x1].map((x) => stickY(x));
  add(tube([[leather.x0 - 0.2, gripStart, stick.r0], ...grip, [leather.x1 + 0.2, gripEnd, stick.r0]]), skin);
  const coil: Ring[] = [];
  for (let x = winding.x0; x < winding.x1; x += 0.35) {
    const bump = 0.75 + 0.35 * Math.abs(Math.sin((x * Math.PI) / 0.7));
    coil.push([x, stickY(x), stickRadius(x) + winding.add * bump]);
  }
  add(tube(coil, 20), silver);
  const cap = (from: number, to: number, radius: number): Ring[] => [
    [from, stick.y0, 0.01],
    [from, stick.y0, radius - 0.5],
    [from + 0.5, stick.y0, radius],
    [to - 0.3, stick.y0, radius],
    [to, stick.y0, radius - 0.3],
    [to, stick.y0, 0.01],
  ];
  add(tube(cap(button.x0, button.x0 + 4, button.r)), silver);
  add(tube(cap(button.x0 + 4, button.x1 - 4, button.r - 0.15)), ebony);
  add(tube(cap(button.x1 - 4, button.x1, button.r)), silver);

  add(slab(frogOutline(), frogHalf), ebony);
  add(ferruleBand(), silver);

  // 자개 눈과 자개 밑판
  for (const side of [1, -1]) {
    const face = frogHalf(eye.y) + 0.05;
    const disc = (radius: number, rise: number, material: Material) => {
      const geometry = new CylinderGeometry(radius * MM, radius * MM, 0.4 * MM, 36);
      geometry.rotateX(Math.PI / 2);
      geometry.translate(eye.x * MM, eye.y * MM, side * (face + rise) * MM);
      add(geometry, material);
    };
    disc(eye.ring, 0, silver);
    disc(eye.r + 0.25, 0.06, ebony);
    disc(eye.r, 0.12, pearl);
  }
  const slideFrom = frog.x0 + frog.heel;
  add(plate(ferrule.x0 - slideFrom, 0.4, 9.6, (ferrule.x0 + slideFrom) / 2, frog.bottom - 0.1), pearl);

  add(hairBand(), strands, 'BowHair');
  add(head(), wood);
  add(plate(13.4, 1, 10.4, hair.x1 + 5, -0.1), ivory);
  return bow;
}

/** 고른 난수. 열 때마다 같은 무늬가 나온다. */
function steadyRandom(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function painted(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const context = canvas.getContext('2d');
  if (!context) return null;
  paint(context);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** 나뭇결과 활털의 올을 그려 입힌다. 화면에 그릴 때만 부른다. */
export function paintBow(bow: Object3D) {
  const maps: Record<string, CanvasTexture | null> = {
    Wood: painted(512, 64, (context) => {
      const random = steadyRandom(11);
      context.fillStyle = '#7a3a1c';
      context.fillRect(0, 0, 512, 64);
      for (let i = 0; i < 260; i += 1) {
        const dark = random() < 0.6;
        context.fillStyle = dark
          ? `rgba(58, 20, 8, ${0.08 + random() * 0.2})`
          : `rgba(190, 104, 52, ${0.06 + random() * 0.16})`;
        context.fillRect(random() * 512, random() * 64, 40 + random() * 220, 0.5 + random() * 1.6);
      }
    }),
    Hair: painted(64, 256, (context) => {
      const random = steadyRandom(7);
      context.fillStyle = '#e9e0c8';
      context.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 420; i += 1) {
        const dark = random() < 0.5;
        context.fillStyle = dark
          ? `rgba(120, 104, 74, ${0.1 + random() * 0.25})`
          : `rgba(255, 252, 240, ${0.2 + random() * 0.4})`;
        context.fillRect(0, random() * 256, 64, 0.6 + random() * 1.2);
      }
    }),
  };
  bow.traverse((node) => {
    const material = (node as Mesh).material as MeshStandardMaterial | undefined;
    const map = material && maps[material.name];
    if (!map || material.map === map) return;
    material.map = map;
    material.color.set('#ffffff');
    material.needsUpdate = true;
  });
}
