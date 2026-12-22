/**
 * 완성된 손 모양 모델(cello-hands.glb) 검사. 원본 패키지 없이 이 파일만 열어, 자세를 하나씩 적용해 보며 잰다.
 * 운지 84개의 정지 자세와, 연주할 때 쓰는 자세(누르던 손가락을 든 모습, 현마다의 손 틀)를 모두 본다.
 *
 *  - 누르는 손끝이 음 자리(평균율로 계산한 자리)에 있는가, 살이 현에 닿아 있는가
 *  - 떠 있는 손가락이 울리는 현에 닿지 않는가. 연주하려고 든 손가락이 눈에 띄게 올라가고 현을 파고들지 않는가
 *  - 현이 짚은 자리에서 꺾이고, 그 자리부터 울리는가
 *  - 활털이 켜는 현에만 닿는가
 */
import { addScaled, distance, dot, invertRigid, subtract, transformPoint, translationOf } from './affine.mjs';
import {
  BOW_HAIR_HALF_WIDTH,
  BOW_HAIR_X,
  STRINGS,
  STRING_LINES,
  STRING_RADIUS_MM,
  pointToCello,
  pointToGltf,
  stringBends,
} from './celloGeometry.mjs';
import { openHandModel } from './handModel.mjs';
import { FINGERTIPS, PAD_PRESS_MM } from './handSkeleton.mjs';

const MAX_MEGABYTES = 4;

/** 재는 항목과 기준(mm). most는 이보다 크면, least는 이보다 작으면 문제다. */
const RULES = {
  fingertip: { label: '누르는 손끝과 음 자리의 거리', most: 0.5 },
  skin: { label: '누르는 손가락 살과 현 겉면의 거리', most: 1 },
  hover: { label: '떠 있는 손가락과 울리는 현의 간격', least: 0.1 },
  lift: { label: '든 손끝이 누를 때보다 올라간 높이', least: 9 },
  frameGap: { label: '손 틀에서 든 손가락과 현의 간격', least: 3 },
  liftGap: { label: '운지마다 든 손가락과 현의 간격', least: -0.5 },
  bend: { label: '현이 꺾이는 점의 오차', most: 0.05 },
  bowTouch: { label: '활털과 켜는 현의 간격', most: 1 },
  bowClear: { label: '활털과 다른 현의 간격', least: 1 },
};

function distanceToSegment(point, from, to) {
  const along = subtract(to, from);
  const length = dot(along, along);
  const t = length < 1e-12 ? 0 : Math.min(1, Math.max(0, dot(subtract(point, from), along) / length));
  return distance(point, addScaled(from, along, t));
}
const distanceToPath = (point, path) =>
  Math.min(...path.slice(1).map((to, index) => distanceToSegment(point, path[index], to)));

/** 현(첼로 좌표, mm)이 활털 띠를 가로지르는 곳에서 활털과 현 겉면 사이의 간격(mm). 띠를 지나지 않으면 null. */
function gapToHair(toBow, from, to, radius) {
  const [a, b] = [from, to].map((point) => transformPoint(toBow, pointToGltf(point)).map((value) => value * 1000));
  if (a[2] === b[2] || a[2] * b[2] > 0) return null;
  const crossing = addScaled(a, subtract(b, a), a[2] / (a[2] - b[2]));
  const onHair = crossing[0] >= BOW_HAIR_X[0] && crossing[0] <= BOW_HAIR_X[1];
  if (!onHair || Math.abs(crossing[2]) > BOW_HAIR_HALF_WIDTH) return null;
  return -crossing[1] - radius; // 현은 활털의 -y 쪽에 있다
}

/** @returns {{ problems: string[], worst: Record<string, { value: number, id: string }>, megabytes: number }} */
export async function checkHandModel(path, placements) {
  const model = await openHandModel(path);
  const problems = [];
  const worst = {};
  const megabytes = model.byteLength / 1024 / 1024;
  if (megabytes > MAX_MEGABYTES) problems.push(`파일이 ${MAX_MEGABYTES}MB를 넘습니다 (${megabytes.toFixed(2)}MB)`);
  if (JSON.stringify(model.poses) !== JSON.stringify(placements.map(({ id }) => id)))
    return { problems: [...problems, '자세 목록(extras.poses)이 매니페스트의 순서와 다릅니다'], worst, megabytes };
  const keys = { fingerings: placements.length, lifted: placements.length, frames: model.frames.length * 2 };
  for (const [name, count] of Object.entries(keys))
    if (String(model.keyCounts[name]) !== String(count))
      return { problems: [...problems, `시간표 ${name}의 칸 수가 ${count}개가 아닙니다`], worst, megabytes };

  /** 항목마다 가장 나쁜 값과 그 자세를 남긴다. 값이 없으면(NaN) 그대로 남겨 문제로 잡히게 한다. */
  const record = (key, value, id) => {
    const isWorse = RULES[key].most === undefined ? value < worst[key]?.value : value > worst[key]?.value;
    if (!worst[key] || Number.isNaN(value) || isWorse) worst[key] = { value, id };
  };

  const tipSkin = FINGERTIPS.map(({ joint }) => model.verticesOf(`L_${joint}-phalanx-distal`));
  /** 손끝 하나의 살과, 꺾인 현(점들을 이은 선)의 겉면 사이의 간격 */
  const skinGap = (pose, index, line, radius) =>
    Math.min(...tipSkin[index].map((v) => distanceToPath(pointToCello(pose.skinPoint(v)), line))) - radius;

  /** 1~finger번이 현을 누르고 나머지는 떠 있는 자세 */
  const checkPressing = (pose, { string, position, finger }, id) => {
    const { stops } = stringBends(string, position, finger);
    const radius = STRING_RADIUS_MM[string];
    const line = [STRING_LINES[string].nut, ...stops, STRING_LINES[string].bridge];
    FINGERTIPS.forEach(({ finger: tip, joint }, index) => {
      const gap = skinGap(pose, index, line, radius);
      if (tip > finger) return record('hover', gap, id);
      // 현을 누르면 지문면이 PAD_PRESS_MM만큼 눌리고, 거기서 현 반지름만큼 더 들어간 곳에 현의 중심이 온다.
      const center = transformPoint(pose.matrix(`L_${joint}-pad`), [0, (PAD_PRESS_MM + radius) / 1000, 0]);
      record('fingertip', distance(pointToCello(center), stops[index]), id);
      return record('skin', Math.abs(gap), id);
    });
  };
  /** 1~finger번을 현에서 든 자세. 누를 때보다 충분히 올라가고, 누르지 않은 현 네 개 모두에서 떨어져 있어야 한다. */
  const checkLifted = (pressed, lifted, finger, id, gapRule) => {
    for (const [index, { joint }] of FINGERTIPS.slice(0, finger).entries()) {
      const name = `${id}의 ${index + 1}번`;
      const [low, high] = [pressed, lifted].map((pose) => pointToCello(translationOf(pose.matrix(`L_${joint}-pad`))));
      record('lift', distance(low, high), name);
      for (const string of STRINGS) {
        const { nut, bridge } = STRING_LINES[string];
        record(gapRule, skinGap(lifted, index, [nut, bridge], STRING_RADIUS_MM[string]), name);
      }
    }
  };

  model.frames.forEach((id, frame) => {
    const [string, position] = id.split('-');
    const number = placements.findIndex((placement) => placement.id === `${id}-4`);
    if (number < 0) return problems.push(`손 틀 ${id}: 운지 ${id}-4가 없습니다`);
    const [pressed, lifted] = [false, true].map((up) => model.framePose(frame, up, number));
    checkPressing(pressed, { string, position, finger: 4 }, `손 틀 ${id}`);
    return checkLifted(pressed, lifted, 4, `손 틀 ${id}`, 'frameGap');
  });

  for (const [number, placement] of placements.entries()) {
    const { id, string, position, finger } = placement;
    const pose = model.pose(number);
    checkPressing(pose, placement, id);
    checkLifted(pose, model.liftedPose(number), finger, id, 'liftGap');
    const { stops, start } = stringBends(string, position, finger);

    for (const name of STRINGS) {
      const { nut } = STRING_LINES[name];
      const expected = name === string ? [...stops, start] : [nut, nut, nut, nut, nut];
      ['Stop1', 'Stop2', 'Stop3', 'Stop4', 'Start'].forEach((point, index) => {
        const at = pointToCello(translationOf(pose.matrix(`String_${name}_${point}`)));
        record('bend', distance(at, expected[index]), id);
      });
    }

    const toBow = invertRigid(pose.matrix('BowRig'));
    for (const name of STRINGS) {
      const from = name === string ? stops[3] : STRING_LINES[name].nut;
      const gap = gapToHair(toBow, from, STRING_LINES[name].bridge, STRING_RADIUS_MM[name]);
      if (name === string) record('bowTouch', gap === null ? NaN : Math.abs(gap), id);
      else if (gap !== null) record('bowClear', gap, id);
    }
  }

  for (const [key, { label, most = Infinity, least = -Infinity }] of Object.entries(RULES)) {
    const { value, id } = worst[key];
    if (!(value <= most && value >= least))
      problems.push(
        `${label}: ${value.toFixed(2)}mm (${id}, 기준 ${least === -Infinity ? `${most}mm 이하` : `${least}mm 이상`})`,
      );
  }
  return { problems, worst, megabytes };
}

/** 검사 결과를 한 줄로. */
export const describeCheck = ({ worst, megabytes }) =>
  `${megabytes.toFixed(2)}MB, 손끝 오차 최대 ${worst.fingertip.value.toFixed(2)}mm, 드는 높이 최소 ${worst.lift.value.toFixed(1)}mm, 활털과 켜는 현 최대 ${worst.bowTouch.value.toFixed(2)}mm`;
