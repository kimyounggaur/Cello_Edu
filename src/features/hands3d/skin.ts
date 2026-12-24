/**
 * 사람 피부처럼 보이게 하는 재질. 공용 손에 든 사진 피부 위에 세 가지를 더한다.
 *  - 빛이 살 속으로 번져 그늘의 경계가 붉게 풀린다
 *  - 다른 손가락, 손바닥, 쥐고 있는 물건이 가리는 만큼 어두워진다(손을 캡슐들로 어림해 정점마다 셈한다)
 *  - 그림자의 가장자리도 붉은 쪽이 늦게 어두워진다
 *
 * three.js의 셰이더를 군데군데 바꿔 끼우므로, three를 올려서 바꿀 자리가 달라지면 skin.test.ts가 알린다.
 */
import {
  BufferAttribute,
  Matrix4,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  ShaderChunk,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { FINGERS, type HandBones, JOINT_COUNT } from './handBones';
import { patch } from './patch';

/** 월드 좌표의 점을 out에 쓰는 함수 */
export type PointWriter = (out: Vector3) => Vector3;
/** 손에 그늘을 드리우는 물건: 양 끝과 그곳의 반지름(mm). 두 손이 셰이더 하나를 함께 쓰므로 개수가 같아야 한다. */
export type Shade = [from: PointWriter, to: PointWriter, fromRadius: number, toRadius: number];

/** 손목에서 잰 점(mm): 새끼손가락 쪽, 손끝 쪽, 손등 쪽. 또는 관절 이름 */
type Spot = string | [side: number, tipward: number, back: number];
type Capsule = [from: Spot, to: Spot, fromRadius: number, toRadius: number];

/** 손가락 마디의 반지름(mm): 뿌리, 첫 마디 끝, 가운데 마디 시작, 끝마디 시작, 손끝 */
const FINGER_RADII = {
  index: [9.8, 8.4, 8.2, 7.2, 5.8],
  middle: [9.8, 8.4, 8.2, 7.4, 6],
  ring: [9.4, 8, 8, 7, 5.8],
  pinky: [8.4, 7, 7, 6.3, 5.2],
};
/** 손을 어림한 캡슐들. 정점마다 자기를 감싼 캡슐을 비트로 적어 두므로 서른 개를 넘기지 않는다. */
const HAND: Capsule[] = [
  [[-13, 14, -7], 'index-finger-phalanx-proximal', 11, 10.5],
  [[-1, 12, -6], 'middle-finger-phalanx-proximal', 11.5, 10.5],
  [[9, 12, -7], 'ring-finger-phalanx-proximal', 11.5, 10],
  [[17, 12, -9], 'pinky-finger-phalanx-proximal', 11, 9.5],
  ...FINGERS.flatMap((finger): Capsule[] => {
    const [root, first, middle, last, tip] = FINGER_RADII[finger];
    const joint = (name: string) => `${finger}-finger-${name}`;
    return [
      [joint('phalanx-proximal'), joint('phalanx-intermediate'), root, first],
      [joint('phalanx-intermediate'), joint('phalanx-distal'), middle, last],
      [joint('phalanx-distal'), joint('tip'), last, tip],
    ];
  }),
  [[-9.6, 8.4, -4.6], 'thumb-metacarpal', 13, 14.5],
  ['thumb-metacarpal', 'thumb-phalanx-proximal', 14.5, 10.5],
  ['thumb-phalanx-proximal', 'thumb-phalanx-distal', 10.2, 9],
  ['thumb-phalanx-distal', 'thumb-tip', 9, 7],
];

/** 빛이 번지는 정도(빨강, 초록, 파랑) */
const WRAP = new Vector3(0.34, 0.16, 0.1);

/** three.js의 표준 재질 셰이더에 피부의 계산을 끼워 넣는다. */
export function patchSkin(shader: { vertexShader: string; fragmentShader: string }, capsules: number) {
  shader.vertexShader = patch(
    shader.vertexShader,
    '#include <common>',
    `#include <common>
    attribute float aOwn;
    varying float vShade;
    uniform vec4 uFrom[${capsules}];
    uniform vec4 uTo[${capsules}];
    // 캡슐들이 가리지 않는 빛의 몫. 자기를 감싼 캡슐(aOwn의 비트)은 뺀다.
    float openLight(vec3 point, vec3 facing) {
      float light = 1.0;
      uint own = uint(aOwn + 0.5);
      for (int i = 0; i < ${capsules}; i++) {
        if (((own >> uint(i)) & 1u) == 1u) continue;
        vec3 from = uFrom[i].xyz;
        vec3 axis = uTo[i].xyz - from;
        float along = clamp(dot(point - from, axis) / dot(axis, axis), 0.0, 1.0);
        vec3 toward = from + axis * along - point;
        float radius = mix(uFrom[i].w, uTo[i].w, along);
        float distance = max(length(toward), 1e-4);
        float h = max(distance / radius, 0.8);
        float slope = dot(facing, toward / distance);
        float cover = max(slope, 0.0) / (h * h);
        if (1.0 - h * h * slope * slope > 0.0)
          cover = max(cover, pow(clamp(0.5 * (slope * h + 1.0) / (h * h), 0.0, 1.0), 1.5));
        light *= 1.0 - 0.82 * clamp(cover, 0.0, 1.0);
      }
      return light;
    }`,
  );
  shader.vertexShader = patch(
    shader.vertexShader,
    '#include <skinning_vertex>',
    '#include <skinning_vertex>\n vShade = openLight(transformed, normalize(objectNormal));',
  );

  const scattered = patch(
    ShaderChunk.lights_physical_pars_fragment,
    'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
    `vec3 soft = clamp((vec3(dot(geometryNormal, directLight.direction)) + uWrap) / (1.0 + uWrap), 0.0, 1.0);
    reflectedLight.directDiffuse +=
      soft * soft * (vec3(1.0) + 0.35 * uWrap) * directLight.color * diffuseBRDF * (1.0 - F);`,
  );
  const shadowed = patch(
    ShaderChunk.lights_fragment_begin,
    /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*\)) : 1\.0;/,
    `directLight.color *= ( directLight.visible && receiveShadow )
      ? pow( vec3( $1 ), vec3( 0.6, 0.95, 1.12 ) )
      : vec3( 1.0 );`,
  );
  let fragment = patch(
    shader.fragmentShader,
    '#include <common>',
    '#include <common>\n uniform vec3 uWrap;\n varying float vShade;',
  );
  fragment = patch(fragment, '#include <lights_physical_pars_fragment>', scattered);
  fragment = patch(fragment, '#include <lights_fragment_begin>', shadowed);
  shader.fragmentShader = patch(
    fragment,
    '#include <aomap_fragment>',
    `#include <aomap_fragment>
    float open = clamp(vShade, 0.0, 1.0);
    vec3 shade = pow(vec3(open), vec3(0.74, 1.0, 1.14));
    float gloss = clamp(open * open * 1.1, 0.0, 1.0);
    reflectedLight.indirectDiffuse *= shade;
    reflectedLight.directDiffuse *= mix(vec3(1.0), shade, 0.35);
    reflectedLight.indirectSpecular *= gloss;
    reflectedLight.directSpecular *= mix(1.0, gloss, 0.5);
    clearcoatSpecularIndirect *= gloss;
    clearcoatSpecularDirect *= mix(1.0, gloss, 0.5);`,
  );
}

/**
 * 손 하나에 피부를 입힌다.
 * @returns 자세를 바꾼 뒤마다 부르는 함수. 손가락과 물건의 새 자리에서 그늘을 셈하게 한다.
 */
export function wearSkin({ mesh, bone, bend }: HandBones, shades: Shade[]) {
  const capsules = [...HAND, ...shades];
  const uniforms = {
    uWrap: { value: WRAP },
    uFrom: { value: capsules.map(() => new Vector4()) },
    uTo: { value: capsules.map(() => new Vector4()) },
  };
  const photo = mesh.material as MeshStandardMaterial;
  const skin = new MeshPhysicalMaterial({
    map: photo.map,
    normalMap: photo.normalMap,
    normalScale: new Vector2(1, -1),
    roughnessMap: photo.roughnessMap,
    aoMap: photo.aoMap,
    aoMapIntensity: 0.8,
    roughness: 1,
    metalness: 0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.38,
  });
  skin.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    patchSkin(shader, capsules.length);
  };
  skin.customProgramCacheKey = () => `hand-skin-${capsules.length}`;
  mesh.material = skin;
  photo.dispose(); // 그림은 새 재질이 이어 쓴다

  const [point, inverse] = [new Vector3(), new Matrix4()];
  const locate = (spot: Spot | PointWriter) => {
    if (typeof spot === 'function') return spot(point);
    if (typeof spot === 'string') return point.setFromMatrixPosition(bone(spot).matrixWorld);
    const [side, tipward, back] = spot;
    return point.set(side / 1000, back / 1000, -tipward / 1000).applyMatrix4(bone('wrist').matrixWorld);
  };
  const update = () => {
    inverse.copy(mesh.matrixWorld).invert();
    capsules.forEach(([from, to, fromRadius, toRadius], i) => {
      const { x, y, z } = locate(from).applyMatrix4(inverse);
      uniforms.uFrom.value[i].set(x, y, z, fromRadius / 1000);
      const end = locate(to).applyMatrix4(inverse);
      uniforms.uTo.value[i].set(end.x, end.y, end.z, toRadius / 1000);
    });
  };

  // 정점마다 자기를 감싼 캡슐을 적어 둔다(편 손에서 잰다). 두 손은 정점 자료를 함께 쓰므로 한 번만 한다.
  const { geometry } = mesh;
  if (!geometry.attributes.aOwn) {
    bend(new Array(JOINT_COUNT).fill(0));
    bone('forearm').updateMatrixWorld(true);
    update();
    const own = new Float32Array(geometry.attributes.position.count);
    const [vertex, from, axis] = [new Vector3(), new Vector3(), new Vector3()];
    own.forEach((_, i) => {
      mesh.getVertexPosition(i, vertex);
      let bits = 0;
      for (let k = 0; k < HAND.length; k += 1) {
        const [start, end] = [uniforms.uFrom.value[k], uniforms.uTo.value[k]];
        from.set(start.x, start.y, start.z);
        axis.set(end.x, end.y, end.z).sub(from);
        const along = Math.min(1, Math.max(0, point.subVectors(vertex, from).dot(axis) / axis.lengthSq()));
        const radius = start.w + (end.w - start.w) * along;
        if (point.addScaledVector(axis, -along).length() < radius * 1.3 + 0.001) bits |= 1 << k;
      }
      own[i] = bits;
    });
    geometry.setAttribute('aOwn', new BufferAttribute(own, 1));
  }
  return update;
}
