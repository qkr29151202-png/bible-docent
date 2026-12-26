/* ============================================================
   성경 도슨트 — 고레스 원통 인터랙티브 3D (r10 '고레스 칙령' 섹션 전용)
   · Three.js r170 + GLTFLoader + DRACOLoader 전부 로컬 번들(외부 CDN 0)
   · 모델: assets/models/cyrus_cylinder.glb (British Museum BM 90920 스캔, CC BY 4.0 artfletch)
   · index.html 이 r10 s_edict 카드가 렌더될 때만 동적 import → mount(host)
   ============================================================ */
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { DRACOLoader } from './vendor/DRACOLoader.js';

const FOV = 32;
const INIT = { yaw: 0.22, pitch: 0.16, zoom: 1 };
const PITCH_MIN = -0.55, PITCH_MAX = 1.05;
const ZOOM_MIN = 0.75, ZOOM_MAX = 2.8;
const ROT_Y = 0.0085, ROT_X = 0.006;
const VEL_MAX = 7;
const CREDIT = 'British Museum BM 90920 · 3D Scan: artfletch (CC BY 4.0)';

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function nowTs(e) {
  const t = (e && typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now();
  return t;
}

function createApp(host, opts) {
  opts = opts || {};
  const miniStage = host.querySelector('[data-ar-stage]');
  const canvas = host.querySelector('[data-ar-canvas]');
  const expandBtn = host.querySelector('[data-ar-expand]');
  const loadEl = host.querySelector('[data-ar-load]');
  const hintEl = host.querySelector('[data-ar-hint]');
  const modal = document.getElementById('ar3d-modal');
  const modalStage = document.getElementById('ar3d-m-stage');
  const closeBtn = document.getElementById('ar3d-close');

  let disposed = false;
  let gl = null;          // { renderer, scene, camera, root, ... }
  let loading = false, loaded = false, loadError = null;
  let visible = false, modalOpen = false;
  let raf = 0, frames = 0;
  let dpr = 1, width = 0, height = 0;
  let dirty = false;
  let contextLost = false;

  const cam = { yaw: INIT.yaw, pitch: INIT.pitch, zoom: INIT.zoom, v: { yaw: 0, pitch: 0 } };
  let dragging = false, dragZone = null;
  let lastX = 0, lastY = 0, lastT = 0, moved = 0;
  let pinchD0 = 0, pinchZoom0 = 1;
  const ptrs = new Map();
  let rcTween = null;     // 더블탭 리셋 애니메이션

  /* ---------- 텍스처·모델 ---------- */
  function onModelLoaded(gltf) {
    if (disposed) return;
    const root = gltf.scene;
    let tris = 0, verts = 0;
    root.updateMatrixWorld(true);
    root.traverse(function (o) {
      if (!o.isMesh) return;
      const g = o.geometry;
      if (g.attributes.position) verts += g.attributes.position.count;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map(function (m) {
        if (m.map) {
          m.map.anisotropy = Math.min(8, gl.renderer.capabilities.getMaxAnisotropy());
          m.map.needsUpdate = true;
        }
        // 원본은 KHR_materials_unlit(사진 텍스처) → 점토 질감이 조명을 받도록 표준 PBR 재질로 승격
        return new THREE.MeshStandardMaterial({
          name: m.name || 'cyrus',
          map: m.map || null,
          color: 0xffffff,
          roughness: 0.86,
          metalness: 0.0,
          side: THREE.DoubleSide
        });
      });
      o.material = out.length === 1 ? out[0] : out;
      try { mats.forEach(function (m) { try { m.dispose(); } catch (e) {} }); } catch (e) {}
    });
    const box = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3(); box.getCenter(center);
    const size = new THREE.Vector3(); box.getSize(size);
    root.position.sub(center);
    root.updateMatrixWorld(true);

    gl.root = root;
    gl.size = size;
    gl.center = new THREE.Vector3(0, 0, 0);
    gl.tris = Math.round(tris);
    gl.verts = verts;
    gl.scene.add(root);
    loaded = true; loading = false;
    if (loadEl) loadEl.hidden = true;
    host.classList.add('ar-loaded');
    resize();
    requestRender();
  }

  function ensureLoaded() {
    if (disposed || loading || loaded || loadError) return;
    loading = true;
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      canvas.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); contextLost = true; }, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
      scene.add(camera);

      // 조명: 따뜻한 키 라이트 + 은은한 림 라이트 + 헤미스피어(카메라 기준으로 render 때마다 배치)
      const hemi = new THREE.HemisphereLight(0xfff0d8, 0x1a120a, 0.62);
      const amb = new THREE.AmbientLight(0xffffff, 0.16);
      const key = new THREE.DirectionalLight(0xffe9c4, 2.35);
      const rim = new THREE.DirectionalLight(0xffc98a, 1.25);
      scene.add(hemi, amb, key, rim);

      // 배경: 매트 블랙에 아주 옅은 따뜻한 스포트(캔버스 뒤 CSS 그라디언트가 메인, 씬 배경은 투명)
      gl = {
        renderer: renderer, scene: scene, camera: camera,
        hemi: hemi, amb: amb, key: key, rim: rim,
        root: null, size: new THREE.Vector3(4.2, 2.0, 1.9), tris: 0, verts: 0,
        _fwd: new THREE.Vector3(), _right: new THREE.Vector3(), _upv: new THREE.Vector3(),
        _up: new THREE.Vector3(0, 1, 0), _pos: new THREE.Vector3()
      };

      const draco = new DRACOLoader();
      draco.setDecoderPath(new URL('./vendor/draco/', import.meta.url).href);
      draco.setDecoderConfig({ type: 'wasm' });
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      const modelUrl = new URL('./models/cyrus_cylinder.glb', import.meta.url).href +
        (opts.version ? ('?v=' + encodeURIComponent(opts.version)) : '');
      loader.load(modelUrl, function (gltf) {
        try { draco.dispose(); } catch (e) {}
        onModelLoaded(gltf);
      }, undefined, function () {
        loadError = 'load'; loading = false;
        if (loadEl) loadEl.textContent = '3D를 불러오지 못했어요';
        host.classList.add('ar-fallback');
      });

      resize();
    } catch (e) {
      loadError = String(e && e.message || e);
      if (loadEl) loadEl.textContent = '이 브라우저에서는 3D를 표시할 수 없어요';
      host.classList.add('ar-fallback');
    }
  }

  /* ---------- 크기·카메라 ---------- */
  function container() {
    return (modalOpen && modalStage) ? modalStage : miniStage;
  }
  function fitDistance(aspect) {
    const size = gl && gl.size ? gl.size : new THREE.Vector3(4.2, 2.0, 1.9);
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    const tanH = tanV * Math.max(0.2, aspect);
    const dW = (size.x * 0.5 * 1.02) / tanH;
    const dH = (size.y * 0.5 * 1.04) / tanV;
    return Math.max(dW, dH) + size.z * 0.55;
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
    // yaw=0 → +Z 정면(원통 옆면). 옆면 쐐기문자가 정면에 오도록 초기 yaw를 잡는다.
    gl._pos.set(d * cp * sy, d * sp, d * cp * cy);
    gl.camera.position.copy(gl._pos);
    gl.camera.lookAt(0, 0, 0);
    // 카메라 기준 조명 배치
    const fwd = gl._fwd.set(0, 0, 0).sub(gl._pos).normalize();
    const right = gl._right.crossVectors(fwd, gl._up).normalize();
    const upv = gl._upv.crossVectors(right, fwd).normalize();
    gl.key.position.set(0, 0, 0).addScaledVector(right, -2.4).addScaledVector(upv, 1.9).addScaledVector(fwd, 1.4);
    gl.rim.position.set(0, 0, 0).addScaledVector(right, 2.0).addScaledVector(upv, 0.8).addScaledVector(fwd, -2.6);
  }
  function renderNow() {
    if (!gl || disposed || contextLost) return;
    const w = Math.round(container().clientWidth || 0), h = Math.round(container().clientHeight || 0);
    if (w && h && (w !== width || h !== height)) resize();
    applyCamera();
    gl.renderer.render(gl.scene, gl.camera);
    frames++;
  }
  function requestRender() {
    dirty = true;
    ensureLoop();
  }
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
    if (!dragging && !rcTween) {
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
      dirty = true;
      if (rcTween.t >= 1) rcTween = null;
    }
    if (dirty) { dirty = false; renderNow(); }
    if (!dragging && (cam.v.yaw || cam.v.pitch || rcTween)) ensureLoop();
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
    if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); cam.pitch = clamp(cam.pitch + 0.12, PITCH_MIN, PITCH_MAX); requestRender(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); cam.pitch = clamp(cam.pitch - 0.12, PITCH_MIN, PITCH_MAX); requestRender(); return; }
    if (e.key === '+' || e.key === '=') { e.preventDefault(); e.stopPropagation(); cam.zoom = clamp(cam.zoom * 1.12, ZOOM_MIN, ZOOM_MAX); requestRender(); return; }
    if (e.key === '-') { e.preventDefault(); e.stopPropagation(); cam.zoom = clamp(cam.zoom / 1.12, ZOOM_MIN, ZOOM_MAX); requestRender(); return; }
    e.stopPropagation();
  }
  function openModal() {
    if (!modal || !modalStage || disposed) return;
    if (modalOpen) return;
    if (document.getElementById('cr3d-modal') && !document.getElementById('cr3d-modal').hidden) {
      const ev = new CustomEvent('bd-other-3d-open', { detail: 'ar3d' });
      document.dispatchEvent(ev);
    }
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
  function isModalOpen() { return !!modal && !modal.hidden; }

  /* ---------- 포인터 제스처 (미니: 360° 회전 + 관성 · 모달: 회전 + 핀치/휠 줌) ---------- */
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
    if (e.target && e.target.closest && e.target.closest('#ar3d-close')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    arDown(e, 'modal');
  }
  function onModalMove(e) { arMove(e, 'modal'); }
  function onModalUp(e) { arUp(e, 'modal'); }
  function onWheel(e) {
    if (!modalOpen) return;
    e.preventDefault();
    cam.zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.0012), ZOOM_MIN, ZOOM_MAX);
    cam.v.yaw = 0; cam.v.pitch = 0;
    requestRender();
  }
  function onMiniDown(e) {
    if (e.target && e.target.closest && e.target.closest('[data-ar-expand]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType !== 'mouse' && ptrs.size >= 1) return;   // 미니는 한 손가락 회전만
    if (!loaded) return;
    arDown(e, 'mini');
  }
  function onMiniMove(e) { arMove(e, 'mini'); }
  function onMiniUp(e) { arUp(e, 'mini'); }

  function arDown(e, zone) {
    if (!loaded && zone === 'mini') return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = zone === 'modal' ? modalStage : miniStage;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    cam.v.yaw = 0; cam.v.pitch = 0; rcTween = null;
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
  function arMove(e, zone) {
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
  function arUp(e, zone) {
    if (ptrs.has(e.pointerId)) ptrs.delete(e.pointerId);
    if (ptrs.size === 1 && dragging) {
      const rest = Array.from(ptrs.values())[0];
      lastX = rest.x; lastY = rest.y; lastT = nowTs(e);
      return;
    }
    if (ptrs.size === 0) {
      dragging = false; dragZone = null;
      if (cam.v.yaw || cam.v.pitch) ensureLoop();   // 손을 뗀 뒤 관성 이어가기
    }
  }
  function resetView() {
    cam.v.yaw = 0; cam.v.pitch = 0;
    rcTween = { t: 0, y0: cam.yaw, p0: cam.pitch, z0: cam.zoom, y1: INIT.yaw, p1: INIT.pitch, z1: INIT.zoom };
    // 최단 회전 경로
    const tau = Math.PI * 2;
    rcTween.y1 = cam.yaw + Math.atan2(Math.sin(INIT.yaw - cam.yaw), Math.cos(INIT.yaw - cam.yaw));
    ensureLoop();
  }

  /* ---------- 바인딩·관찰 ---------- */
  function onExpandClick(e) { e.preventDefault(); e.stopPropagation(); openModal(); }
  function onCloseClick(e) { e.preventDefault(); e.stopPropagation(); closeModal(); }
  function onMiniDbl(e) { e.preventDefault(); resetView(); }
  function onModalDbl(e) {
    if (e.target && e.target.closest && e.target.closest('#ar3d-close')) return;
    e.preventDefault(); resetView();
  }
  let ro = null, io = null;
  function onResize() { resize(); }
  function onDocVisibility() { if (!document.hidden) requestRender(); }

  if (expandBtn) expandBtn.addEventListener('click', onExpandClick);
  if (closeBtn) closeBtn.addEventListener('click', onCloseClick);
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
        mounted: !disposed, loaded: loaded, loading: loading, error: loadError,
        mode: modalOpen ? 'modal' : 'mini', modalOpen: modalOpen, dragging: dragging,
        yaw: Math.round(cam.yaw * 1000) / 1000, pitch: Math.round(cam.pitch * 1000) / 1000,
        zoom: Math.round(cam.zoom * 1000) / 1000,
        vyaw: Math.round(cam.v.yaw * 1000) / 1000, vpitch: Math.round(cam.v.pitch * 1000) / 1000,
        frames: frames, dpr: dpr, width: width, height: height, hasGL: !!gl,
        contextLost: contextLost, visible: visible, ptrs: ptrs.size,
        tris: gl ? gl.tris : 0, verts: gl ? gl.verts : 0
      };
    },
    settle: function () {
      if (!gl) return;
      cam.v.yaw = 0; cam.v.pitch = 0; rcTween = null;
      renderNow();
    }
  };
}

/* ============================================================
   전역 진입점 — index.html 이 동적 import 후 호출
   ============================================================ */
let active = null;

export function mount(host, opts) {
  if (active) unmountCard();
  active = createApp(host, opts);
}

export function unmountCard() {
  if (!active) return;
  try { active.dispose(); } catch (e) {}
  active = null;
}

export function closeModal() { if (active) active.closeModal(); }
export function openModal() { if (active) active.openModal(); }
export function resetView() { if (active) active.resetView(); }
export function getState() { return active ? active.getState() : { mounted: false }; }
export function settle() { if (active) active.settle(); }

if (typeof window !== 'undefined') {
  window.BDArtifact3D = {
    mount: mount, unmountCard: unmountCard, closeModal: closeModal, openModal: openModal,
    resetView: resetView, getState: getState, settle: settle, CREDIT: CREDIT
  };
}
