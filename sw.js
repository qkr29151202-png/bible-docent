/* ============================================================
   성경 도슨트 — Service Worker (전체 오프라인 저장 · iOS Safari / Android Chrome)
   ------------------------------------------------------------------
   · 앱 셸(index.html·아이콘·JS·vendor)  → bd-shell-<버전>  : install 때 미리 받고, 버전이 바뀌면 교체·구버전 삭제
   · 미디어(오디오·사진·지형·3D 모델)      → bd-media-v1      : 사용자가 [오프라인 저장]으로 받아 둔 것 — 앱 업데이트해도 유지
   · 외부 폰트(Pretendard 등)             → bd-external-v1   : best-effort (실패해도 앱 동작에 영향 없음)
   ------------------------------------------------------------------
   전략
   · HTML / 네비게이션(index.html, ./)  → Network-First (온라인이면 최신 즉시 반영, 오프라인이면 캐시 fallback)
   · 같은 출처 정적 자산(assets/...)     → Cache-First (캐시에 있으면 즉시, 없으면 네트워크 후 자동 캐시)
   · iOS Safari <audio> 의 Range 요청    → 캐시 hit 시 206 Partial Content 로 정확히 잘라 응답
                                           (캐시 미스면 온라인 스트리밍은 그대로 통과 + 전체 파일을 백그라운드로 캐시)
   · ?v=... 쿼리는 무시하고 경로(origin+pathname)로 캐시 매칭한다.
   ------------------------------------------------------------------
   SW_VERSION · SHELL_PRECACHE 는 scripts/build_offline_manifest.py 가 index.html 의
   <meta name="app-version"> 과 assets/offline-manifest.json 을 보고 자동 갱신한다. 직접 고치지 말 것.
   ============================================================ */
'use strict';

const SW_VERSION = '20261227-0424';

const SHELL_PREFIX = 'bd-shell-';
const SHELL_CACHE = SHELL_PREFIX + SW_VERSION;   // 앱 버전별 — activate 때 이전 버전 삭제
const MEDIA_CACHE = 'bd-media-v1';               // 사용자가 받아 둔 미디어 — 유지
const EXTERNAL_CACHE = 'bd-external-v1';         // 외부 폰트 등 best-effort
const NAV_TIMEOUT_MS = 3500;                     // HTML 네트워크가 이보다 느리면 캐시로 먼저 응답
const PREFETCH_HEADER = 'x-bd-prefetch';         // 페이지의 오프라인 저장 다운로드(캐시 쓰기는 페이지가 직접)

/* __SHELL_PRECACHE_START__ */
const SHELL_PRECACHE = ["index.html", "manifest.json", "apple-touch-icon.png", "favicon-32.png", "icon-192.png", "icon-512.png", "icon-1024.png", "assets/artifact3d.js", "assets/creation3d.js", "assets/photo_hotspot.js", "assets/terrain3d.js", "assets/photo_hotspots.json", "assets/vendor/BufferGeometryUtils.js", "assets/vendor/DRACOLoader.js", "assets/vendor/GLTFLoader.js", "assets/vendor/draco/draco_decoder.js", "assets/vendor/draco/draco_decoder.wasm", "assets/vendor/draco/draco_wasm_wrapper.js", "assets/vendor/three.module.min.js", "assets/maps/bible_base_map.json", "assets/maps/bible_borders.js", "assets/maps/bible_nt_borders.js", "assets/maps/bible_nt_map.json"];
/* __SHELL_PRECACHE_END__ */

function scopeUrl(path) { return new URL(path, self.registration.scope).href; }

/* 쿼리(?v=...) 를 뗀 캐시 키 — origin + pathname */
function canonUrl(input) {
  var u = new URL(input, self.registration.scope);
  return u.origin + u.pathname;
}

/* 미디어 판정 — assets/offline-manifest.json 의 kind 분류와 같은 규칙 */
function isMediaPath(pathname) {
  return /\/assets\/(?:audio|art|geo|terrain|models)\//.test(pathname) ||
    /\/assets\/maps\/[^/]+\.webp$/i.test(pathname);
}

function isAppShellPath(pathname) {
  var scope = new URL(self.registration.scope).pathname;
  return pathname === scope || pathname === scope + 'index.html' || pathname === scope.replace(/\/$/, '');
}

function isExternalFontHost(host) {
  return host === 'cdn.jsdelivr.net' || host === 'fonts.googleapis.com' || host === 'fonts.gstatic.com';
}

function simpleResponse(status, statusText, text) {
  return new Response(text || '', {
    status: status,
    statusText: statusText,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

/* ============================================================
   install — 앱 셸만 미리 캐시(약 3.6MB). 186MB 미디어는 사용자가 버튼을 눌렀을 때만 받는다.
   ============================================================ */
self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    try {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(SHELL_PRECACHE.map(async function (url) {
        try {
          const res = await fetch(new Request(scopeUrl(url), { cache: 'reload' }));
          if (res && res.ok) await cache.put(canonUrl(url), res);
        } catch (e) { /* 개별 실패는 무시 — [오프라인 저장] 때 다시 채운다 */ }
      }));
    } catch (e) {}
    await self.skipWaiting();
  })());
});

/* ============================================================
   activate — 구버전 앱 셸 캐시만 정리. bd-media-v1 · bd-external-v1 은 반드시 남긴다.
   ============================================================ */
self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map(function (k) {
        if (k.indexOf(SHELL_PREFIX) === 0 && k !== SHELL_CACHE) return caches.delete(k);
        return Promise.resolve();
      }));
    } catch (e) {}
    try { await self.clients.claim(); } catch (e) {}
  })());
});

/* ============================================================
   fetch 라우팅
   ============================================================ */
self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* 외부: 폰트 CDN 만 best-effort 캐시. 그 밖(Firestore·Firebase SDK 등)은 그대로 통과 */
  if (url.origin !== self.location.origin) {
    if (isExternalFontHost(url.hostname)) {
      event.respondWith(externalCacheFirst(req).catch(function () { return Response.error(); }));
    }
    return;
  }

  /* 페이지가 [오프라인 저장]으로 직접 캐시에 쓸 때는 SW 가 손대지 않고 네트워크로 통과 */
  if (req.headers.get(PREFETCH_HEADER) === '1') return;

  /* HTML · 네비게이션 → Network-First */
  if (req.mode === 'navigate' || isAppShellPath(url.pathname)) {
    event.respondWith(networkFirstNavigation(event, req));
    return;
  }

  /* 같은 출처 정적 자산 → Cache-First (+ Range 206) */
  event.respondWith(cacheFirst(event, req, url));
});

/* ---------- HTML: Network-First (실패·지연 시 캐시 index.html) ---------- */
function raceTimeout(promise, ms) {
  return new Promise(function (resolve, reject) {
    var t = setTimeout(function () { resolve(null); }, ms);
    promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
  });
}

async function networkFirstNavigation(event, req) {
  let cache;
  try { cache = await caches.open(SHELL_CACHE); } catch (e) { return fetch(req); }
  const key = canonUrl('index.html');

  const netPromise = fetch(req).then(async function (res) {
    if (res && res.ok) {
      try { await cache.put(key, res.clone()); } catch (e) {}
    }
    return res;
  });
  /* 응답이 먼저 나가도 백그라운드 캐시 갱신이 끝나도록 수명 연장 */
  event.waitUntil(netPromise.then(function () {}, function () {}));

  let res = null;
  try { res = await raceTimeout(netPromise, NAV_TIMEOUT_MS); } catch (e) { res = null; }
  if (res) return res;

  let cached = null;
  try {
    cached = (await cache.match(key)) || (await cache.match(canonUrl('./'))) || (await caches.match(key, { ignoreSearch: true }));
  } catch (e) {}
  if (cached) return cached;

  return netPromise;
}

/* ---------- 정적 자산: Cache-First ---------- */
async function cacheFirst(event, req, url) {
  const media = isMediaPath(url.pathname);
  let cache;
  try { cache = await caches.open(media ? MEDIA_CACHE : SHELL_CACHE); } catch (e) { return fetch(req); }
  const key = canonUrl(url);
  const rangeHeader = req.headers.get('range');

  let cached = null;
  try { cached = await cache.match(key); } catch (e) {}
  if (!cached && !media) {
    try { cached = await caches.match(key); } catch (e) {}
  }

  if (cached) {
    if (rangeHeader) return rangedResponse(cached, rangeHeader, url);
    return cached;
  }

  /* 캐시 미스 + Range 요청(iOS Safari <audio>) —
     온라인 스트리밍은 그대로 통과시키고(끊김 없음), 전체 파일을 백그라운드로 한 번 받아 캐시에 쌓는다. */
  if (rangeHeader) {
    try {
      const res = await fetch(req);
      if (res && res.status === 206) {
        event.waitUntil(backgroundCacheFull(url, cache, key));
      }
      return res;
    } catch (e) {
      return simpleResponse(503, 'Offline', 'offline');
    }
  }

  /* 캐시 미스 + 일반 GET — 네트워크 후 캐시에 자동 저장 */
  try {
    const res = await fetch(req);
    if (res && res.ok && res.status === 200) {
      try { await cache.put(key, res.clone()); } catch (e) {}
    }
    return res;
  } catch (e) {
    return simpleResponse(503, 'Offline', 'offline');
  }
}

/* ---------- Range(206) 응답 — 캐시된 Response 를 잘라서 정확한 헤더로 응답 ---------- */
function parseRange(header, size) {
  const m = /^\s*bytes\s*=\s*(\d*)\s*-\s*(\d*)\s*$/i.exec(header || '');
  if (!m) return null;
  if (m[1] === '' && m[2] === '') return null;
  let start, end;
  if (m[1] === '') {
    const suffix = parseInt(m[2], 10);
    if (!suffix || !isFinite(suffix)) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = parseInt(m[1], 10);
    end = (m[2] === '') ? size - 1 : Math.min(parseInt(m[2], 10), size - 1);
  }
  if (!isFinite(start) || !isFinite(end) || start > end || start >= size || size <= 0) return null;
  return { start: start, end: end };
}

function contentTypeFor(url, cached) {
  let ct = '';
  try { ct = (cached && cached.headers && cached.headers.get('content-type')) || ''; } catch (e) {}
  if (ct && ct.indexOf('octet-stream') < 0) return ct;
  const p = (url && url.pathname ? url.pathname : '').toLowerCase();
  if (/\.mp3$/.test(p)) return 'audio/mpeg';
  if (/\.webp$/.test(p)) return 'image/webp';
  if (/\.glb$/.test(p)) return 'model/gltf-binary';
  if (/\.js$/.test(p)) return 'text/javascript; charset=utf-8';
  if (/\.json$/.test(p)) return 'application/json; charset=utf-8';
  if (/\.wasm$/.test(p)) return 'application/wasm';
  return ct || 'application/octet-stream';
}

async function rangedResponse(cached, rangeHeader, url) {
  let buf;
  try { buf = await cached.arrayBuffer(); } catch (e) { return cached; }
  const size = buf.byteLength;
  const rg = parseRange(rangeHeader, size);
  if (!rg) {
    return new Response('', {
      status: 416,
      statusText: 'Range Not Satisfiable',
      headers: { 'Content-Range': 'bytes */' + size, 'Accept-Ranges': 'bytes' }
    });
  }
  const chunk = buf.slice(rg.start, rg.end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': contentTypeFor(url, cached),
      'Content-Length': String(chunk.byteLength),
      'Content-Range': 'bytes ' + rg.start + '-' + rg.end + '/' + size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=600'
    }
  });
}

/* ---------- Range 캐시 미스 시 전체 파일을 백그라운드로 한 번 받아 캐시 ---------- */
const bgCaching = new Set();
function backgroundCacheFull(url, cache, key) {
  if (bgCaching.has(key)) return Promise.resolve();
  try { if (self.navigator && self.navigator.onLine === false) return Promise.resolve(); } catch (e) {}
  bgCaching.add(key);
  return fetch(key).then(async function (res) {
    if (res && res.ok && res.status === 200) {
      try { await cache.put(key, res); return; } catch (e) {}
    }
    try { return await res.blob(); } catch (e) {}
  }).catch(function () {}).then(function () { bgCaching.delete(key); });
}

/* ---------- 외부 폰트 CDN: best-effort stale-while-revalidate ---------- */
async function externalCacheFirst(req) {
  let cache;
  try { cache = await caches.open(EXTERNAL_CACHE); } catch (e) { return fetch(req); }
  let cached = null;
  try { cached = await cache.match(req, { ignoreVary: true }); } catch (e) {}
  if (cached) {
    fetch(req).then(function (res) {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res).catch(function () {});
    }).catch(function () {});
    return cached;
  }
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) {
    try { await cache.put(req, res.clone()); } catch (e) {}
  }
  return res;
}
