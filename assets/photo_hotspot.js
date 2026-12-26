/* ============================================================
   성경 도슨트 — 실사 사진 핀+설명 도슨트 (assets/photo_hotspot.js)
   · 카드 DOM 의 data-photo-id 로 사진을 고른다 → assets/photo_hotspots.json (제목·핀 좌표·설명·출처)
   · 고화질 사진 위에 금색 번호 핀(1·2·3)을 배치, 핀/칩을 누르면 그 지점으로 확대 포커스 + 설명 패널
   · [크게 보기] 모달(#ph-modal) — 핀치 줌·드래그·휠 줌·더블탭(핀 포커스 복귀)
   · 모달은 전역 #ph-modal 하나를 열린 인스턴스가 빌려 쓴다(전체 보기에서 사진 카드 여러 개 동시 마운트)
   · 다중 장면(scenes): 한 항목이 2단계 사진(예: r17-apocalypse-cave 입구 ↔ 동굴 내부)을 가지면
     상단 [입구 | 동굴 내부] 전환 · 하단 [동굴 안으로 들어가기 →] 버튼 · enterScene 핀(성당 입구) 탭으로 장면을 바꾼다
   ============================================================ */

let DATA = null;
let DATA_PROMISE = null;
function loadData(version) {
  if (DATA) return Promise.resolve(DATA);
  if (!DATA_PROMISE) {
    const url = new URL('./photo_hotspots.json', import.meta.url).href + (version ? ('?v=' + encodeURIComponent(version)) : '');
    DATA_PROMISE = fetch(url).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (j) { DATA = j; return j; }).catch(function (e) { DATA_PROMISE = null; throw e; });
  }
  return DATA_PROMISE;
}

const FOCUS_SCALE_MINI = 1.9;
const FOCUS_SCALE_MODAL = 2.35;
const SCALE_MIN = 1.0, SCALE_MAX = 4.5;

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

let instances = [];
let active = null;

function createApp(host, opts) {
  opts = opts || {};
  let selfApi = null;
  function makeActive() { if (selfApi) active = selfApi; }
  const id = host.getAttribute('data-photo-id') || '';
  const stageEl = host.querySelector('[data-ph-stage]');
  const viewEl = host.querySelector('[data-ph-view]');
  const frameEl = host.querySelector('[data-ph-frame]');
  const imgEl = host.querySelector('[data-ph-img]');
  const pinsBox = host.querySelector('[data-ph-hs]');
  const descBox = host.querySelector('[data-ph-desc]');
  const nameEl = host.querySelector('[data-ph-name]');
  const descTxtEl = host.querySelector('[data-ph-desctxt]');
  const chipsEl = host.querySelector('[data-ph-chips]');
  const creditEl = host.querySelector('[data-ph-credit]');
  const kickerEl = host.querySelector('[data-ph-kicker]');
  const loadEl = host.querySelector('[data-ph-load]');
  const expandBtn = host.querySelector('[data-ph-expand]');

  const modal = document.getElementById('ph-modal');
  const mView = document.getElementById('ph-m-view');
  const mFrame = modal ? modal.querySelector('[data-ph-mframe]') : null;
  const mImg = modal ? modal.querySelector('[data-ph-mimg]') : null;
  const mHs = modal ? modal.querySelector('[data-ph-mhs]') : null;
  const mTitle = modal ? modal.querySelector('[data-ph-mtitle]') : null;
  const mName = modal ? modal.querySelector('[data-ph-mname]') : null;
  const mDescTxt = modal ? modal.querySelector('[data-ph-mdesctxt]') : null;
  const mChips = modal ? modal.querySelector('[data-ph-mchips]') : null;
  const mFoot = modal ? modal.querySelector('[data-ph-mfoot]') : null;
  const mDescBox = modal ? modal.querySelector('[data-ph-mdesc]') : null;
  const closeBtn = document.getElementById('ph-close');

  let disposed = false;
  let item = null;
  let scenes = [];
  let sceneIdx = 0;
  let pins = [];
  let loading = false, loaded = false, loadError = null;
  let selected = 0;
  let modalOpen = false;
  const view = { mini: { s: 1, tx: 0, ty: 0 }, modal: { s: 1, tx: 0, ty: 0 } };
  const ptr = new Map();
  let drag = null, pinch = null;
  let gesturesBound = false;
  let descTok = 0;
  let sceneTok = 0;

  function curScene() { return scenes[sceneIdx] || null; }

  function srcUrlOf(sc) {
    if (!sc || !sc.src) return '';
    const u = new URL('./' + sc.src, import.meta.url).href;
    return opts.version ? (u + '?v=' + encodeURIComponent(opts.version)) : u;
  }
  function srcUrl() { return srcUrlOf(curScene()); }

  function findPin(n) { for (let i = 0; i < pins.length; i++) if (pins[i].id === n) return pins[i]; return null; }

  /* ---------- [↺ 전체] 복귀 (선택 해제 + 1.0× 전체 보기) ---------- */
  function isFocused() { return selected > 0 && !!findPin(selected); }

  function ensureResetUI() {
    if (host && !host.querySelector('[data-ph-reset]')) {
      const topbar = host.querySelector('.ph-topbar');
      if (topbar) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ph-reset'; b.setAttribute('data-ph-reset', '');
        b.setAttribute('aria-label', '전체 사진 보기로 되돌리기');
        b.innerHTML = '<span class="ph-reset-ico" aria-hidden="true">↺</span> 전체';
        b.hidden = true;
        topbar.insertBefore(b, topbar.querySelector('[data-ph-expand]'));
      }
    }
    if (modal && !modal.querySelector('[data-ph-reset]')) {
      const top = modal.querySelector('.ph-m-top');
      if (top) {
        const b2 = document.createElement('button');
        b2.type = 'button'; b2.className = 'ph-reset'; b2.setAttribute('data-ph-reset', '');
        b2.setAttribute('aria-label', '전체 사진 보기로 되돌리기');
        b2.innerHTML = '<span class="ph-reset-ico" aria-hidden="true">↺</span> 전체';
        b2.hidden = true;
        top.insertBefore(b2, top.querySelector('.ph-m-close') || null);
      }
    }
    updateResetUI();
  }

  function updateResetUI() {
    const on = isFocused();
    [host, modal].forEach(function (root) {
      if (!root) return;
      root.querySelectorAll('[data-ph-reset]').forEach(function (b) { b.hidden = !on; });
    });
  }

  function clearSelection() {
    if (!selected) return;
    makeActive();
    selected = 0;
    markPinSelection();
    const sc = curScene();
    const dd = (sc && sc.defaultDesc) || { mini: '', modal: '' };
    setDesc(dd.mini, '', false);
    if (modalOpen) {
      if (mName) mName.textContent = '';
      if (mDescTxt) { mDescTxt.textContent = dd.modal; mDescTxt.classList.add('on'); }
    }
    view.mini = { s: 1, tx: 0, ty: 0 };
    layout('mini'); applyTransform('mini', false);
    if (modalOpen) {
      view.modal = { s: 1, tx: 0, ty: 0 };
      layout('modal'); applyTransform('modal', false);
    }
    updateResetUI();
  }

  /* ---------- 장면(scenes) ---------- */
  function normalizeScenes(it) {
    if (it && it.scenes && it.scenes.length) return it.scenes.slice();
    return [{ id: 'main', label: '', src: it.src, title: it.title, kicker: it.kicker, credit: it.credit, defaultDesc: it.defaultDesc, pins: it.pins || [] }];
  }

  /* 본문 카드 스테이지를 사진 원본 비율(naturalWidth / naturalHeight)로 맞춰 좌우 레터박스 없이 폭을 꽉 채운다 */
  function applyStageAspect() {
    if (!stageEl || !imgEl) return;
    const iw = imgEl.naturalWidth || 0, ih = imgEl.naturalHeight || 0;
    if (iw && ih) stageEl.style.aspectRatio = iw + ' / ' + ih;
  }

  function applySceneMeta() {
    const sc = curScene();
    if (!sc) return;
    if (kickerEl) kickerEl.textContent = sc.kicker || '';
    if (creditEl) creditEl.textContent = sc.credit || '';
    const title = sc.title || (item && item.title) || '';
    host.setAttribute('aria-label', title + ' 실사 사진 핀 도슨트');
    if (imgEl) imgEl.alt = title;
    if (modal && mTitle) mTitle.textContent = title;
    if (modal && mFoot) mFoot.textContent = sc.credit || '';
    if (modal && mImg) mImg.alt = title;
  }

  function buildSceneToggle(root) {
    if (!root || scenes.length < 2) return null;
    let tog = root.querySelector('.ph-scenetog');
    if (tog) return tog;
    tog = document.createElement('div');
    tog.className = 'ph-scenetog';
    tog.setAttribute('role', 'group');
    tog.setAttribute('aria-label', '사진 구역 전환');
    scenes.forEach(function (sc) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ph-sbtn'; b.setAttribute('data-ph-scene', sc.id || '');
      b.textContent = sc.label || sc.id || '';
      tog.appendChild(b);
    });
    root.appendChild(tog);
    return tog;
  }

  function ensureSceneUI() {
    if (scenes.length < 2) return;
    if (stageEl) buildSceneToggle(stageEl);
    if (modal) buildSceneToggle(modal);
    if (descBox && !descBox.querySelector('[data-ph-cta]')) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ph-cta'; b.setAttribute('data-ph-cta', '');
      descBox.appendChild(b);
    }
    if (mDescBox && !mDescBox.querySelector('[data-ph-cta]')) {
      const b2 = document.createElement('button');
      b2.type = 'button'; b2.className = 'ph-cta ph-m-cta'; b2.setAttribute('data-ph-cta', '');
      mDescBox.appendChild(b2);
    }
  }

  function sceneNavLabel() {
    if (scenes.length < 2) return '';
    const nav = (item && item.sceneNav) || {};
    if (sceneIdx === 0) return nav.forward || ((scenes[1] && scenes[1].label) ? (scenes[1].label + ' →') : '다음 →');
    return nav.back || ('← ' + ((scenes[0] && scenes[0].label) || '뒤로'));
  }

  function syncSceneToggleUI() {
    const sc = curScene();
    const curId = sc ? sc.id : '';
    [host, modal].forEach(function (root) {
      if (!root) return;
      root.querySelectorAll('.ph-sbtn').forEach(function (b) {
        const on = b.getAttribute('data-ph-scene') === curId;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      const label = sceneNavLabel();
      root.querySelectorAll('[data-ph-cta]').forEach(function (b) {
        b.textContent = label;
        b.hidden = !label;
      });
    });
  }

  function markPinSelection() {
    [host, modalOpen ? modal : null].forEach(function (root) {
      if (!root) return;
      root.querySelectorAll('[data-ph-pin]').forEach(function (el) {
        const on = Number(el.getAttribute('data-ph-pin')) === selected;
        el.classList.toggle('on', on);
        if (el.classList.contains('ph-chip')) el.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });
    updateResetUI();
  }

  function setScene(sceneId, o) {
    o = o || {};
    if (disposed || scenes.length < 2 || !loaded) return;
    let idx = -1;
    for (let i = 0; i < scenes.length; i++) if (scenes[i].id === sceneId) idx = i;
    if (idx < 0 || idx === sceneIdx) return;
    makeActive();
    sceneIdx = idx;
    const sc = curScene();
    pins = (sc.pins || []).map(function (p) { return Object.assign({}, p); });
    // 입구로 돌아오면 [성당 입구] 핀에 선택을 두어 그 설명과 [동굴 안으로 들어가기 →] 버튼이 보이게 한다
    let landId = 0;
    if (idx === 0) {
      for (let i = 0; i < pins.length; i++) if (pins[i].enterScene) { landId = pins[i].id; break; }
    }
    selected = landId;
    const url = srcUrlOf(sc);
    const dd = sc.defaultDesc || { mini: '', modal: '' };
    const myTok = ++sceneTok;
    host.classList.add('ph-scene-swap');
    if (modalOpen && modal) modal.classList.add('ph-scene-swap');
    const afterFade = function () {
      if (disposed || myTok !== sceneTok) return;
      const goMini = function () {
        if (disposed || myTok !== sceneTok) return;
        applySceneMeta();
        buildPins(pinsBox, chipsEl);
        syncSceneToggleUI();
        markPinSelection();
        const p = findPin(selected);
        setDesc(p ? p.short : dd.mini, p ? p.name : (sc.title || ''), true);
        if (descTxtEl) descTxtEl.classList.add('on');
        if (nameEl) nameEl.classList.add('on');
        applyStageAspect();
        layout('mini');
        view.mini = { s: 1, tx: 0, ty: 0 };
        applyTransform('mini', true);
        if (p) focusPin('mini', p, true);
        host.classList.remove('ph-scene-swap');
      };
      imgEl.src = url;
      if (imgEl.complete && imgEl.naturalWidth) goMini();
      else imgEl.addEventListener('load', goMini, { once: true });
      if (modalOpen && modal && mImg) {
        const goModal = function () {
          if (disposed || myTok !== sceneTok || !modalOpen) return;
          if (mTitle) mTitle.textContent = sc.title || '';
          if (mFoot) mFoot.textContent = sc.credit || '';
          mImg.alt = sc.title || '';
          buildPins(mHs, mChips, 'm');
          layout('modal');
          view.modal = { s: 1, tx: 0, ty: 0 };
          applyTransform('modal', true);
          const pp = findPin(selected);
          if (pp) focusPin('modal', pp, true);
          if (mName) mName.textContent = pp ? pp.name : '';
          if (mDescTxt) { mDescTxt.textContent = pp ? pp.long : dd.modal; mDescTxt.classList.add('on'); }
          const root = modal;
          root.querySelectorAll('[data-ph-pin]').forEach(function (el) {
            const on = Number(el.getAttribute('data-ph-pin')) === selected;
            el.classList.toggle('on', on);
            if (el.classList.contains('ph-chip')) el.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          modal.classList.remove('ph-scene-swap');
        };
        mImg.src = url;
        if (mImg.complete && mImg.naturalWidth) goModal();
        else mImg.addEventListener('load', goModal, { once: true });
      }
    };
    setTimeout(afterFade, o.instant ? 0 : 180);
  }

  function toggleScene() {
    if (scenes.length < 2) return;
    setScene(scenes[sceneIdx === 0 ? 1 : 0].id);
  }

  /* ---------- 레이아웃·변환 ---------- */
  function container(key) { return key === 'modal' ? mView : viewEl; }
  function frame(key) { return key === 'modal' ? mFrame : frameEl; }
  function image(key) { return key === 'modal' ? mImg : imgEl; }

  function layout(key) {
    const c = container(key), f = frame(key), im = image(key);
    if (!c || !f || !im) return;
    const cw = c.clientWidth || 0, ch = c.clientHeight || 0;
    const iw = im.naturalWidth || 0, ih = im.naturalHeight || 0;
    if (!cw || !ch || !iw || !ih) return;
    let padT = 0, padB = 0;
    if (key === 'modal' && modal) {
      // 모달: 상단 타이틀 아래 ~ 하단 설명 패널 위 공간에 사진을 맞춘다
      try {
        const cr = c.getBoundingClientRect();
        const panel = modal.querySelector('.ph-m-panel');
        if (panel) padB = Math.max(0, Math.round(cr.bottom - panel.getBoundingClientRect().top)) + 8;
        const top = modal.querySelector('.ph-m-top');
        if (top) padT = Math.max(0, Math.round(top.getBoundingClientRect().bottom - cr.top)) + 8;
      } catch (err) {}
    }
    const availH = Math.max(100, ch - padT - padB);
    const r = Math.min(cw / iw, availH / ih);
    // .ph-frame(= .ph-hs 핀 좌표계)을 실제 <img> 렌더 크기·위치와 1:1로 맞춘다 — 레터박스는 프레임 밖 여백이 된다
    f.style.width = (iw * r).toFixed(2) + 'px';
    f.style.height = (ih * r).toFixed(2) + 'px';
    f.style.top = (padT + availH * 0.5).toFixed(2) + 'px';
    f.style.aspectRatio = iw + ' / ' + ih;
  }

  /* 스테이지·모달 뷰의 크기가 바뀌면(회전·전체 보기 전환·주소창 접힘 등) 프레임을 다시 실측해 핀 좌표를 고정 */
  let ro = null;
  function observeSize() {
    if (ro || typeof ResizeObserver === 'undefined') return;
    ro = new ResizeObserver(function () {
      if (disposed || !loaded) return;
      layout('mini'); applyTransform('mini', true);
      if (modalOpen) { layout('modal'); applyTransform('modal', true); }
    });
    try { if (viewEl) ro.observe(viewEl); if (mView) ro.observe(mView); } catch (e) {}
  }

  function applyTransform(key, instant) {
    const f = frame(key);
    if (!f) return;
    const v = view[key];
    f.classList.toggle('no-anim', !!instant);
    f.style.transform = 'translate(-50%, -50%) translate(' + v.tx.toFixed(3) + '%, ' + v.ty.toFixed(3) + '%) scale(' + v.s.toFixed(4) + ')';
    f.style.setProperty('--ph-zoom', v.s.toFixed(4));
    if (instant) requestAnimationFrame(function () { if (f) f.classList.remove('no-anim'); });
  }

  function clampPan(v) {
    const lim = (v.s - 1) * 50;
    v.tx = clamp(v.tx, -lim, lim);
    v.ty = clamp(v.ty, -lim, lim);
  }

  function focusPin(key, pin, instant) {
    if (!pin) return;
    const s = clamp(key === 'modal' ? FOCUS_SCALE_MODAL : FOCUS_SCALE_MINI, SCALE_MIN, SCALE_MAX);
    const v = { s: s, tx: -(pin.x - 50) * s, ty: -(pin.y - 50) * s };
    clampPan(v);
    view[key] = v;
    layout(key);
    applyTransform(key, instant);
  }

  function resetFocus(key) {
    const pin = findPin(selected) || pins[0];
    if (pin) focusPin(key, pin);
  }

  function zoomBy(key, factor, cx, cy) {
    const v = view[key];
    const s0 = v.s;
    const s1 = clamp(s0 * factor, SCALE_MIN, SCALE_MAX);
    if (s1 === s0) return;
    v.tx += (cx || 0) * (s0 - s1);
    v.ty += (cy || 0) * (s0 - s1);
    v.s = s1;
    clampPan(v);
    applyTransform(key, false);
  }

  /* ---------- 핀·칩·설명 ---------- */
  function buildPins(rootPins, rootChips, prefix) {
    if (rootPins) rootPins.innerHTML = '';
    if (rootChips) rootChips.innerHTML = '';
    pins.forEach(function (p) {
      if (rootPins) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ph-pin'; b.setAttribute('data-ph-pin', String(p.id));
        b.setAttribute('aria-label', p.id + '번 지점 — ' + p.name);
        b.style.left = p.x + '%'; b.style.top = p.y + '%';
        b.textContent = String(p.id);
        rootPins.appendChild(b);
      }
      if (rootChips) {
        const c = document.createElement('button');
        c.type = 'button'; c.className = 'ph-chip'; c.setAttribute('data-ph-pin', String(p.id));
        c.setAttribute('role', 'tab'); c.setAttribute('aria-selected', 'false');
        c.innerHTML = '<b>' + p.id + '</b> ' + p.label + (p.enterScene ? ' <span class="ph-chip-go" aria-hidden="true">→</span>' : '');
        rootChips.appendChild(c);
      }
    });
  }

  function setDesc(text, name, instant) {
    const tx = descTxtEl, nm = nameEl;
    if (!tx) return;
    if (tx.textContent === text && (!nm || nm.textContent === (name || ''))) {
      tx.classList.add('on'); if (nm) nm.classList.add('on');
      return;
    }
    if (instant) { tx.textContent = text; tx.classList.add('on'); if (nm) { nm.textContent = name || ''; nm.classList.add('on'); } return; }
    tx.classList.remove('on'); if (nm) nm.classList.remove('on');
    descTok++; const tok = descTok;
    setTimeout(function () {
      if (descTok !== tok || disposed) return;
      tx.textContent = text; tx.classList.add('on');
      if (nm) { nm.textContent = name || ''; nm.classList.add('on'); }
    }, 140);
  }

  function refreshSelUI() {
    const p = findPin(selected);
    const sc = curScene();
    markPinSelection();
    const dd = (sc && sc.defaultDesc) || { mini: '', modal: '' };
    setDesc(p ? p.short : dd.mini, p ? p.name : (sc ? sc.title : ''), false);
    if (modalOpen) {
      if (mName) mName.textContent = p ? p.name : '';
      if (mDescTxt) { mDescTxt.textContent = p ? p.long : dd.modal; mDescTxt.classList.add('on'); }
    }
  }

  function selectPin(n, instant, noEnter, noToggle) {
    makeActive();
    if (!loaded) return;
    const p = findPin(n);
    if (!p) return;
    if (p.enterScene && !noEnter) { setScene(p.enterScene); return; }
    // 이미 선택된 핀·칩을 한 번 더 탭하면 선택을 풀고 1.0× 전체 보기로 돌아간다
    if (!noToggle && isFocused() && selected === n) { clearSelection(); return; }
    selected = n;
    refreshSelUI();
    focusPin('mini', p, instant);
    if (modalOpen) {
      const pm = findPin(selected);
      focusPin('modal', pm, instant);
    }
  }

  /* ---------- 로드 ---------- */
  function fail(msg) {
    loadError = msg; loading = false;
    if (loadEl) loadEl.textContent = '사진을 불러오지 못했어요';
    host.classList.add('ph-fallback');
  }

  function preloadScenes() {
    scenes.forEach(function (sc) {
      if (!sc.src) return;
      try { const im = new Image(); im.src = srcUrlOf(sc); } catch (e) {}
    });
  }

  function onData(json) {
    if (disposed) return;
    item = json && json.items ? json.items[id] : null;
    if (!item) { fail('item'); return; }
    scenes = normalizeScenes(item);
    sceneIdx = 0;
    const sc = curScene();
    pins = (sc.pins || []).map(function (p) { return Object.assign({}, p); });
    ensureSceneUI();
    applySceneMeta();
    imgEl.src = srcUrl();
    const ready = function () {
      if (disposed || loaded) return;
      loaded = true; loading = false;
      if (loadEl) loadEl.hidden = true;
      host.classList.add('ar-loaded');
      buildPins(pinsBox, chipsEl);
      syncSceneToggleUI();
      applyStageAspect();
      layout('mini');
      applyTransform('mini', true);
      const dd = sc.defaultDesc || { mini: '', modal: '' };
      setDesc(dd.mini, '', true);
      if (descTxtEl) descTxtEl.classList.add('on');
      preloadScenes();
    };
    if (imgEl.complete && imgEl.naturalWidth) ready();
    else {
      imgEl.addEventListener('load', ready);
      imgEl.addEventListener('error', function () { if (!loaded) fail('image'); });
    }
  }

  function ensureLoaded() {
    if (disposed || loading || loaded || loadError) return;
    if (DATA) { onData(DATA); return; }
    loading = true;
    loadData(opts.version).then(onData).catch(function () {
      DATA_PROMISE = null;
      if (loadEl && !loaded) { loadEl.hidden = false; }
      if (!item) fail('data');
    });
  }

  /* ---------- 모달 ---------- */
  function setPanelLock(lock) {
    if (lock) document.addEventListener('keydown', onModalKey, true);
    else document.removeEventListener('keydown', onModalKey, true);
  }
  function onModalKey(e) {
    if (!modalOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeModal(); return; }
    if (e.key === '+' || e.key === '=') { e.preventDefault(); e.stopPropagation(); zoomBy('modal', 1.15); return; }
    if (e.key === '-') { e.preventDefault(); e.stopPropagation(); zoomBy('modal', 1 / 1.15); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault(); e.stopPropagation();
      const ids = pins.map(function (p) { return p.id; });
      const i = ids.indexOf(selected);
      const ni = (i + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length;
      selectPin(ids[ni], false, false, true);
      return;
    }
    e.stopPropagation();
  }

  function buildModalContent() {
    if (!modal) return;
    const sc = curScene();
    const title = (sc && sc.title) || (item && item.title) || '실사 사진';
    modal.setAttribute('aria-label', title + ' — 크게 보기');
    if (mTitle) mTitle.textContent = title;
    if (mFoot) mFoot.textContent = (sc && sc.credit) || '';
    if (mImg) { mImg.alt = title; mImg.src = srcUrl(); }
    buildPins(mHs, mChips, 'm');
  }

  function openModal() {
    makeActive();
    if (!modal || !mView || disposed || modalOpen) return;
    if (!loaded) { ensureLoaded(); return; }
    const otherAr = document.getElementById('ar3d-modal');
    if (otherAr && !otherAr.hidden) { const b = document.getElementById('ar3d-close'); if (b) b.click(); }
    const otherCr = document.getElementById('cr3d-modal');
    if (otherCr && !otherCr.hidden) { const b2 = document.getElementById('cr3d-close'); if (b2) b2.click(); }
    const otherT = document.getElementById('t3d-modal');
    if (otherT && !otherT.hidden) { const b3 = document.getElementById('t3d-close'); if (b3) b3.click(); }
    modalOpen = true;
    view.modal = { s: 1, tx: 0, ty: 0 };
    ensureSceneUI();
    buildModalContent();
    modal.hidden = false;
    modal.classList.remove('open');
    void modal.offsetWidth;
    modal.classList.add('open');
    syncSceneToggleUI();
    bindGestures();
    setPanelLock(true);
    // 핀을 아직 안 골랐으면 1번 핀을 선택해 모달 이름·설명이 서로 맞게
    if (!selected && pins.length) selected = pins[0].id;
    const pin = findPin(selected) || pins[0];
    const afterImg = function () {
      if (disposed || !modalOpen) return;
      layout('modal');
      view.modal = { s: 1, tx: 0, ty: 0 };
      applyTransform('modal', true);
      if (pin) focusPin('modal', pin, false);
      refreshSelUI();
      if (mDescTxt) { mDescTxt.textContent = pin ? pin.long : (((curScene() || {}).defaultDesc || {}).modal || ''); mDescTxt.classList.add('on'); }
    };
    if (mImg && mImg.complete && mImg.naturalWidth) afterImg();
    else if (mImg) { mImg.addEventListener('load', afterImg, { once: true }); }
    else afterImg();
    refreshSelUI();
  }

  function closeModal(silent) {
    if (!modalOpen || !modal || modal.hidden) return;
    modalOpen = false;
    modal.hidden = true;
    modal.classList.remove('open', 'ph-scene-swap');
    unbindGestures();
    ptr.clear(); drag = null; pinch = null;
    setPanelLock(false);
  }

  /* ---------- 모달 사진 핀치·드래그 ---------- */
  let tapInfo = null;
  function onDown(e) {
    if (!modalOpen) return;
    if (e.target && e.target.closest && e.target.closest('[data-ph-pin]')) return;
    e.preventDefault(); e.stopPropagation();
    try { mView.setPointerCapture(e.pointerId); } catch (err) {}
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptr.size === 1) {
      drag = { x: e.clientX, y: e.clientY };
      tapInfo = { x: e.clientX, y: e.clientY, ok: true };
      if (mFrame) mFrame.classList.add('no-anim');
    } else if (ptr.size === 2) {
      drag = null;
      tapInfo = null;
      const a = Array.from(ptr.values());
      pinch = { d0: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, s0: view.modal.s };
    }
  }
  function onMove(e) {
    if (!modalOpen || !ptr.has(e.pointerId)) return;
    e.preventDefault(); e.stopPropagation();
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const v = view.modal;
    if (ptr.size === 2 && pinch) {
      const a = Array.from(ptr.values());
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      v.s = clamp(pinch.s0 * (d / pinch.d0), SCALE_MIN, SCALE_MAX);
      clampPan(v);
      applyTransform('modal', true);
      return;
    }
    if (drag && mFrame) {
      if (tapInfo && (Math.abs(e.clientX - tapInfo.x) + Math.abs(e.clientY - tapInfo.y) > 8)) tapInfo.ok = false;
      const w = mFrame.clientWidth || 1, h = mFrame.clientHeight || 1;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      v.tx += dx / w * 100;
      v.ty += dy / h * 100;
      clampPan(v);
      applyTransform('modal', true);
    }
  }
  function onUp(e) {
    if (ptr.has(e.pointerId)) ptr.delete(e.pointerId);
    if (ptr.size === 1) {
      const rest = Array.from(ptr.values())[0];
      drag = { x: rest.x, y: rest.y };
      pinch = null;
    } else if (ptr.size === 0) {
      const wasTap = !!(tapInfo && tapInfo.ok);
      drag = null; pinch = null; tapInfo = null;
      if (mFrame) mFrame.classList.remove('no-anim');
      // 사진 배경을 탭하면 선택 해제 + 1.0× 전체 보기로 복귀
      if (wasTap && isFocused()) clearSelection();
    }
  }
  function onWheel(e) {
    if (!modalOpen) return;
    e.preventDefault(); e.stopPropagation();
    zoomBy('modal', Math.exp(-e.deltaY * 0.0012));
  }
  function onDbl(e) {
    if (!modalOpen) return;
    if (e.target && e.target.closest && e.target.closest('[data-ph-pin]')) return;
    e.preventDefault(); e.stopPropagation();
    resetFocus('modal');
  }

  function bindGestures() {
    if (!mView || gesturesBound) return;
    gesturesBound = true;
    mView.addEventListener('pointerdown', onDown);
    mView.addEventListener('pointermove', onMove);
    mView.addEventListener('pointerup', onUp);
    mView.addEventListener('pointercancel', onUp);
    mView.addEventListener('wheel', onWheel, { passive: false });
    mView.addEventListener('dblclick', onDbl);
  }
  function unbindGestures() {
    if (!mView || !gesturesBound) return;
    gesturesBound = false;
    mView.removeEventListener('pointerdown', onDown);
    mView.removeEventListener('pointermove', onMove);
    mView.removeEventListener('pointerup', onUp);
    mView.removeEventListener('pointercancel', onUp);
    mView.removeEventListener('wheel', onWheel);
    mView.removeEventListener('dblclick', onDbl);
  }

  /* ---------- 바인딩 ---------- */
  function onHostClick(e) {
    if (!e.target || !e.target.closest) return;
    if (e.target.closest('[data-ph-reset]')) { e.preventDefault(); e.stopPropagation(); clearSelection(); return; }
    const sb = e.target.closest('[data-ph-scene]');
    if (sb) { e.preventDefault(); e.stopPropagation(); setScene(sb.getAttribute('data-ph-scene')); return; }
    if (e.target.closest('[data-ph-cta]')) { e.preventDefault(); e.stopPropagation(); toggleScene(); return; }
    if (e.target.closest('[data-ph-expand]')) { e.preventDefault(); e.stopPropagation(); openModal(); return; }
    const b = e.target.closest('[data-ph-pin]');
    if (b) { e.preventDefault(); e.stopPropagation(); selectPin(Number(b.getAttribute('data-ph-pin'))); return; }
    // 사진 배경 탭 → 선택 해제 + 1.0× 전체 보기
    if (isFocused() && e.target.closest('[data-ph-view]')) { e.preventDefault(); e.stopPropagation(); clearSelection(); }
  }
  function onModalClick(e) {
    if (!modalOpen || !e.target || !e.target.closest) return;
    if (e.target.closest('[data-ph-reset]')) { e.preventDefault(); e.stopPropagation(); clearSelection(); return; }
    const sb = e.target.closest('[data-ph-scene]');
    if (sb) { e.preventDefault(); e.stopPropagation(); setScene(sb.getAttribute('data-ph-scene')); return; }
    if (e.target.closest('[data-ph-cta]')) { e.preventDefault(); e.stopPropagation(); toggleScene(); return; }
    const b = e.target.closest('[data-ph-pin]');
    if (b) { e.preventDefault(); e.stopPropagation(); selectPin(Number(b.getAttribute('data-ph-pin'))); }
  }
  function onCloseClick(e) { if (!modalOpen) return; e.preventDefault(); e.stopPropagation(); closeModal(); }
  function onResize() {
    layout('mini'); applyTransform('mini', true);
    if (modalOpen) { layout('modal'); applyTransform('modal', true); }
  }

  ensureResetUI();
  host.addEventListener('click', onHostClick);
  if (modal) modal.addEventListener('click', onModalClick);
  if (closeBtn) closeBtn.addEventListener('click', onCloseClick);
  window.addEventListener('resize', onResize);
  observeSize();

  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { ensureLoaded(); io.disconnect(); } });
    }, { threshold: 0.05 });
    io.observe(host);
  } else {
    ensureLoaded();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (modalOpen) { try { closeModal(true); } catch (e) {} }
    host.removeEventListener('click', onHostClick);
    if (modal) {
      modal.removeEventListener('click', onModalClick);
      modal.querySelectorAll('.ph-scenetog').forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
      modal.querySelectorAll('[data-ph-cta]').forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
      modal.querySelectorAll('[data-ph-reset]').forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
    }
    if (closeBtn) closeBtn.removeEventListener('click', onCloseClick);
    window.removeEventListener('resize', onResize);
    if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; }
    unbindGestures();
  }

  selfApi = {
    host: host,
    dispose: dispose,
    openModal: openModal,
    closeModal: function () { closeModal(false); },
    resetFocus: function () { resetFocus(modalOpen ? 'modal' : 'mini'); },
    clearSelection: clearSelection,
    selectPin: selectPin,
    setScene: setScene,
    toggleScene: toggleScene,
    getState: function () {
      const sc = curScene();
      const ctaEl = host.querySelector('[data-ph-cta]');
      return {
        mounted: !disposed, loaded: loaded, loading: loading, error: loadError,
        photoId: id, selected: selected, focused: isFocused(), pinCount: pins.length,
        resetVisible: !!(host.querySelector('[data-ph-reset]') && !host.querySelector('[data-ph-reset]').hidden),
        modalResetVisible: !!(modal && modal.querySelector('[data-ph-reset]') && !modal.querySelector('[data-ph-reset]').hidden),
        mode: modalOpen ? 'modal' : 'mini', modalOpen: modalOpen,
        scene: sc ? sc.id : '', scenes: scenes.map(function (s) { return s.id; }),
        sceneLabel: sc ? (sc.label || '') : '',
        title: sc ? (sc.title || '') : '',
        cta: (ctaEl && !ctaEl.hidden) ? ctaEl.textContent : '',
        pins: pins.map(function (p) { return { id: p.id, x: p.x, y: p.y, label: p.label, on: p.id === selected }; }),
        descText: descTxtEl ? descTxtEl.textContent : '',
        descOn: descTxtEl ? descTxtEl.classList.contains('on') : false,
        descName: nameEl ? nameEl.textContent : '',
        modalDescText: (modalOpen && mDescTxt) ? mDescTxt.textContent : '',
        chips: labelsOf(chipsEl), modalChips: labelsOf(mChips),
        sceneToggles: Array.prototype.slice.call(host.querySelectorAll('.ph-sbtn')).map(function (b) { return b.textContent; }),
        scale: Math.round(view[modalOpen ? 'modal' : 'mini'].s * 1000) / 1000,
        t: [Math.round(view[modalOpen ? 'modal' : 'mini'].tx * 100) / 100, Math.round(view[modalOpen ? 'modal' : 'mini'].ty * 100) / 100],
        imgLoaded: !!(imgEl && imgEl.complete && imgEl.naturalWidth > 0),
        imgNatural: imgEl ? [imgEl.naturalWidth || 0, imgEl.naturalHeight || 0] : [0, 0],
        src: imgEl ? imgEl.getAttribute('src') || '' : '',
        kicker: kickerEl ? kickerEl.textContent : '',
        credit: creditEl ? creditEl.textContent : ''
      };
    }
  };
  return selfApi;
}

function labelsOf(el) {
  if (!el) return [];
  return Array.prototype.slice.call(el.querySelectorAll('.ph-chip')).map(function (c) { return c.textContent.replace(/\s+/g, ' ').trim(); });
}

export function mount(host, opts) {
  if (!host) return null;
  const inst = createApp(host, opts);
  instances.push(inst);
  active = inst;
  return inst;
}
export function unmountCard() {
  instances.forEach(function (i) { try { i.dispose(); } catch (e) {} });
  instances = [];
  active = null;
}
export function openModal() { if (active) active.openModal(); }
export function closeModal() { if (active) active.closeModal(); }
export function resetFocus() { if (active) active.resetFocus(); }
export function selectPin(n) { if (active) active.selectPin(n); }
export function clearSelection() { if (active) active.clearSelection(); }
export function setScene(id) { if (active) active.setScene(id); }
export function getState() { return active ? active.getState() : { mounted: false }; }

if (typeof window !== 'undefined') {
  window.BDPhotoHotspot = {
    mount: mount, unmountCard: unmountCard, openModal: openModal, closeModal: closeModal,
    resetFocus: resetFocus, clearSelection: clearSelection, selectPin: selectPin, setScene: setScene, getState: getState
  };
}
