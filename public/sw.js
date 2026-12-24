/* 지판온 서비스 워커
 *
 * 전략
 *  - 화면(HTML): 네트워크 우선 → 실패하면 캐시. 새로 배포하면 다음 실행에서 바로 새 버전이 뜬다.
 *  - /assets/*: Vite가 파일명에 내용 해시를 붙이므로 불변 → 캐시 우선.
 *  - /hands/*, /models/hands/*: 손 모양 이미지·3D 모델. 처음 볼 때 한 번 받고 이후 캐시 우선.
 *    모델은 운지 84개가 든 파일 하나(약 2MB)라, 새 버전(?v=)을 받으면 이전 버전을 지우도록 1개만 남긴다.
 *  - 그 밖의 요청(비 GET, 다른 출처 — 구글 폰트 등)은 건드리지 않는다.
 *
 * 이전 버전(`jipan-on-v1`)은 모든 요청을 캐시 우선으로 처리하고 캐시 이름이 고정이라,
 * 한 번 설치되면 새 배포가 영영 반영되지 않았다.
 *
 * 손 모양 파일의 내용을 바꿔 다시 배포할 때는 HAND_IMAGES / HAND_MODELS 캐시 이름의 숫자를 올린다.
 */

const SHELL_CACHE = 'jipan-on-shell-v2';
const ASSET_CACHE = 'jipan-on-assets-v2';
const HAND_IMAGES = 'jipan-on-hand-images-v1';
const HAND_MODELS = 'jipan-on-hand-models-v2'; // v1: 운지마다 따로 받던 모델(최대 16개). 새 서비스 워커가 켜질 때 지워진다.
const KNOWN_CACHES = [SHELL_CACHE, ASSET_CACHE, HAND_IMAGES, HAND_MODELS];

const SHELL_URLS = ['/', '/manifest.webmanifest', '/icon.svg'];
const NETWORK_TIMEOUT_MS = 4000;
const MAX_ASSETS = 24;
const MAX_HAND_IMAGES = 240;
const MAX_HAND_MODELS = 1;

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !KNOWN_CACHES.includes(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(event, request, SHELL_CACHE, '/'));
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(event, request, ASSET_CACHE, MAX_ASSETS));
    return;
  }

  if (url.pathname.startsWith('/models/hands/')) {
    event.respondWith(cacheFirst(event, request, HAND_MODELS, MAX_HAND_MODELS));
    return;
  }

  if (url.pathname.startsWith('/hands/')) {
    event.respondWith(cacheFirst(event, request, HAND_IMAGES, MAX_HAND_IMAGES));
    return;
  }

  if (SHELL_URLS.includes(url.pathname)) {
    event.respondWith(networkFirst(event, request, SHELL_CACHE));
  }
});

/** 설치 때 화면 셸과, 그 화면이 쓰는 해시 파일(JS/CSS)까지 미리 받아 둔다. 첫 방문 직후 오프라인이어도 열린다. */
async function precache() {
  const shell = await caches.open(SHELL_CACHE);
  await shell.addAll(SHELL_URLS);

  const html = await shell
    .match('/')
    .then((response) => (response ? response.text() : ''))
    .catch(() => '');
  const assetUrls = [...new Set(html.match(/\/assets\/[^"'\s)]+/g) ?? [])];
  if (assetUrls.length === 0) return;

  const assets = await caches.open(ASSET_CACHE);
  await Promise.all(assetUrls.map((assetUrl) => assets.add(assetUrl).catch(() => undefined)));
  await trimCache(assets, MAX_ASSETS);
}

function isCacheable(response) {
  // 206(부분 응답)·오류 응답·opaque 응답은 저장하지 않는다.
  return response && response.status === 200 && response.type === 'basic';
}

async function cacheFirst(event, request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (isCacheable(response)) {
    event.waitUntil(
      cache
        .put(request, response.clone())
        .then(() => (maxEntries ? trimCache(cache, maxEntries) : undefined))
        .catch(() => undefined), // 저장 공간 부족 등은 무시하고 응답만 돌려준다.
    );
  }
  return response;
}

async function networkFirst(event, request, cacheName, cacheKey) {
  const cache = await caches.open(cacheName);
  const key = cacheKey ?? request;
  try {
    const response = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
    if (!response.ok) {
      const cached = await cache.match(key);
      if (cached) return cached;
      return response;
    }
    if (isCacheable(response)) {
      event.waitUntil(cache.put(key, response.clone()).catch(() => undefined));
    }
    return response;
  } catch (error) {
    const cached = await cache.match(key);
    if (cached) return cached;
    throw error;
  }
}

function fetchWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function trimCache(cache, maxEntries) {
  const keys = await cache.keys(); // 저장한 순서대로 나온다.
  const excess = keys.length - maxEntries;
  for (let index = 0; index < excess; index += 1) {
    await cache.delete(keys[index]);
  }
}
