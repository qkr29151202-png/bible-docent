/* ============================================================
   성경 도슨트 — 성지 3D 위성 지형 + 현장 사진 크로스 뷰어 (전 성지 19곳)
   · 카드 DOM 의 data-terrain-id 로 지형을 고른다 → assets/terrain/<id>.json (height grid + pins + photo) + <id>.webp (위성 텍스처)
   · 빌드 타임에 ESRI World Imagery + AWS Terrarium DEM(SRTM)을 Python 으로 구워 넣는다 → 런타임 외부 타일 0
   · Three.js r170 로컬 번들 · 드래그 회전/관성 · 두 손가락 핀치·휠 줌
   · [3D 지형] ↔ [현장 사진] 크로스: 번호 핀/칩을 누르면 ① 카메라가 해당 좌표로 이동한 뒤 ② 자동으로 그 지점의 고화질 현장 사진으로 크로스 페이드,
     [3D 지형] 버튼을 누르면 회전·줌 가능한 3D 지형으로 복귀 (미니 카드·모달 동일)
   · 모달은 전역 #t3d-modal 하나를 열린 인스턴스가 빌려 쓴다(전체 보기에서 지형 카드 여러 개가 동시에 마운트될 수 있음)
   ============================================================ */
import * as THREE from './vendor/three.module.min.js';

const TERRAIN_IDS = ['euphrates', 'beersheba', 'redsea', 'sinai', 'nebo', 'paran', 'zin', 'jordan', 'jericho', 'elah',
  'megiddo', 'temple', 'carmel', 'galilee', 'baptism', 'caesarea', 'appian', 'cappadocia', 'patmos'];
const TERRAINS = {};
TERRAIN_IDS.forEach(function (id) { TERRAINS[id] = { id: id, dataUrl: './terrain/' + id + '.json' }; });

const CAM_DEF = {
  init: { yaw: 0.34, pitch: 0.56, zoom: 1.6 },
  pitchMin: 0.10, pitchMax: 1.30, zoomMin: 0.72, zoomMax: 5.2,
  rotY: 0.0068, rotX: 0.0048, velMax: 6, exposure: 1.0
};
const CROSS_DELAY = 360;      // 핀 탭 → 카메라 이동 후 현장 사진 크로스까지
const PHOTO_SCALE_MIN = 1.0, PHOTO_SCALE_MAX = 4.5;
const PHOTO_DBL_SCALE = 2.0;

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

let instances = [];
let active = null;

function createApp(host, opts, cfg) {
  opts = opts || {};
  let selfApi = null;
  function makeActive() { if (selfApi) active = selfApi; }
  const miniStage = host.querySelector('[data-t3d-stage]');
  const canvas = host.querySelector('[data-t3d-canvas]');
  const expandBtn = host.querySelector('[data-t3d-expand]');
  const loadEl = host.querySelector('[data-t3d-load]');
  const hintEl = host.querySelector('[data-t3d-hint]');
  const miniHintTxt = hintEl ? hintEl.querySelector('.ar-hint-txt') : null;
  const miniCreditEl = host.querySelector('.ar-credit');
  const modal = document.getElementById('t3d-modal');
  const modalStage = document.getElementById('t3d-m-stage');
  const closeBtn = document.getElementById('t3d-close');
  const modalHintEl = modal ? modal.querySelector('.ar3d-m-hint') : null;

  const INIT = cfg.init || CAM_DEF.init;
  const PITCH_MIN = cfg.pitchMin != null ? cfg.pitchMin : CAM_DEF.pitchMin;
  const PITCH_MAX = cfg.pitchMax != null ? cfg.pitchMax : CAM_DEF.pitchMax;
  const ZOOM_MIN = cfg.zoomMin != null ? cfg.zoomMin : CAM_DEF.zoomMin;
  const ZOOM_MAX = cfg.zoomMax != null ? cfg.zoomMax : CAM_DEF.zoomMax;
  const ROT_Y = cfg.rotY != null ? cfg.rotY : CAM_DEF.rotY;
  const ROT_X = cfg.rotX != null ? cfg.rotX : CAM_DEF.rotX;
  const VEL_MAX = cfg.velMax != null ? cfg.velMax : CAM_DEF.velMax;
  const FOV = 34;

  let data = null;        // terrain json
  let pins = [];          // [{id,label,name,short,long,view,photo,pos:[x,y,z],u,v}]
  let DEFAULT_DESC = { mini: '', modal: '' };
  let DEFAULT_NAME = '';
  const DEFAULT_CREDIT = miniCreditEl ? miniCreditEl.textContent : '';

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
  let pinchMid0 = null;             // 모달 두 손가락 이동(패닝)·핀치 중심점
  const ptrs = new Map();
  let rcTween = null;
  let hsTween = null;
  let selectedId = 0;
  let hsRefs = { mini: null, modal: null };
  const _hv = new THREE.Vector3();

  /* ---------- 3D 지형 ↔ 현장 사진 크로스 상태 ---------- */
  let viewMode = '3d';                       // 미니 카드: '3d' | 'photo'
  let modalView = 'split';                   // 모달: 'split'(위 현장 사진 + 아래 3D 동시 뷰) | 'photo'(사진 단독 확대)
  let crossTimer = 0;
  const stripEl = modal ? document.getElementById('t3d-m-photostrip') : null;
  const stripImgs = modal ? Array.prototype.slice.call(modal.querySelectorAll('[data-t3d-pstrip-img]')) : [];
  const stripCreditEl = modal ? modal.querySelector('[data-t3d-pstrip-credit]') : null;
  const backBtn = document.getElementById('t3d-m-back');
  let stripActive = 0, stripPinId = 0;
  const photoRefs = { mini: null, modal: null };      // { el, frame, img, key, isModal }
  const photoView = { mini: { s: 1, tx: 0, ty: 0 }, modal: { s: 1, tx: 0, ty: 0 } };
  let photoCurPin = { mini: 0, modal: 0 };
  const pptr = new Map();                    // 모달 사진 드래그/핀치 포인터
  let pDrag = null, pPinch = null;

  function photoUrl(pin) {
    if (!pin || !pin.photo || !pin.photo.src) return '';
    const u = new URL('./terrain/' + pin.photo.src, import.meta.url).href;
    return opts.version ? (u + '?v=' + encodeURIComponent(opts.version)) : u;
  }

  // 3D 가 지금 보이는가 — 모달은 'split'(위 현장 사진 + 아래 3D)일 때, 미니 카드는 '3d' 일 때
  function is3DActive() { return modalOpen ? (modalView === 'split') : (viewMode === '3d'); }
  function zone3D(zone) { return zone === 'modal' ? (modalOpen && modalView === 'split') : (viewMode === '3d'); }

  /* ---------- 모달 위쪽 현장 사진 스트립 (선택 핀 사진으로 크로스페이드) ---------- */
  function setStripPhoto(pin) {
    if (!stripEl || !stripImgs.length) return;
    if (!pin || !pin.photo) return;
    const url = photoUrl(pin);
    if (!url) return;
    stripPinId = pin.id;
    if (stripCreditEl) stripCreditEl.textContent = pin.photo.credit || '';
    stripEl.setAttribute('aria-label', (pin.name || '현장 사진') + ' — 탭하면 크게 보기');
    const cur = stripImgs[stripActive];
    if (cur && cur.getAttribute('data-src') === url && cur.classList.contains('on')) return;
    const nextIdx = stripActive ^ 1;
    const next = stripImgs[nextIdx];
    if (!next) return;
    const show = function () {
      if (disposed || stripPinId !== pin.id) return;
      next.classList.add('on');
      const prev = stripImgs[stripActive];
      if (prev && prev !== next) prev.classList.remove('on');
      stripActive = nextIdx;
    };
    next.setAttribute('data-src', url);
    next.alt = pin.photo.caption || pin.name || '';
    next.classList.remove('on');
    next.src = url;
    if (next.complete && next.naturalWidth) show();
    else next.addEventListener('load', show, { once: true });
  }

  function warmStripPhotos() {
    pins.forEach(function (p) {
      if (p.photo && p.photo.src) { const im = new Image(); im.src = photoUrl(p); }
    });
  }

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

  /* ---------- [↺ 전체] — 핀 선택·회전·확대 뒤 초기 전체 뷰로 되돌리기 ---------- */
  let miniResetBtn = null, modalResetBtn = null;
  function ensureResetUI() {
    if (host && !host.querySelector('[data-t3d-reset]')) {
      const top = host.querySelector('.ar-topbar');
      if (top) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ar-reset'; b.setAttribute('data-t3d-reset', '');
        b.setAttribute('aria-label', '전체 보기로 되돌리기');
        b.innerHTML = '<span class="ar-reset-ico" aria-hidden="true">↺</span> 전체';
        b.hidden = true;
        top.insertBefore(b, top.querySelector('[data-t3d-expand]'));
        miniResetBtn = b;
      }
    }
    if (modal && !modal.querySelector('[data-t3d-reset]')) {
      const top = modal.querySelector('.ar3d-m-top');
      if (top) {
        const b2 = document.createElement('button');
        b2.type = 'button'; b2.className = 'ar-reset'; b2.setAttribute('data-t3d-reset', '');
        b2.setAttribute('aria-label', '전체 보기로 되돌리기');
        b2.innerHTML = '<span class="ar-reset-ico" aria-hidden="true">↺</span> 전체';
        b2.hidden = true;
        top.insertBefore(b2, top.querySelector('#t3d-close') || null);
        modalResetBtn = b2;
      }
    }
    updateResetUI();
  }
  function camMoved() {
    if (Math.abs(cam.zoom - INIT.zoom) > 0.02) return true;
    if (Math.abs(cam.yaw - INIT.yaw) > 0.05 || Math.abs(cam.pitch - INIT.pitch) > 0.05) return true;
    if (Math.abs(cam.tx) + Math.abs(cam.ty) + Math.abs(cam.tz) > 0.05) return true;
    return false;
  }
  function needsReset() {
    if (modalOpen) {
      if (modalView === 'photo') return selectedId !== 0 || photoView.modal.s > 1.02 || Math.abs(photoView.modal.tx) > 0.01 || Math.abs(photoView.modal.ty) > 0.01;
      return selectedId !== 0 || camMoved();
    }
    if (viewMode === 'photo') return selectedId !== 0 || photoView.mini.s > 1.02 || Math.abs(photoView.mini.tx) > 0.01 || Math.abs(photoView.mini.ty) > 0.01;
    return selectedId !== 0 || camMoved();
  }
  function updateResetUI() {
    const on = needsReset();
    if (miniResetBtn && miniResetBtn.hidden === on) miniResetBtn.hidden = !on;
    const mb = modal ? modal.querySelector('[data-t3d-reset]') : null;
    if (mb && mb.hidden === on) mb.hidden = !on;
  }
  function onResetClick(e) {
    if (!e.target || !e.target.closest || !e.target.closest('[data-t3d-reset]')) return;
    e.preventDefault(); e.stopPropagation();
    resetAll();
  }
  /* [↺ 전체] — 모드(현장 사진 ↔ 3D)·핀 선택·회전·확대를 모조리 초기 전체 뷰로 되돌린다 */
  function resetAll() {
    makeActive();
    clearTimeout(crossTimer); crossTimer = 0;
    hsTween = null;
    if (modalOpen) {
      if (modalView === 'photo') setModalView('split');
    } else if (viewMode === 'photo') {
      setViewMode('3d');
    }
    resetPhotoView('mini', true);
    if (modalOpen) resetPhotoView('modal', true);
    selectedId = 0;
    applySelection(false);
    if (pins.length) setStripPhoto(pins[0]);
    cam.v.yaw = 0; cam.v.pitch = 0;
    rcTween = {
      t: 0, y0: cam.yaw, p0: cam.pitch, z0: cam.zoom,
      t0: [cam.tx, cam.ty, cam.tz],
      y1: INIT.yaw, p1: INIT.pitch, z1: INIT.zoom, t1: [0, 0, 0]
    };
    rcTween.y1 = cam.yaw + Math.atan2(Math.sin(INIT.yaw - cam.yaw), Math.cos(INIT.yaw - cam.yaw));
    ensureLoop();
    updateResetUI();
  }

  function applySelection(instant) {
    const h = selectedId ? findPin(selectedId) : null;
    [host, modalOpen ? modal : null].forEach(function (root) {
      if (!root) return;
      root.querySelectorAll('[data-t3d-hs]').forEach(function (el) {
        const on = !!h && Number(el.getAttribute('data-t3d-hs')) === selectedId;
        el.classList.toggle('on', on);
        if (el.classList.contains('ar-chip')) el.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });
    setHsDesc(hsRefs.mini, h ? h.short : DEFAULT_DESC.mini, null, instant);
    if (modalOpen) {
      setHsDesc(hsRefs.modal, h ? h.long : DEFAULT_DESC.modal, h ? h.name : DEFAULT_NAME, instant);
      syncPanelH();
      setTimeout(syncPanelH, 180);
    }
    updateResetUI();
  }

  /* ---------- 현장 사진 레이어 ---------- */
  function buildPhotoLayer(stageEl, key, isModal) {
    if (!stageEl) return null;
    let el = stageEl.querySelector('[data-t3d-photo="' + key + '"]');
    if (el) el.parentNode.removeChild(el);
    el = document.createElement('div');
    el.className = 't3d-photo';
    el.setAttribute('data-t3d-photo', key);
    el.innerHTML = '<div class="t3d-photo-frame" data-t3d-pframe>' +
      '<img class="t3d-photo-img" data-t3d-pimg alt="" draggable="false">' +
      '</div>';
    stageEl.appendChild(el);
    const frame = el.querySelector('[data-t3d-pframe]');
    const img = el.querySelector('[data-t3d-pimg]');
    // 현장 사진 모드에서는 선택한 지점의 사진만 크게 보여 준다 — 사진 위 번호 핀·중간 캡션 없음
    const ref = { el: el, frame: frame, img: img, key: key, isModal: !!isModal };
    img.addEventListener('load', function () {
      if (disposed) return;
      layoutPhotoFrame(key);
      applyPhotoTransform(key, true);
    });
    if (isModal) {
      el.addEventListener('pointerdown', onPhotoDown);
      el.addEventListener('pointermove', onPhotoMove);
      el.addEventListener('pointerup', onPhotoUp);
      el.addEventListener('pointercancel', onPhotoUp);
      el.addEventListener('wheel', onPhotoWheel, { passive: false });
      el.addEventListener('dblclick', onPhotoDbl);
    }
    return ref;
  }

  function layoutPhotoFrame(key) {
    const ref = photoRefs[key];
    if (!ref) return;
    const container = key === 'modal' ? modalStage : miniStage;
    if (!container) return;
    const cw = container.clientWidth || 0, ch = container.clientHeight || 0;
    const iw = ref.img.naturalWidth || 0, ih = ref.img.naturalHeight || 0;
    if (!cw || !ch || !iw || !ih) return;
    let padT = 0, padB = 0;
    if (key === 'modal' && modal) {
      // 모달 사진 단독 확대: 상단 [← 동시 보기] 버튼 아래 ~ 하단 설명 패널 위 공간에 사진을 맞춰 빈 검은 띠가 생기지 않게 한다
      try {
        const cr = container.getBoundingClientRect();
        const panel = modal.querySelector('.ar3d-m-panel');
        if (panel) padB = Math.max(0, Math.round(cr.bottom - panel.getBoundingClientRect().top)) + 8;
        let topBottom = 0;
        if (backBtn) topBottom = backBtn.getBoundingClientRect().bottom - cr.top;
        if (!(topBottom > 0)) {
          const top = modal.querySelector('.ar3d-m-top');
          if (top) topBottom = top.getBoundingClientRect().bottom - cr.top;
        }
        padT = Math.max(0, Math.round(topBottom)) + 8;
      } catch (err) {}
    }
    const availH = Math.max(80, ch - padT - padB);
    const r = Math.min(cw / iw, availH / ih);
    const w = Math.round(iw * r), h = Math.round(ih * r);
    ref.frame.style.width = w + 'px';
    ref.frame.style.height = h + 'px';
    if (key === 'modal') ref.frame.style.top = Math.round(padT + availH * 0.5) + 'px';
    else ref.frame.style.top = '50%';
  }

  function applyPhotoTransform(key, instant) {
    const ref = photoRefs[key];
    if (!ref) return;
    const pv = photoView[key];
    ref.frame.classList.toggle('no-anim', !!instant);
    ref.frame.style.transform = 'translate(-50%, -50%) translate(' + pv.tx.toFixed(3) + '%, ' + pv.ty.toFixed(3) + '%) scale(' + pv.s.toFixed(4) + ')';
    ref.frame.style.setProperty('--t3d-zoom', pv.s.toFixed(4));
    updateResetUI();
    if (instant) {
      // 다음 프레임부터 애니메이션 복원
      requestAnimationFrame(function () { if (ref.frame) ref.frame.classList.remove('no-anim'); });
    }
  }

  function clampPhotoPan(pv) {
    const lim = (pv.s - 1) * 50;
    pv.tx = clamp(pv.tx, -lim, lim);
    pv.ty = clamp(pv.ty, -lim, lim);
  }

  // 현장 사진은 항상 1.0× 전체 보기(fit)로 연다 — 확대는 사용자가 핀치·휠·더블탭으로 직접
  function resetPhotoView(key, instant) {
    photoView[key] = { s: 1, tx: 0, ty: 0 };
    applyPhotoTransform(key, !!instant);
  }

  function resetPhotoFocus(key) {
    resetPhotoView(key, false);
  }

  function updatePhotoLayer(key, pin) {
    const ref = photoRefs[key];
    if (!ref || !pin || !pin.photo) return;
    const url = photoUrl(pin);
    const cur = ref.img.getAttribute('data-src') || '';
    ref.img.alt = pin.name || '';
    if (cur !== url) {
      ref.img.setAttribute('data-src', url);
      ref.img.src = url;
      if (ref.img.complete && ref.img.naturalWidth) {
        layoutPhotoFrame(key);
        applyPhotoTransform(key, true);
      }
    }
    ref.el.classList.add('ar-loaded');
  }

  function syncPhotoFooters(h) {
    // 사진 캡션은 따로 띄우지 않고, 맨 아래 출처 줄에 작가·라이선스만 한 줄로
    const txt = (h && h.photo) ? (h.photo.credit || '') : '';
    if (miniCreditEl) miniCreditEl.textContent = (viewMode === 'photo' && txt) ? txt : DEFAULT_CREDIT;
    const foot = modal ? modal.querySelector('[data-t3d-foot]') : null;
    const baseFoot = data ? data.credit : '';
    // 모달: 사진 단독 확대 모드에서만 사진 출처, 동시 뷰에서는 3D 위성 출처
    if (foot) foot.textContent = (modalOpen && modalView === 'photo' && txt) ? txt : baseFoot;
  }

  function unseenCard() { return !data || !pins.length; }

  /* ---------- 모드 전환 ---------- */
  function syncToggleUI() {
    [host, modalOpen ? modal : null].forEach(function (root) {
      if (!root) return;
      root.querySelectorAll('[data-t3d-mode]').forEach(function (b) {
        const on = b.getAttribute('data-t3d-mode') === viewMode;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
  }

  function updateHint() {
    if (miniHintTxt) miniHintTxt.textContent = viewMode === 'photo'
      ? '아래 번호를 누르면 그 지점 현장 사진 · [3D 지형]으로 되돌아가기'
      : '드래그로 회전 · 번호를 누르면 현장 사진';
    if (modalHintEl) modalHintEl.textContent = (modalOpen && modalView === 'photo')
      ? '두 손가락 확대 · 두 번 탭 2.0× · [← 동시 보기]로 돌아가기'
      : '한 손가락 회전 · 두 손가락 이동/확대 · 핀을 누르면 위 사진 전환';
  }

  // 모달 모드: 'split' = 위 현장 사진 + 아래 3D 지형 동시 뷰, 'photo' = 사진 단독 확대(핀치·드래그·더블탭 2.0×)
  function setModalView(mode) {
    if (!modal) return;
    mode = (mode === 'photo') ? 'photo' : 'split';
    if (disposed || modalView === mode) return;
    modalView = mode;
    clearTimeout(crossTimer); crossTimer = 0;
    modal.classList.toggle('t3d-split-on', mode === 'split');
    modal.classList.toggle('t3d-photo-only', mode === 'photo');
    modal.classList.toggle('t3d-photo-on', mode === 'photo');
    updateHint();
    syncPanelH();
    if (mode === 'photo') {
      const h = findPin(selectedId) || pins[0];
      if (h) {
        if (selectedId && selectedId !== h.id) { selectedId = h.id; applySelection(false); }
        updatePhotoLayer('modal', h);
        layoutPhotoFrame('modal');
        resetPhotoView('modal', true);
        syncPhotoFooters(h);
      }
    } else {
      // 동시 뷰 복귀 — 스테이지가 아래로 내려가므로 크기·카메라를 다시 맞춘다
      photoView.modal = { s: 1, tx: 0, ty: 0 };
      syncPhotoFooters(null);
      resize();
      requestRender();
      updateHotspots();
    }
  }

  function setViewMode(mode) {
    mode = (mode === 'photo') ? 'photo' : '3d';
    if (disposed) return;
    if (mode === 'photo' && unseenCard()) { ensureLoaded(); return; }
    clearTimeout(crossTimer); crossTimer = 0;
    if (viewMode === mode) return;
    viewMode = mode;
    let h = selectedId ? findPin(selectedId) : null;
    if (mode === 'photo' && !h) { h = pins[0]; selectedId = h ? h.id : 0; applySelection(false); }
    if (!modalOpen) host.classList.toggle('t3d-photo-on', mode === 'photo');
    syncToggleUI();
    updateHint();
    syncPanelH();
    if (mode === 'photo') {
      if (h) {
        updatePhotoLayer('mini', h);
        layoutPhotoFrame('mini');
        resetPhotoView('mini', true);
        syncPhotoFooters(h);
      }
    } else {
      // 3D 로 복귀
      photoView.mini = { s: 1, tx: 0, ty: 0 };
      syncPhotoFooters(null);
      resize();
      requestRender();
      updateHotspots();
    }
  }

  function selectHotspot(id) {
    makeActive();
    const h = findPin(id);
    if (!h || !loaded) return;
    selectedId = id;
    applySelection(false);
    // 모달 동시 뷰의 위쪽 현장 사진도 같은 핀 사진으로 크로스페이드
    setStripPhoto(h);
    if (!modalOpen && viewMode === 'photo') {
      // 미니 카드 사진 모드 — 핀 전환 시에도 항상 1.0× 전체 사진으로 시원하게
      updatePhotoLayer('mini', h);
      layoutPhotoFrame('mini');
      resetPhotoView('mini', true);
      syncPhotoFooters(h);
      return;
    }
    if (modalOpen && modalView === 'photo' && photoRefs.modal) {
      // 모달 사진 단독 확대 모드 — 그 핀의 사진으로 전환
      updatePhotoLayer('modal', h);
      layoutPhotoFrame('modal');
      resetPhotoView('modal', true);
      syncPhotoFooters(h);
      return;
    }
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
    // 미니 카드에서만 카메라 이동 뒤 현장 사진으로 자동 크로스.
    // 모달 동시 뷰는 3D 를 그대로 두고 위쪽 현장 사진만 바뀐다.
    if (!modalOpen) {
      clearTimeout(crossTimer);
      crossTimer = setTimeout(function () {
        crossTimer = 0;
        if (disposed || modalOpen || viewMode !== '3d' || selectedId !== id) return;
        setViewMode('photo');
      }, CROSS_DELAY);
    }
  }

  function updateHotspots() {
    if (!gl || !loaded || !is3DActive()) return;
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
    if (e.currentTarget === modal && !modalOpen) return;
    const el = e.target.closest('[data-t3d-hs]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const id = Number(el.getAttribute('data-t3d-hs'));
    if (id) selectHotspot(id);
  }

  function onModeClick(e) {
    if (!e.target || !e.target.closest) return;
    makeActive();
    if (e.currentTarget === modal || modalOpen) return;
    const el = e.target.closest('[data-t3d-mode]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    clearTimeout(crossTimer); crossTimer = 0;
    const m = el.getAttribute('data-t3d-mode');
    if (m === viewMode) { if (m === 'photo') resetPhotoFocus('mini'); return; }
    setViewMode(m);
  }

  /* ---------- 모달 동시 뷰: 위 현장 사진 스트립 · [← 동시 보기] 버튼 클릭 ---------- */
  function onModalViewClick(e) {
    if (!modalOpen || !e.target || !e.target.closest) return;
    if (e.target.closest('#t3d-m-back')) {
      e.preventDefault(); e.stopPropagation();
      setModalView('split');
      return;
    }
    if (e.target.closest('[data-t3d-photostrip]')) {
      e.preventDefault(); e.stopPropagation();
      setModalView('photo');
      return;
    }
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
      color: 0xffffff, roughness: 1.0, metalness: 0.0, side: THREE.FrontSide, transparent: true
    });
    mat.alphaMap = makeEdgeFadeTexture();
    mat.needsUpdate = true;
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
    warmStripPhotos();
    hsRefs.mini = buildHs(host);
    photoRefs.mini = buildPhotoLayer(miniStage, 'mini', false);
    applySelection(true);
    updateHint();
    syncToggleUI();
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
    if (disposed) return;
    if (photoRefs.mini) layoutPhotoFrame('mini');
    if (modalOpen && photoRefs.modal) layoutPhotoFrame('modal');
    if (!gl) return;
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
  // 두 손가락 드래그(패닝): 시점이 바라보는 지점(target)을 지형 크기의 ±48% 안에서만 이동
  const PAN_LIMIT = 0.48;
  function clampTarget() {
    if (!gl) return;
    const mx = gl.size.x * PAN_LIMIT, mz = gl.size.z * PAN_LIMIT, my = Math.max(0.5, gl.size.y * 2);
    cam.tx = clamp(cam.tx, -mx, mx);
    cam.tz = clamp(cam.tz, -mz, mz);
    cam.ty = clamp(cam.ty, -my, my);
  }
  function panByPixels(dx, dy) {
    if (!gl) return;
    const fit = fitDistance(gl.camera.aspect);
    const d = fit / clamp(cam.zoom, ZOOM_MIN, ZOOM_MAX);
    const k = (2 * d * Math.tan(THREE.MathUtils.degToRad(FOV) / 2)) / Math.max(1, height);
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    const rx = cy, rz = -sy;                       // 카메라 오른쪽 (단위벡터)
    const ux = -sp * sy, uy = cp, uz = -sp * cy;  // 카메라 위쪽 (단위벡터)
    cam.tx += (-dx * k) * rx + (dy * k) * ux;
    cam.ty += (dy * k) * uy;
    cam.tz += (-dx * k) * rz + (dy * k) * uz;
    clampTarget();
  }
  // 지형 외곽 11% 구간이 배경(#0c0d10)으로 스르륵 사라지도록 알파 마스크(가장자리 0 → 안쪽 1)
  function makeEdgeFadeTexture() {
    const N = 128, BAND = 0.11;
    const cv = document.createElement('canvas');
    cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d');
    const im = ctx.createImageData(N, N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = (x + 0.5) / N, v = (y + 0.5) / N;
        const e = Math.min(u, 1 - u, v, 1 - v);
        let t = clamp(e / BAND, 0, 1);
        t = t * t * (3 - 2 * t);
        const a = Math.round(t * 255);
        const i = (y * N + x) * 4;
        im.data[i] = a; im.data[i + 1] = a; im.data[i + 2] = a; im.data[i + 3] = 255;
      }
    }
    ctx.putImageData(im, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }
  function renderNow() {
    if (!gl || disposed || contextLost) return;
    if (!is3DActive()) return;
    const w = Math.round(container().clientWidth || 0), h = Math.round(container().clientHeight || 0);
    if (w && h && (w !== width || h !== height)) resize();
    applyCamera();
    gl.renderer.render(gl.scene, gl.camera);
    updateHotspots();
    updateResetUI();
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
    if (dirty && is3DActive()) { dirty = false; renderNow(); }
    if (is3DActive() && !dragging && (cam.v.yaw || cam.v.pitch || rcTween || hsTween)) ensureLoop();
  }

  /* ---------- 모달 ---------- */
  function bindModalContent() {
    if (!modal || !modalStage) return;
    modal.setAttribute('aria-label', (data.aria || '') + ' — 크게 보기');
    const tEl = modal.querySelector('[data-t3d-title]');
    const dEl = modal.querySelector('[data-t3d-dim]');
    const fEl = modal.querySelector('[data-t3d-foot]');
    const cEl = modal.querySelector('[data-t3d-chips]');
    if (tEl) tEl.textContent = data.title || '';
    if (dEl) dEl.textContent = data.dim || '';
    if (fEl) fEl.textContent = data.credit || '';
    if (cEl && data.chipsLabel) cEl.setAttribute('aria-label', data.chipsLabel);
    hsRefs.modal = buildHs(modal);
    photoRefs.modal = buildPhotoLayer(modalStage, 'modal', true);
    modal.classList.toggle('ar-loaded', loaded);
  }

  function unbindModalContent() {
    if (!modal) return;
    hsRefs.modal = null;
    if (photoRefs.modal) {
      try {
        const el = photoRefs.modal.el;
        el.removeEventListener('pointerdown', onPhotoDown);
        el.removeEventListener('pointermove', onPhotoMove);
        el.removeEventListener('pointerup', onPhotoUp);
        el.removeEventListener('pointercancel', onPhotoUp);
        el.removeEventListener('wheel', onPhotoWheel);
        el.removeEventListener('dblclick', onPhotoDbl);
        if (el.parentNode) el.parentNode.removeChild(el);
      } catch (err) {}
      photoRefs.modal = null;
    }
    const cEl = modal.querySelector('[data-t3d-chips]');
    if (cEl) cEl.innerHTML = '';
    const lay = modal.querySelector('[data-t3d-hslayer]');
    if (lay) lay.innerHTML = '';
    modal.classList.remove('ar-loaded', 't3d-photo-on', 't3d-split-on', 't3d-photo-only');
  }

  function setPanelLock(lock) {
    if (lock) document.addEventListener('keydown', onModalKey, true);
    else document.removeEventListener('keydown', onModalKey, true);
  }
  function syncPanelH() {
    if (!modal || !modalOpen) return;
    try {
      const pn = modal.querySelector('.ar3d-m-panel');
      if (pn) modal.style.setProperty('--ar3d-panel-h', Math.round(pn.offsetHeight) + 'px');
      if (modalView === 'photo' && photoRefs.modal) layoutPhotoFrame('modal');
    } catch (err) {}
  }
  function onModalKey(e) {
    if (!modalOpen) return;
    if (modalView === 'photo') {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setModalView('split'); return; }
      if (e.key === '+' || e.key === '=') { e.preventDefault(); e.stopPropagation(); zoomPhotoBy('modal', 1.15); return; }
      if (e.key === '-') { e.preventDefault(); e.stopPropagation(); zoomPhotoBy('modal', 1 / 1.15); return; }
      e.stopPropagation(); return;
    }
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
    makeActive();
    if (!modal || !modalStage || disposed) return;
    if (modalOpen) return;
    if (!loaded) { ensureLoaded(); return; }
    const otherAr = document.getElementById('ar3d-modal');
    if (otherAr && !otherAr.hidden) { const b = document.getElementById('ar3d-close'); if (b) b.click(); }
    const otherCr = document.getElementById('cr3d-modal');
    if (otherCr && !otherCr.hidden) { const b2 = document.getElementById('cr3d-close'); if (b2) b2.click(); }
    const otherPh = document.getElementById('ph-modal');
    if (otherPh && !otherPh.hidden) { const b3 = document.getElementById('ph-close'); if (b3) b3.click(); }
    modalOpen = true;
    modalView = 'split';
    cam.v.yaw = 0; cam.v.pitch = 0;
    bindModalContent();
    if (canvas && canvas.parentNode !== modalStage) modalStage.insertBefore(canvas, modalStage.firstChild);
    modal.hidden = false;
    modal.classList.remove('open');
    void modal.offsetWidth;
    modal.classList.add('open', 't3d-split-on');
    modal.classList.remove('t3d-photo-only', 't3d-photo-on');
    if (!selectedId && pins.length) selectedId = pins[0].id;
    bindGestures();
    syncToggleUI();
    updateHint();
    applySelection(true);
    // 위쪽 현장 사진 스트립 — 기본은 선택된 핀(없으면 1번 핀)의 고화질 현장 사진
    setStripPhoto(findPin(selectedId) || pins[0]);
    setPanelLock(true);
    resize();
    syncPanelH();
    requestRender();
  }
  function closeModal(silent) {
    if (!modalOpen || !modal || modal.hidden) return;
    modalOpen = false;
    modal.hidden = true;
    modal.classList.remove('open', 't3d-split-on', 't3d-photo-only', 't3d-photo-on');
    unbindGestures();
    ptrs.clear(); dragging = false; pinchMid0 = null;
    pptr.clear(); pDrag = null; pPinch = null;
    if (miniStage && canvas && canvas.parentNode !== miniStage) miniStage.insertBefore(canvas, miniStage.firstChild);
    unbindModalContent();
    setPanelLock(false);
    if (loadEl) loadEl.hidden = loaded;
    syncPhotoFooters(viewMode === 'photo' ? (findPin(selectedId) || pins[0]) : null);
    resize();
    if (!silent) requestRender(); else ensureLoop();
  }

  /* ---------- 포인터 제스처 (3D) ---------- */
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
    if (!modalOpen) return;
    if (e.target && e.target.closest && e.target.closest('#t3d-close')) return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-hs]')) return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-photo]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!loaded || modalView !== 'split') return;
    t3Down(e, 'modal');
  }
  function onModalMove(e) { t3Move(e, 'modal'); }
  function onModalUp(e) { t3Up(e, 'modal'); }
  function onWheel(e) {
    if (!modalOpen || modalView !== 'split') return;
    e.preventDefault();
    cam.zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.0012), ZOOM_MIN, ZOOM_MAX);
    cam.v.yaw = 0; cam.v.pitch = 0;
    requestRender();
  }
  function onMiniDown(e) {
    if (e.target && e.target.closest && e.target.closest('[data-t3d-expand]')) return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-reset]')) return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-hs]')) return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-mode]')) return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-photo]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType !== 'mouse' && ptrs.size >= 1) return;
    if (!loaded || viewMode !== '3d') return;
    t3Down(e, 'mini');
  }
  function onMiniMove(e) { t3Move(e, 'mini'); }
  function onMiniUp(e) { t3Up(e, 'mini'); }

  function t3Down(e, zone) {
    if (!zone3D(zone)) return;
    clearTimeout(crossTimer); crossTimer = 0;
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
      pinchMid0 = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
    }
  }
  function t3Move(e, zone) {
    if (!zone3D(zone)) return;
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && zone === 'modal') {
      const a = Array.from(ptrs.values());
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      cam.zoom = clamp(pinchZoom0 * (d / pinchD0), ZOOM_MIN, ZOOM_MAX);
      if (pinchMid0) {
        const mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2;
        panByPixels(mx - pinchMid0.x, my - pinchMid0.y);
        pinchMid0.x = mx; pinchMid0.y = my;
      }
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
    if (ptrs.size < 2) pinchMid0 = null;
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

  /* ---------- 포인터 제스처 (모달 현장 사진 핀치·드래그) ---------- */
  function photoFrameMetrics(key) {
    const ref = photoRefs[key];
    if (!ref) return null;
    const w = ref.frame.clientWidth || 1, h = ref.frame.clientHeight || 1;
    return { w: w, h: h };
  }
  function zoomPhotoBy(key, factor, cx, cy) {
    const pv = photoView[key];
    const s0 = pv.s;
    const s1 = clamp(s0 * factor, PHOTO_SCALE_MIN, PHOTO_SCALE_MAX);
    if (s1 === s0) return;
    // 확대 기준점(cx, cy: -0.5~0.5, 프레임 중심 기준 비율)을 유지
    pv.tx = pv.tx + (cx || 0) * (s0 - s1);
    pv.ty = pv.ty + (cy || 0) * (s0 - s1);
    pv.s = s1;
    clampPhotoPan(pv);
    applyPhotoTransform(key, false);
  }
  function onPhotoDown(e) {
    if (!modalOpen || modalView !== 'photo') return;
    if (e.target && e.target.closest && e.target.closest('[data-t3d-hs]')) return;
    e.preventDefault(); e.stopPropagation();
    const el = photoRefs.modal ? photoRefs.modal.el : null;
    if (!el) return;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    pptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pptr.size === 1) {
      pDrag = { x: e.clientX, y: e.clientY };
      if (photoRefs.modal) photoRefs.modal.frame.classList.add('no-anim');
    } else if (pptr.size === 2) {
      pDrag = null;
      const a = Array.from(pptr.values());
      pPinch = { d0: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, s0: photoView.modal.s };
    }
  }
  function onPhotoMove(e) {
    if (!modalOpen || !pptr.has(e.pointerId)) return;
    e.preventDefault(); e.stopPropagation();
    pptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pv = photoView.modal;
    if (pptr.size === 2 && pPinch) {
      const a = Array.from(pptr.values());
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      const s1 = clamp(pPinch.s0 * (d / pPinch.d0), PHOTO_SCALE_MIN, PHOTO_SCALE_MAX);
      pv.s = s1;
      clampPhotoPan(pv);
      applyPhotoTransform('modal', true);
      return;
    }
    if (pDrag) {
      const m = photoFrameMetrics('modal');
      if (!m) return;
      const dx = e.clientX - pDrag.x, dy = e.clientY - pDrag.y;
      pDrag.x = e.clientX; pDrag.y = e.clientY;
      pv.tx += dx / m.w * 100;
      pv.ty += dy / m.h * 100;
      clampPhotoPan(pv);
      applyPhotoTransform('modal', true);
    }
  }
  function onPhotoUp(e) {
    if (pptr.has(e.pointerId)) pptr.delete(e.pointerId);
    if (pptr.size === 1) {
      const rest = Array.from(pptr.values())[0];
      pDrag = { x: rest.x, y: rest.y };
      pPinch = null;
    } else if (pptr.size === 0) {
      pDrag = null; pPinch = null;
      if (photoRefs.modal) photoRefs.modal.frame.classList.remove('no-anim');
    }
  }
  function onPhotoWheel(e) {
    if (!modalOpen || modalView !== 'photo') return;
    e.preventDefault(); e.stopPropagation();
    zoomPhotoBy('modal', Math.exp(-e.deltaY * 0.0012));
  }
  function onPhotoDbl(e) {
    if (!modalOpen || modalView !== 'photo') return;
    e.preventDefault(); e.stopPropagation();
    if (e.target && e.target.closest && e.target.closest('[data-t3d-hs]')) return;
    const pv = photoView.modal;
    if (pv.s > 1.02) { resetPhotoView('modal', false); return; }
    pv.s = clamp(PHOTO_DBL_SCALE, PHOTO_SCALE_MIN, PHOTO_SCALE_MAX);
    pv.tx = 0; pv.ty = 0;
    applyPhotoTransform('modal', false);
  }

  function resetView() {
    if (modalOpen) {
      if (modalView === 'photo') { resetPhotoView('modal', false); return; }
    } else if (viewMode === 'photo') { resetPhotoFocus('mini'); return; }
    cam.v.yaw = 0; cam.v.pitch = 0; hsTween = null;
    clearTimeout(crossTimer); crossTimer = 0;
    selectedId = 0;
    applySelection(false);
    if (pins.length) setStripPhoto(pins[0]);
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
  function onCloseClick(e) { if (!modalOpen) return; e.preventDefault(); e.stopPropagation(); closeModal(); }
  ensureResetUI();
  function onMiniDbl(e) {
    if (e.target && e.target.closest && (e.target.closest('[data-t3d-hs]') || e.target.closest('[data-t3d-mode]') || e.target.closest('[data-t3d-photo]'))) return;
    e.preventDefault(); resetView();
  }
  function onModalDbl(e) {
    if (e.target && e.target.closest && (e.target.closest('#t3d-close') || e.target.closest('[data-t3d-hs]') || e.target.closest('[data-t3d-mode]') || e.target.closest('[data-t3d-photo]'))) return;
    e.preventDefault(); resetView();
  }
  let ro = null, io = null;
  function onResize() { resize(); }
  function onDocVisibility() { if (!document.hidden) requestRender(); }

  if (expandBtn) expandBtn.addEventListener('click', onExpandClick);
  if (closeBtn) closeBtn.addEventListener('click', onCloseClick);
  host.addEventListener('click', onHsClick);
  host.addEventListener('click', onModeClick);
  host.addEventListener('click', onResetClick);
  if (modal) {
    modal.addEventListener('click', onHsClick);
    modal.addEventListener('click', onModeClick);
    modal.addEventListener('click', onModalViewClick);
    modal.addEventListener('click', onResetClick);
  }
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
    clearTimeout(crossTimer); crossTimer = 0;
    if (raf) { try { cancelAnimationFrame(raf); } catch (e) {} raf = 0; }
    try { setPanelLock(false); } catch (e) {}
    if (modal && modalOpen) { modal.hidden = true; modal.classList.remove('open', 't3d-split-on', 't3d-photo-only', 't3d-photo-on'); unbindModalContent(); }
    modalOpen = false;
    if (expandBtn) expandBtn.removeEventListener('click', onExpandClick);
    if (closeBtn) closeBtn.removeEventListener('click', onCloseClick);
    host.removeEventListener('click', onHsClick);
    host.removeEventListener('click', onModeClick);
    host.removeEventListener('click', onResetClick);
    if (modal) {
      modal.removeEventListener('click', onHsClick);
      modal.removeEventListener('click', onModeClick);
      modal.removeEventListener('click', onModalViewClick);
      modal.removeEventListener('click', onResetClick);
      if (modalResetBtn && modalResetBtn.parentNode) modalResetBtn.parentNode.removeChild(modalResetBtn);
      modalResetBtn = null;
    }
    miniResetBtn = null;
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
    if (photoRefs.mini && photoRefs.mini.el && photoRefs.mini.el.parentNode) {
      try { photoRefs.mini.el.parentNode.removeChild(photoRefs.mini.el); } catch (e) {}
    }
    photoRefs.mini = null; photoRefs.modal = null;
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

  selfApi = {
    host: host,
    dispose: dispose,
    openModal: openModal,
    closeModal: function () { closeModal(false); },
    resetView: resetView,
    setViewMode: setViewMode,
    setModalView: setModalView,
    isModalOpen: function () { return modalOpen; },
    getState: function () {
      const pv = photoView.mini;
      return {
        terrain: cfg.id,
        mounted: !disposed, loaded: loaded, loading: loading, error: loadError,
        mode: modalOpen ? 'modal' : 'mini', modalOpen: modalOpen, dragging: dragging,
        viewMode: viewMode,
        modalView: modalView,
        resetVisible: !!(miniResetBtn && !miniResetBtn.hidden),
        modalResetVisible: !!(modalResetBtn && !modalResetBtn.hidden),
        split: modalOpen && modalView === 'split',
        stripPin: stripPinId,
        stripSrc: (stripImgs[stripActive] && stripImgs[stripActive].classList.contains('on')) ? (stripImgs[stripActive].getAttribute('data-src') || '') : '',
        stripLoaded: !!(stripImgs[stripActive] && stripImgs[stripActive].classList.contains('on') && stripImgs[stripActive].naturalWidth > 0),
        stripCredit: stripCreditEl ? stripCreditEl.textContent : '',
        stripRect: stripEl ? (function () { try { const r = stripEl.getBoundingClientRect(); const cr = modalStage.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), stageTop: Math.round(cr.top), stageH: Math.round(cr.height) }; } catch (e) { return null; } })() : null,
        modalFoot: (modalOpen && modal) ? ((modal.querySelector('[data-t3d-foot]') || {}).textContent || '') : '',
        yaw: Math.round(cam.yaw * 1000) / 1000, pitch: Math.round(cam.pitch * 1000) / 1000,
        zoom: Math.round(cam.zoom * 1000) / 1000,
        target: [Math.round(cam.tx * 1000) / 1000, Math.round(cam.ty * 1000) / 1000, Math.round(cam.tz * 1000) / 1000],
        frames: frames, dpr: dpr, width: width, height: height, hasGL: !!gl,
        contextLost: contextLost, visible: visible,
        tris: gl ? gl.tris : 0, verts: gl ? gl.verts : 0,
        selected: selectedId,
        photoSrc: (photoRefs.mini && photoRefs.mini.img) ? (photoRefs.mini.img.getAttribute('data-src') || '') : '',
        photoLoaded: !!(photoRefs.mini && photoRefs.mini.img && photoRefs.mini.img.complete && photoRefs.mini.img.naturalWidth > 0),
        photoScale: Math.round(pv.s * 1000) / 1000,
        photoT: [Math.round(pv.tx * 100) / 100, Math.round(pv.ty * 100) / 100],
        photoPins: pins.map(function (h) {
          return { id: h.id, x: h.photo && h.photo.x != null ? h.photo.x : 50, y: h.photo && h.photo.y != null ? h.photo.y : 50, on: selectedId === h.id };
        }),
        descMini: hsRefs.mini && hsRefs.mini.descTxt ? hsRefs.mini.descTxt.textContent : '',
        descModal: (modalOpen && hsRefs.modal && hsRefs.modal.descTxt) ? hsRefs.modal.descTxt.textContent : '',
        hotspotName: (modalOpen && hsRefs.modal && hsRefs.modal.descName) ? hsRefs.modal.descName.textContent : '',
        hotspots: pins.map(function (h) {
          return { id: h.id, x: Math.round((h._sx || 0) * 10) / 10, y: Math.round((h._sy || 0) * 10) / 10, on: selectedId === h.id };
        })
      };
    },
    selectHotspot: selectHotspot,
    settle: function () {
      if (is3DActive() && gl) {
        cam.v.yaw = 0; cam.v.pitch = 0; rcTween = null;
        if (hsTween) {
          cam.yaw = hsTween.y1; cam.pitch = hsTween.p1; cam.zoom = hsTween.z1;
          cam.tx = hsTween.t1[0]; cam.ty = hsTween.t1[1]; cam.tz = hsTween.t1[2];
          hsTween = null;
        }
        renderNow();
      }
    }
  };
  return selfApi;
}

export function mount(host, opts) {
  if (!host) return null;
  const id = (host.getAttribute && host.getAttribute('data-terrain-id')) || 'beersheba';
  const cfg = TERRAINS[id] || TERRAINS.beersheba;
  const merged = Object.assign({ id: cfg.id }, CAM_DEF, cfg);
  const inst = createApp(host, opts, merged);
  instances.push(inst);
  active = inst;
  return inst;
}

export function unmountCard() {
  instances.forEach(function (i) { try { i.dispose(); } catch (e) {} });
  instances = [];
  active = null;
}

export function closeModal() { if (active) active.closeModal(); }
export function openModal() { if (active) active.openModal(); }
export function resetView() { if (active) active.resetView(); }
export function selectHotspot(id) { if (active) active.selectHotspot(id); }
export function setViewMode(mode) {
  if (!active) return;
  active.setViewMode(mode);
}
export function setModalView(mode) {
  if (!active) return;
  active.setModalView(mode);
}
export function getState() { return active ? active.getState() : { mounted: false }; }
export function settle() { if (active) active.settle(); }
export { TERRAINS };

if (typeof window !== 'undefined') {
  window.BDTerrain3D = {
    mount: mount, unmountCard: unmountCard, closeModal: closeModal, openModal: openModal,
    resetView: resetView, selectHotspot: selectHotspot, setViewMode: setViewMode,
    setModalView: setModalView,
    getState: getState, settle: settle, TERRAINS: TERRAINS
  };
}
