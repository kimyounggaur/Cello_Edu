#!/usr/bin/env node
/**
 * 첼로 양손 운지 에셋(PNG·GLB 패키지)을 앱이 쓰는 형태로 정리한다.
 *
 *   변환:  node scripts/prepareHandAssets.mjs --png <PNG 패키지 폴더> [--glb <GLB 패키지 폴더>]
 *   검증:  node scripts/prepareHandAssets.mjs --check
 *
 * 변환(변환 결과는 저장소에 커밋한다)
 *   public/hands/left/{id}.webp        왼손 클로즈업 768×768, 투명 배경
 *   public/hands/both/{id}.webp        양손 + 첼로 1536×768
 *   public/hands/right/{string}.webp   오른손(활) 자세, 현마다 1장
 *   public/hands/overview/{string}.webp 전신 자세, 현마다 1장
 *   public/models/hands/{id}.glb       3D 모델(원본 그대로 복사, 약 1.1MB × 84)
 *   src/data/hands/manifest.json       경로 필드를 뺀 매니페스트 — 테스트·문서용, 앱 번들에는 들어가지 않는다
 *   src/data/hands/assetVersion.generated.ts  파일 내용 해시. 주소 뒤에 ?v=로 붙어 캐시를 갱신한다
 *
 * 검증(CI에서 실행): 매니페스트의 모든 항목에 파일이 있는지, GLB 크기가 맞는지, 버전 해시가 내용과 같은지 확인한다.
 *
 * 원본 패키지의 파일명 규칙: `{현}-{포지션}-{손가락}` (예: A-p1-1, D-open-0).
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_HANDS = join(ROOT, 'public', 'hands');
const PUBLIC_MODELS = join(ROOT, 'public', 'models', 'hands');
const DATA_DIR = join(ROOT, 'src', 'data', 'hands');
const MANIFEST_OUT = join(DATA_DIR, 'manifest.json');
const VERSION_OUT = join(DATA_DIR, 'assetVersion.generated.ts');

/** 이미지 종류별 WebP 설정. alpha(투명 배경)는 무손실에 가깝게 유지한다. */
const WEBP = {
  left: { quality: 84, alphaQuality: 100, effort: 6, smartSubsample: true },
  both: { quality: 84, alphaQuality: 100, effort: 6, smartSubsample: true },
  right: { quality: 86, alphaQuality: 100, effort: 6, smartSubsample: true },
  overview: { quality: 86, alphaQuality: 100, effort: 6, smartSubsample: true },
};

const STRING_IDS = ['C', 'G', 'D', 'A'];
const PATH_FIELDS = ['glb', 'pngLeftHand', 'pngRightHand', 'pngBothHands'];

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

/** 앱 저장소에 보관할 매니페스트: 파일 경로 필드를 빼고(경로는 규칙으로 계산) 나머지는 그대로 둔다. */
export function normalizeManifest(manifest) {
  return {
    version: manifest.version,
    tuning: manifest.tuning,
    stringLengthMm: manifest.stringLengthMm,
    placements: manifest.placements.map((placement) => {
      const copy = { ...placement };
      for (const field of PATH_FIELDS) delete copy[field];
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

export function expectedFiles(manifest) {
  const images = [];
  for (const placement of manifest.placements) {
    images.push(`left/${placement.id}.webp`, `both/${placement.id}.webp`);
  }
  for (const stringId of new Set(manifest.placements.map((placement) => placement.string))) {
    images.push(`right/${stringId}.webp`, `overview/${stringId}.webp`);
  }
  const models = manifest.placements.map((placement) => `${placement.id}.glb`);
  return { images, models };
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

async function convert({ png, glb }) {
  const pngDir = resolve(png);
  const pngManifest = validatePackageManifest(await readJson(join(pngDir, 'manifest.json')), 'PNG 패키지');
  const { default: sharp } = await import('sharp');

  // 변환 전에 필요한 원본이 다 있는지부터 확인한다.
  const jobs = [];
  for (const placement of pngManifest.placements) {
    jobs.push({ kind: 'left', from: join(pngDir, placement.pngLeftHand), to: `left/${placement.id}.webp` });
    jobs.push({ kind: 'both', from: join(pngDir, placement.pngBothHands), to: `both/${placement.id}.webp` });
  }
  for (const stringId of STRING_IDS) {
    const sample = pngManifest.placements.find((placement) => placement.string === stringId);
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

  if (glb) {
    const glbDir = resolve(glb);
    const glbManifest = validatePackageManifest(await readJson(join(glbDir, 'manifest.json')), 'GLB 패키지');
    const sameIds =
      JSON.stringify(glbManifest.placements.map((p) => p.id)) ===
      JSON.stringify(pngManifest.placements.map((p) => p.id));
    if (!sameIds) throw new UsageError('PNG 패키지와 GLB 패키지의 항목 목록(id)이 다릅니다');
    await mkdir(PUBLIC_MODELS, { recursive: true });
    let glbBytes = 0;
    await runInBatches(glbManifest.placements, 8, async (placement) => {
      const from = join(glbDir, placement.glb);
      if (!(await exists(from))) throw new UsageError(`GLB 파일이 없습니다: ${from}`);
      const size = (await stat(from)).size;
      if (size !== placement.glbBytes)
        throw new UsageError(`${placement.id}: GLB 크기 불일치(매니페스트 ${placement.glbBytes}, 실제 ${size})`);
      await copyFile(from, join(PUBLIC_MODELS, `${placement.id}.glb`));
      glbBytes += size;
    });
    console.info(`GLB ${glbManifest.placements.length}개 복사: ${formatMb(glbBytes)}`);
  }

  await mkdir(DATA_DIR, { recursive: true });
  const normalized = normalizeManifest(pngManifest);
  await writeFile(MANIFEST_OUT, `${JSON.stringify(normalized, null, 2)}\n`);
  console.info(`매니페스트 저장: ${relative(ROOT, MANIFEST_OUT)} (${normalized.placements.length}개)`);

  await writeVersionFile(normalized);
}

async function writeVersionFile(manifest) {
  const { images, models } = expectedFiles(manifest);
  const imageVersion = contentVersion(await readAll(PUBLIC_HANDS, images));
  const modelVersion = (await exists(PUBLIC_MODELS))
    ? contentVersion(await readAll(PUBLIC_MODELS, models))
    : '00000000';
  await writeFile(VERSION_OUT, versionFileSource(imageVersion, modelVersion));
  console.info(`버전 해시: 이미지 ${imageVersion}, 모델 ${modelVersion}`);
}

async function check() {
  const problems = [];
  const manifest = await readJson(MANIFEST_OUT).catch(() => {
    throw new UsageError(
      `${relative(ROOT, MANIFEST_OUT)}를 읽을 수 없습니다. \`npm run hands:prepare -- --png <폴더> --glb <폴더>\`로 만드세요.`,
    );
  });
  const { images, models } = expectedFiles(manifest);

  for (const name of images)
    if (!(await exists(join(PUBLIC_HANDS, name)))) problems.push(`이미지 없음: public/hands/${name}`);
  for (const placement of manifest.placements) {
    const path = join(PUBLIC_MODELS, `${placement.id}.glb`);
    if (!(await exists(path))) problems.push(`모델 없음: public/models/hands/${placement.id}.glb`);
    else if ((await stat(path)).size !== placement.glbBytes)
      problems.push(`모델 크기가 매니페스트와 다름: ${placement.id}.glb`);
  }

  if (problems.length === 0) {
    const current = await readFile(VERSION_OUT, 'utf8').catch(() => '');
    const expected = versionFileSource(
      contentVersion(await readAll(PUBLIC_HANDS, images)),
      contentVersion(await readAll(PUBLIC_MODELS, models)),
    );
    if (current !== expected)
      problems.push(
        `${relative(ROOT, VERSION_OUT)}가 파일 내용과 다릅니다 — \`npm run hands:prepare\`를 다시 실행하세요`,
      );
  }

  if (problems.length > 0) {
    throw new UsageError(`손 모양 에셋 검증 실패 (${problems.length}건)\n  - ${problems.slice(0, 20).join('\n  - ')}`);
  }
  console.info(`손 모양 에셋 OK — 이미지 ${images.length}장, 모델 ${models.length}개`);
}

async function main() {
  const { values } = parseArgs({
    options: { png: { type: 'string' }, glb: { type: 'string' }, check: { type: 'boolean', default: false } },
  });
  if (values.check) return check();
  if (!values.png) {
    throw new UsageError(
      '사용법: node scripts/prepareHandAssets.mjs --png <PNG 패키지 폴더> [--glb <GLB 패키지 폴더>]\n       node scripts/prepareHandAssets.mjs --check',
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
