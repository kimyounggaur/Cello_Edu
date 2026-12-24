#!/usr/bin/env node
/**
 * 손 모양 에셋(그림 패키지 · 공용 손)을 앱이 쓰는 형태로 정리한다.
 *
 *   변환:  node scripts/prepareHandAssets.mjs [--png <그림 패키지 폴더>] [--hand <공용 손 폴더>]
 *   검증:  node scripts/prepareHandAssets.mjs --check
 *
 * 변환(변환 결과는 저장소에 커밋한다)
 *   public/hands/left/{id}.webp        왼손 클로즈업 768×768, 투명 배경
 *   public/hands/both/{id}.webp        양손 + 첼로 1536×768
 *   public/hands/right/{string}.webp   오른손(활) 자세, 현마다 1장
 *   public/hands/overview/{string}.webp 전신 자세, 현마다 1장
 *   src/data/hands/manifest.json       경로 필드를 뺀 매니페스트 — 테스트·문서용, 앱 번들에는 들어가지 않는다
 *   public/models/hands/cello-hands.glb  3D 모델 하나. 지금 파일의 첼로는 그대로 두고 손만 갈아 끼운다(scripts/hands/buildHandModel.mjs)
 *   src/data/hands/assetVersion.generated.ts  파일 내용 해시. 주소 뒤에 ?v=로 붙어 캐시를 갱신한다(폴더를 적지 않으면 이것만 새로 쓴다)
 *
 * 검증(CI에서 실행): 매니페스트의 모든 항목에 이미지가 있는지, 3D 모델에 앱이 쓰는 것이 다 들어 있는지, 버전 해시가 내용과
 * 같은지 확인한다. 손끝과 활이 제자리에 닿는지는 앱 코드로 직접 움직여 보는 handRig.test.ts가 잰다.
 *
 * 그림 패키지의 파일명 규칙: `{현}-{포지션}-{손가락}` (예: A-p1-1, D-open-0).
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildHandModel } from './hands/buildHandModel.mjs';
import { readGlb } from './hands/glb.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_HANDS = join(ROOT, 'public', 'hands');
const PUBLIC_MODELS = join(ROOT, 'public', 'models', 'hands');
const DATA_DIR = join(ROOT, 'src', 'data', 'hands');
const MANIFEST_OUT = join(DATA_DIR, 'manifest.json');
const VERSION_OUT = join(DATA_DIR, 'assetVersion.generated.ts');
const MODEL_FILE = 'cello-hands.glb';
/** 폰에서 처음 한 번 받는 양의 한도 */
const MODEL_MAX_BYTES = 4 * 1024 * 1024;
/** 공용 손 폴더에 있어야 하는 파일: 모델, 규격(굽힘 보정 규칙), 피부 그림 두 장 */
const HAND_FILES = { hand: 'hand.glb', spec: 'spec.json', color: 'skin-color.webp', normal: 'skin-normal.webp' };

/** 이미지 종류별 WebP 설정. alpha(투명 배경)는 무손실에 가깝게 유지한다. */
const WEBP = {
  left: { quality: 84, alphaQuality: 100, effort: 6, smartSubsample: true },
  both: { quality: 84, alphaQuality: 100, effort: 6, smartSubsample: true },
  right: { quality: 86, alphaQuality: 100, effort: 6, smartSubsample: true },
  overview: { quality: 86, alphaQuality: 100, effort: 6, smartSubsample: true },
};

const STRING_IDS = ['C', 'G', 'D', 'A'];
const PATH_FIELDS = ['glb', 'pngLeftHand', 'pngRightHand', 'pngBothHands'];
const DROPPED_FIELDS = [...PATH_FIELDS, 'glbBytes'];

class UsageError extends Error {}

// ───────────────────────────── 순수 함수 ─────────────────────────────

/** 원본 매니페스트를 검사한다. 문제가 있으면 UsageError를 던진다. */
export function validatePackageManifest(manifest, label = 'manifest') {
  const fail = (message) => {
    throw new UsageError(`${label}: ${message}`);
  };
  if (manifest?.version !== 1) fail(`지원하지 않는 version(${manifest?.version}) — 1만 지원합니다`);
  if (!Array.isArray(manifest.placements) || manifest.placements.length === 0) fail('placements가 비어 있습니다');

  const seen = new Set();
  for (const placement of manifest.placements) {
    const expectedId = `${placement.string}-${placement.position}-${placement.finger}`;
    if (placement.id !== expectedId) fail(`id가 규칙과 다릅니다: ${placement.id} (기대값 ${expectedId})`);
    if (seen.has(placement.id)) fail(`id 중복: ${placement.id}`);
    seen.add(placement.id);
    if (!STRING_IDS.includes(placement.string)) fail(`알 수 없는 현: ${placement.string} (${placement.id})`);
    for (const field of PATH_FIELDS) {
      if (typeof placement[field] !== 'string') fail(`${placement.id}: ${field}가 없습니다`);
    }
  }
  const strings = new Set(manifest.placements.map((placement) => placement.string));
  for (const stringId of STRING_IDS) if (!strings.has(stringId)) fail(`${stringId}현 항목이 없습니다`);
  return manifest;
}

/** 앱 저장소에 보관할 매니페스트: 원본 파일의 경로·크기를 빼고(앱 경로는 규칙으로 계산) 나머지는 그대로 둔다. */
export function normalizeManifest(manifest) {
  return {
    version: manifest.version,
    tuning: manifest.tuning,
    stringLengthMm: manifest.stringLengthMm,
    placements: manifest.placements.map((placement) => {
      const copy = { ...placement };
      for (const field of DROPPED_FIELDS) delete copy[field];
      return copy;
    }),
  };
}

/** [{ path, bytes }] → 짧은 해시. 경로 순서와 무관하게 같은 내용이면 같은 값이 나온다. */
export function contentVersion(files) {
  const hash = createHash('sha1');
  for (const { path, bytes } of [...files].sort((a, b) => a.path.localeCompare(b.path))) {
    hash.update(`${path}\0${createHash('sha1').update(bytes).digest('hex')}\n`);
  }
  return hash.digest('hex').slice(0, 8);
}

export function versionFileSource(imageVersion, modelVersion) {
  return `// 자동 생성 파일 — 직접 고치지 마세요. \`npm run hands:prepare\`가 만듭니다.
// 손 모양 파일의 내용이 바뀌면 값이 바뀌어, 브라우저·서비스 워커 캐시가 새 파일을 받도록 주소 뒤에 ?v=로 붙습니다.
export const HANDS_IMAGE_VERSION = '${imageVersion}';
export const HANDS_MODEL_VERSION = '${modelVersion}';
`;
}

export function expectedImages(manifest) {
  const images = [];
  for (const placement of manifest.placements) {
    images.push(`left/${placement.id}.webp`, `both/${placement.id}.webp`);
  }
  for (const stringId of new Set(manifest.placements.map((placement) => placement.string))) {
    images.push(`right/${stringId}.webp`, `overview/${stringId}.webp`);
  }
  return images;
}

/** 3D 모델의 목차(glTF의 JSON)에 앱이 쓰는 것이 다 있는지 본다. 모자란 것을 문장으로 돌려준다. */
export function missingInModel({ asset, nodes, extensionsRequired = [] }) {
  const names = new Set(nodes.map(({ name }) => name));
  const wanted = ['MasterHand_R'];
  for (const id of STRING_IDS) {
    wanted.push(`String_${id}`, `String_${id}_Sounding`, `String_${id}_After`, `String_${id}_Start`);
    for (const finger of [1, 2, 3, 4]) wanted.push(`String_${id}_Stop${finger}`);
  }
  const problems = wanted.filter((name) => !names.has(name)).map((name) => `노드 없음: ${name}`);
  const hand = nodes.find(({ name }) => name === 'MasterHand_R');
  if (hand && !hand.extras?.drivers?.length) problems.push('MasterHand_R에 굽힘 보정 규칙(extras.drivers)이 없습니다');
  if (!extensionsRequired.includes('EXT_meshopt_compression')) problems.push('meshopt로 압축되어 있지 않습니다');
  if (!asset.copyright?.includes('/licenses/3d-hands.txt')) problems.push('사용 허락 안내(asset.copyright)가 없습니다');
  return problems;
}

// ───────────────────────────── 입출력 ─────────────────────────────

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

async function exists(path) {
  return stat(path).then(
    () => true,
    () => false,
  );
}

async function readAll(dir, names) {
  return Promise.all(names.map(async (name) => ({ path: name, bytes: await readFile(join(dir, name)) })));
}

async function runInBatches(items, size, task) {
  for (let index = 0; index < items.length; index += size) {
    await Promise.all(items.slice(index, index + size).map(task));
  }
}

const formatMb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)}MB`;

async function convertImages(pngDir, manifest) {
  const { default: sharp } = await import('sharp');

  // 변환 전에 필요한 원본이 다 있는지부터 확인한다.
  const jobs = [];
  for (const placement of manifest.placements) {
    jobs.push({ kind: 'left', from: join(pngDir, placement.pngLeftHand), to: `left/${placement.id}.webp` });
    jobs.push({ kind: 'both', from: join(pngDir, placement.pngBothHands), to: `both/${placement.id}.webp` });
  }
  for (const stringId of STRING_IDS) {
    const sample = manifest.placements.find((placement) => placement.string === stringId);
    jobs.push({ kind: 'right', from: join(pngDir, sample.pngRightHand), to: `right/${stringId}.webp` });
    jobs.push({
      kind: 'overview',
      from: join(pngDir, 'png', 'overview', `${stringId}.png`),
      to: `overview/${stringId}.webp`,
    });
  }
  for (const job of jobs) {
    if (!(await exists(job.from))) throw new UsageError(`원본 파일이 없습니다: ${job.from}`);
  }

  let pngBytes = 0;
  let webpBytes = 0;
  await runInBatches(jobs, 6, async (job) => {
    const target = join(PUBLIC_HANDS, job.to);
    await mkdir(dirname(target), { recursive: true });
    const info = await sharp(job.from).webp(WEBP[job.kind]).toFile(target);
    pngBytes += (await stat(job.from)).size;
    webpBytes += info.size;
  });
  console.info(`이미지 ${jobs.length}장 변환: ${formatMb(pngBytes)} → ${formatMb(webpBytes)}`);
}

/** 지금 모델의 첼로에 새 공용 손을 붙인다. */
async function replaceHand(dir) {
  const paths = Object.fromEntries(Object.entries(HAND_FILES).map(([key, name]) => [key, join(dir, name)]));
  for (const path of Object.values(paths)) if (!(await exists(path))) throw new UsageError(`파일이 없습니다: ${path}`);
  const target = join(PUBLIC_MODELS, MODEL_FILE);
  const bytes = await buildHandModel({
    cello: target,
    hand: paths.hand,
    drivers: (await readJson(paths.spec)).drivers,
    color: await readFile(paths.color),
    normal: await readFile(paths.normal),
  });
  await writeFile(target, bytes);
  console.info(`3D 모델 저장: ${relative(ROOT, target)} (${formatMb(bytes.length)})`);
}

async function convert({ png, hand }) {
  if (png) {
    const manifest = validatePackageManifest(await readJson(join(resolve(png), 'manifest.json')), '그림 패키지');
    await convertImages(resolve(png), manifest);
    await mkdir(DATA_DIR, { recursive: true });
    const normalized = normalizeManifest(manifest);
    await writeFile(MANIFEST_OUT, `${JSON.stringify(normalized, null, 2)}\n`);
    console.info(`매니페스트 저장: ${relative(ROOT, MANIFEST_OUT)} (${normalized.placements.length}개)`);
  }
  if (hand) await replaceHand(resolve(hand));
  await writeFile(VERSION_OUT, await currentVersionSource(await readJson(MANIFEST_OUT)));
  console.info(`버전 저장: ${relative(ROOT, VERSION_OUT)}`);
}

async function currentVersionSource(manifest) {
  const images = await readAll(PUBLIC_HANDS, expectedImages(manifest));
  const models = await readAll(PUBLIC_MODELS, [MODEL_FILE]);
  return versionFileSource(contentVersion(images), contentVersion(models));
}

async function check() {
  const manifest = await readJson(MANIFEST_OUT).catch(() => {
    throw new UsageError(
      `${relative(ROOT, MANIFEST_OUT)}를 읽을 수 없습니다. \`npm run hands:prepare -- --png <폴더>\`로 만드세요.`,
    );
  });
  const problems = [];
  const images = expectedImages(manifest);
  for (const name of images)
    if (!(await exists(join(PUBLIC_HANDS, name)))) problems.push(`이미지 없음: public/hands/${name}`);

  const models = await readdir(PUBLIC_MODELS).catch(() => []);
  const model = join(PUBLIC_MODELS, MODEL_FILE);
  let size = 0;
  if (!models.includes(MODEL_FILE)) problems.push(`모델 없음: public/models/hands/${MODEL_FILE}`);
  else {
    ({ size } = await stat(model));
    problems.push(...missingInModel((await readGlb(model)).json));
    if (size > MODEL_MAX_BYTES)
      problems.push(`모델이 ${formatMb(size)}로 한도 ${formatMb(MODEL_MAX_BYTES)}를 넘습니다`);
  }
  for (const name of models)
    if (name !== MODEL_FILE) problems.push(`앱이 쓰지 않는 파일(배포에 그대로 실립니다): public/models/hands/${name}`);

  if (problems.length === 0) {
    const current = await readFile(VERSION_OUT, 'utf8').catch(() => '');
    if (current !== (await currentVersionSource(manifest)))
      problems.push(
        `${relative(ROOT, VERSION_OUT)}가 파일 내용과 다릅니다 — \`npm run hands:prepare\`를 다시 실행하세요`,
      );
  }

  if (problems.length > 0) {
    throw new UsageError(`손 모양 에셋 검증 실패 (${problems.length}건)\n  - ${problems.slice(0, 20).join('\n  - ')}`);
  }
  console.info(`손 모양 에셋 OK — 이미지 ${images.length}장, 3D 모델 1개(${formatMb(size)})`);
}

async function main() {
  const { values } = parseArgs({
    options: { png: { type: 'string' }, hand: { type: 'string' }, check: { type: 'boolean', default: false } },
  });
  return values.check ? check() : convert(values);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof UsageError ? error.message : error);
    process.exitCode = 1;
  });
}
