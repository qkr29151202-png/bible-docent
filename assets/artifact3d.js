/* ============================================================
   성경 도슨트 — 인터랙티브 3D 유물 뷰어 (멀티 아티팩트 공용)
   · 카드 DOM 의 data-artifact-id 로 모델을 고른다.
       cyrus   → r10 '고레스 칙령' (assets/models/cyrus_cylinder.glb, British Museum BM 90920, CC BY 4.0 artfletch)
       lachish → r09 '히스기야의 개혁' (assets/models/lachish_relief.glb, British Museum 라기스 공성 부조, CC0)
       teldan  → r06 '사울의 통치와 몰락' (assets/models/teldan.glb, 이스라엘 박물관 텔 단 비석, CC BY 4.0 Moshe Caine)
       obelisk → r08 '이사야와 미가' (assets/models/obelisk.glb, British Museum BM 118885 검은 오벨리스크, CC BY 4.0 Nate Loper)
       nero_corinth   → r15 '예루살렘 체포와 가이사랴의 변론' (assets/models/nero_corinth.glb, 고린도 고고학 박물관 S-1088, CC BY 4.0 Moshe Caine)
       barkokhba_coin → r12 '십자가 죽음과 장사' (assets/models/barkokhba_coin.glb, 핀란드 문화유산청 RKHY01PR:1, CC BY 4.0 Museovirasto)
   · Three.js r170 + GLTFLoader + DRACOLoader 전부 로컬 번들(외부 CDN 0)
   · index.html 이 .ar-card[data-ar3d] 가 렌더될 때만 동적 import → mount(host)
   ============================================================ */
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { DRACOLoader } from './vendor/DRACOLoader.js';

/* ---------- 아티팩트별 설정 ----------
   hotspots[].pos : 모델 로컬 좌표(중심=원점, 표면 위) — Raycast 로 확정
   hotspots[].n   : 바깥 법선(카메라 방향 내적 < 0.02 → 뒤쪽 반투명)
   hotspots[].view: (선택) 칩/핀 선택 시 목표 카메라 {yaw,pitch,zoom,target?} — 없으면 기존 규칙(atan2(pos.x,pos.z) 회전) */
const ARTIFACTS = {
  cyrus: {
    id: 'cyrus',
    title: '고레스 원통',
    dim: '대영박물관 BM 90920',
    aria: '고레스 원통 인터랙티브 3D',
    credit: 'British Museum BM 90920 · 3D Scan: artfletch (CC BY 4.0)',
    model: './models/cyrus_cylinder.glb',
    defaultName: '고레스 원통',
    fov: 32,
    init: { yaw: 0.22, pitch: 0.16, zoom: 1 },
    pitchMin: -0.55, pitchMax: 1.05, zoomMin: 0.75, zoomMax: 2.8,
    rotY: 0.0085, rotX: 0.006, velMax: 7,
    fit: { w: 1.02, h: 1.04, zPad: 0.55 },
    fitSize: [4.2, 2.0, 1.9],
    exposure: 1.08, roughness: 0.86,
    hotspots: [
      { id: 1, label: '칙령 <span class="ar-chip-sub">(30~35행)</span>', name: '칙령 (30~35행)',
        pos: [0.534, -0.227, 0.925], n: [0, -0.34, 0.94],
        short: '포로 귀환·신전 재건 포고령 · 에스라 1장 배경',
        long: '포로들을 고향으로 돌려보내고 무너진 신전을 재건하라는 관용 포고령 (유다 귀환·에스라 1장의 역사적 배경)' },
      { id: 2, label: '바벨론 입성', name: '바벨론 입성',
        pos: [0.270, 0.771, 0.468], n: [0, 0.855, 0.518],
        short: 'BC 539년 무혈 입성 · 이사야 44:28·45:1 배경',
        long: 'BC 539년 피 흘림 없이 바벨론에 입성한 사건 (이사야 44:28·45:1 역사 배경)' },
      { id: 3, label: 'BM 90920', name: 'BM 90920',
        pos: [2.076, 0.340, -0.360], n: [1, 0, 0],
        short: '1879년 바빌론 출토 진품 · 대영박물관 BM 90920',
        long: '1879년 바빌론에서 출토된 BC 539년 진품 점토 원통 · 대영박물관 소장번호' }
    ],
    defaultDesc: {
      mini: '포로들을 고향으로 돌려보내고 신전을 재건하라고 내린 고레스의 칙령과 바벨론 입성을 기록한 점토 원통입니다. 에스라 1장의 고레스 칙령을 성경 밖 유물로 확인하는 자료입니다.',
      modal: '포로들을 고향으로 돌려보내고 신전을 재건하라고 내린 고레스의 칙령과 바벨론 입성을 기록한 점토 원통입니다. 에스라 1장의 고레스 칙령을 성경 밖 유물로 확인하는 자료입니다.'
    }
  },

  lachish: {
    id: 'lachish',
    title: '라기스 공성 부조',
    dim: '대영박물관 · BC 700~692',
    aria: '라기스 공성 부조 인터랙티브 3D',
    credit: 'British Museum · CC0 Public Domain',
    model: './models/lachish_relief.glb',
    defaultName: '라기스 공성 부조',
    fov: 32,
    /* 렌더러: 메인 벽(정면 +Z)을 보며 왼쪽 모서리의 측면 벽이 살짝 보이도록 yaw 0.32 */
    init: { yaw: 0.32, pitch: 0.05, zoom: 1 },
    pitchMin: -0.7, pitchMax: 0.9, zoomMin: 0.8, zoomMax: 4.2,
    rotY: 0.0075, rotX: 0.005, velMax: 7,
    fit: { w: 1.10, h: 1.04, zPad: 0.55 },
    fitSize: [4.2, 1.0637, 1.9065],
    exposure: 1.18, roughness: 0.9,
    hotspots: [
      { id: 1, label: '공성 경사로·사다리', name: '공성 경사로와 사다리',
        pos: [0.0975, -0.1459, 0.9370], n: [0, 0, 1],
        view: { yaw: -0.05, pitch: 0.03, zoom: 2.0 },
        short: '성벽을 향한 경사로·사다리와 가운데 성문 누대 · BC 701년',
        long: '아시리아 군이 라기스 성벽을 향해 쌓은 경사로에 통나무 사다리를 걸고 올라가는 장면입니다. 가운데에는 성문 누대가 있고, 그 앞뒤로 병사들과 사다리가 이어집니다 (BC 700~692년).' },
      { id: 2, label: '포로 행렬·노략물', name: '포로 행렬과 노략물',
        pos: [-1.1532, -0.0921, 0.9130], n: [0, 0, 1],
        view: { yaw: 0.02, pitch: 0.03, zoom: 2.0 },
        short: '소와 수레를 끄는 유다 포로 가족들 · 산헤립의 라기스 점령',
        long: '라기스에서 끌려나가는 유다 백성들의 행렬입니다. 소가 끄는 수레와 보따리를 멘 여인·아이들, 처형당한 이들, 노략물이 함께 새겨져 있습니다 (BC 700~692년).' },
      { id: 3, label: '센나케립 왕좌', name: '센나케립의 왕좌',
        pos: [-2.0498, 0.0701, -0.1130], n: [1, 0, 0],
        view: { yaw: 1.52, pitch: 0.03, zoom: 2.0 },
        short: '왕좌에 앉아 노략물을 받는 센나케립 · BC 701년',
        long: '센나케립이 왕좌에 앉아 신하들과 포로들을 앞에 두고 노략물을 받는 장면입니다. 등 뒤로는 천막과 시종이 보입니다 (BC 700~692년).' }
    ],
    defaultDesc: {
      mini: '앗수르 왕 산헤립이 유다의 견고한 성읍 라기스를 공격한 장면을 새긴 부조입니다. 히스기야 십사 년의 침공에서 앗수르가 라기스를 함락한 일을 기록한 유물로, 열왕기하 18:13~17의 유다 침공을 확인하게 합니다.',
      modal: '앗수르 왕 산헤립이 유다의 견고한 성읍 라기스를 공격한 장면을 새긴 부조입니다. 히스기야 십사 년의 침공에서 앗수르가 라기스를 함락한 일을 기록한 유물로, 열왕기하 18:13~17의 유다 침공을 확인하게 합니다.'
    }
  },

  teldan: {
    id: 'teldan',
    title: '텔 단 비석',
    dim: '이스라엘 박물관 · BC 9세기',
    aria: '텔 단 비석 인터랙티브 3D',
    credit: 'Israel Museum · 3D Scan: Moshe Caine (CC BY 4.0)',
    model: './models/teldan.glb',
    defaultName: '텔 단 비석',
    fov: 32,
    init: { yaw: 0.24, pitch: 0.10, zoom: 1 },
    pitchMin: -0.7, pitchMax: 0.9, zoomMin: 0.8, zoomMax: 4.0,
    rotY: 0.0075, rotX: 0.005, velMax: 7,
    fit: { w: 1.02, h: 1.04, zPad: 0.55 },
    fitSize: [4.2, 4.0547, 0.9089],
    exposure: 1.1, roughness: 0.9,
    /* 납작한 석판: pos 유도식(atan2) 대신 판독 가능 시점(yaw/pitch)으로만 회전(타깃=원점 유지) */
    hotspots: [
      { id: 1, label: '다윗의 집 <span class="ar-chip-sub">(9행)</span>', name: '다윗의 집 (9행)',
        pos: [1.6054, -0.7111, 0.2749], n: [-0.0223, -0.0527, 0.9984],
        view: { yaw: 0.4705, pitch: -0.2465, zoom: 1, target: [0, 0, 0] },
        short: '아람어 ‘BYTDWD(다윗의 집)’ — 성경 밖 최초의 다윗 왕조 언급',
        long: '9행의 𐤁𐤉𐤕𐤃𐤅𐤃(BYTDWD, ‘다윗의 집’). 성경 밖에서 다윗 왕조를 이름으로 가리킨 가장 이른 기록(BC 9세기).' },
      { id: 2, label: '승전 비문 (BC 9세기)', name: '승전 비문 (BC 9세기)',
        pos: [1.3367, 0.2673, 0.3488], n: [-0.0151, -0.0485, 0.9987],
        view: { yaw: 0.4971, pitch: 0.061, zoom: 1, target: [0, 0, 0] },
        short: '아람 왕이 이스라엘·유다 왕을 격파했다는 승전 본문 · 열왕기하 8~10장 배경',
        long: '아람 왕(하사엘 추정)이 이스라엘 왕과 ‘다윗의 집’ 왕을 쳤다고 적은 상·중단 본문. 열왕기하 8~10장의 배경.' },
      { id: 3, label: '이스라엘 박물관 진품', name: '이스라엘 박물관 진품',
        pos: [2.0909, 0.0759, -0.0431], n: [0.997, -0.0598, 0.0498],
        view: { yaw: 1.5914, pitch: 0.0363, zoom: 1, target: [0, 0, 0] },
        short: '현무암 파편(1993~94년 텔 단 출토) · 예루살렘 이스라엘 박물관 소장',
        long: '현무암 파편 3점(A·B1·B2). 1993~94년 텔 단 발굴에서 출토돼 예루살렘 이스라엘 박물관에 소장·전시 중.' }
    ],
    defaultDesc: {
      mini: '아람 왕이 이스라엘과 ‘다윗의 집’ 왕을 쳤다고 적은 텔 단 비석입니다. 9행의 ‘BYTDWD(다윗의 집)’는 성경 밖에서 다윗 왕조를 이름으로 가리킨 가장 이른 기록으로, 다윗의 왕조가 이스라엘과 유다에서 실제로 이어졌음을 알려 줍니다.',
      modal: '아람 왕이 이스라엘과 ‘다윗의 집’ 왕을 쳤다고 적은 텔 단 비석입니다. 9행의 ‘BYTDWD(다윗의 집)’는 성경 밖에서 다윗 왕조를 이름으로 가리킨 가장 이른 기록으로, 다윗의 왕조가 이스라엘과 유다에서 실제로 이어졌음을 알려 줍니다.'
    }
  },

  obelisk: {
    id: 'obelisk',
    title: '검은 오벨리스크',
    dim: '대영박물관 BM 118885 · BC 825',
    aria: '검은 오벨리스크 인터랙티브 3D',
    credit: 'British Museum BM 118885 · 3D Scan: Nate Loper (CC BY 4.0)',
    model: './models/obelisk.glb',
    defaultName: '검은 오벨리스크',
    fov: 32,
    /* 4면 부조: 초기 yaw 285°(-X 예후 면을 15° 돌린 3/4 뷰) */
    init: { yaw: 4.974188, pitch: 0.0, zoom: 1 },
    pitchMin: -0.7, pitchMax: 0.9, zoomMin: 0.8, zoomMax: 6.0,
    rotY: 0.0075, rotX: 0.005, velMax: 7,
    fit: { w: 1.02, h: 1.04, zPad: 0.55 },
    fitSize: [1.528, 4.2, 1.7845],
    exposure: 1.1, roughness: 0.9,
    /* 핀이 위쪽(-X 면 제2단·정상부)에 있어 target 을 표면 지점으로 옮기는 view 사용 */
    hotspots: [
      { id: 1, label: '예후 왕의 조공', name: '예후 왕의 조공',
        pos: [-0.4092, 0.6392, 0.1070], n: [-0.999, -0.034, -0.016],
        view: { yaw: 4.712389, pitch: 0.05236, zoom: 3.91, target: [-0.4092, 0.6392, 0.1070] },
        short: '땅에 엎드려 조공을 바치는 이스라엘 왕 예후 · 열왕기하 9~10장',
        long: '이스라엘 왕 예후가 땅에 엎드려 살만에셀 3세에게 조공을 바치는 장면입니다. 위에는 앗수르의 날개 해와 이슈타르 별이, 좌우에는 조공 사절과 시종이 새겨져 있습니다 (BC 825년, 님루드 출토).' },
      { id: 2, label: '쐐기문자 연대기', name: '쐐기문자 연대기',
        pos: [-0.4035, 1.0017, 0.0634], n: [-0.993, 0.046, -0.112],
        view: { yaw: 4.712389, pitch: 0.05236, zoom: 5.37, target: [-0.4035, 1.0017, 0.0634] },
        short: '예후의 조공을 기록한 쐐기문자 띠 · 살만에셀 3세 연대기',
        long: '제2단 바로 위 띠에 예후(이아우아)가 조공을 바쳤다고 적은 쐐기문자 에피그래프입니다. 오벨리스크 각 단에는 살만에셀 3세의 원정 연대기도 새겨져 있습니다.' },
      { id: 3, label: '살만에셀 3세', name: '살만에셀 3세의 정상부',
        pos: [-0.2124, 1.9899, 0.0], n: [-0.99, 0.139, 0.011],
        view: { yaw: 4.712389, pitch: 0.244346, zoom: 2.69, target: [-0.2124, 1.9899, 0.0] },
        short: '계단식 정상부 · 님루드 출토 현무암 석비 · 대영박물관 BM 118885',
        long: '검은 오벨리스크는 님루드의 살만에셀 3세 궁전에서 출토된 현무암 석비(대영박물관 BM 118885)입니다. 위로 갈수록 좁아지는 계단식 정상부까지 각 단에 부조와 연대기가 새겨져 있습니다 (BC 825년).' }
    ],
    defaultDesc: {
      mini: '앗수르 왕 살만에셀 3세가 이스라엘 왕 예후에게 조공을 받은 장면을 새긴 검은 오벨리스크입니다. 앗수르가 북왕국을 압박하던 세력을 보여 주는 유물로, 예후의 조공 장면이 열왕기하 9~10장의 인물과 연결됩니다.',
      modal: '앗수르 왕 살만에셀 3세가 이스라엘 왕 예후에게 조공을 받은 장면을 새긴 검은 오벨리스크입니다. 앗수르가 북왕국을 압박하던 세력을 보여 주는 유물로, 예후의 조공 장면이 열왕기하 9~10장의 인물과 연결됩니다.'
    }
  },

  nero_corinth: {
    id: 'nero_corinth',
    title: '네로의 초상',
    dim: '고린도 고고학 박물관 S-1088 · 서기 60년경',
    aria: '네로의 초상 인터랙티브 3D',
    credit: '고린도 고고학 박물관 S-1088 · 3D Scan: Moshe Caine (CC BY 4.0)',
    model: './models/nero_corinth.glb',
    defaultName: '네로의 초상',
    fov: 32,
    /* 얼굴 +Z: 청년 네로의 정면을 살짝 돌린 초기 뷰 */
    init: { yaw: -0.1, pitch: 0.08, zoom: 1 },
    pitchMin: -0.7, pitchMax: 1.05, zoomMin: 0.8, zoomMax: 3.2,
    rotY: 0.0075, rotX: 0.005, velMax: 7,
    fit: { w: 1.04, h: 1.04, zPad: 0.55 },
    fitSize: [3.516, 4.2, 2.31],
    exposure: 1.08, roughness: 0.86,
    hotspots: [
      { id: 1, label: '청년 네로의 초상', name: '청년 네로의 초상 (서기 60년경)',
        pos: [-0.3, 0.45, 0.9088], n: [-0.409, 0.068, 0.91],
        view: { yaw: -0.422, pitch: 0.068, zoom: 1.35, target: [-0.3, 0.45, 0.9088] },
        short: '고린도 율리우스 바실리카 출토 대리석 초상 · 서기 60년경',
        long: '고린도 율리우스 바실리카에서 출토된 네로 황제의 대리석 초상 머리입니다(서기 60년경, 고린도 고고학 박물관 S-1088). 발굴 당시에는 티베리우스로 보기도 했으나 이후 네로의 초상으로 주로 다뤄집니다. 사도행전 25~28장에서 바울이 항소해 서게 되는 황제 네로(재위 54~68년)의 시대를 보여 줍니다.' },
      { id: 2, label: '머리 위 베일', name: '머리 위 베일 — 세 겹으로 올라간 천',
        pos: [0.0, 1.8, 0.2224], n: [0.122, 0.76, 0.639],
        view: { yaw: 0.189, pitch: 0.863, zoom: 1.35, target: [0.0, 1.8, 0.2224] },
        short: '머리카락 위로 세 겹으로 층진 베일 · 로마 초상 조각',
        long: '머리카락 위로 천(베일)이 세 겹으로 층을 이루며 올라가고, 맨 위 겹은 가운데에서 오메가(Ω) 모양으로 접혀 있습니다. 같은 시기 로마 초상 조각에서 볼 수 있는 베일을 쓴 머리 형식입니다.' }
    ],
    defaultDesc: {
      mini: '고린도 율리우스 바실리카에서 출토된 네로 황제의 대리석 초상 머리입니다(서기 60년경, 고린도 고고학 박물관 S-1088). 사도행전 25~28장에서 바울이 항소해 서게 되는 황제 네로(재위 54~68년)의 시대를 보여 줍니다.',
      modal: '고린도 율리우스 바실리카에서 출토된 네로 황제의 대리석 초상 머리입니다(서기 60년경, 고린도 고고학 박물관 S-1088). 사도행전 25~28장에서 바울이 항소해 서게 되는 황제 네로(재위 54~68년)의 시대를 보여 줍니다.'
    }
  },

  barkokhba_coin: {
    id: 'barkokhba_coin',
    title: '바르 코크바 청동 주화',
    dim: '핀란드 문화유산청 RKHY01PR:1 · 서기 132~136년',
    aria: '바르 코크바 청동 주화 인터랙티브 3D',
    credit: 'Museovirasto · Finnish Heritage Agency RKHY01PR:1 · 3D Scan: Museovirasto (CC BY 4.0)',
    model: './models/barkokhba_coin.glb',
    defaultName: '바르 코크바 청동 주화',
    fov: 32,
    /* 앞면(대추야자) +Z, 뒷면(포도잎) -Z: 앞면을 살짝 돌린 초기 뷰 */
    init: { yaw: 0.12, pitch: 0.12, zoom: 1 },
    pitchMin: -0.9, pitchMax: 0.9, zoomMin: 0.8, zoomMax: 3.0,
    rotY: 0.0075, rotX: 0.005, velMax: 7,
    fit: { w: 1.04, h: 1.04, zPad: 0.55 },
    fitSize: [4.2, 4.011, 0.499],
    exposure: 1.15, roughness: 0.7,
    hotspots: [
      { id: 1, label: '대추야자 나무 · ‘시몬’', name: '앞면 — 일곱 가지 대추야자 나무와 ‘시몬’ 명문',
        pos: [0.0, 0.25, 0.12], n: [0.021, 0.161, 0.987],
        view: { yaw: 0.021, pitch: 0.162, zoom: 1.35, target: [0.0, 0.25, 0.12] },
        short: '앞면 — 일곱 가지 대추야자와 열매 두 송이 · 고대 히브리 문자 ‘시몬’',
        long: '주화 앞면입니다. 일곱 가지를 뻗은 대추야자 나무와 열매 두 송이가 새겨져 있고, 둘레에 고대 히브리 문자로 ‘시몬’이라는 명문이 있습니다. 바르 코크바 반란(서기 132~136년) 때 유대에서 주조된 청동 주화입니다.' },
      { id: 2, label: '포도 잎 · ‘예루살렘의 자유’', name: '뒷면 — 덩굴 포도잎과 ‘예루살렘의 자유’ 명문',
        pos: [0.0, 0.15, -0.2202], n: [0.021, 0.008, -1.0],
        view: { yaw: 3.121, pitch: 0.008, zoom: 1.35, target: [0.0, 0.15, -0.2202] },
        short: '뒷면 — 덩굴 위 포도잎과 ‘예루살렘의 자유’(לחרות ירושלים) 명문',
        long: '주화 뒷면입니다. 덩굴 위에 얹힌 포도잎이 양각되어 있고, 둘레에 고대 히브리 문자로 ‘예루살렘의 자유를 위하여’라는 명문이 새겨져 있습니다. 반란 정권이 주조해 ‘예루살렘의 자유’를 내건 주화입니다.' }
    ],
    defaultDesc: {
      mini: '바르 코크바 반란(서기 132~136년) 때 유대에서 주조된 청동 주화입니다. 앞면에는 일곱 가지 대추야자 나무와 ‘시몬’, 뒷면에는 포도 잎과 ‘예루살렘의 자유’ 명문이 새겨져 있습니다. 신약 시대가 끝난 뒤 로마 지배에 맞서 일어난 유대 반란을 보여 주는 유물입니다.',
      modal: '바르 코크바 반란(서기 132~136년) 때 유대에서 주조된 청동 주화입니다. 앞면에는 일곱 가지 대추야자 나무와 ‘시몬’, 뒷면에는 포도 잎과 ‘예루살렘의 자유’ 명문이 새겨져 있습니다. 신약 시대가 끝난 뒤 로마 지배에 맞서 일어난 유대 반란을 보여 주는 유물입니다.'
    }
  }
};

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function nowTs(e) {
  const t = (e && typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now();
  return t;
}

function createApp(host, opts, cfg) {
  opts = opts || {};
  const miniStage = host.querySelector('[data-ar-stage]');
  const canvas = host.querySelector('[data-ar-canvas]');
  const expandBtn = host.querySelector('[data-ar-expand]');
  const loadEl = host.querySelector('[data-ar-load]');
  const hintEl = host.querySelector('[data-ar-hint]');
  const modal = document.getElementById('ar3d-modal');
  const modalStage = document.getElementById('ar3d-m-stage');
  const closeBtn = document.getElementById('ar3d-close');

  const FOV = cfg.fov;
  const INIT = cfg.init;
  const PITCH_MIN = cfg.pitchMin, PITCH_MAX = cfg.pitchMax;
  const ZOOM_MIN = cfg.zoomMin, ZOOM_MAX = cfg.zoomMax;
  const ROT_Y = cfg.rotY, ROT_X = cfg.rotX;
  const VEL_MAX = cfg.velMax;
  const FIT = cfg.fit;
  const FIT_SIZE = cfg.fitSize;
  const HOTSPOTS = cfg.hotspots;
  const DEFAULT_DESC = cfg.defaultDesc;
  const DEFAULT_NAME = cfg.defaultName;

  /* 모달 문구를 현재 아티팩트에 맞춘다(모달 DOM 은 하나를 공용). */
  if (modal) {
    modal.setAttribute('aria-label', cfg.aria + ' — 크게 보기');
    const tEl = modal.querySelector('[data-ar3d-title]');
    const dEl = modal.querySelector('[data-ar3d-dim]');
    const fEl = modal.querySelector('[data-ar3d-foot]');
    if (tEl) tEl.textContent = cfg.title;
    if (dEl) dEl.textContent = cfg.dim;
    if (fEl) fEl.textContent = cfg.credit;
  }

  let disposed = false;
  let gl = null;          // { renderer, scene, camera, root, ... }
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
  let rcTween = null;     // 더블탭 리셋 애니메이션
  let hsTween = null;     // 핫스팟 선택 회전 애니메이션
  let selectedId = 0;
  let hsRefs = { mini: null, modal: null };
  const _hv = new THREE.Vector3();
  const _hd = new THREE.Vector3();

  /* ---------- 3D 핫스팟: 핀·칩·설명 바 ---------- */
  function buildHs(root) {
    if (!root) return null;
    const layer = root.querySelector('[data-ar-hslayer]');
    const chips = root.querySelector('[data-ar-chips]');
    const descBox = root.querySelector('[data-ar-desc]');
    if (!layer || !chips || !descBox) return null;
    layer.innerHTML = ''; chips.innerHTML = '';
    HOTSPOTS.forEach(function (h) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ar-hs-pin'; b.setAttribute('data-ar-hs', String(h.id));
      b.setAttribute('aria-label', h.id + '번 핫스팟 — ' + h.name);
      b.textContent = String(h.id);
      layer.appendChild(b);
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'ar-chip'; c.setAttribute('data-ar-hs', String(h.id));
      c.setAttribute('role', 'tab'); c.setAttribute('aria-selected', 'false');
      c.innerHTML = '<b>' + h.id + '</b> ' + h.label;
      chips.appendChild(c);
    });
    return {
      layer: layer,
      pins: Array.prototype.slice.call(layer.querySelectorAll('.ar-hs-pin')),
      chipsBox: chips, descBox: descBox,
      descTxt: descBox.querySelector('[data-ar-desctxt]'),
      descName: descBox.querySelector('[data-ar-hsname]'),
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

  /* ---------- [↺ 전체] — 핀 선택·회전·확대 뒤 초기 전체 뷰로 되돌리기 ---------- */
  let miniResetBtn = null, modalResetBtn = null;
  function ensureResetUI() {
    if (host && !host.querySelector('[data-ar-reset]')) {
      const top = host.querySelector('.ar-topbar');
      if (top) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ar-reset'; b.setAttribute('data-ar-reset', '');
        b.setAttribute('aria-label', '전체 보기로 되돌리기');
        b.innerHTML = '<span class="ar-reset-ico" aria-hidden="true">↺</span> 전체';
        b.hidden = true;
        top.insertBefore(b, top.querySelector('[data-ar-expand]'));
        miniResetBtn = b;
      }
    }
    if (modal && !modal.querySelector('[data-ar-reset]')) {
      const top = modal.querySelector('.ar3d-m-top');
      if (top) {
        const b2 = document.createElement('button');
        b2.type = 'button'; b2.className = 'ar-reset'; b2.setAttribute('data-ar-reset', '');
        b2.setAttribute('aria-label', '전체 보기로 되돌리기');
        b2.innerHTML = '<span class="ar-reset-ico" aria-hidden="true">↺</span> 전체';
        b2.hidden = true;
        top.insertBefore(b2, top.querySelector('#ar3d-close') || null);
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
  function updateResetUI() {
    const on = selectedId !== 0 || camMoved();
    if (miniResetBtn && miniResetBtn.hidden === on) miniResetBtn.hidden = !on;
    const mb = modal ? modal.querySelector('[data-ar-reset]') : null;
    if (mb && mb.hidden === on) mb.hidden = !on;
  }
  function onResetClick(e) {
    if (!e.target || !e.target.closest || !e.target.closest('[data-ar-reset]')) return;
    e.preventDefault(); e.stopPropagation();
    resetView();
  }

  function applySelection(instant) {
    const h = selectedId ? HOTSPOTS[selectedId - 1] : null;
    [host, modal].forEach(function (root) {
      if (!root) return;
      root.querySelectorAll('[data-ar-hs]').forEach(function (el) {
        const on = !!h && Number(el.getAttribute('data-ar-hs')) === selectedId;
        el.classList.toggle('on', on);
        if (el.classList.contains('ar-chip')) el.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });
    setHsDesc(hsRefs.mini, h ? h.short : DEFAULT_DESC.mini, null, instant);
    setHsDesc(hsRefs.modal, h ? h.long : DEFAULT_DESC.modal, h ? h.name : DEFAULT_NAME, instant);
    updateResetUI();
  }

  function selectHotspot(id) {
    const h = HOTSPOTS[id - 1];
    if (!h || !loaded) return;
    selectedId = id;
    applySelection(false);
    if (!gl) return;
    cam.v.yaw = 0; cam.v.pitch = 0; rcTween = null;
    const t0 = [cam.tx, cam.ty, cam.tz];
    if (h.view) {
      // 아티팩트별 지정 시점(평면 부조 등): 목표 지점으로 카메라 타깃을 옮기고 지정 zoom 으로 확대
      const v = h.view;
      const tg = v.target || h.pos;
      hsTween = {
        start: performance.now(), dur: 620,
        y0: cam.yaw, p0: cam.pitch, z0: cam.zoom, t0: t0,
        y1: cam.yaw + Math.atan2(Math.sin(v.yaw - cam.yaw), Math.cos(v.yaw - cam.yaw)),
        p1: clamp(v.pitch, PITCH_MIN, PITCH_MAX),
        z1: clamp(v.zoom == null ? cam.zoom : v.zoom, ZOOM_MIN, ZOOM_MAX),
        t1: [tg[0], tg[1], tg[2]]
      };
    } else {
      // 기본 규칙(원통): 표면 좌표 방향으로 최단 회전
      const px = h.pos[0], py = h.pos[1], pz = h.pos[2];
      const len = Math.sqrt(px * px + py * py + pz * pz) || 1;
      const ty = Math.atan2(px, pz);
      const tp = clamp(Math.asin(clamp(py / len, -1, 1)), PITCH_MIN, PITCH_MAX);
      const y1 = cam.yaw + Math.atan2(Math.sin(ty - cam.yaw), Math.cos(ty - cam.yaw));
      hsTween = { start: performance.now(), dur: 620, y0: cam.yaw, p0: cam.pitch, z0: cam.zoom, t0: t0, y1: y1, p1: tp, z1: cam.zoom, t1: t0 };
    }
    ensureLoop();
    requestRender();
  }

  function updateHotspots() {
    if (!gl || !loaded) return;
    const ref = modalOpen ? hsRefs.modal : hsRefs.mini;
    if (!ref) return;
    _hd.copy(gl.camera.position).sub(gl._tgt).normalize();
    for (let i = 0; i < HOTSPOTS.length; i++) {
      const h = HOTSPOTS[i], el = ref.pins[i];
      if (!el) continue;
      _hv.set(h.pos[0], h.pos[1], h.pos[2]).project(gl.camera);
      const sx = (_hv.x * 0.5 + 0.5) * width;
      const sy = (-_hv.y * 0.5 + 0.5) * height;
      el.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0)';
      const dot = h.n[0] * _hd.x + h.n[1] * _hd.y + h.n[2] * _hd.z;
      el.classList.toggle('ar-hs-behind', dot < 0.02);
      el.style.zIndex = dot >= 0.02 ? '2' : '1';
      h._sx = sx; h._sy = sy; h._dot = dot;
    }
  }

  function onHsClick(e) {
    if (!e.target || !e.target.closest) return;
    const el = e.target.closest('[data-ar-hs]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    const id = Number(el.getAttribute('data-ar-hs'));
    if (id) selectHotspot(id);
  }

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
        // 원본은 사진 텍스처(unlit 등) → 조명을 받도록 표준 PBR 재질로 승격
        return new THREE.MeshStandardMaterial({
          name: m.name || cfg.id,
          map: m.map || null,
          color: 0xffffff,
          roughness: cfg.roughness,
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
    if (modal) modal.classList.add('ar-loaded');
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
      renderer.toneMappingExposure = cfg.exposure;
      canvas.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); contextLost = true; }, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
      scene.add(camera);

      // 조명: 따뜻한 키 라이트 + 은은한 림 라이트 + 헤미스피어(카메라 기준으로 render 때마다 배치)
      const hemi = new THREE.HemisphereLight(0xfff0d8, 0x1a120a, 0.62);
      const amb = new THREE.AmbientLight(0xffffff, 0.16);
      const key = new THREE.DirectionalLight(0xffe9c4, 2.35);
      const rim = new THREE.DirectionalLight(0xffc98a, 1.25);
      scene.add(hemi, amb, key, rim, key.target, rim.target);

      // 배경: 매트 블랙에 아주 옅은 따뜻한 스포트(캔버스 뒤 CSS 그라디언트가 메인, 씬 배경은 투명)
      gl = {
        renderer: renderer, scene: scene, camera: camera,
        hemi: hemi, amb: amb, key: key, rim: rim,
        root: null, size: new THREE.Vector3(FIT_SIZE[0], FIT_SIZE[1], FIT_SIZE[2]), tris: 0, verts: 0,
        _tgt: new THREE.Vector3(0, 0, 0),
        _fwd: new THREE.Vector3(), _right: new THREE.Vector3(), _upv: new THREE.Vector3(),
        _up: new THREE.Vector3(0, 1, 0), _pos: new THREE.Vector3()
      };

      const draco = new DRACOLoader();
      draco.setDecoderPath(new URL('./vendor/draco/', import.meta.url).href);
      draco.setDecoderConfig({ type: 'wasm' });
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      const modelUrl = new URL(cfg.model, import.meta.url).href +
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
    const size = gl && gl.size ? gl.size : { x: FIT_SIZE[0], y: FIT_SIZE[1], z: FIT_SIZE[2] };
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    const tanH = tanV * Math.max(0.2, aspect);
    const dW = (size.x * 0.5 * FIT.w) / tanH;
    const dH = (size.y * 0.5 * FIT.h) / tanV;
    return Math.max(dW, dH) + size.z * FIT.zPad;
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
    // yaw=0 → +Z 정면. 카메라 타깃(cam.tx,ty,tz)은 기본 원점, 부조 핫스팟 선택 시 표면 위 지점으로 이동.
    const tgt = gl._tgt.set(cam.tx, cam.ty, cam.tz);
    gl._pos.set(tgt.x + d * cp * sy, tgt.y + d * sp, tgt.z + d * cp * cy);
    gl.camera.position.copy(gl._pos);
    gl.camera.lookAt(tgt);
    // 카메라 기준 조명 배치
    const fwd = gl._fwd.set(0, 0, 0).sub(gl._pos).add(tgt).normalize();
    const right = gl._right.crossVectors(fwd, gl._up).normalize();
    const upv = gl._upv.crossVectors(right, fwd).normalize();
    gl.key.position.copy(tgt).addScaledVector(right, -2.4).addScaledVector(upv, 1.9).addScaledVector(fwd, 1.4);
    gl.rim.position.copy(tgt).addScaledVector(right, 2.0).addScaledVector(upv, 0.8).addScaledVector(fwd, -2.6);
    gl.key.target.position.copy(tgt); gl.key.target.updateMatrixWorld();
    gl.rim.target.position.copy(tgt); gl.rim.target.updateMatrixWorld();
  }
  function renderNow() {
    if (!gl || disposed || contextLost) return;
    const w = Math.round(container().clientWidth || 0), h = Math.round(container().clientHeight || 0);
    if (w && h && (w !== width || h !== height)) resize();
    applyCamera();
    gl.renderer.render(gl.scene, gl.camera);
    updateHotspots();
    updateResetUI();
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
    if (e.target && e.target.closest && e.target.closest('[data-ar-hs]')) return;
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
    if (e.target && e.target.closest && e.target.closest('[data-ar-reset]')) return;
    if (e.target && e.target.closest && e.target.closest('[data-ar-hs]')) return;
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
    cam.v.yaw = 0; cam.v.pitch = 0; hsTween = null;
    selectedId = 0;
    applySelection(false);
    rcTween = {
      t: 0, y0: cam.yaw, p0: cam.pitch, z0: cam.zoom,
      t0: [cam.tx, cam.ty, cam.tz],
      y1: INIT.yaw, p1: INIT.pitch, z1: INIT.zoom, t1: [0, 0, 0]
    };
    // 최단 회전 경로
    rcTween.y1 = cam.yaw + Math.atan2(Math.sin(INIT.yaw - cam.yaw), Math.cos(INIT.yaw - cam.yaw));
    ensureLoop();
  }

  /* ---------- 바인딩·관찰 ---------- */
  function onExpandClick(e) { e.preventDefault(); e.stopPropagation(); openModal(); }
  function onCloseClick(e) { e.preventDefault(); e.stopPropagation(); closeModal(); }
  ensureResetUI();
  function onMiniDbl(e) { if (e.target && e.target.closest && e.target.closest('[data-ar-hs]')) return; e.preventDefault(); resetView(); }
  function onModalDbl(e) {
    if (e.target && e.target.closest && e.target.closest('#ar3d-close')) return;
    if (e.target && e.target.closest && e.target.closest('[data-ar-hs]')) return;
    e.preventDefault(); resetView();
  }
  let ro = null, io = null;
  function onResize() { resize(); }
  function onDocVisibility() { if (!document.hidden) requestRender(); }

  if (expandBtn) expandBtn.addEventListener('click', onExpandClick);
  if (closeBtn) closeBtn.addEventListener('click', onCloseClick);
  hsRefs.mini = buildHs(host);
  hsRefs.modal = buildHs(modal);
  applySelection(true);
  host.addEventListener('click', onHsClick);
  host.addEventListener('click', onResetClick);
  if (modal) { modal.addEventListener('click', onHsClick); modal.addEventListener('click', onResetClick); }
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
    host.removeEventListener('click', onResetClick);
    if (modal) {
      modal.removeEventListener('click', onHsClick);
      modal.removeEventListener('click', onResetClick);
      modal.classList.remove('ar-loaded');
      const mr = modal.querySelector('[data-ar-reset]');
      if (mr && mr.parentNode) mr.parentNode.removeChild(mr);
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
        artifact: cfg.id,
        mounted: !disposed, loaded: loaded, loading: loading, error: loadError,
        mode: modalOpen ? 'modal' : 'mini', modalOpen: modalOpen, dragging: dragging,
        yaw: Math.round(cam.yaw * 1000) / 1000, pitch: Math.round(cam.pitch * 1000) / 1000,
        zoom: Math.round(cam.zoom * 1000) / 1000,
        target: [Math.round(cam.tx * 1000) / 1000, Math.round(cam.ty * 1000) / 1000, Math.round(cam.tz * 1000) / 1000],
        vyaw: Math.round(cam.v.yaw * 1000) / 1000, vpitch: Math.round(cam.v.pitch * 1000) / 1000,
        frames: frames, dpr: dpr, width: width, height: height, hasGL: !!gl,
        contextLost: contextLost, visible: visible, ptrs: ptrs.size,
        tris: gl ? gl.tris : 0, verts: gl ? gl.verts : 0,
        meshes: gl && gl.root ? (function () { let n = 0; gl.root.traverse(function (o) { if (o.isMesh) n++; }); return n; })() : 0,
        selected: selectedId,
        descMini: hsRefs.mini && hsRefs.mini.descTxt ? hsRefs.mini.descTxt.textContent : '',
        descModal: hsRefs.modal && hsRefs.modal.descTxt ? hsRefs.modal.descTxt.textContent : '',
        hotspotName: hsRefs.modal && hsRefs.modal.descName ? hsRefs.modal.descName.textContent : '',
        hotspots: HOTSPOTS.map(function (h) {
          return { id: h.id, x: Math.round((h._sx || 0) * 10) / 10, y: Math.round((h._sy || 0) * 10) / 10,
            dot: Math.round((h._dot || 0) * 100) / 100, behind: (h._dot || 0) < 0.02, on: selectedId === h.id };
        })
      };
    },
    selectHotspot: selectHotspot,
    settle: function () {
      if (!gl) return;
      cam.v.yaw = 0; cam.v.pitch = 0; rcTween = null;
      if (hsTween) {
        // 진행 중 애니메이션을 끝 상태로 (테스트/디버그용)
        cam.yaw = hsTween.y1; cam.pitch = hsTween.p1; cam.zoom = hsTween.z1;
        cam.tx = hsTween.t1[0]; cam.ty = hsTween.t1[1]; cam.tz = hsTween.t1[2];
        hsTween = null;
      }
      renderNow();
    }
  };
}

/* ============================================================
   전역 진입점 — index.html 이 동적 import 후 호출
   host 의 data-artifact-id 로 ARTIFACTS 항목 선택(없으면 cyrus)
   ============================================================ */
let active = null;

export function mount(host, opts) {
  if (active) unmountCard();
  const id = (host && host.getAttribute && host.getAttribute('data-artifact-id')) || 'cyrus';
  const cfg = ARTIFACTS[id] || ARTIFACTS.cyrus;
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
export { ARTIFACTS };

const CREDIT = ARTIFACTS.cyrus.credit;

if (typeof window !== 'undefined') {
  window.BDArtifact3D = {
    mount: mount, unmountCard: unmountCard, closeModal: closeModal, openModal: openModal,
    resetView: resetView, selectHotspot: selectHotspot, getState: getState, settle: settle,
    ARTIFACTS: ARTIFACTS, CREDIT: CREDIT
  };
}
