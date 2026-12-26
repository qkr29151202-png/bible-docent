/* ============================================================
   성경 도슨트 — 성지 3D 위성 지형 뷰어 (지형 파이널럿: r02 텔 베에르셰바)
   · 카드 DOM 의 data-terrain-id 로 지형을 고른다 → assets/terrain/<id>.json (height grid + pins) + <id>.webp (위성 텍스처)
   · 빌드 타임에 ESRI World Imagery + AWS Terrarium DEM(SRTM)을 Python 으로 구워 넣는다 → 런타임 외부 타일 0
   · Three.js r170 로컬 번들 · 드래그 회전/관성 · 두 손가락 핀치·휠 줌 · 번호 핀/칩 선택 시 해당 지점으로 카메라 이동
   · index.html 이 .ar-card[data-terrain-id] 가 렌더될 때만 동적 import → mount(host, { version })
   ============================================================ */
import * as THREE from './vendor/three.module.min.js';

const TERRAINS = {
  beersheba: {
    id: 'beersheba',
    dataUrl: './terrain/beersheba.json',
    init: { yaw: 0.34, pitch: 0.56, zoom: 1.6 },
    pitchMin: 0.10, pitchMax: 1.30, zoomMin: 0.72, zoomMax: 5.2,
    rotY: 0.0068, rotX: 0.0048, velMax: 6,
    exposure: 1.0
  }
};

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function nowTs(e) {
  const t = (e && typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now();
  return t;
}
function b64ToU16(b64) {
  const bin = atob(b64);
  const n = bin.length;
  const u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
  return new Uint16Array(u8.buffer, 0, n >> 1);
}

function createApp(host, opts, cfg) {
  opts = opts || {};
  const miniStage = host.querySelector('[data-t3d-stage]');
  const canvas = host.querySelector('[data-t3d-canvas]');
  const expandBtn = host.querySelector('[data-t3d-expand]');
  const loadEl = host.querySelector('[data-t3d-load]');
  const hintEl = host.querySelector('[data-t3d-hint]');
  const modal = document.getElementById('t3d-modal');
  const modalStage = document.getElementById('t3d-m-stage');
  const closeBtn = document.getElementById('t3d-close');

  const INIT = cfg.init;
  const PITCH_MIN = cfg.pitchMin, PITCH_MAX = cfg.pitchMax;
  const ZOOM_MIN = cfg.zoomMin, ZOOM_MAX = cfg.zoomMax;
  const ROT_Y = cfg.rotY, ROT_X = cfg.rotX;
  const VEL_MAX = cfg.velMax;
  const FOV = 34;

  let data = null;        // terrain json
  let pins = [];          // [{id,label,name,short,long,view,pos:[x,y,z]}]
  let DEFAULT_DESC = { mini: '', modal: '' };
  let DEFAULT_NAME = '';

  let disposed = false;
  let gl = null;
  let loading = false, loaded = false, loadError = null;
  let visible = false, modalOpen = false;
  let raf = 0, frames = 0;
  let dpr = 1, width = 0, height = 0;
  let dirty = false;
  let contextLost = false;

  const cam = { yaw: INIT.yaw, pitch: INIT.pitch, zoom: INIT.zoom, tx: 0, ty: 0, tz: 0, v: { yaw: 0, pitch: 0 } };
  let dragging = false, dragZone = null;
  let lastX = 0, lastY = 0, lastT = 0, moved = 0;
  let pinchD0 = 0, pinchZoom0 = 1;
  const ptrs = new Map();
  let rcTween = null;
  let hsTween = null;
  let selectedId = 0;
  let hsRefs = { mini: null, modal: null };
  const _hv = new THREE.Vector3();

  /* ---------- 3D 핀·칩·설명 바 ---------- */
  function buildHs(root) {
    if (!root) return null;
    const layer = root.querySelector('[data-t3d-hslayer]');
    const chips = root.querySelector('[data-t3d-chips]');
    const descBox = root.querySelector('[data-t3d-desc]');
    if (!layer || !chips || !descBox) return null;
    layer.innerHTML = ''; chips.innerHTML = '';
    pins.forEach(function (h) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ar-hs-pin'; b.setAttribute('data-t3d-hs', String(h.id));
      b.setAttribute('aria-label', h.id + '번 지점 — ' + h.name);
      b.textContent = String(h.id);
      layer.appendChild(b);
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'ar-chip'; c.setAttribute('data-t3d-hs', String(h.id));
      c.setAttribute('role', 'tab'); c.setAttribute('aria-selected', 'false');
      c.innerHTML = '<b>' + h.id + '</b> ' + h.label;
      chips.appendChild(c);
    });
    return {
      layer: layer,
      pins: Array.prototype.slice.call(layer.querySelectorAll('.ar-hs-pin')),
      chipsBox: chips, descBox: descBox,
      descTxt: descBox.querySelector('[data-t3d-desctxt]'),
      descName: descBox.querySelector('[data-t3d-hsname]'),
      tok: 0
    };
  }

  function setHsDesc(ref, text, name, instant) {
    if (!ref || !ref.descTxt) return;
    const tx = ref.descTxt, nm = ref.descName;
    const wantName = nm ? (name || '') : null;
    if (tx.textContent === text && (!nm || nm.textContent === wantName)) {
      tx.classList.add('on'); if (nm) nm.classList.add('on');
      return;
    }
    if (instant) {
      tx.textContent = text; tx.classList.add('on');
      if (nm) { nm.textContent = wantName; nm.classList.add('on'); }
      return;
    }
    tx.classList.remove('on'); if (nm) nm.classList.remove('on');
    ref.tok = (ref.tok || 0) + 1;
    const tok = ref.tok;
    setTimeout(function () {
      if (ref.tok !== tok) return;
      tx.textContent = text; tx.classList.add('on');
      if (nm) { nm.textContent = wantName; nm.classList.add('on'); }
    }, 140);
  }

  function findPin(id) { for (let i = 0; i < pins.length; i++) if (pins[i].id === id) return pins[i]; return null; }

  function applySelection(instant) {
    const h = selectedId ? findPin(selectedId) : null;
    [host, modal].forEach(function (root) {
      if (!root) return;
      root.querySelectorAll('[data-t3d-hs]').forEach(function (el) {
        const on = !!h && Number(el.getAttribute('data-t3d-hs')) === selectedId;
        el.classList.toggle('on', on);
        if (el.classList.contains('ar-chip')) el.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });
    setHsDesc(hsRefs.mini, h ? h.short : DEFAULT_DESC.mini, null, instant);
    setHsDesc(hsRefs.modal, h ? h.long : DEFAULT_DESC.modal, h ? h.name : DEFAULT_NAME, instant);
  }

  function selectHotspot(id) {
    const h = findPin(id);
    if (!h || !loaded) return;
    selectedId = id;
    applySelection(false);
    if (!gl) return;
    cam.v.yaw = 0; cam.v.pitch = 0; rcTween = null;
    const t0 = [cam.tx, cam.ty, cam.tz];
    const v = h.view || {};
    const tg = v.target || h.pos;
    hsTween = {
      start: performance.now(), dur: 620,
      y0: cam.yaw, p0: cam.pitch, z0: cam.zoom, t0: t0,
      y1: cam.yaw + Math.atan2(Math.sin(v.yaw - cam.yaw), Math.cos(v.yaw - cam.yaw)),
      p1: clamp(v.pitch == null ? cam.pitch : v.pitch, PITCH_MIN, PITCH_MAX),
      z1: clamp(v.zoom == null ? cam.zoom : v.zoom, ZOOM_MIN, ZOOM_MAX),
      t1: [tg[0], tg[1], tg[2]]
    };
    ensureLoop();
    requestRender();
  }

  function updateHotspots() {
    if (!gl || !loaded) return;
    const ref = modalOpen ? hsRefs.modal : hsRefs.mini;
    if (!ref) return;
    for (let i = 0; i < pins.length; i++) {
      const h = pins[i], el = ref.pins[i];
      if (!el) continue;
      _hv.set(h.pos[0], h.pos[1], h.pos[2]).project(gl.camera);
      const sx = (_hv.x * 0.5 + 0.5) * width;
      const sy = (-_hv.y * 0.5 + 0.5) * height;
      el.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0)';
      const onScreen = _hv.z < 1 && sx > -40 && sx < width + 40 && sy > -40 && sy < height + 40;
      el.style.visibility = onScreen ? '' : 'hidden';
      h._sx = sx; h._sy = sy;
    }
  }

  function onHsClick(e) {
    if (!e.target || !e.target.closest) return;
    const el = e.target.closest('[data-t3d-hs]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const id = Number(el.getAttribute('data-t3d-hs'));
    if (id) selectHotspot(id);
  }

  /* ---------- 데이터·지형 ---------- */
  function elevAt(u, v) {
    const m = data.mesh, cols = m.cols, rows = m.rows;
    const c = clamp(u * (cols - 1), 0, cols - 1), r = clamp(v * (rows - 1), 0, rows - 1);
    const c0 = Math.floor(c), r0 = Math.floor(r);
    const c1 = Math.min(cols - 1, c0 + 1), r1 = Math.min(rows - 1, r0 + 1);
    const fc = c - c0, fr = r - r0;
    const H = data._h;
    const a = H[r0 * cols + c0], b = H[r0 * cols + c1], d = H[r1 * cols + c0], e = H[r1 * cols + c1];
    const q = a * (1 - fc) * (1 - fr) + b * fc * (1 - fr) + d * (1 - fc) * fr + e * fc * fr;
    return m.hMin + q * m.hStep;
  }

  function buildTerrain() {
    const m = data.mesh, cols = m.cols, rows = m.rows;
    const W = m.width, D = m.depth;
    const k = W / m.spanW;                 // units per metre (horizontal)
    const exag = m.exag || 2.5;
    const H = data._h;
    let maxQ = 0;
    for (let i = 0; i < H.length; i++) if (H[i] > maxQ) maxQ = H[i];
    const yTop = (maxQ * m.hStep) * exag * k;
    const yMid = yTop * 0.5;
    data._yTop = yTop;
    const yOfElev = function (e) { return (e - m.hMin) * exag * k - yMid; };

    const pos = new Float32Array(cols * rows * 3);
    const uv = new Float32Array(cols * rows * 2);
    for (let r = 0; r < rows; r++) {
      const vv = r / (rows - 1);
      for (let c = 0; c < cols; c++) {
        const uu = c / (cols - 1);
        const i = r * cols + c;
        pos[i * 3] = (uu - 0.5) * W;
        pos[i * 3 + 1] = yOfElev(m.hMin + H[i] * m.hStep);
        pos[i * 3 + 2] = (vv - 0.5) * D;
        uv[i * 2] = uu;
        uv[i * 2 + 1] = 1 - vv;           // 이미지 위 = 북쪽(v=1)
      }
    }
    const idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
    let p = 0;
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
        idx[p++] = a; idx[p++] = d; idx[p++] = b;   // +Y 법선(위쪽)
        idx[p++] = b; idx[p++] = d; idx[p++] = e;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1.0, metalness: 0.0, side: THREE.FrontSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;

    // 핀 월드 좌표 (지형 표면 위)
    pins.forEach(function (h) {
      const y = yOfElev(elevAt(h.u, h.v)) + 0.035;
      h.pos = [(h.u - 0.5) * W, y, (h.v - 0.5) * D];
    });

    gl.root = mesh;
    gl.size = new THREE.Vector3(W, Math.max(0.05, yTop), D);
    gl.tris = idx.length / 3;
    gl.verts = cols * rows;
    gl.scene.add(mesh);

    const texUrl = new URL('./terrain/' + data.texture, import.meta.url).href +
      (opts.version ? ('?v=' + encodeURIComponent(opts.version)) : '');
    const loader = new THREE.TextureLoader();
    loader.load(texUrl, function (tex) {
      if (disposed) { try { tex.dispose(); } catch (e) {} return; }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, gl.renderer.capabilities.getMaxAnisotropy());
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      mat.map = tex;
      mat.needsUpdate = true;
      onTerrainReady();
    }, undefined, function () {
      loadError = 'texture'; loading = false;
      if (loadEl) loadEl.textContent = '지형 이미지를 불러오지 못했어요';
      host.classList.add('ar-fallback');
    });
  }

  function onTerrainReady() {
    if (disposed) return;
    loaded = true; loading = false;
    if (loadEl) loadEl.hidden = true;
    host.classList.add('ar-loaded');
    if (modal) modal.classList.add('ar-loaded');
    hsRefs.mini = buildHs(host);
    hsRefs.modal = buildHs(modal);
    applySelection(true);
    resize();
    requestRender();
  }

  function onDataLoaded(json) {
    if (disposed) return;
    data = json;
    data._h = b64ToU16(json.heights);
    pins = (json.pins || []).map(function (p) { return Object.assign({}, p); });
    DEFAULT_DESC = json.defaultDesc || { mini: '', modal: '' };
    DEFAULT_NAME = json.title || '';
    if (modal) {
      modal.setAttribute('aria-label', json.aria + ' — 크게 보기');
      const tEl = modal.querySelector('[data-t3d-title]');
      const dEl = modal.querySelector('[data-t3d-dim]');
      const fEl = modal.querySelector('[data-t3d-foot]');
      const cEl = modal.querySelector('[data-t3d-chips]');
      if (tEl) tEl.textContent = json.title;
      if (dEl) dEl.textContent = json.dim;
      if (fEl) fEl.textContent = json.credit;
      if (cEl && json.chipsLabel) cEl.setAttribute('aria-label', json.chipsLabel);
    }
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      canvas.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); contextLost = true; }, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 400);
      scene.add(camera);

      const hemi = new THREE.HemisphereLight(0xfff6e8, 0x2b241c, 0.95);
      const amb = new THREE.AmbientLight(0xffffff, 0.58);
      const sun = new THREE.DirectionalLight(0xfff2dc, 2.2);
      sun.position.set(-4, 5, 2.5);
      scene.add(hemi, amb, sun);

      gl = {
        renderer: renderer, scene: scene, camera: camera,
        root: null, size: new THREE.Vector3(4, 0.1, 3.4), tris: 0, verts: 0,
        _tgt: new THREE.Vector3(0, 0, 0),
        _pos: new THREE.Vector3()
      };
      buildTerrain();
      resize();
    } catch (e) {
      loadError = String(e && e.message || e);
      loading = false;
      if (loadEl) loadEl.textContent = '이 브라우저에서는 3D를 표시할 수 없어요';
      host.classList.add('ar-fallback');
    }
  }

  function ensureLoaded() {
    if (disposed || loading || loaded || loadError || data) return;
    loading = true;
    const url = new URL(cfg.dataUrl, import.meta.url).href +
      (opts.version ? ('?v=' + encodeURIComponent(opts.version)) : '');
    fetch(url).then(function (res) {
      if (!res.ok) throw new Error('http ' + res.status);
      return res.json();
    }).then(function (json) {
      onDataLoaded(json);
    }).catch(function () {
      loadError = 'data'; loading = false;
      if (loadEl) loadEl.textContent = '3D 지형을 불러오지 못했어요';
      host.classList.add('ar-fallback');
    });
  }

  /* ---------- 크기·카메라 ---------- */
  function container() {
    return (modalOpen && modalStage) ? modalStage : miniStage;
  }
  function fitDistance(aspect) {
    const size = gl && gl.size ? gl.size : { x: 4, y: 0.1, z: 3.4 };
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    const tanH = tanV * Math.max(0.2, aspect);
    const dW = (size.x * 0.5 * 1.06) / tanH;
    const dH = ((size.z * 0.5 * Math.sin(INIT.pitch) + size.y * 0.5) * 1.10) / tanV;
    return Math.max(dW, dH) + 0.35;
  }
  function resize() {
    if (!gl || disposed) return;
    const c = container();
    if (!c) return;
    const w = Math.round(c.clientWidth || 0), h = Math.round(c.clientHeight || 0);
    if (!w || !h) return;
    dpr = Math.min(window.devicePixelRatio || 1, modalOpen ? 2 : 1.5);
    width = w; height = h;
    gl.renderer.setPixelRatio(dpr);
    gl.renderer.setSize(w, h, false);
    gl.camera.aspect = w / h;
    gl.camera.updateProjectionMatrix();
    dirty = true;
    ensureLoop();
  }
  function applyCamera() {
    if (!gl) return;
    const fit = fitDistance(gl.camera.aspect);
    const d = fit / clamp(cam.zoom, ZOOM_MIN, ZOOM_MAX);
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    const tgt = gl._tgt.set(cam.tx, cam.ty, cam.tz);
    gl._pos.set(tgt.x + d * cp * sy, tgt.y + d * sp, tgt.z + d * cp * cy);
    gl.camera.position.copy(gl._pos);
    gl.camera.lookAt(tgt);
  }
  function renderNow() {
    if (!gl || disposed || contextLost) return;
    const w = Math.round(container().clientWidth || 0), h = Math.round(container().clientHeight || 0);
    if (w && h && (w !== width || h !== height)) resize();
    applyCamera();
    gl.renderer.render(gl.scene, gl.camera);
    updateHotspots();
    frames++;
  }
  function requestRender() { dirty = true; ensureLoop(); }
  function ensureLoop() {
    if (raf || disposed) return;
    if (!gl) return;
    if (!(visible || modalOpen)) return;
    if (document.hidden) return;
    raf = requestAnimationFrame(tick);
  }
  let lastTick = 0;
  function tick(now) {
    raf = 0;
    if (disposed || !gl) return;
    const dt = lastTick ? Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000)) : 0.016;
    lastTick = now;
    if (!dragging && hsTween) {
      const ht = clamp((now - hsTween.start) / hsTween.dur, 0, 1);
      const e = ht < 0.5 ? 4 * ht * ht * ht : 1 - Math.pow(-2 * ht + 2, 3) / 2;
      cam.yaw = hsTween.y0 + (hsTween.y1 - hsTween.y0) * e;
      cam.pitch = hsTween.p0 + (hsTween.p1 - hsTween.p0) * e;
      cam.zoom = hsTween.z0 + (hsTween.z1 - hsTween.z0) * e;
      cam.tx = hsTween.t0[0] + (hsTween.t1[0] - hsTween.t0[0]) * e;
      cam.ty = hsTween.t0[1] + (hsTween.t1[1] - hsTween.t0[1]) * e;
      cam.tz = hsTween.t0[2] + (hsTween.t1[2] - hsTween.t0[2]) * e;
      dirty = true;
      if (ht >= 1) hsTween = null;
    } else if (!dragging && !rcTween) {
      if (cam.v.yaw || cam.v.pitch) {
        cam.yaw += cam.v.yaw * dt;
        cam.pitch = clamp(cam.pitch + cam.v.pitch * dt, PITCH_MIN, PITCH_MAX);
        const k = Math.exp(-dt / 0.42);
        cam.v.yaw *= k; cam.v.pitch *= k;
        if (Math.abs(cam.v.yaw) < 0.012) cam.v.yaw = 0;
        if (Math.abs(cam.v.pitch) < 0.012) cam.v.pitch = 0;
        dirty = true;
      }
    } else if (rcTween) {
      rcTween.t = Math.min(1, rcTween.t + dt / 0.32);
      const e = 1 - Math.pow(1 - rcTween.t, 3);
      cam.yaw = rcTween.y0 + (rcTween.y1 - rcTween.y0) * e;
      cam.pitch = rcTween.p0 + (rcTween.p1 - rcTween.p0) * e;
      cam.zoom = rcTween.z0 + (rcTween.z1 - rcTween.z0) * e;
      cam.tx = rcTween.t0[0] + (rcTween.t1[0] - rcTween.t0[0]) * e;
      cam.ty = rcTween.t0[1] + (rcTween.t1[1] - rcTween.t0[1]) * e;
      cam.tz = rcTween.t0[2] + (rcTween.t1[2] - rcTween.t0[2]) * e;
      dirty = true;
      if (rcTween.t >= 1) rcTween = null;
    }
    if (dirty) { dirty = false; renderNow(); }
    if (!dragging && (cam.v.yaw || cam.v.pitch || rcTween || hsTween)) ensureLoop();
  }

  /* ---------- 모달 ---------- */
  function setPanelLock(lock) {
    if (lock) document.addEventListener('keydown', onModalKey, true);
    else document.removeEventListener('keydown', onModalKey, true);
  }
  function onModalKey(e) {
    if (!modalOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeModal(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); cam.yaw -= 0.22; cam.v.yaw = 0; requestRender(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); cam.yaw += 0.22; cam.v.yaw = 0; requestRender(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); cam.pitch = clamp(cam.pitch + 0.10, PITCH_MIN, PITCH_MAX); requestRender(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); cam.pitch = clamp(cam.pitch - 0.10, PITCH_MIN, PITCH_MAX); requestRender(); return; }
    if (e.key === '+' || e.key === '=') { e.preventDefault(); e.stopPropagation(); cam.zoom = clamp(cam.zoom * 1.12, ZOOM_MIN, ZOOM_MAX); requestRender(); return; }
    if (e.key === '-') { e.preventDefault(); e.stopPropagation(); cam.zoom = clamp(cam.zoom / 1.12, ZOOM_MIN, ZOOM_MAX); requestRender(); return; }
    e.stopPropagation();
  }
  function openModal() {
    if (!modal || !modalStage || disposed) return;
    if (modalOpen) return;
    const otherAr = document.getElementById('ar3d-modal');
    if (otherAr && !otherAr.hidden) { const b = document.getElementById('ar3d-close'); if (b) b.click(); }
    const otherCr = document.getElementById('cr3d-modal');
    if (otherCr && !otherCr.hidden) { const b2 = document.getElementById('cr3d-close'); if (b2) b2.click(); }
    modalOpen = true;
    cam.v.yaw = 0; cam.v.pitch = 0;
    modal.hidden = false;
    modal.classList.remove('open');
    void modal.offsetWidth;
    modal.classList.add('open');
    modalStage.insertBefore(canvas, modalStage.firstChild);
    bindGestures();
    setPanelLock(true);
    resize();
    try {
      const pn = modal.querySelector('.ar3d-m-panel');
      if (pn) modal.style.setProperty('--ar3d-panel-h', Math.round(pn.offsetHeight) + 'px');
    } catch (err) {}
    requestRender();
  }
  function closeModal(silent) {
    if (!modal || modal.hidden) return;
    modalOpen = false;
    modal.hidden = true;
    modal.classList.remove('open');
    unbindGestures();
    ptrs.clear(); dragging = false;
    if (miniStage) miniStage.insertBefore(canvas, miniStage.firstChild);
    setPanelLock(false);
    resize();
    if (!silent) requestRender(); else ensureLoop();
  }

  /* ---------- 포인터 제스처 ---------- */
  let gesturesBound = false;
  function bindGestures() {
    if (!modalStage || gesturesBound) return;
    gesturesBound = true;
    modalStage.addEventListener('pointerdown', onModalDown);
    modalStage.addEventListener('pointermove', onModalMove);
    modalStage.addEventListener('pointerup', onModalUp);
    modalStage.addEventListener('pointercancel', onModalUp);
    modalStage.addEventListener('wheel', onWheel, { passive: false });
  }
  function unbindGestures() {
    if (!modalStage || !gesturesBound) return;
    gesturesBound = false;
    modalStage.removeEventListener('pointerdown', onModalDown);
    modalStage.removeEventListener('pointermove', onModalMove);
    modalStage.removeEventListener('pointerup', onModalUp);
    modalStage.removeEventListener('pointercancel', onModalUp);
    modalStage.removeEventListener('wheel', onWheel);
  }
  function onModalDown(e) {
    if (e.target && e.target.closest && e.target.closest('#t3d-close')) return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-hs]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!loaded) return;
    t3Down(e, 'modal');
  }
  function onModalMove(e) { t3Move(e, 'modal'); }
  function onModalUp(e) { t3Up(e, 'modal'); }
  function onWheel(e) {
    if (!modalOpen) return;
    e.preventDefault();
    cam.zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.0012), ZOOM_MIN, ZOOM_MAX);
    cam.v.yaw = 0; cam.v.pitch = 0;
    requestRender();
  }
  function onMiniDown(e) {
    if (e.target && e.target.closest && e.target.closest('[data-t3d-expand]')) return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-hs]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType !== 'mouse' && ptrs.size >= 1) return;
    if (!loaded) return;
    t3Down(e, 'mini');
  }
  function onMiniMove(e) { t3Move(e, 'mini'); }
  function onMiniUp(e) { t3Up(e, 'mini'); }

  function t3Down(e, zone) {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = zone === 'modal' ? modalStage : miniStage;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    cam.v.yaw = 0; cam.v.pitch = 0; rcTween = null; hsTween = null;
    if (ptrs.size === 1) {
      dragging = true; dragZone = zone; moved = 0;
      lastX = e.clientX; lastY = e.clientY; lastT = nowTs(e);
    } else if (ptrs.size === 2 && zone === 'modal') {
      dragging = false;
      const a = Array.from(ptrs.values());
      pinchD0 = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      pinchZoom0 = cam.zoom;
    }
  }
  function t3Move(e, zone) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && zone === 'modal') {
      const a = Array.from(ptrs.values());
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      cam.zoom = clamp(pinchZoom0 * (d / pinchD0), ZOOM_MIN, ZOOM_MAX);
      cam.v.yaw = 0; cam.v.pitch = 0;
      requestRender();
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    const t = nowTs(e);
    const dt = Math.max(8, t - lastT) / 1000;
    const dyaw = -dx * ROT_Y;
    const dpitch = dy * ROT_X;
    cam.yaw += dyaw;
    cam.pitch = clamp(cam.pitch + dpitch, PITCH_MIN, PITCH_MAX);
    cam.v.yaw = clamp(dyaw / dt, -VEL_MAX, VEL_MAX);
    cam.v.pitch = clamp(dpitch / dt, -VEL_MAX, VEL_MAX);
    moved += Math.abs(dx) + Math.abs(dy);
    lastX = e.clientX; lastY = e.clientY; lastT = t;
    if (zone === 'mini' && hintEl && moved > 8) hintEl.classList.add('ar-hint-off');
    requestRender();
  }
  function t3Up(e, zone) {
    if (ptrs.has(e.pointerId)) ptrs.delete(e.pointerId);
    if (ptrs.size === 1 && dragging) {
      const rest = Array.from(ptrs.values())[0];
      lastX = rest.x; lastY = rest.y; lastT = nowTs(e);
      return;
    }
    if (ptrs.size === 0) {
      dragging = false; dragZone = null;
      if (cam.v.yaw || cam.v.pitch) ensureLoop();
    }
  }
  function resetView() {
    cam.v.yaw = 0; cam.v.pitch = 0; hsTween = null;
    selectedId = 0;
    applySelection(false);
    rcTween = {
      t: 0, y0: cam.yaw, p0: cam.pitch, z0: cam.zoom,
      t0: [cam.tx, cam.ty, cam.tz],
      y1: INIT.yaw, p1: INIT.pitch, z1: INIT.zoom, t1: [0, 0, 0]
    };
    rcTween.y1 = cam.yaw + Math.atan2(Math.sin(INIT.yaw - cam.yaw), Math.cos(INIT.yaw - cam.yaw));
    ensureLoop();
  }

  /* ---------- 바인딩·관찰 ---------- */
  function onExpandClick(e) { e.preventDefault(); e.stopPropagation(); openModal(); }
  function onCloseClick(e) { e.preventDefault(); e.stopPropagation(); closeModal(); }
  function onMiniDbl(e) { if (e.target && e.target.closest && e.target.closest('[data-t3d-hs]')) return; e.preventDefault(); resetView(); }
  function onModalDbl(e) {
    if (e.target && e.target.closest && e.target.closest('#t3d-close')) return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-hs]')) return;
    e.preventDefault(); resetView();
  }
  let ro = null, io = null;
  function onResize() { resize(); }
  function onDocVisibility() { if (!document.hidden) requestRender(); }

  if (expandBtn) expandBtn.addEventListener('click', onExpandClick);
  if (closeBtn) closeBtn.addEventListener('click', onCloseClick);
  host.addEventListener('click', onHsClick);
  if (modal) modal.addEventListener('click', onHsClick);
  if (miniStage) {
    miniStage.addEventListener('pointerdown', onMiniDown);
    miniStage.addEventListener('pointermove', onMiniMove);
    miniStage.addEventListener('pointerup', onMiniUp);
    miniStage.addEventListener('pointercancel', onMiniUp);
    miniStage.addEventListener('dblclick', onMiniDbl);
  }
  if (modalStage) modalStage.addEventListener('dblclick', onModalDbl);
  document.addEventListener('visibilitychange', onDocVisibility);
  window.addEventListener('resize', onResize);

  if (typeof ResizeObserver !== 'undefined' && miniStage) {
    ro = new ResizeObserver(function () { onResize(); });
    ro.observe(miniStage);
  }
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        visible = en.isIntersecting;
        if (visible) { ensureLoaded(); requestRender(); }
      });
    }, { threshold: 0.05 });
    io.observe(host);
  } else {
    visible = true;
    ensureLoaded();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (raf) { try { cancelAnimationFrame(raf); } catch (e) {} raf = 0; }
    try { setPanelLock(false); } catch (e) {}
    if (modal && !modal.hidden) { modal.hidden = true; modal.classList.remove('open'); }
    modalOpen = false;
    if (expandBtn) expandBtn.removeEventListener('click', onExpandClick);
    if (closeBtn) closeBtn.removeEventListener('click', onCloseClick);
    host.removeEventListener('click', onHsClick);
    if (modal) { modal.removeEventListener('click', onHsClick); modal.classList.remove('ar-loaded'); }
    if (miniStage) {
      miniStage.removeEventListener('pointerdown', onMiniDown);
      miniStage.removeEventListener('pointermove', onMiniMove);
      miniStage.removeEventListener('pointerup', onMiniUp);
      miniStage.removeEventListener('pointercancel', onMiniUp);
      miniStage.removeEventListener('dblclick', onMiniDbl);
    }
    if (modalStage) modalStage.removeEventListener('dblclick', onModalDbl);
    document.removeEventListener('visibilitychange', onDocVisibility);
    window.removeEventListener('resize', onResize);
    unbindGestures();
    if (ro) { try { ro.disconnect(); } catch (e) {} }
    if (io) { try { io.disconnect(); } catch (e) {} }
    if (gl) {
      try {
        gl.scene.traverse(function (o) {
          if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
          if (o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach(function (m) {
              try { if (m.map) m.map.dispose(); } catch (e) {}
              try { m.dispose(); } catch (e) {}
            });
          }
        });
        gl.renderer.dispose();
        gl.renderer.forceContextLoss();
      } catch (e) {}
      gl = null;
    }
  }

  return {
    host: host,
    dispose: dispose,
    openModal: openModal,
    closeModal: function () { closeModal(false); },
    resetView: resetView,
    getState: function () {
      return {
        terrain: cfg.id,
        mounted: !disposed, loaded: loaded, loading: loading, error: loadError,
        mode: modalOpen ? 'modal' : 'mini', modalOpen: modalOpen, dragging: dragging,
        yaw: Math.round(cam.yaw * 1000) / 1000, pitch: Math.round(cam.pitch * 1000) / 1000,
        zoom: Math.round(cam.zoom * 1000) / 1000,
        target: [Math.round(cam.tx * 1000) / 1000, Math.round(cam.ty * 1000) / 1000, Math.round(cam.tz * 1000) / 1000],
        frames: frames, dpr: dpr, width: width, height: height, hasGL: !!gl,
        contextLost: contextLost, visible: visible,
        tris: gl ? gl.tris : 0, verts: gl ? gl.verts : 0,
        selected: selectedId,
        descMini: hsRefs.mini && hsRefs.mini.descTxt ? hsRefs.mini.descTxt.textContent : '',
        descModal: hsRefs.modal && hsRefs.modal.descTxt ? hsRefs.modal.descTxt.textContent : '',
        hotspotName: hsRefs.modal && hsRefs.modal.descName ? hsRefs.modal.descName.textContent : '',
        hotspots: pins.map(function (h) {
          return { id: h.id, x: Math.round((h._sx || 0) * 10) / 10, y: Math.round((h._sy || 0) * 10) / 10, on: selectedId === h.id };
        })
      };
    },
    selectHotspot: selectHotspot,
    settle: function () {
      if (!gl) return;
      cam.v.yaw = 0; cam.v.pitch = 0; rcTween = null;
      if (hsTween) {
        cam.yaw = hsTween.y1; cam.pitch = hsTween.p1; cam.zoom = hsTween.z1;
        cam.tx = hsTween.t1[0]; cam.ty = hsTween.t1[1]; cam.tz = hsTween.t1[2];
        hsTween = null;
      }
      renderNow();
    }
  };
}

let active = null;

export function mount(host, opts) {
  if (active) unmountCard();
  const id = (host && host.getAttribute && host.getAttribute('data-terrain-id')) || 'beersheba';
  const cfg = TERRAINS[id] || TERRAINS.beersheba;
  active = createApp(host, opts, cfg);
}

export function unmountCard() {
  if (!active) return;
  try { active.dispose(); } catch (e) {}
  active = null;
}

export function closeModal() { if (active) active.closeModal(); }
export function openModal() { if (active) active.openModal(); }
export function resetView() { if (active) active.resetView(); }
export function selectHotspot(id) { if (active) active.selectHotspot(id); }
export function getState() { return active ? active.getState() : { mounted: false }; }
export function settle() { if (active) active.settle(); }
export { TERRAINS };

if (typeof window !== 'undefined') {
  window.BDTerrain3D = {
    mount: mount, unmountCard: unmountCard, closeModal: closeModal, openModal: openModal,
    resetView: resetView, selectHotspot: selectHotspot, getState: getState, settle: settle,
    TERRAINS: TERRAINS
  };
}
