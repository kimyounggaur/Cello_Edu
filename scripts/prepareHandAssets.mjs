#!/usr/bin/env node
/**
 * 첼로 양손 운지 에셋(PNG·GLB 패키지)을 앱이 쓰는 형태로 정리한다.
 *
 *   변환:  node scripts/prepareHandAssets.mjs [--png <PNG 패키지 폴더>] [--glb <GLB 패키지 폴더>]
 *   검증:  node scripts/prepareHandAssets.mjs --check
 *
 * 변환(변환 결과는 저장소에 커밋한다)
 *   public/hands/left/{id}.webp        왼손 클로즈업 768×768, 투명 배경
 *   public/hands/both/{id}.webp        양손 + 첼로 1536×768
 *   public/hands/right/{string}.webp   오른손(활) 자세, 현마다 1장
 *   public/hands/overview/{string}.webp 전신 자세, 현마다 1장
 *   public/models/hands/cello-hands.glb  3D 모델 하나. 패키지의 GLB 84개를 첼로 1개 + 뼈대 달린 왼손 + 자세 84개로 다시 묶는다(scripts/hands/)
 *   scripts/hands/leftHandPoses.json   패키지의 source/ik_all.npz에서 옮긴 왼손 자세 84개(관절 각도)
 *   scripts/hands/motionPoses.json     연주할 때 쓰는 자세. 이 명령이 만들지 않는다 — solveMotionPoses.py로 따로 푼다
 *   src/data/hands/manifest.json       경로 필드를 뺀 매니페스트 — 테스트·문서용, 앱 번들에는 들어가지 않는다
 *   src/data/hands/assetVersion.generated.ts  파일 내용 해시. 주소 뒤에 ?v=로 붙어 캐시를 갱신한다
 *
 * 검증(CI에서 실행): 매니페스트의 모든 항목에 이미지가 있는지, 3D 모델의 손끝·현·활이 제자리에 있는지(자세 84개를 모두
 * 적용해 잰다), 버전 해시가 내용과 같은지 확인한다.
 *
 * 원본 패키지의 파일명 규칙: `{현}-{포지션}-{손가락}` (예: A-p1-1, D-open-0).
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildHandModel } from './hands/buildHandModel.mjs';
import { checkHandModel, describeCheck } from './hands/checkHandModel.mjs';
import { compareWithSource, openHandModel } from './hands/handModel.mjs';
import { SOLUTION_FIELDS } from './hands/handSkeleton.mjs';
import { readNpz } from './hands/npz.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_HANDS = join(ROOT, 'public', 'hands');
const PUBLIC_MODELS = join(ROOT, 'public', 'models', 'hands');
const DATA_DIR = join(ROOT, 'src', 'data', 'hands');
const MANIFEST_OUT = join(DATA_DIR, 'manifest.json');
const VERSION_OUT = join(DATA_DIR, 'assetVersion.generated.ts');
const MODEL_FILE = 'cello-hands.glb';
const POSES_OUT = join(ROOT, 'scripts', 'hands', 'leftHandPoses.json');
const MOTION_POSES = join(ROOT, 'scripts', 'hands', 'motionPoses.json');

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

/** 자세 값을 사람이 읽을 수 있는 JSON으로: 자세 하나가 한 줄. 각도·길이는 화면에서 구분되지 않는 자리까지만 남긴다. */
export function posesSource(placements, solutions) {
  const round = (value, digits) => Number(value.toFixed(digits));
  const lines = placements.map(({ id }) => {
    if (solutions[id]?.length !== SOLUTION_FIELDS.length)
      throw new UsageError(`${id}: 자세 값이 없거나 개수가 다릅니다`);
    const values = solutions[id].map((value, i) => round(value, SOLUTION_FIELDS[i].startsWith('hand.rot') ? 6 : 3));
    return `    ${JSON.stringify(id)}: [${values.join(', ')}]`;
  });
  return `{
  "about": "왼손 자세 84개. 관절은 도(°), hand.rotX·Y·Z는 회전 벡터(라디안), hand.x·y·z는 손목의 자리(mm, 첼로 좌표). 뜻은 handSkeleton.mjs 참고",
  "fields": ${JSON.stringify(SOLUTION_FIELDS)},
  "poses": {
${lines.join(',\n')}
  }
}
`;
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

async function convertModels(glbDir, manifest) {
  const { placements } = manifest;
  const files = placements.map((placement) => join(glbDir, placement.glb));
  for (const file of files) if (!(await exists(file))) throw new UsageError(`GLB 파일이 없습니다: ${file}`);

  // 자세 값은 패키지에 있으면 새로 옮기고, 없으면 저장소에 있는 것을 쓴다.
  const solved = join(glbDir, 'source', 'ik_all.npz');
  if (await exists(solved)) await writeFile(POSES_OUT, posesSource(placements, await readNpz(solved)));
  const { poses: solutions } = await readJson(POSES_OUT);

  const motion = await readJson(MOTION_POSES);
  const { bytes, source } = await buildHandModel({ files, placements, solutions, motion, log: console.info });
  const target = join(PUBLIC_MODELS, MODEL_FILE);
  await mkdir(PUBLIC_MODELS, { recursive: true });
  await writeFile(target, bytes);
  const { rms, p99, max } = compareWithSource(await openHandModel(target), source);
  const sizes = await Promise.all(files.map(async (file) => (await stat(file)).size));
  console.info(
    `GLB ${files.length}개 → 1개: ${formatMb(sizes.reduce((a, b) => a + b, 0))} → ${formatMb(bytes.length)}`,
  );
  console.info(`원본 왼손과의 차이: 평균 ${rms.toFixed(2)}mm · 99% ${p99.toFixed(2)}mm · 최대 ${max.toFixed(1)}mm`);
}

async function convert({ png, glb }) {
  const packages = [];
  for (const [label, dir] of [
    ['PNG 패키지', png],
    ['GLB 패키지', glb],
  ])
    if (dir) packages.push(validatePackageManifest(await readJson(join(resolve(dir), 'manifest.json')), label));
  const [manifest] = packages;
  const idsOf = ({ placements }) => JSON.stringify(placements.map(({ id }) => id));
  if (packages.some((other) => idsOf(other) !== idsOf(manifest)))
    throw new UsageError('PNG 패키지와 GLB 패키지의 항목 목록(id)이 다릅니다');

  if (png) await convertImages(resolve(png), manifest);
  if (glb) await convertModels(resolve(glb), packages.at(-1));

  await mkdir(DATA_DIR, { recursive: true });
  const normalized = normalizeManifest(manifest);
  await writeFile(MANIFEST_OUT, `${JSON.stringify(normalized, null, 2)}\n`);
  console.info(`매니페스트 저장: ${relative(ROOT, MANIFEST_OUT)} (${normalized.placements.length}개)`);
  await writeFile(VERSION_OUT, await currentVersionSource(normalized));
}

async function currentVersionSource(manifest) {
  const images = await readAll(PUBLIC_HANDS, expectedImages(manifest));
  const models = await readAll(PUBLIC_MODELS, [MODEL_FILE]);
  return versionFileSource(contentVersion(images), contentVersion(models));
}

async function check() {
  const manifest = await readJson(MANIFEST_OUT).catch(() => {
    throw new UsageError(
      `${relative(ROOT, MANIFEST_OUT)}를 읽을 수 없습니다. \`npm run hands:prepare -- --png <폴더> --glb <폴더>\`로 만드세요.`,
    );
  });
  const problems = [];
  const images = expectedImages(manifest);
  for (const name of images)
    if (!(await exists(join(PUBLIC_HANDS, name)))) problems.push(`이미지 없음: public/hands/${name}`);

  const models = await readdir(PUBLIC_MODELS).catch(() => []);
  let model;
  if (!models.includes(MODEL_FILE)) problems.push(`모델 없음: public/models/hands/${MODEL_FILE}`);
  else {
    model = await checkHandModel(join(PUBLIC_MODELS, MODEL_FILE), manifest.placements);
    problems.push(...model.problems);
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
  console.info(
    `손 모양 에셋 OK — 이미지 ${images.length}장, 3D 모델 1개(자세 ${manifest.placements.length}개, ${describeCheck(model)})`,
  );
}

async function main() {
  const { values } = parseArgs({
    options: { png: { type: 'string' }, glb: { type: 'string' }, check: { type: 'boolean', default: false } },
  });
  if (values.check) return check();
  if (!values.png && !values.glb) {
    throw new UsageError(
      '사용법: node scripts/prepareHandAssets.mjs [--png <PNG 패키지 폴더>] [--glb <GLB 패키지 폴더>]\n       node scripts/prepareHandAssets.mjs --check',
    );
  }
  return convert(values);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof UsageError ? error.message : error);
    process.exitCode = 1;
  });
}
