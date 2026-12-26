/* ============================================================
   천지창조 인터랙티브 3D — 성경 도슨트 01 · 원역사 (r01) '창조' 섹션 전용
   ------------------------------------------------------------------
   · Three.js r170 (assets/vendor/three.module.min.js, MIT) 를 r01 창조 카드가
     렌더될 때만 동적 import 로 지연 로드한다(초기 로딩 0).
   · 매트 블랙 + 샴페인 골드. 0 혼돈 → 1일 빛 → 2일 궁창 → 3일 땅과 바다 →
     4일 해·달·별 → 5·6일 생명·안식.
   · 미니 카드와 '3D 크게 보기' 모달은 WebGLRenderer / 캔버스 하나를 공유한다
     (모달을 열면 캔버스를 모달 스테이지로 옮겨 붙이고, 닫으면 카드로 되돌린다).
   · 모든 카드/모달 문구는 매 단계마다 영화 자막처럼 페이드아웃 → 페이드인(0.45s).
   · 무사견: 아래 자막·팩트는 개역한글(1961) 창세기 1:1~2:3 의 기록만 옮긴 것.
   ============================================================ */
import * as THREE from './vendor/three.module.min.js';

export const CR_STAGES = [
  {
    id: 0, chip: '혼돈', day: '혼돈과 공허',
    quote: '“땅이 혼돈하고 공허하며”', ref: '창세기 1:2',
    fact: '아직 땅은 질서 없이 텅 비어 있고, 어둠이 깊은 물 위에 덮여 있었습니다.'
  },
  {
    id: 1, chip: '1일', day: '1일 · 빛',
    quote: '“빛이 있으라”', ref: '창세기 1:3~5',
    fact: '“빛이 있으라” 하시매 빛이 있었고, 빛과 어둠이 갈라져 낮과 밤이 되었습니다.'
  },
  {
    id: 2, chip: '2일', day: '2일 · 궁창',
    quote: '“물 가운데 궁창이 있어”', ref: '창세기 1:6~8',
    fact: '물 가운데 궁창이 놓여 위의 물과 아래의 물로 나뉘고, 궁창은 하늘이라 불렸습니다.'
  },
  {
    id: 3, chip: '3일', day: '3일 · 땅과 바다',
    quote: '“뭍이 드러나라”', ref: '창세기 1:9~13',
    fact: '물이 한곳으로 모이고 마른 땅이 드러나, 땅이 풀과 열매 맺는 나무를 냈습니다.'
  },
  {
    id: 4, chip: '4일', day: '4일 · 해와 달과 별',
    quote: '“두 큰 광명을 만드사”', ref: '창세기 1:14~19',
    fact: '해와 달과 별이 하늘의 궁창에 놓여 낮과 밤을 주관하게 했습니다.'
  },
  {
    id: 5, chip: '5·6일', day: '5·6일 · 생명과 안식',
    quote: '“우리의 형상을 따라”', ref: '창세기 1:26~2:3',
    fact: '새와 물고기, 짐승과 사람이 차례로 지어졌고, 일곱째 날 하나님이 쉬셨습니다.'
  }
];

/* ---------- 공용 GLSL: 3D 심플렉스 노이즈(Ashima Arts / Stefan Gustavson, MIT) + fbm ---------- */
const NOISE_GLSL = `
vec3 cr_mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 cr_mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 cr_permute(vec4 x) { return cr_mod289(((x * 34.0) + 1.0) * x); }
vec4 cr_taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = cr_mod289(i);
  vec4 p = cr_permute(cr_permute(cr_permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = cr_taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
float fbm4(vec3 p) {
  float s = 0.0, a = 0.5;
  s += a * snoise(p); p = p * 2.03 + 11.7; a *= 0.5;
  s += a * snoise(p); p = p * 2.01 + 5.3;  a *= 0.5;
  s += a * snoise(p); p = p * 1.99 + 3.1;  a *= 0.5;
  s += a * snoise(p);
  return s * 0.5 + 0.5;
}
float fbm2(vec3 p) {
  float s = 0.0, a = 0.5;
  s += a * snoise(p); p = p * 2.03 + 7.9; a *= 0.5;
  s += a * snoise(p);
  return s * 0.5 + 0.5;
}
`;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ss = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoothStepJS = (a, b, x) => ss(a, b, x);

/* ============================================================
   createApp — 카드 하나(host)에 붙는 컨트롤러
   ============================================================ */
function createApp(host) {
  const modal = document.getElementById('cr3d-modal');
  const modalStage = document.getElementById('cr3d-m-stage');
  const modalSub = document.getElementById('cr3d-m-sub');
  const modalDay = document.getElementById('cr3d-m-day');
  const modalFact = document.getElementById('cr3d-m-fact');
  const modalPanel = document.getElementById('cr3d-m-panel');
  const modalCloseBtn = document.getElementById('cr3d-close');
  const modalChips = document.getElementById('cr3d-m-chips');

  const miniStage = host.querySelector('[data-cr-stage]');
  const miniSub = host.querySelector('[data-cr-sub]');
  const miniHint = host.querySelector('[data-cr-hint]');
  const miniNext = host.querySelector('[data-cr-next]');
  const miniFlash = host.querySelector('[data-cr-flash]');
  const miniExpand = host.querySelector('[data-cr-expand]');
  const miniChips = host.querySelector('[data-cr-chips]');

  const placeholder = host.querySelector('[data-cr-canvas]');
  const canvas = document.createElement('canvas');
  canvas.className = 'cr-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  if (placeholder && placeholder.parentNode) placeholder.parentNode.replaceChild(canvas, placeholder);
  else miniStage.insertBefore(canvas, miniStage.firstChild);

  let disposed = false;
  let stage = 0;
  let uCur = 0;
  let uTarget = 0;
  let mode = 'mini';
  let inView = true;
  let rafId = 0;
  let lastT = 0;
  let frames = 0;
  let burstT = -1;          // 초 단위 진행( -1 = 비활성 )
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let adaptScale = 1;          // 저사양 기기에서만 1→0.8 로 한 번 낮춤(하한 1.5×0.8≈1.2)
  const ADAPTIVE_ON = !(typeof navigator !== 'undefined' && navigator.webdriver);
  let width = 1, height = 1;
  let baseDist = 5.8;
  let gl = null;            // 씬 객체 묶음 (생성 실패 시 null)
  let ro = null, io = null;
  let contextLost = false;

  /* ---------- 카메라·조작 상태 ---------- */
  const cam = {
    yaw: 0.52, pitch: 0.14, zoom: 1.0,
    vyaw: 0, vpitch: 0,
    idle: 0
  };
  const ZOOM_MIN = 0.62, ZOOM_MAX = 2.3;

  const subTimers = new WeakMap();

  /* ---------- 단계 → DOM ---------- */
  function updateStageDom(opts) {
    const st = CR_STAGES[stage];
    host.setAttribute('data-stage', String(stage));
    host.setAttribute('aria-label', '천지창조 인터랙티브 3D — ' + st.day);
    [miniChips, modalChips].forEach(function (box) {
      if (!box) return;
      box.querySelectorAll('[data-cr-stage-btn]').forEach(function (b) {
        const on = Number(b.getAttribute('data-cr-stage-btn')) === stage;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
    if (miniNext) miniNext.textContent = stage === CR_STAGES.length - 1 ? '처음으로 ↺' : '다음 날 ›';
    if (modalDay) modalDay.textContent = st.day;
    if (modalFact) modalFact.textContent = st.fact;
    const snap = !!(opts && opts.snap);
    fadeSub(miniSub, st.quote, st.ref, snap);
    fadeSub(modalSub, st.quote, st.ref, snap);
    if (miniHint) miniHint.setAttribute('aria-hidden', stage === 0 ? 'false' : 'true');
  }

  /* 자막: 스르륵 페이드아웃(0.45s) → 구절 교체 → 스르륵 페이드인 */
  function fadeSub(el, q, r, snap) {
    if (!el) return;
    const old = subTimers.get(el);
    if (old) clearTimeout(old);
    const wasOn = el.classList.contains('on');
    if (snap) {
      el.classList.remove('on');
      const qe = el.querySelector('[data-cr-q]'), re = el.querySelector('[data-cr-r]');
      if (qe) qe.textContent = q;
      if (re) re.textContent = r;
      void el.offsetWidth;
      requestAnimationFrame(function () { el.classList.add('on'); });
      return;
    }
    if (!wasOn) {
      // 처음 표시 — 페이드인만
      const qe = el.querySelector('[data-cr-q]'), re = el.querySelector('[data-cr-r]');
      if (qe) qe.textContent = q;
      if (re) re.textContent = r;
      void el.offsetWidth;
      requestAnimationFrame(function () { el.classList.add('on'); });
      return;
    }
    el.classList.remove('on');
    const timer = setTimeout(function () {
      const qe = el.querySelector('[data-cr-q]'), re = el.querySelector('[data-cr-r]');
      if (qe) qe.textContent = q;
      if (re) re.textContent = r;
      void el.offsetWidth;
      requestAnimationFrame(function () { el.classList.add('on'); });
    }, 450);
    subTimers.set(el, timer);
  }

  function setStage(next, opts) {
    const s = ((Math.round(next) % CR_STAGES.length) + CR_STAGES.length) % CR_STAGES.length;
    const prev = stage;
    stage = s;
    uTarget = s;
    if (s === 1 && prev !== 1) {
      triggerBurst();
      if (miniFlash) {
        miniFlash.classList.remove('go');
        void miniFlash.offsetWidth;
        miniFlash.classList.add('go');
      }
    }
    updateStageDom(opts);
  }
  function triggerBurst() {
    burstT = 0;
  }

  /* ---------- 모달 ---------- */
  function setPanelHeightVar() {
    if (!modal || !modalPanel) return;
    const h = modalPanel.getBoundingClientRect().height || 0;
    modal.style.setProperty('--cr-panel-h', Math.round(h) + 'px');
  }
  function openModal() {
    if (!modal || !modalStage || disposed) return;
    if (isModalOpen()) return;
    mode = 'modal';
    cam.idle = 0;
    cam.vyaw = 0; cam.vpitch = 0;
    modal.hidden = false;
    modal.classList.remove('open');
    void modal.offsetWidth;
    modal.classList.add('open');
    modalStage.appendChild(canvas);
    setPanelHeightVar();
    bindModalGestures();
    resize();
    updateStageDom({ snap: true });
    setTabLock(true);
    startLoopIfNeeded();
    const hint = modal.querySelector('.cr3d-m-hint');
    if (hint) hint.classList.remove('fade');
  }
  let modalOpen = false;
  function closeModal(silent) {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modal.classList.remove('open');
    unbindModalGestures();
    mode = 'mini';
    if (miniStage) miniStage.insertBefore(canvas, miniStage.firstChild);
    resize();
    updateStageDom({ snap: true });
    setTabLock(false);
    if (!silent) startLoopIfNeeded();
  }
  function isModalOpen() { return !!modal && !modal.hidden; }

  function setTabLock(lock) {
    modalOpen = lock;
    if (lock) {
      document.addEventListener('keydown', onModalKey, true);
    } else {
      document.removeEventListener('keydown', onModalKey, true);
    }
  }
  function onModalKey(e) {
    if (!isModalOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeModal(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); setStage(stage + 1); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); setStage(stage - 1); return; }
    // 모달이 열려 있는 동안 뷰어(페이지 넘김 등) 단축키를 막는다
    e.stopPropagation();
  }

  /* ---------- 포인터 제스처(모달: 360° 회전 · 핀치 줌 · 관성) ---------- */
  const ptrs = new Map();
  let dragging = false, pinchDist = 0, pinchZoom0 = 1, moved = 0, lastX = 0, lastY = 0, lastMoveT = 0;
  let gesturesBound = false;

  function bindModalGestures() {
    if (!modalStage || gesturesBound) return;
    gesturesBound = true;
    modalStage.addEventListener('pointerdown', onPtrDown);
    modalStage.addEventListener('pointermove', onPtrMove);
    modalStage.addEventListener('pointerup', onPtrUp);
    modalStage.addEventListener('pointercancel', onPtrUp);
    modalStage.addEventListener('wheel', onWheel, { passive: false });
  }
  function unbindModalGestures() {
    if (!modalStage || !gesturesBound) return;
    gesturesBound = false;
    modalStage.removeEventListener('pointerdown', onPtrDown);
    modalStage.removeEventListener('pointermove', onPtrMove);
    modalStage.removeEventListener('pointerup', onPtrUp);
    modalStage.removeEventListener('pointercancel', onPtrUp);
    modalStage.removeEventListener('wheel', onWheel);
    ptrs.clear();
    dragging = false;
  }
  function onPtrDown(e) {
    if (e.target && e.target.closest && e.target.closest('#cr3d-close, #cr3d-m-panel')) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { modalStage.setPointerCapture(e.pointerId); } catch (err) {}
    cam.idle = 0; cam.vyaw = 0; cam.vpitch = 0;
    if (ptrs.size === 1) {
      dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
      lastMoveT = (typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now();
    } else if (ptrs.size === 2) {
      dragging = false;
      const a = Array.from(ptrs.values());
      pinchDist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      pinchZoom0 = cam.zoom;
    }
  }
  function onPtrMove(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      const a = Array.from(ptrs.values());
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      cam.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, pinchZoom0 * (d / pinchDist)));
      cam.idle = 0;
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    const now = (typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now();
    const dtm = Math.max(1, now - lastMoveT) / 1000;
    lastX = e.clientX; lastY = e.clientY; lastMoveT = now;
    moved += Math.abs(dx) + Math.abs(dy);
    cam.yaw -= dx * 0.0062;
    cam.pitch = Math.max(-1.05, Math.min(1.15, cam.pitch + dy * 0.0052));
    cam.vyaw = (-dx * 0.0062) / dtm;
    cam.vpitch = (dy * 0.0052) / dtm;
    cam.idle = 0;
  }
  function onPtrUp(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    try { modalStage.releasePointerCapture(e.pointerId); } catch (err) {}
    if (ptrs.size === 0) {
      dragging = false;
      // 오래 멈춰 있었다면 관성 0 (이벤트 타임스탬프 기준 — 렌더가 무거운 기기에서도 왜곡 없음)
      const nowTs = (typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now();
      if (nowTs - lastMoveT > 110) { cam.vyaw = 0; cam.vpitch = 0; }
      cam.vyaw = Math.max(-4.5, Math.min(4.5, cam.vyaw));
      cam.vpitch = Math.max(-3.5, Math.min(3.5, cam.vpitch));
    } else if (ptrs.size === 1) {
      const a = Array.from(ptrs.values())[0];
      dragging = true; lastX = a.x; lastY = a.y; moved = 0;
      lastMoveT = (typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now();
    }
  }
  function onWheel(e) {
    if (!isModalOpen()) return;
    e.preventDefault();
    cam.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, cam.zoom * Math.exp(-e.deltaY * 0.0012)));
    cam.idle = 0;
  }

  /* ============================================================
     3D 씬
     ============================================================ */
  function buildScene() {
    const renderer = new THREE.WebGLRenderer({
      canvas: canvas, antialias: false, alpha: false, depth: false, stencil: false,
      powerPreference: 'high-performance'
    });
    renderer.setClearColor(0x020203, 1);
    renderer.autoClear = true;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 420);

    /* ---------- 공유 유니폼 ---------- */
    const U = {
      uTime: { value: 0 },
      uDay: { value: 0 }, uOcean: { value: 0 }, uAtmo: { value: 0 }, uLand: { value: 0 },
      uVeg: { value: 0 }, uCosmos: { value: 0 }, uLife: { value: 0 }, uHalo: { value: 0 }, uCore: { value: 0 },
      uNebula: { value: 1 }, uGalaxy: { value: 0.35 }, uAbyss: { value: 1 },
      uBurst: { value: -1 }, uDpr: { value: dpr },
      uPxScale: { value: 1000 }, uPointK: { value: 1.35 },
      uLightDir: { value: new THREE.Vector3(-0.72, 0.45, 0.40).normalize() }
    };

    /* ---------- 1. 은하 배경 (구 안쪽) ---------- */
    const bgMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: {
        uTime: U.uTime, uGalaxy: U.uGalaxy, uAbyss: U.uAbyss
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        precision highp float;
        varying vec3 vDir;
        uniform float uTime, uGalaxy, uAbyss;
        ${NOISE_GLSL}
        void main() {
          vec3 d = normalize(vDir);
          vec3 gn = normalize(vec3(0.36, 0.88, -0.30));
          float bd = dot(d, gn);
          float band = exp(-bd * bd * 6.5);
          float n = fbm4(d * 2.4 + vec3(1.7, 9.2, 3.4));
          float n2 = fbm2(d * 4.8 + vec3(-3.0, 2.0, 7.0));
          float wisp = smoothstep(0.34, 0.88, n);
          vec3 col = vec3(0.0011, 0.0013, 0.0026);
          col += vec3(0.0045, 0.0085, 0.0320) * wisp * band * (0.30 + 0.70 * n2) * uGalaxy;
          col += vec3(0.0700, 0.0450, 0.0165) * smoothstep(0.54, 0.96, n2) * band * (0.35 + 0.65 * wisp) * uGalaxy * 0.85;
          col += vec3(0.0120, 0.0080, 0.0200) * (1.0 - band) * smoothstep(0.48, 0.94, n) * (0.5 + 0.5 * n2) * uGalaxy;
          // 0일 혼돈 — 빛 없는 흑암, 아주 어두운 먹빛 심연의 미세한 일렁임만 (반짝이는 입자 없음)
          float ab = smoothstep(0.38, 0.95, n) * (0.55 + 0.45 * sin(uTime * 0.12 + d.x * 2.4 + d.y * 1.7));
          col += vec3(0.0024, 0.0032, 0.0056) * ab * (0.55 + 0.45 * n2) * uAbyss;
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const bg = new THREE.Mesh(new THREE.SphereGeometry(150, 64, 48), bgMat);
    bg.renderOrder = -100;
    bg.frustumCulled = false;
    scene.add(bg);

    /* ---------- 2. 중심 구체 (고세그먼트 128×128) ---------- */
    const sphereMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.uTime, uDay: U.uDay, uOcean: U.uOcean, uLand: U.uLand, uVeg: U.uVeg,
        uCosmos: U.uCosmos, uLife: U.uLife, uAtmo: U.uAtmo, uHalo: U.uHalo,
        uLightDir: U.uLightDir
      },
      vertexShader: `
        varying vec3 vDir; varying vec3 vN; varying vec3 vWp;
        void main() {
          vDir = normalize(position);
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWp = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        precision highp float;
        varying vec3 vDir; varying vec3 vN; varying vec3 vWp;
        uniform float uTime, uDay, uOcean, uLand, uVeg, uCosmos, uLife, uAtmo, uHalo;
        uniform vec3 uLightDir;
        ${NOISE_GLSL}
        void main() {
          vec3 dir = normalize(vDir);
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vWp);
          vec3 L = normalize(uLightDir);
          float ndl = dot(N, L);
          float lit = smoothstep(-0.20, 0.50, ndl);
          float dayL = smoothstep(-0.30, 0.85, ndl);
          float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);

          // ---------- 대륙 프로시저럴 3D 노이즈 (픽셀 단위 평가 — 4옥타브 fbm + 단일 옥타브, 텍스처 0KB) ----------
          float n1 = fbm4(dir * 1.55 + vec3(3.1, 7.7, 1.3));
          float n2 = snoise(dir * 4.10 + vec3(-2.0, 5.0, 9.0) + n1 * 0.6) * 0.5 + 0.5;
          float elev = n1 * 0.72 + n2 * 0.28;
          float sea = mix(1.25, 0.545, smoothstep(0.03, 1.0, uLand));
          float h = elev - sea;
          // 화면공간 미분(fwidth)으로 해안선을 픽셀 폭만큼 안티앨리어싱 — 확대해도 계단/도트 없음
          float aa = max(fwidth(h) * 1.15, 0.0038);
          float land = smoothstep(0.0, aa * 1.7, h);
          float coast = smoothstep(0.0, aa, h) * (1.0 - smoothstep(aa * 1.7, aa * 7.0, h));

          // ---------- 1일 : 반쯤 따스한 낮, 반쯤 짙은 밤 ----------
          vec3 clayHi = vec3(1.00, 0.86, 0.62);
          vec3 clayLo = vec3(0.62, 0.38, 0.15);
          vec3 clay = mix(clayLo, clayHi, smoothstep(0.02, 0.92, ndl));
          clay *= 0.78 + 0.22 * dayL;
          clay *= 0.93 + 0.14 * n2;
          float term = smoothstep(-0.04, 0.26, lit) * (1.0 - smoothstep(0.26, 0.68, lit));
          clay += vec3(0.80, 0.46, 0.12) * term * 0.16;
          vec3 nightClay = vec3(0.0030, 0.0042, 0.0100) + vec3(0.030, 0.050, 0.110) * rim * 0.85;
          vec3 col = mix(nightClay, clay, lit * uDay);

          // ---------- 2일 : 사파이어 바다 ----------
          float wave = sin(dir.y * 22.0 + uTime * 0.8 + n1 * 5.0) * 0.5 + 0.5;
          float wave2 = sin(dir.x * 18.0 - uTime * 0.6 + n2 * 6.0) * 0.5 + 0.5;
          vec3 oceanDeep = vec3(0.004, 0.022, 0.085);
          vec3 oceanMid = vec3(0.014, 0.075, 0.250);
          vec3 oceanHi = vec3(0.070, 0.200, 0.520);
          float oT = clamp(smoothstep(-0.15, 1.0, ndl) * 0.74 + (wave * 0.55 + wave2 * 0.45 - 0.5) * 0.20, 0.0, 1.0);
          vec3 ocean = mix(oceanDeep, oceanMid, oT);
          ocean = mix(ocean, oceanHi, smoothstep(0.55, 1.0, oT) * 0.55);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 70.0);
          float spec2 = pow(max(dot(N, H), 0.0), 14.0);
          ocean += vec3(0.50, 0.64, 1.00) * spec * 0.55 + vec3(0.10, 0.22, 0.50) * spec2 * 0.20;
          ocean += vec3(0.14, 0.30, 0.68) * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0) * 0.55;
          ocean *= mix(0.13, 1.0, smoothstep(-0.38, 0.42, ndl));
          col = mix(col, ocean, uOcean);

          // ---------- 3일 : 대륙 · 에메랄드/올리브 골드 식생 ----------
          float ht = clamp(h / 0.150, 0.0, 1.0);
          vec3 landLow = vec3(0.020, 0.130, 0.085);
          vec3 landMid = vec3(0.070, 0.190, 0.085);
          vec3 landHi = vec3(0.250, 0.230, 0.075);
          vec3 landPeak = vec3(0.500, 0.380, 0.180);
          vec3 landCol = mix(landLow, landMid, smoothstep(0.00, 0.42, ht));
          landCol = mix(landCol, landHi, smoothstep(0.42, 0.80, ht));
          landCol = mix(landCol, landPeak, smoothstep(0.80, 1.00, ht));
          landCol *= 0.84 + 0.30 * n2;
          landCol *= mix(0.14, 1.0, smoothstep(-0.38, 0.52, ndl));
          landCol += vec3(0.28, 0.55, 0.20) * smoothstep(0.55, 1.0, ht) * uVeg * 0.10;
          vec3 landFinal = landCol;
          landFinal += vec3(1.00, 0.74, 0.30) * coast * uVeg * (0.30 + 0.16 * sin(uTime * 1.5 + n1 * 26.0));
          float sweep = 0.5 + 0.5 * sin(dir.x * 3.0 + dir.y * 2.0 - uTime * 0.55);
          landFinal += vec3(0.85, 0.62, 0.22) * land * smoothstep(0.70, 1.0, sweep) * uVeg * 0.10;
          col = mix(col, landFinal, land * smoothstep(0.02, 0.20, uLand));

          // ---------- 5·6일 : 생명의 숨결 ----------
          float breathe = 0.5 + 0.5 * sin(uTime * 1.1 + elev * 40.0);
          col += vec3(1.00, 0.68, 0.26) * land * uLife * (0.035 + 0.06 * breathe);

          // ---------- 공통 : 샴페인 프레넬 · 밤쪽 바닥 ----------
          col += nightClay * 0.55 * uOcean * (1.0 - land);
          col += vec3(1.00, 0.80, 0.48) * rim * (0.03 + 0.07 * uAtmo + 0.14 * uHalo);
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 128), sphereMat);
    sphere.renderOrder = 0;
    scene.add(sphere);

    /* ---------- 3. 대기(궁창) 셸 — BackSide 프레넬 글로우 ---------- */
    function makeShell(radius, colorA, colorB, uniformKey, strength) {
      const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
          [uniformKey]: U[uniformKey],
          uColA: { value: new THREE.Color(colorA) },
          uColB: { value: new THREE.Color(colorB) },
          uStrength: { value: strength }
        },
        vertexShader: `
          varying vec3 vN; varying vec3 vWp;
          void main() {
            vN = normalize(mat3(modelMatrix) * normal);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWp = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          precision highp float;
          varying vec3 vN; varying vec3 vWp;
          uniform float ${uniformKey}, uStrength;
          uniform vec3 uColA, uColB;
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vWp);
            float t = abs(dot(N, V));
            float glow = pow(smoothstep(0.0, 0.40, t), 2.0);
            float a = glow * ${uniformKey} * uStrength;
            if (a < 0.002) discard;
            vec3 c = mix(uColB, uColA, smoothstep(0.04, 0.40, t));
            gl_FragColor = vec4(c * (0.65 + 0.55 * glow), a);
          }`
      });
      const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 96), mat);
      m.renderOrder = 2;
      scene.add(m);
      return m;
    }
    const atmoShell = makeShell(1.085, '#cfe2ff', '#5b8fe6', 'uAtmo', 0.85);
    const haloShell = makeShell(1.38, '#ffe3ae', '#d9a35a', 'uHalo', 0.17);

    /* ---------- 5. 별 (4일) ---------- */
    const starN = 9000;
    const starPos = new Float32Array(starN * 3);
    const starCol = new Float32Array(starN * 3);
    const starSeed = new Float32Array(starN);
    const starSize = new Float32Array(starN);
    const cCool = new THREE.Color('#dbe6ff'), cWarm = new THREE.Color('#ffe7c2'), cChamp = new THREE.Color('#f2cf8c');
    for (let i = 0; i < starN; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
      const r = 26 + Math.random() * 48;
      const s = Math.sqrt(1 - u * u);
      starPos[i * 3] = Math.cos(th) * s * r;
      starPos[i * 3 + 1] = u * r;
      starPos[i * 3 + 2] = Math.sin(th) * s * r;
      const pick = Math.random();
      const c = pick < 0.62 ? cCool : (pick < 0.88 ? cWarm : cChamp);
      starCol[i * 3] = c.r; starCol[i * 3 + 1] = c.g; starCol[i * 3 + 2] = c.b;
      starSeed[i] = Math.random();
      const big = Math.random();
      starSize[i] = big > 0.945 ? (4.0 + Math.random() * 1.8) : (1.3 + Math.random() * 1.6);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    const starMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime, uCosmos: U.uCosmos, uDpr: U.uDpr },
      vertexShader: `
        attribute vec3 aColor; attribute float aSeed; attribute float aSize;
        uniform float uTime, uCosmos, uDpr;
        varying float vA; varying vec3 vC;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float pop = smoothstep(aSeed * 0.55, aSeed * 0.55 + 0.30, uCosmos * 1.10);
          float tw = 0.72 + 0.28 * sin(uTime * (0.5 + aSeed * 2.0) + aSeed * 43.0);
          vA = pop * tw;
          vC = aColor;
          gl_PointSize = aSize * uDpr * (52.0 / max(-mv.z, 1.0)) * (0.55 + 0.45 * pop);
        }`,
      fragmentShader: `
        precision highp float;
        varying float vA; varying vec3 vC;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          float core = smoothstep(0.5, 0.06, d);
          float a = core * 0.72 + smoothstep(0.20, 0.0, d) * 1.0;
          a *= smoothstep(0.5, 0.40, d);
          gl_FragColor = vec4(vC * (1.25 + core * 1.4), a * vA);
        }`
    });
    const stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    stars.renderOrder = 1;
    scene.add(stars);

    /* ---------- 6. 혼돈의 금빛 성운 입자 (0일) ---------- */
    const dustN = 250;
    const dustInfo = new Float32Array(dustN * 4);
    for (let i = 0; i < dustN; i++) {
      const rr = Math.pow(Math.random(), 0.72) * 2.15 + 0.22;
      dustInfo[i * 4] = Math.random() * Math.PI * 2;       // angle
      dustInfo[i * 4 + 1] = rr;                             // radius
      dustInfo[i * 4 + 2] = (Math.random() - 0.5) * 0.34 * (0.4 + rr * 0.35); // y
      dustInfo[i * 4 + 3] = Math.random();                 // seed
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustN * 3), 3));
    dustGeo.setAttribute('aInfo', new THREE.BufferAttribute(dustInfo, 4));
    const dustMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime, uNebula: U.uNebula, uDpr: U.uDpr, uPxScale: U.uPxScale, uPointK: U.uPointK },
      vertexShader: `
        attribute vec4 aInfo;
        uniform float uTime, uNebula, uDpr, uPxScale, uPointK;
        varying float vA; varying float vS;
        void main() {
          float ang = aInfo.x + uTime * (0.030 + 0.040 * aInfo.w);
          float rad = aInfo.y + sin(uTime * 0.28 + aInfo.w * 9.0) * 0.05;
          vec3 p = vec3(cos(ang) * rad, aInfo.z + sin(uTime * 0.22 + aInfo.w * 23.0) * 0.05, sin(ang) * rad);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.45 + 0.55 * sin(uTime * (0.4 + aInfo.w * 0.9) + aInfo.w * 31.0) * 0.5 + 0.27;
          vA = uNebula * tw;
          vS = aInfo.w;
          gl_PointSize = (0.012 + 0.030 * aInfo.w) * uPointK * uDpr * uPxScale / max(-mv.z, 0.5);
        }`,
      fragmentShader: `
        precision highp float;
        varying float vA; varying float vS;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          float a = smoothstep(0.5, 0.0, d); a *= a;
          vec3 col = mix(vec3(0.95, 0.70, 0.36), vec3(1.0, 0.90, 0.72), step(0.72, vS));
          gl_FragColor = vec4(col, a * vA * 0.55);
        }`
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    dust.frustumCulled = false;
    dust.renderOrder = 3;
    scene.add(dust);

    /* ---------- 7. 1일 빛의 폭발(빵!) 파티클 + 충격파 링 ---------- */
    const burstN = 520;
    const bDir = new Float32Array(burstN * 3);
    const bSeed = new Float32Array(burstN);
    const bSize = new Float32Array(burstN);
    for (let i = 0; i < burstN; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const r = 1.0 + Math.random() * 0.25;
      bDir[i * 3] = Math.cos(th) * s * r;
      bDir[i * 3 + 1] = u * r * 0.82;
      bDir[i * 3 + 2] = Math.sin(th) * s * r;
      bSeed[i] = Math.random();
      bSize[i] = 0.016 + Math.random() * 0.030;
    }
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(burstN * 3), 3));
    burstGeo.setAttribute('aDir', new THREE.BufferAttribute(bDir, 3));
    burstGeo.setAttribute('aSeed', new THREE.BufferAttribute(bSeed, 1));
    burstGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));
    const burstMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uBurst: U.uBurst, uDpr: U.uDpr, uPxScale: U.uPxScale, uPointK: U.uPointK },
      vertexShader: `
        attribute vec3 aDir; attribute float aSeed; attribute float aSize;
        uniform float uBurst, uDpr, uPxScale, uPointK;
        varying float vA; varying float vS;
        void main() {
          float t = max(uBurst, 0.0);
          float e = 1.0 - exp(-t * 2.6);
          float rad = 0.08 + e * (0.45 + aSeed * 1.75);
          vec3 dir = normalize(aDir);
          float ang = t * (0.5 + aSeed * 0.8) * (aSeed > 0.5 ? 1.0 : -1.0);
          float cs = cos(ang), sn = sin(ang);
          dir.xz = mat2(cs, -sn, sn, cs) * dir.xz;
          vec3 p = dir * rad;
          p.y -= 0.045 * t * t * (0.3 + aSeed);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float life = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(1.0, 3.8, t));
          vA = uBurst < 0.0 ? 0.0 : life;
          vS = aSeed;
          gl_PointSize = aSize * uPointK * uDpr * uPxScale / max(-mv.z, 0.5) * (1.0 + 0.7 * (1.0 - e));
        }`,
      fragmentShader: `
        precision highp float;
        varying float vA; varying float vS;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          float a = smoothstep(0.5, 0.0, d); a *= a;
          vec3 col = mix(vec3(1.0, 0.76, 0.38), vec3(1.0, 0.95, 0.84), step(0.55, vS));
          gl_FragColor = vec4(col * 1.15, a * vA * 0.95);
        }`
    });
    const burst = new THREE.Points(burstGeo, burstMat);
    burst.frustumCulled = false;
    burst.renderOrder = 6;
    scene.add(burst);

    const waveMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      uniforms: { uBurst: U.uBurst },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv; uniform float uBurst;
        void main() {
          float t = max(uBurst, 0.0);
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float rr = mix(0.06, 0.90, 1.0 - exp(-t * 2.1));
          float w = 0.035 + 0.055 * (1.0 - exp(-t * 2.0));
          float ring = smoothstep(w, 0.0, abs(r - rr));
          float a = ring * (1.0 - smoothstep(0.30, 1.45, t)) * (uBurst < 0.0 ? 0.0 : 1.0);
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.60) * 1.1, a * 0.85);
        }`
    });
    const wave = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), waveMat);
    wave.scale.setScalar(3.6);
    wave.frustumCulled = false;
    wave.renderOrder = 7;
    scene.add(wave);

    /* ---------- 8. 4일 : 태양 코로나 ---------- */
    const sunGroup = new THREE.Group();
    scene.add(sunGroup);
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 48, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d8') })
    );
    sunCore.renderOrder = 4;
    sunGroup.add(sunCore);

    const sunGlowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uCosmos: U.uCosmos, uTime: U.uTime },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv; uniform float uCosmos, uTime;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float core = exp(-r * r * 70.0);
          float halo = 0.30 * exp(-r * 4.6) + 0.085 * exp(-r * 2.0);
          float ang = atan(p.y, p.x);
          float rays = 0.5 + 0.5 * sin(ang * 11.0 + sin(ang * 3.0 + uTime * 0.12) * 2.4);
          rays = pow(rays, 4.0) * exp(-r * 3.4) * 0.42;
          float a = (core + halo + rays) * uCosmos;
          a *= smoothstep(1.0, 0.78, r);
          vec3 col = mix(vec3(1.0, 0.62, 0.24), vec3(1.0, 0.93, 0.78), clamp(core * 1.6 + halo * 1.1, 0.0, 1.0));
          gl_FragColor = vec4(col * (0.9 + core * 2.2), a);
        }`
    });
    const sunGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sunGlowMat);
    sunGlow.scale.setScalar(2.9);
    sunGlow.renderOrder = 5;
    sunGroup.add(sunGlow);

    const sunStreakMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uCosmos: U.uCosmos },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv; uniform float uCosmos;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float a = exp(-p.y * p.y * 42.0) * exp(-p.x * p.x * 3.2) * 0.42;
          a *= smoothstep(1.0, 0.75, abs(p.x));
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.62), a * uCosmos);
        }`
    });
    const sunStreak = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sunStreakMat);
    sunStreak.scale.set(4.8, 0.17, 1);
    sunStreak.renderOrder = 5;
    sunGroup.add(sunStreak);

    /* ---------- 8-b. 1일 : 빛의 코어 — 행성 구체 없이 심연 한가운데서 터지는 빛과 빛줄기 ---------- */
    const coreGroup = new THREE.Group();
    scene.add(coreGroup);
    const coreGlowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uCore: U.uCore, uTime: U.uTime },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv; uniform float uCore, uTime;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float core = exp(-r * r * 160.0);
          float mid = exp(-r * r * 22.0) * 0.55;
          float halo = exp(-r * 4.2) * 0.22 + exp(-r * 1.7) * 0.05;
          float a = (core * 2.4 + mid + halo) * uCore;
          a *= smoothstep(1.0, 0.70, r);
          vec3 colA = vec3(1.0, 0.97, 0.90);
          vec3 colB = vec3(1.0, 0.76, 0.40);
          vec3 col = mix(colB, colA, clamp(core * 2.0 + mid * 1.4, 0.0, 1.0));
          gl_FragColor = vec4(col * (1.15 + core * 2.8), a);
        }`
    });
    const coreGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), coreGlowMat);
    coreGlow.scale.setScalar(2.8);
    coreGlow.renderOrder = 8;
    coreGlow.frustumCulled = false;
    coreGroup.add(coreGlow);

    const coreRaysMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uCore: U.uCore, uTime: U.uTime },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv; uniform float uCore, uTime;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float rays1 = pow(0.5 + 0.5 * sin(ang * 13.0 + sin(ang * 3.0 + uTime * 0.12) * 2.2), 5.0);
          float rays2 = pow(0.5 + 0.5 * sin(ang * 7.0 - uTime * 0.08 + 1.3), 3.0);
          float rays3 = pow(0.5 + 0.5 * sin(ang * 23.0 + 0.7), 7.0);
          float rays = (rays1 * 0.55 + rays2 * 0.24 + rays3 * 0.28) * exp(-r * 2.1) * smoothstep(0.012, 0.10, r);
          float a = rays * uCore * smoothstep(1.0, 0.70, r);
          gl_FragColor = vec4(vec3(1.0, 0.82, 0.52) * 1.1, a * 0.95);
        }`
    });
    const coreRays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), coreRaysMat);
    coreRays.scale.setScalar(4.4);
    coreRays.renderOrder = 7;
    coreRays.frustumCulled = false;
    coreGroup.add(coreRays);

    const coreStreakMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uCore: U.uCore },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv; uniform float uCore;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float a = exp(-p.y * p.y * 55.0) * exp(-p.x * p.x * 2.4) * 0.50;
          a *= smoothstep(1.0, 0.70, abs(p.x));
          gl_FragColor = vec4(vec3(1.0, 0.88, 0.66), a * uCore);
        }`
    });
    const coreStreak = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), coreStreakMat);
    coreStreak.scale.set(6.2, 0.13, 1);
    coreStreak.renderOrder = 8;
    coreStreak.frustumCulled = false;
    coreGroup.add(coreStreak);

    /* ---------- 9. 4일 : 달 — 궤도선 없이 실제 우주처럼 자연스럽게 공전 ---------- */
    const moonOrbit = new THREE.Group();
    moonOrbit.rotation.set(1.14, 0, 0.30);
    scene.add(moonOrbit);
    const moonMat = new THREE.ShaderMaterial({
      transparent: false,
      uniforms: { uLightDir: U.uLightDir, uCosmos: U.uCosmos },
      vertexShader: `
        varying vec3 vN; varying vec3 vDir; varying vec3 vWp;
        void main() {
          vDir = normalize(position);
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWp = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        precision highp float;
        varying vec3 vN; varying vec3 vDir; varying vec3 vWp;
        uniform vec3 uLightDir; uniform float uCosmos;
        ${NOISE_GLSL}
        void main() {
          vec3 N = normalize(vN);
          vec3 L = normalize(uLightDir);
          float ndl = dot(N, L);
          float lit = smoothstep(-0.55, 0.45, ndl);
          float cr = snoise(normalize(vDir) * 5.5) * 0.5 + 0.5;
          vec3 base = vec3(0.80, 0.72, 0.58);
          vec3 c = base * (0.80 + 0.30 * cr) * (0.22 + 0.85 * lit);
          float mrim = pow(1.0 - abs(dot(N, normalize(cameraPosition - vWp))), 2.2);
          c += vec3(0.30, 0.25, 0.18) * mrim * 0.45 * uCosmos;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.078, 48, 48), moonMat);
    moonOrbit.add(moon);
    const moonGlowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uCosmos: U.uCosmos },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        precision highp float; varying vec2 vUv; uniform float uCosmos;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
          float a = exp(-r * r * 16.0) * 0.5 * uCosmos;
          a *= smoothstep(1.0, 0.6, r);
          gl_FragColor = vec4(vec3(1.0, 0.88, 0.62), a);
        }`
    });
    const moonGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), moonGlowMat);
    moonGlow.scale.setScalar(0.55);
    moonGlow.frustumCulled = false;
    moonGlow.renderOrder = 4;
    scene.add(moonGlow);   // 달의 월드 위치를 매 프레임 복사 + 카메라 빌보드

    /* ---------- 10. 5·6일 : 생명의 입자 (대륙 위로 피어오름) ---------- */
    const lifeN = 1600;
    const lifeDir = new Float32Array(lifeN * 3);
    const lifeSeed = new Float32Array(lifeN);
    const lifeSize = new Float32Array(lifeN);
    for (let i = 0; i < lifeN; i++) {
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      lifeDir[i * 3] = Math.cos(th) * s;
      lifeDir[i * 3 + 1] = u;
      lifeDir[i * 3 + 2] = Math.sin(th) * s;
      lifeSeed[i] = Math.random();
      lifeSize[i] = 0.020 + Math.random() * 0.034;
    }
    const lifeGeo = new THREE.BufferGeometry();
    lifeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lifeN * 3), 3));
    lifeGeo.setAttribute('aDir', new THREE.BufferAttribute(lifeDir, 3));
    lifeGeo.setAttribute('aSeed', new THREE.BufferAttribute(lifeSeed, 1));
    lifeGeo.setAttribute('aSize', new THREE.BufferAttribute(lifeSize, 1));
    const lifeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime, uLife: U.uLife, uDpr: U.uDpr, uPxScale: U.uPxScale, uPointK: U.uPointK },
      vertexShader: `
        attribute vec3 aDir; attribute float aSeed; attribute float aSize;
        uniform float uTime, uLife, uDpr, uPxScale, uPointK;
        varying float vA; varying float vS;
        ${NOISE_GLSL}
        void main() {
          vec3 dir = normalize(aDir);
          float n1 = fbm4(dir * 1.55 + vec3(3.1, 7.7, 1.3));
          float n2 = snoise(dir * 4.10 + vec3(-2.0, 5.0, 9.0) + n1 * 0.6) * 0.5 + 0.5;
          float elev = n1 * 0.72 + n2 * 0.28;
          float h = elev - 0.545;
          float land = smoothstep(0.0, 0.016, h);
          float rise = fract(aSeed * 7.13 + uTime * (0.030 + 0.045 * aSeed));
          float lift = rise * rise;
          float rad = 1.0 + lift * (0.08 + 0.42 * clamp(h * 4.0, 0.0, 1.0));
          float sw = uTime * 0.4 + aSeed * 20.0;
          vec3 p = dir * rad + vec3(sin(sw), 0.0, cos(sw)) * 0.018 * lift;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float fade = smoothstep(0.0, 0.12, rise) * (1.0 - smoothstep(0.55, 1.0, rise));
          float tw = 0.55 + 0.45 * sin(uTime * 2.0 + aSeed * 40.0);
          vA = land * uLife * fade * tw;
          vS = aSeed;
          gl_PointSize = aSize * uPointK * uDpr * uPxScale / max(-mv.z, 0.5) * (0.65 + 0.65 * fade);
        }`,
      fragmentShader: `
        precision highp float;
        varying float vA; varying float vS;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          float a = smoothstep(0.5, 0.0, d); a *= a;
          vec3 col = mix(vec3(1.0, 0.72, 0.32), vec3(0.72, 0.95, 0.50), step(0.82, vS));
          gl_FragColor = vec4(col * 1.35, a * vA);
        }`
    });
    const life = new THREE.Points(lifeGeo, lifeMat);
    life.frustumCulled = false;
    life.renderOrder = 4;
    scene.add(life);

    /* ---------- 11. 5·6일 : 샴페인 골드 후광 (링 없이 부드러운 글로우만) ---------- */
    const haloGlowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uHalo: U.uHalo, uTime: U.uTime },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        precision highp float; varying vec2 vUv; uniform float uHalo, uTime;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
          float glow = exp(-r * r * 3.6) * 0.15;
          float a = glow * uHalo * (0.88 + 0.12 * sin(uTime * 0.8));
          a *= smoothstep(1.0, 0.72, r);
          gl_FragColor = vec4(vec3(1.0, 0.80, 0.48), a);
        }`
    });
    const haloGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloGlowMat);
    haloGlow.scale.setScalar(5.0);
    haloGlow.renderOrder = -1;
    scene.add(haloGlow);

    /* ---------- 12. 블룸 + 합성 파이프라인 ---------- */
    const rtScene = new THREE.WebGLRenderTarget(2, 2, {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false
    });
    try { rtScene.samples = 4; } catch (err) {}
    const bloomOpts = {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false
    };
    const rtBright = new THREE.WebGLRenderTarget(2, 2, bloomOpts);
    const rtBlurA = new THREE.WebGLRenderTarget(2, 2, bloomOpts);
    const rtBlurB = new THREE.WebGLRenderTarget(2, 2, bloomOpts);

    const fsScene = new THREE.Scene();
    const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    fsQuad.frustumCulled = false;
    fsScene.add(fsQuad);

    const brightMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tScene: { value: rtScene.texture } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        precision highp float; varying vec2 vUv; uniform sampler2D tScene;
        void main() {
          vec3 c = texture2D(tScene, vUv).rgb;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float k = smoothstep(0.32, 0.85, l);
          gl_FragColor = vec4(c * k, 1.0);
        }`
    });
    const blurMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tMap: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uTexel: { value: new THREE.Vector2(1, 1) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        precision highp float; varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uDir, uTexel;
        void main() {
          vec2 d = uDir * uTexel;
          vec3 c = texture2D(tMap, vUv).rgb * 0.2270;
          c += (texture2D(tMap, vUv + d * 1.3846).rgb + texture2D(tMap, vUv - d * 1.3846).rgb) * 0.3162;
          c += (texture2D(tMap, vUv + d * 3.2308).rgb + texture2D(tMap, vUv - d * 3.2308).rgb) * 0.0703;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    const compMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tScene: { value: rtScene.texture }, tBloom: { value: rtBlurB.texture },
        uTime: U.uTime, uBloom: { value: 0.95 }, uExposure: { value: 1.0 },
        uRes: { value: new THREE.Vector2(1, 1) }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D tScene, tBloom;
        uniform float uTime, uBloom, uExposure;
        uniform vec2 uRes;
        vec3 aces(vec3 x) {
          x *= 0.72;
          return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
        }
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 c = texture2D(tScene, vUv).rgb;
          vec3 b = texture2D(tBloom, vUv).rgb;
          c += b * uBloom;
          c *= uExposure;
          c = aces(c);
          c = pow(c, vec3(1.0 / 2.2));
          // 비네트(가장자리 어둡게) + 아주 옅은 필름 그레인
          vec2 q = vUv - 0.5;
          float vig = smoothstep(0.92, 0.28, length(q * vec2(1.0, 0.92)));
          c *= mix(0.66, 1.0, vig);
          c += (hash(vUv * uRes + fract(uTime) * 61.0) - 0.5) * 0.014;
          gl_FragColor = vec4(c, 1.0);
        }`
    });

    function pass(mat, target) {
      fsQuad.material = mat;
      renderer.setRenderTarget(target || null);
      renderer.render(fsScene, fsCam);
    }

    return {
      renderer, scene, camera, U,
      sphere, atmoShell, haloShell, bg,
      coreGroup, coreGlow, coreRays, coreStreak,
      stars, dust, burst, wave, sunGroup, sunCore, sunGlow, sunStreak,
      moonOrbit, moon, moonGlow, moonMat,
      life, haloGlow,
      rtScene, rtBright, rtBlurA, rtBlurB, brightMat, blurMat, compMat,
      pass
    };
  }

  /* ---------- 레이아웃(가로 카드 / 세로 모달) ---------- */
  const sunBase = new THREE.Vector3(-1.9, 1.12, 1.02);
  function layout() {
    if (!gl) return;
    const aspect = width / Math.max(1, height);
    const tanH = Math.tan(THREE.MathUtils.degToRad(gl.camera.fov * 0.5));
    if (aspect >= 1.05) {
      // 16:10 미니 카드 — 세로가 기준
      baseDist = Math.max(1.78 / (tanH * aspect), 1.80 / tanH);
      sunBase.set(-1.88, 1.10, 1.02);
    } else {
      // 세로 전체 화면 — 가로가 기준
      baseDist = Math.max(1.80 / (tanH * aspect), 3.2 / tanH);
      sunBase.set(-1.02, 1.66, 0.96);
    }
    gl.U.uLightDir.value.copy(sunBase).normalize();
  }

  /* ---------- 픽셀비: 모달은 min(devicePixelRatio, 2), 미니 카드는 1.5~2 이하로 경량 유지 ---------- */
  function desiredDpr() {
    const base = Math.min(window.devicePixelRatio || 1, 2);
    const cap = mode === 'modal' ? base : Math.min(base, 1.5);
    return Math.max(1, cap * adaptScale);
  }

  /* ---------- 리사이즈 ---------- */
  function resize() {
    if (disposed) return;
    const cont = mode === 'modal' ? modalStage : miniStage;
    if (!cont) return;
    const r = cont.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    width = w; height = h;
    if (!gl) return;
    dpr = desiredDpr();
    gl.renderer.setPixelRatio(dpr);
    gl.renderer.setSize(w, h, false);
    gl.camera.aspect = w / h;
    gl.camera.updateProjectionMatrix();
    const dw = Math.max(2, Math.round(w * dpr)), dh = Math.max(2, Math.round(h * dpr));
    gl.rtScene.setSize(dw, dh);
    const bw = Math.max(2, Math.round(dw / 4)), bh = Math.max(2, Math.round(dh / 4));
    gl.rtBright.setSize(bw, bh);
    gl.rtBlurA.setSize(bw, bh);
    gl.rtBlurB.setSize(bw, bh);
    gl.blurMat.uniforms.uTexel.value.set(1 / bw, 1 / bh);
    gl.compMat.uniforms.uRes.value.set(dw, dh);
    gl.U.uDpr.value = dpr;
    gl.U.uPxScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(gl.camera.fov * 0.5)));
    layout();
  }
  function onResize() { resize(); if (isModalOpen()) setPanelHeightVar(); }

  /* ---------- 렌더 루프 ---------- */
  function shouldRun() {
    return !disposed && !document.hidden && !contextLost && (mode === 'modal' || inView);
  }
  function startLoopIfNeeded() {
    if (rafId || !shouldRun()) return;
    lastT = performance.now();
    rafId = requestAnimationFrame(tick);
  }
  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  let perfAcc = 0, perfN = 0, perfChecked = 0;
  let time = 0;

  function tick(now) {
    rafId = 0;
    if (!shouldRun()) return;
    rafId = requestAnimationFrame(tick);
    const rawDt = (now - lastT) / 1000;
    lastT = now;
    const dt = Math.min(0.12, rawDt > 0 ? rawDt : 0.016);
    time += dt;
    update(dt);
    renderFrame();
    frames++;

    // 자동 화질 조절 — 실제 기기에서 지속적으로 프레임이 무거울 때만(1→0.8) 한 번 낮춘다.
    // 1.5 → 1.2 로 떨어지는 게 아니라(≈1.2) 해안선 계단이 보이지 않게 충분히 유지. 테스트(webdriver)는 끔.
    if (ADAPTIVE_ON && adaptScale === 1 && perfChecked < 1) {
      perfAcc += rawDt; perfN++;
      if (perfN >= 90) {
        const avg = perfAcc / perfN;
        perfAcc = 0; perfN = 0; perfChecked++;
        if (avg > 0.030) {
          adaptScale = 0.8;
          resize();
        }
      }
    }
  }

  function update(dt) {
    // 단계 연속값 — 지수 감쇠로 부드럽게 morph
    const k = 1 - Math.exp(-dt * 3.1);
    uCur += (uTarget - uCur) * k;
    if (Math.abs(uTarget - uCur) < 0.0015) uCur = uTarget;
    const U = gl.U;
    U.uTime.value = time;
    U.uPointK.value = mode === 'modal' ? 1.0 : 1.35;

    const u = uCur;
    U.uDay.value = ss(0.52, 1.05, u);
    U.uOcean.value = ss(1.28, 1.95, u);
    U.uAtmo.value = ss(1.30, 2.05, u);
    U.uLand.value = ss(2.28, 3.05, u);
    U.uVeg.value = ss(2.42, 3.15, u);
    U.uCosmos.value = ss(3.30, 4.02, u);
    U.uLife.value = ss(4.25, 5.00, u);
    U.uHalo.value = ss(4.35, 5.00, u);
    // 금빛 먼지·반짝이는 입자는 0일(혼돈)엔 없다 — 1일 '빛'을 누르는 순간부터 나타나 2일로 가며 사라진다
    U.uNebula.value = 0.85 * ss(0.50, 1.0, u) * (1 - ss(1.10, 1.65, u));
    // 1일 빛의 코어 — 0→1에서 타오르고, 1→2로 갈 때 물 구체가 어루며 사라진다
    const uCore = ss(0.45, 0.95, u) * (1 - ss(1.15, 1.72, u));
    U.uCore.value = uCore;
    let gal = 0.16 + (0.12 - 0.16) * ss(0.35, 1.35, u);
    gal = gal + (1.0 - gal) * ss(3.15, 4.02, u);
    U.uGalaxy.value = gal;
    U.uAbyss.value = 1 - ss(0.05, 1.1, u);

    // 구체는 0~1일에는 없다 — 2일(궁창·물)로 넘어갈 때 빛에서 뭉쳐 드러난다
    const sc = 0.001 + 0.999 * ss(1.35, 1.98, u);
    gl.sphere.scale.setScalar(sc);
    gl.atmoShell.scale.setScalar(sc);
    const haloScale = (0.92 + 0.04 * Math.sin(time * 0.7)) * ss(4.3, 5.0, u);
    gl.haloShell.scale.setScalar(Math.max(0.001, haloScale));
    gl.haloGlow.scale.setScalar(5.0 * Math.max(0.001, ss(4.3, 5.0, u)));
    gl.haloGlow.quaternion.copy(gl.camera.quaternion);

    // 1일 빛의 코어(행성 없음) — 심연 중심의 황금/백금빛 핵 + 회전하는 빛줄기 + 아나모픽 스트리크
    gl.coreGroup.visible = uCore > 0.002;
    if (gl.coreGroup.visible) {
      gl.coreGlow.quaternion.copy(gl.camera.quaternion);
      gl.coreRays.quaternion.copy(gl.camera.quaternion);
      gl.coreRays.rotateZ(time * 0.030);
      gl.coreStreak.quaternion.copy(gl.camera.quaternion);
      gl.coreStreak.rotateZ(-0.14);
      const cs = 0.86 + 0.14 * uCore;
      gl.coreGlow.scale.setScalar(2.8 * (0.88 + 0.12 * uCore + 0.02 * Math.sin(time * 0.9)));
      gl.coreRays.scale.setScalar(4.4 * cs);
      gl.coreStreak.scale.set(6.2 * cs, 0.13, 1);
    }

    // 별 · 태양 · 달
    gl.stars.visible = U.uCosmos.value > 0.002;
    gl.sunGroup.visible = U.uCosmos.value > 0.004;
    gl.sunGroup.position.copy(sunBase);
    gl.sunGlow.quaternion.copy(gl.camera.quaternion);
    gl.sunStreak.quaternion.copy(gl.camera.quaternion);
    gl.sunStreak.rotateZ(-0.20);
    const sunS = 0.55 + 0.45 * U.uCosmos.value;
    gl.sunGlow.scale.setScalar(2.9 * sunS);
    gl.sunCore.scale.setScalar(Math.max(0.001, U.uCosmos.value));
    gl.sunStreak.scale.set(4.8 * sunS, 0.17, 1);
    gl.sunCore.visible = U.uCosmos.value > 0.02;

    gl.moonOrbit.visible = U.uCosmos.value > 0.004;
    const ma = 0.55 + time * 0.52;
    gl.moon.position.set(Math.cos(ma) * 1.68, 0, Math.sin(ma) * 1.68);
    const ms = Math.max(0.001, U.uCosmos.value);
    gl.moon.scale.setScalar(ms);
    gl.moonGlow.visible = gl.moonOrbit.visible;
    gl.moon.getWorldPosition(gl.moonGlow.position);
    gl.moonGlow.quaternion.copy(gl.camera.quaternion);
    gl.moonGlow.scale.setScalar(0.55 * ms);

    // 생명 입자
    gl.life.visible = U.uLife.value > 0.003;
    gl.dust.visible = U.uNebula.value > 0.003;

    // 빛의 폭발
    if (burstT >= 0) {
      burstT += dt;
      if (burstT > 4.2) { burstT = -1; U.uBurst.value = -1; }
      else U.uBurst.value = burstT;
    } else {
      U.uBurst.value = -1;
    }
    gl.burst.visible = burstT >= 0;
    gl.wave.visible = burstT >= 0;
    gl.wave.quaternion.copy(gl.camera.quaternion);

    // 카메라 관성 · 유휴 자동 회전
    const modalMode = mode === 'modal';
    if (modalMode) {
      if (!dragging && ptrs.size === 0) {
        cam.yaw += cam.vyaw * dt;
        cam.pitch = Math.max(-1.05, Math.min(1.15, cam.pitch + cam.vpitch * dt));
        const decay = Math.pow(0.90, dt * 60);
        cam.vyaw *= decay; cam.vpitch *= decay;
        if (Math.abs(cam.vyaw) < 0.002) cam.vyaw = 0;
        if (Math.abs(cam.vpitch) < 0.002) cam.vpitch = 0;
        cam.idle += dt;
        if (cam.idle > 2.2 && Math.abs(cam.vyaw) < 0.01) cam.yaw += dt * 0.035;
      }
    } else {
      cam.yaw += dt * 0.045;        // 미니 카드 — 천천히 도는 전시장 유물처럼
    }

    const dist = baseDist / cam.zoom;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const viewH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(gl.camera.fov * 0.5));
    const shift = modalMode ? 0.085 : 0.022;
    const ty = -shift * viewH;
    gl.camera.position.set(
      Math.sin(cam.yaw) * cp * dist,
      ty + sp * dist,
      Math.cos(cam.yaw) * cp * dist
    );
    gl.camera.lookAt(0, ty, 0);
    gl.camera.updateMatrixWorld();
  }

  function renderFrame() {
    const r = gl.renderer;
    // 1) 씬 → rtScene
    r.setRenderTarget(gl.rtScene);
    r.clear();
    r.render(gl.scene, gl.camera);
    // 2) 밝은 부분 추출 (1/4 해상도)
    gl.pass(gl.brightMat, gl.rtBright);
    // 3) 가로/세로 가우시안 블러 2회
    gl.blurMat.uniforms.tMap.value = gl.rtBright.texture;
    gl.blurMat.uniforms.uDir.value.set(1, 0);
    gl.pass(gl.blurMat, gl.rtBlurA);
    gl.blurMat.uniforms.tMap.value = gl.rtBlurA.texture;
    gl.blurMat.uniforms.uDir.value.set(0, 1);
    gl.pass(gl.blurMat, gl.rtBlurB);
    gl.blurMat.uniforms.tMap.value = gl.rtBlurB.texture;
    gl.blurMat.uniforms.uDir.value.set(2.2, 0);
    gl.pass(gl.blurMat, gl.rtBlurA);
    gl.blurMat.uniforms.tMap.value = gl.rtBlurA.texture;
    gl.blurMat.uniforms.uDir.value.set(0, 2.2);
    gl.pass(gl.blurMat, gl.rtBlurB);
    // 4) ACES 톤맵 + 비네트 + 그레인 → 화면
    gl.pass(gl.compMat, null);
  }

  /* ---------- 이벤트 ---------- */
  function onMiniClick(e) {
    if (e.target.closest && e.target.closest('[data-cr-expand]')) {
      e.preventDefault();
      e.stopPropagation();
      openModal();
      return;
    }
    const chip = e.target.closest ? e.target.closest('[data-cr-stage-btn]') : null;
    if (chip) {
      e.preventDefault(); e.stopPropagation();
      setStage(Number(chip.getAttribute('data-cr-stage-btn')));
      return;
    }
    const nx = e.target.closest ? e.target.closest('[data-cr-next]') : null;
    if (nx) {
      e.preventDefault(); e.stopPropagation();
      setStage((stage + 1) % CR_STAGES.length);
      return;
    }
    const stg = e.target.closest ? e.target.closest('[data-cr-stage]') : null;
    if (stg) {
      e.preventDefault(); e.stopPropagation();
      setStage(stage === 0 ? 1 : (stage + 1) % CR_STAGES.length);
    }
  }
  function onMiniKey(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target !== miniStage) return;
    e.preventDefault();
    e.stopPropagation();
    setStage(stage === 0 ? 1 : (stage + 1) % CR_STAGES.length);
  }
  function onModalChipClick(e) {
    const chip = e.target.closest ? e.target.closest('[data-cr-stage-btn]') : null;
    if (chip) setStage(Number(chip.getAttribute('data-cr-stage-btn')));
  }
  function onModalClose(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    closeModal();
  }
  function onDocVisibility() {
    if (document.hidden) stopLoop();
    else startLoopIfNeeded();
  }

  host.addEventListener('click', onMiniClick);
  miniStage.addEventListener('keydown', onMiniKey);
  if (modalChips) modalChips.addEventListener('click', onModalChipClick);
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', onModalClose);
  if (miniExpand) miniExpand.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openModal(); });
  document.addEventListener('visibilitychange', onDocVisibility);

  /* ---------- 초기화 ---------- */
  try {
    gl = buildScene();
  } catch (err) {
    gl = null;
    contextLost = true;
    host.classList.add('cr-fallback');
    try { console.warn('[creation3d] WebGL 초기화 실패', err); } catch (e2) {}
  }
  if (gl) {
    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      contextLost = true;
      stopLoop();
      host.classList.add('cr-fallback');
    });
    canvas.addEventListener('webglcontextrestored', function () {
      contextLost = false;
      host.classList.remove('cr-fallback');
      resize();
      startLoopIfNeeded();
    });
    ro = new ResizeObserver(function () { onResize(); });
    ro.observe(miniStage);
    if (modalStage) ro.observe(modalStage);
    if (modalPanel) ro.observe(modalPanel);
    window.addEventListener('resize', onResize);
  }
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(function (entries) {
      inView = entries[0] ? entries[0].isIntersecting : true;
      if (inView) startLoopIfNeeded(); else if (mode !== 'modal') stopLoop();
    }, { threshold: 0.02 });
    io.observe(host);
  }

  setStage(0, { snap: false });
  resize();
  startLoopIfNeeded();

  /* ---------- 정리 ---------- */
  function dispose() {
    if (disposed) return;
    disposed = true;
    stopLoop();
    try { setTabLock(false); } catch (e) {}
    if (modal && !modal.hidden) { modal.hidden = true; modal.classList.remove('open'); }
    host.removeEventListener('click', onMiniClick);
    miniStage.removeEventListener('keydown', onMiniKey);
    if (modalChips) modalChips.removeEventListener('click', onModalChipClick);
    if (modalCloseBtn) modalCloseBtn.removeEventListener('click', onModalClose);
    document.removeEventListener('visibilitychange', onDocVisibility);
    window.removeEventListener('resize', onResize);
    unbindModalGestures();
    if (ro) { try { ro.disconnect(); } catch (e) {} }
    if (io) { try { io.disconnect(); } catch (e) {} }
    if (gl) {
      try {
        [gl.rtScene, gl.rtBright, gl.rtBlurA, gl.rtBlurB].forEach(function (rt) { if (rt) rt.dispose(); });
        gl.scene.traverse(function (o) {
          if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
          if (o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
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
    closeModal: closeModal,
    openModal: openModal,
    setStage: setStage,
    getState: function () {
      return {
        mounted: !disposed, stage: stage, uCur: Math.round(uCur * 1000) / 1000, uTarget: uTarget,
        mode: mode, modalOpen: isModalOpen(), yaw: Math.round(cam.yaw * 1000) / 1000,
        pitch: Math.round(cam.pitch * 1000) / 1000, zoom: Math.round(cam.zoom * 1000) / 1000,
        frames: frames, dpr: dpr, width: width, height: height,
        hasGL: !!gl, contextLost: contextLost, burst: burstT,
        sphereScale: gl ? Math.round(gl.sphere.scale.x * 1000) / 1000 : 0,
        uCore: gl ? Math.round(gl.U.uCore.value * 1000) / 1000 : 0,
        uNebula: gl ? Math.round(gl.U.uNebula.value * 1000) / 1000 : 0,
        vyaw: Math.round(cam.vyaw * 1000) / 1000, vpitch: Math.round(cam.vpitch * 1000) / 1000,
        dragging: dragging, ptrs: ptrs.size
      };
    },
    settle: function () {
      uCur = uTarget;
      if (uTarget >= 1 && burstT >= 0) burstT = 4.3; // 폭발 효과 종료 상태로
      if (gl) { update(0.016); renderFrame(); frames++; }
    }
  };
}

/* ============================================================
   전역 진입점 — index.html 이 동적 import 후 호출
   ============================================================ */
let active = null;

export function mount(host) {
  if (active) unmountCard();
  active = createApp(host);
}

export function unmountCard() {
  if (!active) return;
  try { active.dispose(); } catch (e) {}
  active = null;
}

export function closeModal() {
  if (active) active.closeModal(true);
}

export function getState() {
  return active ? active.getState() : { mounted: false };
}

export function settle() {
  if (active) active.settle();
}

if (typeof window !== 'undefined') {
  window.BDCreation3D = {
    mount: mount, unmountCard: unmountCard, closeModal: closeModal,
    getState: getState, settle: settle, STAGES: CR_STAGES
  };
}
