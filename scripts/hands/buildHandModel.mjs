/**
 * 3D 모델 하나(cello-hands.glb)를 조립한다. 정점 자료는 원본 그대로다.
 *
 *   CelloFingering        첼로 부품과 현
 *   │ └ String_X_Stop1~4 · String_X_Start   현이 손가락에 눌려 꺾이는 점(앱이 옮긴다)
 *   └ MasterHand_R        공용 손(오른손) 하나. 뼈대 26개와 굽힘 보정 모양 68개. 왼손은 앱이 이것을 뒤집어 쓴다
 *       extras.drivers    관절 각도 → 굽힘 보정 모양의 세기(handBones.ts가 읽는다)
 *
 * 활은 치수(src/data/hands/bowShape.json)로 앱이 그리고, 자세는 src/data/hands/의 JSON에 있다.
 */
import { GlbBuilder, readGlb } from './glb.mjs';

/** 첼로 파일에서 첼로가 아닌 것: 이 파일을 다시 만들 때의 손, 2026년 12월까지 쓰던 모델의 손·활·카메라 */
const NOT_CELLO = /^(MasterHand|LeftHand|RightHand|L_forearm|BowRig|Cam_)/;

const COPYRIGHT =
  'Hand shape, skeleton and corrective shapes derived from Momentum Human Rig (c) Meta Platforms, Inc., Apache License 2.0, modified. ' +
  'Skin textures derived from Microsoft Rocketbox Avatar Library, MIT License, modified. See /licenses/3d-hands.txt.';

/** 판의 광택: 넓은 조명이 허옇게 번지지 않게 낮춘다. [거칠기, 반사 세기, 니스층] */
const CALM = { Top: [0.42, 0.45, 0.12], Back: [0.42, 0.45, 0.12], Ribs: [0.55, 0.22, 0.03] };

/**
 * @param {{ cello: string, hand: string, drivers: object[], color: Buffer, normal: Buffer }} parts
 *   cello·hand는 GLB 경로, drivers는 공용 손 규격(master_hand_spec.json)의 같은 이름 항목, color·normal은 피부 그림(WebP)
 */
export async function buildHandModel({ cello, hand, drivers, color, normal }) {
  const glb = new GlbBuilder('cello_edu scripts/hands');
  glb.json.asset.copyright = COPYRIGHT;
  glb.addScene(await readGlb(cello), ({ name }) => !NOT_CELLO.test(name));
  for (const node of glb.json.nodes) if (node.name === 'CelloFingering') delete node.extras;
  for (const material of glb.json.materials) {
    const calm = CALM[material.name];
    if (!calm) continue;
    material.pbrMetallicRoughness.roughnessFactor = calm[0];
    material.extensions = {
      ...material.extensions,
      KHR_materials_specular: { specularFactor: calm[1] },
      KHR_materials_clearcoat: { clearcoatFactor: calm[2], clearcoatRoughnessFactor: 0.32 },
    };
    for (const name of ['KHR_materials_specular', 'KHR_materials_clearcoat']) glb.used.add(name);
  }

  // 공용 손에 든 임시 피부 그림은 떼고(매달린 곳이 없으면 옮겨지지 않는다) 사진 피부를 입힌다.
  const source = await readGlb(hand);
  const skin = source.json.materials.find(({ occlusionTexture }) => occlusionTexture);
  delete skin.pbrMetallicRoughness.baseColorTexture;
  delete skin.normalTexture;
  skin.name = 'Skin';
  const [root] = source.json.scenes[source.json.scene ?? 0].nodes;
  source.json.nodes[root].extras = { drivers };
  glb.addScene(source);
  const worn = glb.json.materials.find(({ name }) => name === 'Skin');
  const { sampler } = glb.json.textures[worn.occlusionTexture.index];
  worn.pbrMetallicRoughness.baseColorTexture = { index: glb.addWebp(color, 'skin_color', sampler) };
  worn.normalTexture = { index: glb.addWebp(normal, 'skin_normal', sampler) };
  return glb.finish();
}
