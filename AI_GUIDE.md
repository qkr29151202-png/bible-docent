# AI_GUIDE — 성경 도슨트 유지보수·새 편 추가

> 이 앱을 고치거나 다음 편(r02…)을 추가하는 AI/개발자를 위한 안내.
> 기존 개인용 앱 `bible-recipe`(통성경)와 코드 뿌리는 같지만 **저장소·Firestore 컬렉션·브랜딩이 완전히 분리**되어 있다. `bible_recipe_*` 문서를 읽거나 쓰지 말 것.

## 0. 절대 규칙
1. **콘텐츠는 `bible_docent_*` 컬렉션에만.** 공개 저장소에는 앱 껍데기(`index.html`, 아이콘, `manifest.json`, `scripts/`, `assets/geo/` 공용 지도·사진)만 둔다. 도슨트 본문 JSON은 저장소에 커밋하지 않는다.
2. **저작권 있는 자료 금지.** 《성경통독 레시피》 등 기존 책의 용어·문장·스캔·도식·브랜드(`통성경`, `통박사`, `통포인트`, `십자가 복음 레시피` 등)를 쓰지 않는다. 성경 인용은 **개역한글(1961)** 원문만(저작재산권 소멸).
3. **문체**: 박물관 전시 해설 + 역사 다큐멘터리 내레이션. 강의·설교조("~합시다"), 사견·영적 비약·알레고리 해석 금지. 본문이 기록한 사건·인물·언약 + 고대 근동 지리·역사 배경만. **학자 간 이견·논쟁은 본문 흐름에 넣지 말고** 각주 `Ref.`(kind `view`)와 `더 읽기 · 용어와 배경`에만 둔다. 본문은 읽기 쉬운 현대 한국어로 쓰고, 생소한 한자어·성경 용어는 `{{용어}}` 마커로 점선 밑줄을 입혀 탭하면 뜻풀이(`item.glossary`)가 열리게 한다.
   - **퀴즈 기준**: 장·절 번호 암기 문제("~은 몇 장 몇 절인가")와 지엽적 숫자·치수 단순 암기 문제 금지. 100% 본문 사건·흐름·역사 맥락·핵심 내용 이해 문제로만 낸다.
4. **Ref. 출처 공신력**: ① 개역한글(1961) 장·절 원문 ② 복음주의 표준 주석·어휘집(IVP 성경배경주석(구약) — Walton·Matthews·Chavalas, Wenham WBC, Mathews NAC, Waltke, BDB, HALOT) ③ 박물관 공식 소장 기록. **위키백과·나무위키·블로그·카페·유튜브 등 비공인 웹은 절대 금지.** 불확실한 페이지 번호·저자명은 지어내지 않는다.
5. 배포 후 `index.html` 의 `<meta name="app-version" content="YYYYMMDD-HHMM">` 을 올린다. 자동 최신화가 이 값을 비교해 `?v=<ver>` 로 리로드한다.
6. `gh-pages` 브랜치가 실제 Pages 소스다. `main` 과 `gh-pages` 를 함께 푸시한다.

## 1. 파일
- `index.html` — 단일 파일 앱(CSS·JS 인라인). Firestore REST만 사용.
- `manifest.json`, `icon-*.png`, `apple-touch-icon.png`, `favicon-32.png`
- `assets/geo/r01-map.webp`(900×1818, Sémhur `Near East topographic map` 크롭·저채도 보정), `r01-eden.webp`(이라크 남부 메소포타미아 습지, Taisir Mahdi), `r01-ararat.webp`(튀르키예 아그리산, Mdegirmenci38), `r01-babel.webp`(바빌론 유적, Osama Shukir Muhammed Amin) — 모두 Wikimedia Commons CC BY-SA 4.0, 지도 팝업 캡션에 출처 표기.
- `assets/art/*.webp` — 01~17편 **고고학 유물·비문·유적·성경 무대 지형 사진 51장**(편당 3장: 대표 1 + 본문 2, 1500px long-edge webp q80, 총 ~15MB). **2026-12-26 전면 교체**: 구스타브 도레 삽화 14장·상상화 명화 38장을 걷어내고 공인 박물관 소장 유물(대영·루브르·이스라엘·페르가몬·델포이·이스탄불·카이로 등)·공인 박물관 모형(이스라엘 박물관 제2성전 모형)·공개 유적 사진과 비논쟁적 성경 무대 지형 사진으로 교체(PD 명화 3장만 유지: r01-adam·r13-pentecost·r17-horsemen). Wikimedia Commons PD/CC0/CC BY/CC BY-SA 사진만, 원본 가로 ≥1,000px(예외 r04-paran-wadi 1000px·r14-gallio 953px·r16-john-epistle-page 1150px). 유사과학·사이비·사설 재현물(방주 발견 사진·홍해 전차 바퀴·야발 알-라우즈·팀나 성막 모형 등)은 금지하고, 지도 팝업(`assets/geo/`)과 같은 파일은 피했다. `it.images[]` 는 `{ id, data: 'assets/art/<id>.webp', alt, caption, note }`, `sections[].images[]` 는 `{ id, afterParagraph, caption }`. `renderDiagramsCard`(요약 4/5 `그림으로 다시 보기`)는 `it.images` 전부를 `img_timeline`·`cross.imageId` 만 빼고 보여 주고, 본문에서는 `afterParagraph` 뒤에 끼워집니다. 그림은 `data-art="1"` 로 표시되어 다크 모드 자동 반전(`img-scan`)에서 제외됩니다. 매니페스트·다운로드·변환·패치: `.work-docent/art_manifest.py` → `fetch_art_arch.py`(→ `art_src2/`) → `convert`(PIL 1500px webp) → `patch_art_arch.py`(재빌드 후 `attach()` 가 매니페스트를 그대로 반영하므로 필수 실행 불필요 — build_r01~r17·content_build.py 모두 `art_attach.attach` 사용). 백업: `art_manifest_pre_arch.py`·`art_src/`·`art_work/`.
- `scripts/docent_quick.py` — `get / push / catalog / progress / users` CLI

## 2. Firestore 스키마 (fitness-log-bf1c3)
### `bible_docent_meta/catalog`
```json
{ "title": "성경 도슨트", "totalRecipes": 1,
  "tracks": [ { "id": 1, "badge": "구약 · 원역사", "name": "원역사", "range": "창세기 1~11장",
      "recipes": [ { "no": 1, "id": "r01", "title": "원역사", "scripture": "창세기 1~11장",
                     "pages": "도슨트 5장", "uploaded": true, "hook": "한 줄" } ] } ] }
```
- `uploaded: true` 인 편만 목차에서 열린다. `pages` 는 책 페이지가 아니라 편 분량 표기(예: `도슨트 5장`).

### `bible_docent_users/<uid>` — 새 사용자 인증 레코드
```
{ userId, name, nickname, pinAlgo: 'sha256', pinSalt, pinHash, authProvider: 'password', createdAt, updatedAt }
{ userId: 'g_<firebaseUid>', name, nickname, email, authProvider: 'google', googleUid, createdAt, updatedAt }
```
- 내장 계정은 **아내(`wife`, PIN 0926)만** 코드의 `BUILTIN_USERS`(salt `bible-docent-v1` + SHA-256 해시)로 확인하며 문서가 없어도 된다. 로그인 아이디칸에 `아내`(또는 `wife`)를 넣으면 `NAME_ALIASES`/`resolveLoginUser` 가 내부 uid `wife` 로 이어 준다. **옛 내장 계정 `도협`(`dohyeob`, PIN 0523)은 2026-12-26 제거** — 기록이 Google 계정(`박도협`, `g_…`)으로 병합되고 Firestore `bible_docent_users/dohyeob` 문서도 삭제돼, `BUILTIN_USERS`·`NAME_ALIASES` 에서 빠졌다(`도협`/`dohyeob` 입력은 일반 uid `도협`/`dohyeob` 문서 조회로 가서 `등록된 아이디가 없어요` 로 실패). 기존 Firestore 계정 `한진영`·`진퐁`(userId = nickname)도 그대로 로그인된다.
- **가입 승인제(2026-12-26 15:00)**: 새 문서는 `approvalStatus: 'approved' | 'pending' | 'rejected'` · `approvalRequestedAt` 를 저장한다. **이 필드가 없는 기존 문서(박도협 `g_…`·`한진영`·`진퐁` 등)는 사전 승인(`approved`)으로 간주**(`approvalStatusOf`). 아이디 회원가입 및 Google 첫 로그인 실명 동의 완료 시 `isFamilyFreePassName(name)`: `normRealName`(NFC·공백 제거) → `hashPin(name, FAMILY_PASS_SALT='bible-docent-family-v1')` 결과가 `FAMILY_PASS_HASHES`(가족 실명 7명, SHA-256 해시만 — **실명 평문은 소스·가이드에 넣지 않는다**)에 있으면 즉시 `approved`, 아니면 `pending`. `pending`/`rejected` 계정은 로그인·자동 로그인·Google 복귀 어느 경로든 앱 본문(`#app-screen`) 대신 `#lock-screen.approval-mode` 의 `#approval-screen` 만 보여 준다: pending 문구 `가입 신청이 접수되었어요. 관리자의 승인 후 이용할 수 있어요.` + `다시 확인 (새로고침)`(`recheckApproval()` — 문서 재조회, approved 면 바로 `loadData→writeSession→enterApp`) + `로그아웃`(`lockNow`); rejected 문구 `가입이 승인되지 않았어요. 관리자에게 문의해 주세요.` + 로그아웃. pending 도 세션(`bible_docent_session_v1`)은 저장해 새로고침 시 대기 화면을 유지한다.
- **관리자 가입 승인 UI(도협 UID `g_hZJyLfwGLCN8eY4s3bjnLesEL4V2` 일 때만 — `isAdminUser()`)**: 앱 상단 `#admin-approvals-bar`(`가입 승인 대기 N명` + `.approval-badge`)와 목차 상단 `.toc-approvals-btn`(`가입 승인` + 뱃지)은 관리자 외엔 `hidden`. 탭 → `#approval-admin-modal` → `fsList('bible_docent_users')` 목록. **승인 대기** 행 = 실명 · 아이디(또는 Google 이메일) · 가입 방식 · 신청 시각 + `승인`/`거절`(`adminSetApproval` → commit `approvalStatus`,`approvalUpdatedAt`), **승인 완료 N명** 접힘 목록(기존 문서 포함), 거절 N명 접힘. `enterApp` 에서 `updateAdminUi()` 후 관리자면 `refreshAdminApprovals()`.
- 로그인 화면은 **로그인** 탭(`아이디` + `비밀번호`)과 **회원가입** 탭(`아이디` → uid(`slugifyUser`, 한글·영문·숫자 2~20자 `._-`) + `이름`(앱에 표시될 이름 → `name`·`nickname`) + 비밀번호 4자리 이상 + 비밀번호 확인)으로 나뉜다. 가입 시 `bible_docent_users/<uid>` + `bible_docent_progress/<uid>` 생성 → 바로 로그인. 앱 표시(`○○으로 로그인됨`)는 `name || nickname`.
- **Google 간편 로그인**: 로그인 카드 아래 `Google로 계속하기` 버튼 → 클릭 시 같은 창에서 **직접 Google OAuth 2.0 Implicit Flow** 로 이동한다(Firebase `signInWithPopup`/`signInWithRedirect`·`firebaseapp.com/__/auth/handler` 를 거치지 않아 iOS Safari ‘크로스 사이트 추적 방지’·홈 화면 PWA 팝업 차단을 피한다). `startGoogleOAuth()` 가 `nonce`·`state`(32hex)를 `sessionStorage['bd_google_oauth']` 에 저장하고 `https://accounts.google.com/o/oauth2/v2/auth?client_id=<GOOGLE_OAUTH_CLIENT_ID>&redirect_uri=<origin+pathname>&response_type=id_token&scope=openid email profile&nonce=…&state=…&prompt=select_account` 로 `location.assign`. 복귀 시 `handleGoogleOAuthReturn()`(init) 이 `#id_token`/`#error` 해시를 읽어 즉시 `history.replaceState` 로 해시를 지우고, state·TTL(10분)·JWT `aud`(=클라이언트 ID)·`nonce`·`exp` 를 확인한 뒤 Firebase Auth compat SDK(`firebasejs/10.12.2`, 그때만 지연 로드)로 `GoogleAuthProvider.credential(idToken)` → `signInWithCredential(cred)` → `completeGoogleLogin(user)`. 성공 시 uid = `g_<firebase uid>` 로 `bible_docent_users` 프로필을 자동 생성(이미 있으면 읽기만)하고 `authProvider:'google'` 을 남긴다. `#error=access_denied` 는 취소 안내(info)로 복구. 카톡 등 인앱 브라우저에서는 버튼이 `window.bdOpenBrowserGuide('google')` 로 Safari/Chrome 안내 시트를 띄운다. `signInWithCredential` 이 `auth/operation-not-allowed`·`auth/configuration-not-found`·`auth/unauthorized-domain` 등으로 실패하면 `준비 중입니다 (관리자 설정 필요)` 안내를 띄운다.
  - **무한 `Google 로그인 중…` 방지**: `beginGoogleFlow('oauth')` 가 15초 안전 타임아웃(`GOOGLE_FLOW_TIMEOUT_MS`)을 걸고, 어떤 경로에서도 `restoreGoogleIdle()` 로 버튼 문구·disabled·`#lock-sub` 를 원복하고 `#google-error` 에 안내를 띄운다(중복 완료는 `googleCompleting` 으로 1회만). bfcache 복귀(`pageshow.persisted`)에서도 `restoreGoogleIdle()`. `prepareGoogleAuth(fb)` 는 `setPersistence(LOCAL)` 만 한다.
  - **콘솔 설정**: Web OAuth 클라이언트 `374604669814-2jishnuq9lmbue167lhin411tme19nep.apps.googleusercontent.com`(fitness-log-bf1c3)의 Google Cloud 콘솔 `승인된 리다이렉트 URI` 에 `https://qkr29151202-png.github.io/bible-docent/`, `승인된 자바스크립트 원본` 에 `https://qkr29151202-png.github.io` 가 있어야 한다(없으면 Google 이 `redirect_uri_mismatch` 오류 페이지를 보여 준다). Firebase 콘솔 https://console.firebase.google.com/project/fitness-log-bf1c3/authentication/providers → Google 사용 설정·승인된 도메인 `qkr29151202-png.github.io`. FIREBASE 설정의 `authDomain` = `fitness-log-bf1c3.firebaseapp.com`(signOut 용).
- 로그인·가입 성공 시 `localStorage['bible_docent_session_v1'] = {userId, nickname, provider, at}` 저장 → 다음 접속은 자동 로그인. 오늘 탭 아래 **로그아웃**(`lockNow`)은 세션 삭제 후 로그인 화면으로(Google 세션이면 `signOut`). `?user=<아이디>` 는 로그인 아이디칸만 미리 채운다.
- `bible_docent_users` 문서에는 개인 진도가 없다. 로그인 전에는 진도 문서를 읽지 않는다.
- **성함 입력 + 개인정보 수집·이용 동의(2026-12-26 13:00)**: ① 회원가입 탭 — 이름 입력 아래 `.consent-box`(4고지: 수집·이용 목적 / 수집 항목 / 보유·이용 기간 / 동의 거부 권리 및 불이익) + `#signup-consent` 체크박스. `handleSignupSubmit` 이 이름 공백제거 2자 미만·미체크를 막고, 가입 문서(`bible_docent_users/<uid>`)에 `privacyAgreedAt`(ISO) · `privacyVersion:'2026-12-26'`(`PRIVACY_VERSION`)를 함께 저장한다. ② Google 첫 로그인 — `completeGoogleLogin(user)` 가 `userDoc.privacyAgreedAt` 이 없거나 `name` 이 비면 앱 진입 전에 `#profile-consent-modal`(`openProfileConsent(rec)` — 닫기 불가, `.pc-card` 에 성함 입력 `#pc-name` + 같은 4고지 + `#pc-consent` + `#pc-submit` `시작하기`, `#pc-logout` 다른 계정으로 로그인; 상단 eyebrow `.pc-kicker` 는 `이용 전 필수 동의`). 기존 계정에 이미 성함이 있으면(`rec.existed && looksLikeRealName(nm)`, 예: `g_hZJy…` `박도협`) 미리 채우고, 신규 Google 가입·`b b` 같은 기본 닉네임은 빈칸. `pcRefresh()` 가 이름 2자 + 체크 둘 다일 때만 버튼 활성화. `submitProfileConsent()` 가 `{name, nickname, privacyAgreedAt, privacyVersion, updatedAt}` 를 PATCH(updateMask) 후 `finishGoogleLogin(rec)`(loadData → writeSession → enterApp). 동의한 적 있는 계정은 재로그인 시 모달 없음. 기존 아이디·비밀번호 로그인은 게이트 없음.

### `bible_docent_progress/<uid>`
```json
{ "completed": { "r01": { "done": true, "count": 1, "lastDoneAt": "ISO" } },
  "bookmarks": { "r01": { "mode": "full", "page": 3, "total": 5, "updatedAt": "ISO" } },
  "memos": { "r01": "메모 텍스트" },
  "highlights": { "r01": [ { "id": "h…", "mode": "summary", "cardIdx": 1, "pIdx": 0,
      "start": 0, "end": 12, "quote": "선택한 구절", "note": "메모", "color": "yellow", "createdAt": "ISO" } ] },
  "updatedAt": "ISO" }
```
- `bookmarks` 로 다시 열면 저장된 `mode`·`page` 에서 이어 읽는다. `highlights`·`memos` 는 `completed` 를 되돌려도 유지된다.
- 형광펜 가능 문단 = `HL_SELECTOR`(`.para, .ckv-txt, .cover-oneliner [data-tts], .keyline [data-tts], .story-k, .story-text, .pt-txt, .point-text, .csum-head, .csum-text, …`). 각주(`[[n]]`)가 들어간 문단은 렌더 시 `data-raw="원문 문자열"` 를 함께 붙이며, `applyHighlights()` 가 `richFromRaw(raw, ranges)` 로 형광펜과 `button.fn` 을 함께 재구성한다(뒤 `7. 각주 렌더링` 참고).

### `bible_docent_items/rNN`
```
{ schemaVersion: 2, id, no, track, trackName, kicker, title, subtitle, scripture, pages, era,
  oneLiner, keyVerse:{text,ref}, themeWords[], days[{d,text}],
  beforeAfter:{from:{tag,title,text}, to:{tag,title,text}},
  overview:{label,title,lead,imageId,imageCaption,
            flow[{k,v}],                 // '시간'·'공간'·'주요 인물' → 메타 테이블
            tongPointTitle, tongPoint[]}, // '도슨트 노트' 문단들
  summary:{label, storyline[{k,text}], points[{no,icon,title,text}]},
  sections:[ { id, no, title, scripture, badge, keyLine, paragraphs[],
               images[{id, afterParagraph, caption}],
               tables[{id, afterParagraph, title, kicker?, quote?{text,ref}, cols[], rows[][], widths[], mergeCol?, footnote?}],
               flows[{id, afterParagraph, kicker?, title?, caption?, steps[{label, sub?, text?, ref?}]}],
               trees[{id, afterParagraph, kicker?, title?, lead?, root{label,text?,children[]}, caption?}],
               notes[] } ],               // notes: {term, sub?, text} 또는 {term, kind:'list', items[]} → "더 읽기 · 용어와 배경"
  cross:{ label:'한눈에 정리', kicker?, showCard:false, title, summaryLine, crossSummary[{label,head,text}] }, // 요약 모드 5번째 카드
  quiz:[ { q, options[4], answer:0..3, explain } ],   // 8문제 (내용 이해만)
  refs:[ { n, kind:'verse'|'history'|'view'|'source', label, title, text, src } ],
  glossary:[ { term, reading, text, ref } ],   // 인라인 용어 — 본문 {{term}} 마커와 짝
  images[] }
```
- 문서 전체 1MB 미만(`docent_quick.py push` 가 검사). r01 은 약 97KB.
- **뷰어 구성**: `stepDefs()` — 요약 모드 5장(cover·story·points·diagrams·crossSummary), 전체 모드 `overview`(메타 카드) + `sections` 4장 + (`cross.showCard` 가 true일 때만 cross 카드) = 현재 r01 은 5장.
- **`quiz`**: 마지막 페이지에서 `✓` → `buildQuizSet()` 랜덤 5문제·선지 셔플 → **5/5(100%)** 통과 시 `completed[id].count + 1`·`bookmarks[id].page = 0`. 오답 시 정답·`explain` 표시 후 `본문 다시 읽으러 가기`. `−1독 되돌리기` 로 1회 차감(0이면 `completed[id]` 삭제).
- **`sections[].flows`**: 네이티브 세로 스텝 카드(`nativeFlowHtml`). r01 은 `천지 창조 — 첫째 날부터 일곱째 날까지` 7스텝(`fl_creation`, afterParagraph 5).
- **`sections[].tables`**: 네이티브 1px HTML 표(`nativeTableHtml`). r01 은 여섯 날의 짝 구조(`t_creation_pairs`), 두 족보(`t_two_lines`), 홍수 연보(`t_flood_dates`), 셈의 족보(`t_shem_line`).
- **`sections[].notes`**: `<details>` 카드. 제목은 "더 읽기 · 용어와 배경". (구 `margin` 책 여백 메모는 이 앱에서 쓰지 않는다.)
- **인라인 용어(glossary)**: 본문 문자열에 `{{용어}}` 를 넣으면 `richFromRaw()` 가 `<button class="gl" data-gloss="용어">` 로 바꾼다(점선 밑줄). `plainFromRaw()` 는 `{{용어}}` → `용어` 로 길이를 유지하므로 형광펜 오프셋과 호환된다. 탭하면 `openGloss(term)` → `#ref-modal` 바텀시트 `view:'gloss'` 로 `item.glossary` 의 `{term, reading, text, ref}` 를 보여 준다. 모든 `{{용어}}` 는 glossary 에 등록되어 있어야 한다.
- **타임라인**: `TIMELINE_PRESETS.r01` ~ `r10` 이 `index.html` 에 정적으로 있다. **지도**: `EVENT_MAPS.r01` ~ `r10`(r02·r08·r09·r10 은 2패널).
- **명화·유물 이미지(`images`)**: `data` 는 Firestore 문서에 넣지 않고 공개 저장소 상대경로(`assets/art/rNN-*.webp`)만 둔다. 이미지 `note` 에 `출처: … · Public Domain` 또는 `사진: 작가, CC BY-SA 4.0, via Wikimedia Commons` 를 적는다. 새 그림을 넣을 때는 Wikimedia Commons 원본 가로 ≥1,000px(로그인 없이 `Special:FilePath/<파일명>?width=1920` 로 받음), PD-old 또는 CC BY-SA/CC0 만, 편 내용과 직접 관계된 사건·유물만. 캡션은 `작가, 《작품》, 연도. 소장처.` 형식.
- **요약 문구 원칙**: `한눈에 정리`(cross)의 제목·`summaryLine`·`crossSummary` 는 실제 사건 흐름만 담백하게 적는다. `세 갈래`, `세 실`, `이음새`, `그림자`, `씨앗` 같은 임의의 문학적 비유·프레임 표현을 쓰지 않는다.

## 2-1. 구약 10편 구성 (2026-12-25 완료)
`r01 원역사` · `r02 족장 시대` · `r03 출애굽과 시내산` · `r04 광야 40년과 모세의 고별` · `r05 가나안 정복과 사사 시대` · `r06 통일왕국: 사울과 다윗` · `r07 솔로몬과 지혜의 시대` · `r08 분열왕국과 선지자들` · `r09 유다의 멸망과 바벨론 포로` · `r10 포로 귀환과 재건`. `bible_docent_meta/catalog` 은 코스 1개(`구약 전체`, badge `구약 · 역사순`)에 r01~r10 을 순서대로 담는다. 콘텐츠 빌더는 `.work-docent/build_rNN.py` · 공용 라이브러리 `.work-docent/docent_lib.py`(개역한글 `rhv/*.json` 절 단위 인용 검증 포함).

## 3. 각주 Ref. 시스템 (핵심)
### 데이터
`refs[]` 는 편 전체에서 **번호 `n` 이 유일**해야 한다. `kind` 별 표시 배지:
- `verse` → **성경 구절**: `text` = 개역한글(1961) 원문(여러 절이면 `1 …\n2 …` 줄바꿈), `src` = `개역한글(1961) · 창세기 1:1`
- `history` → **역사 · 고고학 / 원어**: 배경 설명 + 표준 주석·어휘집 출처
- `view` → **해석 관점**: 갈리는 대목의 주요 관점 병기 + 주석 출처
- `source` → 일반 출처

### 본문 마커
문자열 안에 `[[n]]` 을 넣으면 렌더 시 위첨자 버튼 `<button class="fn" data-ref="n">…</button>` 이 된다(예: `'…기록합니다.' + V(1,1,1)`).
- 위첨자는 `supNum(n)` — `¹ ² ³ … ¹⁰ ¹¹`.
- `fmt(raw)` = `richFromRaw(raw, [])` — HTML escape + 마커 치환. `esc()` 를 쓰던 텍스트 자리에 `fmt()` 를 쓴다.
- 형광펜 대상 요소(`HL_SELECTOR`)에는 **`data-raw="원문 문자열(마커 포함)"`** 를 함께 붙인다(예: `<p class="para" data-tts data-raw="…">…fmt(…)</p>`). `applyHighlights()` 는 `plainFromRaw(raw)` 로 만든 문자 오프셋으로 형광펜을 찾아 `richFromRaw(raw, ranges)` 로 재구성하므로 각주 버튼과 형광펜이 공존한다. 새 카드 종류를 추가할 때도 이 규칙을 지킬 것.
- `oneLiner` 는 홈 히어로에서 `fmt()` 로 그려지지만, 마커 없이 순수 문장으로 두는 것을 권장.

### 바텀시트 UI
- `#ref-modal` (`.sheet-modal.ref-sheet-modal`): `state.ref = { open, view: 'list'|'detail', n }`.
  - `openRef(n)` — 상세: 번호·종류 배지·label·title·`blockquote.ref-quote`(본문)·`출처`·`‹ 이전 / 전체 목록 / 다음 ›`
  - `openRefList()` — `Ref. 전체 보기`: 모든 각주 목록, 항목 탭 → 상세
  - `closeRefModal()`, `refStep(±1)`, `renderRefModal()`.
- 여는 곳: 본문 `.fn` 탭(`#v-content` 위임, 지도 카드 `#mm-card` 위임), 하단 바 `#ref-all-btn`(`Ref.` 아이콘 버튼), 메타 카드 말미 `[data-ref-all]` 버튼, 키보드 ←/→(상세에서 이동)·Esc 닫기.

### 개역한글 원문 확보
`holybible.or.kr/B_GAE/cgi/bibleftxt.php?VR=0&VL=<책번호, 창세기=1>&CN=<장>&CV=99` 를 `euc-kr` 로 디코드 → `<li><font class=tk4l>…</font>` 안의 절 텍스트. 창세기 1~11장 원문은 `.work-docent/gen_rhv.json`(로컬 작업본)에 받아 두었고, 콘텐츠 빌더가 절 번호로 인용해 오타를 막는다. 인용문을 손으로 고치지 말 것.

## 4. 새 편 추가 절차
1. 원문 확보: 개역한글 해당 장·절을 위 방식으로 내려받아 로컬 JSON 으로 둔다.
2. 무사견 도슨트 원고: 메타 카드(`시간`·`공간`·`주요 인물`) → 도슨트 4~5장 + `summary`(5장) + `quiz`(7~8문제) + `refs`. 문체·출처 규칙은 0장.
3. `python3 scripts/docent_quick.py push rNN_docent.json` → `bible_docent_items/rNN`.
4. `bible_docent_meta/catalog` 에 항목 추가(`uploaded: true`).
5. 지도 팝업을 붙이려면: 지도·사진 WebP 를 `assets/geo/` 에 두고 `index.html` 의 `EVENT_MAPS.rNN`(panels.pins)을 추가. `assets/geo/` 외부 이미지는 Wikimedia Commons 등 공용 라이선스만, 캡션에 출처 표기.
6. Playwright 390×844(라이트·다크): 진입 → 01 열람(요약/전체 모드) → 각주 `¹` 탭 → Ref. 시트 · `Ref. 전체 보기` → 지도 팝업 핀·사진 → 마지막 페이지 `✓` → 퀴즈 모달(오답/통과) → `−1독 되돌리기` → 다크/라이트 넘침 0·콘솔 0.
7. `app-version` 올려 `main`·`gh-pages` 푸시.

## 5. 앱 내부 구조 빠른 지도
- **사용자**: `slugifyUser` · `readUserPref()`(`?user=` 값만) · `resolveLoginUser` · `isBuiltinUser` · `BUILTIN_USERS{wife}` · `ADMIN_UID` · `FAMILY_PASS_SALT`/`FAMILY_PASS_HASHES` · `normRealName` · `isFamilyFreePassName` · `approvalStatusOf` · `isAdminUser` · `showApprovalScreen` · `recheckApproval` · `fsList` · `updateAdminUi` · `refreshAdminApprovals` · `renderApprovalModal` · `openApprovalModal`/`closeApprovalModal` · `adminSetApproval` · `readSession/writeSession/clearSession`(`bible_docent_session_v1`, `{userId, nickname, provider, at}`) · `handleLoginSubmit()` · `handleSignupSubmit()` · `setAuthTab()` · `prefillLoginName()` · `autoLoginFromSession()` · `lockNow()`(로그아웃) · `progressDocPath()` = `bible_docent_progress/<uid>` · `failStorageKey()` = `bible_docent_login_fail_v1_<uid>`.
- **Google 로그인**: `handleGoogleButton()` · `startGoogleOAuth()`(직접 OAuth 리다이렉트) · `handleGoogleOAuthReturn()`(init 에서 `#id_token` 복귀 처리) · `decodeGoogleJwtPayload()` · `loadFirebaseAuthSdk()`(복귀 시에만 지연 로드, `firebase-app-compat.js` + `firebase-auth-compat.js` 10.12.2) · `completeGoogleLogin(user)`(uid `g_<uid>` 프로필 자동 생성/로드) · `googleErrorText(code)` · `googleOAuthErrorText(code)` · `isInAppBrowserUA()` · `window.bdOpenBrowserGuide('google')`(설치 스크립트 IIFE 가 노출).
- **첫 진입 코치마크**: `#coach-mark`(반투명 0.72 + blur) — `#viewer` **안에** 있어서, 코치마크가 뜨면 `viewer.coach-active` 로 `.v-bottom-wrap` 의 `z-index` 가 96(오버레이 95)으로 올라가 하단 바 4개 버튼이 스포트라이트처럼 선명하게 보인다. 이때 하단 바 탭은 `v-bottom-wrap` capture 리스너가 가로채 버튼을 실행하지 않고 안내만 닫는다. 본문 뷰어 첫 진입 시 **하루 1회**(`localStorage['bible_docent_coach_v1'] = 'YYYY-MM-DD'`). `COACH_TARGETS` 4개(tts-btn 오디오 듣기 / memo-btn 내 메모 / v-map-btn 사건 지도 / ref-all-btn 성경 원문·출처 — `통독 완료` 말풍선은 없앴다). `layoutCoach()` 가 버튼별 `getBoundingClientRect()` 중앙 X 를 재고, 말풍선 `.coach-item` 은 박스만 화면 안으로 클램핑, 화살표 `.coach-arrow-wrap` 은 실제 버튼 X 에 그대로 꽂으며, 행 0/1 겹침을 피해 배치. 중앙 안내에는 좌우 스와이프 SVG(`.coach-swipe`)와 ‘화면을 옆으로 밀거나 아래 ‹ › 버튼으로 페이지를 넘겨요’ 문구. `openCoach()`/`closeCoach(save)`/`maybeShowCoach()`(openRecipe 280ms 뒤)/`coachDoneToday()`. 오버레이 아무 곳·`확인했어요 · 시작하기`·Esc 로 닫고 날짜를 저장. 뷰어 헤더 `#v-help-btn`(?) 으로 다시 보기 가능.
- **하단 플로팅 바**: `#v-bottom` 알약 바 높이 56px·폭 `min(366px, 100vw-24px)`, **✓ 통독 완료 버튼 제거** — 왼쪽 `.vb-left` 4버튼(`flex:1`, `space-evenly`, `.v-ico-btn` 44×44px) + `.vb-nav`(`#v-prev`/`#sn-count`/`#v-next`, `.nav-btn` 42px). 350px 이하에서만 38px 미디어쿼리. `#done-btn` DOM 은 없고 `updateDoneBtn()` 은 `$('done-btn')` 이 있으면 동기화만 한다.
- **로그인 잠금**: 비밀번호 5회 연속 실패 30초 잠금(이름별 `bible_docent_login_fail_v1_<uid>`). Face ID(WebAuthn)는 2026-12-26 로그인/회원가입 개편 때 제거됐다.
- **마지막 페이지 통독 체크 버튼 + 정독/회독 해금**: `renderCard()` 가 `idx === total - 1` 카드 끝에 `doneCtaHtml(it)`(`.done-cta-wrap` 안 `button.done-cta[data-done-cta]` + `.done-cta-hint[data-done-hint]`)을 붙이고, `#v-content` 클릭 위임에서 `openDoneModal()` 을 연다. 문구는 `doneCtaLabel(c)`, 상태는 `doneCtaState(it)` 하나로 렌더·갱신을 공유한다.
  - **편 내 정독**: `state.read = { key: '<id>|<mode>', visited: {} }` — 편을 열 때(`openRecipe`)·모드 변경(`setMode`)마다 `readReset()`. `readMarkCurrent()` 가 `#v-scroll` 의 `scrollTop+clientHeight >= scrollHeight-6`(스크롤 필요 없는 짧은 페이지는 즉시)일 때 현재 페이지를 visited 로 기록. `renderViewer` 끝에 `readAfterRender()`(rAF+320ms), `v-scroll` scroll 리스너 `readOnScroll()`. 전체 펼치기(`expanded`)는 맨 아래까지 닿으면 전 페이지 인정. 모든 페이지(`readAllDone()`)를 끝까지 읽기 전에는 `.done-cta` 가 `disabled`+`.is-locked` 로 잠기고 힌트 `모든 페이지를 끝까지 읽으면 열려요 (3/5 페이지 읽음)`(완료 이력이 있으면 `2독째 · …`). 완료(`completeRecipe`) 뒤 visited 를 비워 다음 회독은 다시 읽어야 인정된다.
  - **17편 해금 규칙**: `episodeIds()`(카탈로그 업로드 17편, 없으면 r01~r17) 의 최소 회독 `minDoneCount()`. `doneCount(id) > minDoneCount()` 인 편은 `openDoneModal()` 이 `state.quiz.review = true` — `.done-cta` 는 `복습 퀴즈 풀기`(+`.is-review`, 힌트 `17편을 모두 N독 완료하면 N+1회독이 열려요` via `readUnlockHint()`), 퀴즈 만점이어도 `completeRecipe()` 를 부르지 않아 독수가 오르지 않는다. 모든 편이 `count >= 1` 이 되면 2회독이 열리고, 다시 `minDoneCount()` 기준으로 반복. `completeRecipe()` 도 `count > minDoneCount()` 면 거부한다.
- **홈 추가(앱 설치)**: standalone 이면 `#lock-install`(로그인 화면 폼 위 큰 주황 CTA ‘홈 화면에 앱 추가하고 편하게 보기’)·`#install-banner`(로그인 후 상단 슬림 배너 ‘앱으로 설치하면 훨씬 편해요 · 홈 화면에 추가 ›’)·`#install-modal` 모두 `hidden` 으로 100% 숨김. 일반 브라우저에서만 보이고, 카톡 등 인앱이면 로그인 카드는 ‘카톡 밖(Safari / Chrome)으로 열어야 홈에 추가돼요’ + `Chrome으로 바로 열기`(`#lock-install-chrome`, Android intent / iOS `googlechromes://`) · `Safari 여는 법 보기`(`#lock-install-safari`)로 바뀌고 배너 문구도 바뀐다. 클릭 시 `beforeinstallprompt` → `.prompt()`, 그 밖에는 `#install-modal` 안내 시트. iOS 인앱 안내(나침반 아이콘)·iOS Safari 안내(공유 버튼→홈 화면에 추가 행)에는 `.install-fig` 인라인 SVG 미니 아이폰 일러스트(`iosInAppSvg`·`iosSafariShareSvg`·`iosSafariSheetSvg`)가 들어가 주황 원으로 누를 곳을 표시한다.
- **데이터**: `loadData()` → `bible_docent_meta/catalog` + progress → `ensureItem(id)` → `state.items[id]`.
- **오늘/목차**: `renderToday()`(진도 `progress-total`, 히어로 `beforeAfter`·`oneLiner` 는 `fmt()`), `renderToc()`(track.badge·name·range·count). 목차 각 편 부제 `.ti-sub` 는 `r.scripture` 만 표시한다(전 편 공통인 `r.pages` ‘도슨트 N장’ 은 2026-12-26 제거 — 09편 2줄 줄바꿈 방지).
- **뷰어**: `stepDefs()` → `renderCard()` 종류 cover·story·points·diagrams·crossSummary·overview·section·cross. 스와이프 `#v-scroll` touch, 키보드 ←/→. 하단 바는 `메모 | 지도 | Ref.` + `‹ n / N ›` + `✓`. 전체 펼치기는 `Aa` 시트의 보기 방식.
- **도식 타임라인**: `TIMELINE_PRESETS` → `nativeTimelineHtml()`.
- **형광펜·메모**: `selectionchange` → `evalHlSelection()` → `#hl-bar` → `#hl-modal` → `commitHighlights()` → `applyHighlights()`. `mark.hl` 탭 → 수정/삭제(2탭 확인).
- **완료/퀴즈**: `toggleDone()`(마지막 페이지가 아니면 토스트) → `openDoneModal()` → `buildQuizSet()` → `chooseQuizOption()` → `gradeQuiz()` → `completeRecipe()` / `downgradeDone()`.
- **지도 팝업**: `EVENT_MAPS.r01` — `assets/geo/r01-map.webp`(viewBox `0 0 1010 2040`), 핀 ①에덴 ②아라랏산 ③시날 평지, 오렌지 점선 경로, 핀/칩 탭 → 카드(사건 요약 `fmt()`·현재 지명·현장 사진). 사진 탭 → `openImgModalSrc()`. `openMapModal()` → `mmRender()` → `mmRenderEvents()` → `mmSelect()`.
- **첫 페이지 미니 지도(`MINI_MAPS.overview`)**: `overviewMiniMapHtml(it)` 가 overview 카드의 `.meta-table` 바로 아래에 16:9 카드(`.ov-mini-map`, 캡션 `이 시대의 무대 · 눌러서 크게 보기`)를 넣는다. 2026-12-26 12:30 일러스트 개편: `assets/geo/mini/<base>-light.webp`·`<base>-dark.webp`(메인 베이스와 같은 파스텔 일러스트(tools: `tmp/docent_map2/gen_minimaps.py`, 960×540, 라이트/다크 동일 이미지) — b_r01 은 소스 범위 안으로 lon 31.75~53.42 로 이동해 MINI_MAPS 좌표 재계산, `--mml-*` 는 `.ov-mini-map,.tr-map` 에서 밝은 지도용 잉크색으로 고정) 위에 `miniMapSvgHtml()` 의 SVG 오버레이(`.mmv-ov`)로 유선형 점선 경로(`mmSplineD`), 번호 핀, 지명을 얹는다. 테마별 `<img class="mmv-t light|dark">` 를 CSS 로 토글하고, `MINI_MAPS.bases`(경로 문자열)는 제거했다. 탭(`[data-mini-map]` → `#v-content` 클릭 위임)하면 `openMapModal()`. **r01~r03 만 등록**(04~17편은 없음). `.tts-sent`·`data-raw` 요소가 없어 audioSegs 문장 수에 영향 없음.
- **본문 전환 미니 지도(`MINI_MAPS.trans`) + 사건 필터링 모드(2026-12-26 13:20)**: `renderSectionCard` 가 `MINI_MAPS.trans[rid]` 의 `{section, afterParagraph, pin, pinNos, focusNo, kicker, title, label}` 를 찾아 16:9 카드(`.tr-map`, `data-tr-map`·`data-tr-id`·`data-tr-rid`)를 삽입한다. **지역이 바뀌는 사건마다 섹션 페이지당 1개**(개요 페이지 제외) — r01: `t_flood`(s_flood 시작, 에덴→아라랏산, `pinNos [1,2]`), `t_babel`(s_babel 시작, 아라랏산→시날 평지, `[2,3]`) / r02: `t_call`(s_call p0 뒤, 우르→하란→세겜, `[1,2,3]`), `t_jacob`(s_jacob p0 뒤, 하란→얍복·벧엘 경유 — 새 미니 베이스 `b_t_jacob2`, `[2,8]`), `t_joseph`(s_joseph p0 뒤, 브엘세바→애굽, `[6,9]`) / r03: `t_redsea`(s_redsea 시작, 고센→홍해, `[1,2]`), `t_sinai`(s_sinai 시작, 홍해→시내산, `[2,3]`). 13:00: `transitionMapHtml(tr, rid)` 이 `miniMapSvgHtml(tr, {trans:true})` 로 그려 전역 번호 점프를 없앤다 — `mmRoutePos(rpts,p)` 로 경로(출발→도착) 순번(`1→2`, 3핀은 `1→2→3`) + `mmSplineArrowSvg()` 화살표(42% 지점 + 도착 46단위 전). 첫 페이지 개요 미니 지도(`overviewMiniMapHtml`, `[data-mini-map]`)는 전역 번호 유지. **탭 → 큰 지도 `이 사건만` 필터 모드**: `#v-content` 클릭 위임이 tr 의 `{id,label,pinNos}` 를 찾아 `openMapModal({ focusNo, filter:{id,label,pinNos} })` → `state.mapModal.filter` · `currentEventMap()` 이 `EVENT_MAPS[rid].pins` 를 `pinNos` 순서대로 걸러 `pins`(핀·경로·칩·클러스터·카드 전부 그 부분집합)만 남기고 `allCount` 를 붙인다. 필터 UI: `#mm-sub` = `filter.label`(예: `야곱의 이동 · 하란 → 얍복 (벧엘 경유)`), `#mm-flow` = `.mmf-tag`(`이 사건만`) + label, `#mm-fit` = `전체 사건 보기`(`.filter-on`, `var(--pin)` 배경), 하단 칩 = 필터 핀 + 점선 `전체 N개`(`data-chip-all`). 선택 핀은 `focusNo`(강조 핀)이고 초기 뷰는 필터 핀 전체에 맞춘 `mmFitTarget(pins)`(`mmSelect` 의 `initial` 에서 filter 면 `mmPinTarget` 대신). `전체 사건 보기`(`mmClearFilter()` → `filter=null`·`builtSig=''` → `mmRenderEvents()`) 또는 칩 `전체 N개` 를 누르면 그 장 전체 핀·전체 경로·`em.flow`·`em.sub`·`전체 보기` 로 복귀한다. 첫 페이지 개요 지도·하단 바 `#v-map-btn` 은 `openMapModal()` 필터 없음 → 전체 핀. `mmRenderEvents` live `lsig` = `rid|live|<pinNos>|<filter id|all>` 이라 필터 변경 시 핀·칩·경로를 다시 만든다. `.tr-map` 은 SEG_SELECTOR 밖 button 이라 audioSegs 영향 없음.
- **일러스트 사건 지도(01~03편 · 단일 이미지 + GPU 스테이지, 2026-12-26 12:30 전면 교체 → 13:00 사방 확장 풀블리드·관성·60fps)**: Leaflet·타일·MarkerCluster 삭제. `EVENT_MAPS.r01~r03` 에 `live: true`, `flow`, 각 핀에 `lat/lng`, `who`, `phase`, `zs`(핀 포커스 배율, `MM_ZOOM` 표와 `p.no` 매칭). `mmRenderEvents()` 가 `live` 면 `#mm-live` 구조: `#mm-live-map` ▸ `#mm-stage`(3200×4078 world, `transform: translate3d(tx,ty,0) scale(s)` + CSS 변수 `--k`=1/s) ▸ `#mm-world` ▸ `#mm-base-img`(`assets/maps/bible_base_map.webp` 3200×4078 — 2026-12-26 13:00 사방 확장판: **LON 24.0~55.5, LAT 45.5~11.0** (그리스·리비아·이집트 남부·홍해·사우디·이란·카스피해·흑해 + 수단·에티오피아·예멘), Natural Earth 10m 해안·호수·강 + SRTM/Terrarium z9(45×59타일, 1/2 해상도 모자이크 `tmp/docent_map3/build_dem.py`·`build_base.py`, 3200px — 4096 GPU 텍스처 안, WebP ~344KB, `decoding="async"` + `mmWarmBaseImage()` `img.decode()` 사전 디코딩), 09편/Sémhur 색감·라이트/다크 공용), `#mm-borders`(현재 국경 점선 `assets/maps/bible_borders.js` 의 `window.MM_BORDERS_D`, 3200×4078 좌표, `tmp/docent_map3/gen_borders.py`), `#mm-route`(핀 순서 Catmull-Rom `mmSplineD` → 흰 halo+`--pin` 점선 `stroke-dasharray`, `vector-effect:non-scaling-stroke`), `#mm-geos`(지명 `.mm-geo`), `#mm-pins`(핀 `.mm-pin`: 번호 원 `.mm-pin-dot` + 이름표 `.mm-pin-tag` + 선택 핀 말풍선 사진 `.mm-callout`, 모두 `.mm-pin-in` 이 `scale(var(--k))` 역스케일로 화면 크기 일정), `#mm-cluster`(화면상 36px 안에 모인 핀의 묶음 `n 사건` — 탭하면 `mmFitTarget(ps,true)` 로 확대 + 가운데 핀 선택). 컨트롤: `#mm-zoom-in/#mm-zoom-out`(좌상단), `#mm-mode`(상단 중앙 `시대 지명`/`현재 지명` 토글 → `mmSetLabelMode()`: 같은 배경 위 라벨 세트 + 국경선만 CSS opacity 전환), `#mm-fit`(우상단 `전체 보기` → `mmLiveFitAll()`), `#mm-flow`(하단 시트 위 플로팅 캡슐). 좌표: `MM_BASE{w:3200,h:4078,lonW:24.0,lonE:55.5,latN:45.5,latS:11.0, mN:0.89377…, mS:0.19318…}` · `mmPx(lat,lng)` Web Mercator · CSS 변수 `--mm-w/--mm-h`.
  - **풀블리드(끝단 노출 0)**: 고정 `MM_MIN_S` 없음. `mmMapSize()`(=`#mm-live-map` 전체 컨테이너 w×h) 기준 `mmCoverS() = max(w/3200, h/4078) * MM_COVER_EPS(1.004)` → `mmMinS()` 가 동적 최소 배율. `mmClampView(s,tx,ty)` 는 **컨테이너 사방** 기준(이미지 네 모서리가 항상 컨테이너 밖: tx∈[w-W,0], ty∈[h-H,0]). `mmFitTarget`·`mmPinTarget`·`mmZoomAt`·`mmTweenTo`·핀치·`mmSettle` 모두 `mmMinS()` 로 보정하므로 카드 접힘/펼침·끝까지 축소·전체 보기 어디서도 하늘색 여백·사각 테두리가 1px도 안 보인다. (카드를 펼친 상태에서 세로 여유가 0이므로, 첫 화면·전체 보기에서 핀들이 카드 위 가시 영역에 오도록 남쪽 경계를 예시 22.0 대신 11.0°N까지 확장.)
  - **60fps·관성 스크롤(2026-12-26 13:00)**: `mmLive.gesture`('pan'|'pinch'|'inertia'|'') 응집. **드래그·핀치·관성 진행 중에는 `mmApplyTransform()` 이 `#mm-stage` transform 한 줄만 rAF로 쓰고 `--k` 는 절대 건드리지 않는다**(자식 마커·라벨 `scale(var(--k))` 리페인트 0). `mmSettle()`(터치·관성이 완전히 끝난 뒤 1회)에서 배율 하한 보정 → 경계 클램프 → transform + `--k`(`mmApplyK`) + `mmUpdateDecor()` 1회. 1손가락 팬은 `mmPushSample()` 으로 마지막 ~80ms 이동 샘플을 쌓고 종료 시 `mmCalcVelocity()`(px/ms, 상한 3.4; 손을 90ms 이상 멈췄으면 0) → `mmStartInertia()` 가 `MM_INERTIA_DECAY 0.92`/프레임 지수 감속(중단 0.025px/ms, 경계 닿으면 그 축 속도 0). 새 `touchstart`/`mousedown`·`mmSetView`·`mmTweenTo` 는 `mmStopInertia()` 로 관성 즉시 중단. 데스크톱 마우스 드래그도 동일.
  - **핀 포커스·이름표**: `mmPinTarget(p,s)` 는 선택 핀을 가시 영역 중앙(`mmVis().cy`)에 두되, 이름표 폭 추정(`15 + 글자수*7.8`)이 화면을 넘지 않도록 x를 `[44, w-44]` 안에서 살짝 옮긴다(80px 말풍선 사진은 항상 온전히, 예: r02 `9 애굽` → 중앙 정렬).
  - 제스처 외 `mmSettle()` → `mmUpdateDecor()`(경로 점선 간격 15px/s, 핀 묶음 클러스터, 활성 말풍선은 `s>=0.2` 일 때만 `.map-detail` 로 표시, 지명·핀 이름표 겹침 회피 — 활성 핀 말풍선 → 지명 → 다른 핀 이름표 순). `mmVis()` = 상단 60px·하단(칩+시트+flow 칩) 제외 가시 영역. 배율 `mmMinS() ~ MM_MAX_S 1.5`(스크린 CSS px / 이미지 px). **하단 시트**: `#mm-sheet` ▸ `#mm-handle`(46px 손잡이 바: 그립+현재 사건 제목 `#mm-handle-title`+우측 42×42 `#mm-sheet-toggle` 화살표 버튼 — 다크는 샴페인 골드 `--mm-chev #D9BD8E`, 라이트는 차콜 `#3C434A`, 접히면 180° 회전) ▸ `#mm-card`. `.collapsed` → `translateY(calc(100% - 46px))`. 손잡이(또는 펼쳐진 상태의 카드 사진) 터치 스와이프 아래로 >28px 접기 / 위로 >28px 펼치기, 손잡이·화살표 탭 토글(`mmSetCardCollapsed()` — 접기/펴기 후 현재 핀을 새 가시 영역 중앙으로 `mmTweenTo`). 칩·핀 탭 → `mmSelect(idx,{fromPin})` → 카드 갱신 + 핀 중앙으로 `mmTweenTo`(380ms). 04~17편은 기존 정적 지도(`.mm-scroll`·`.mm-panels`) 그대로. 지도 출처는 카드 하단 `.mm-card-credit` `지도 · Natural Earth · SRTM (Public Domain)`.
- **자동 최신화**: `checkForUpdate()` (30s 쿨다운, sessionStorage 가드, `?v=<serverVer>` replace).
- **핀치 줌 허용(2026-12-26)**: `<meta name="viewport">` 는 `initial-scale=1.0, minimum-scale=1.0, maximum-scale=5.0, user-scalable=yes` (1.0 아래로는 못 줄인다). `.tl-scroll` 은 `touch-action: pan-x pan-y pinch-zoom`(Chromium 은 `manipulation` 으로 정규화). 지도(`.mm-live-map`)와 사진 확대 모달(`.im-stage`)만 자체 핀치 구현을 위해 `touch-action:none`.
- **앱 버전**: `<meta name="app-version">` · `APP_VERSION`.

## 6. 오디오북 — 성우 낭독·문장 형광펜 싱크·이어듣기 (2026-12-26 이식)
통성경(bible-recipe)과 같은 오디오 플레이어를 r01~r17 전편에 붙였다. 성우는 `ko-kr-storyteller-9` (calm), 편마다 핵심 요약(`rNN-summary.mp3`)·전체 본문(`rNN-full.mp3`) 두 트랙.
- **음원 위치**: 도슨트는 자체 콘텐츠(퍼블릭 도메인·사사 없음)이므로 `assets/audio/r01~r17-{summary,full}.mp3` 정적 파일로 저장소에 커밋한다(`.gitignore` 에 `!assets/audio/*.mp3`). Firestore 에는 넣지 않는다(대역 아끼고 무료 사용자 다수 대응).
- **낭독 대본·정렬**: `/workspace/.work-docent/audio/` 의 `docent_audio.py`(카드별 읽기 블록·문장 분할 미러, `{{용어}}`→용어·`[[n]]` 제거, TTS 기호 정리) → `build_scripts.py`(요약 1파트, 전체 2파트 + 오프닝 인트로) → `gen_audio.py`(speech CLI) → `align_docent.py`(VAD+문자수 DP 문장 타이밍, 파트는 파형 상호상관으로 합본 오프셋) → `push_segs.py`(Firestore `audioSegs` PATCH) → `patch_audio.py`(index.html 이식 패치). 작업 매니페스트 `work/rNN/blocks.json`, 정렬 결과 `work/rNN/sync.json`.
- **Firestore**: `bible_docent_items/rNN.audioSegs = { summary: [[초,...] ×5장], full: [[초,...] ×5장] }` — 카드 안 `.tts-sent` 문장 수와 1:1, 도식 카드(`diagrams`, 요약 4장)는 `[]`. 하이라이트 초는 초 단위 float(소수 1자리).
- **index.html**: `AUDIO_TRACKS[rid] = { summaryKey, fullKey, chapters: { summary:[5개 카드 시작 초], full:[...] } }`(정적) · `state.tts` · `state.seg` · 플레이어 트레이 `#player-tray`(재생/일시정지·시크·시간·배속 1.0/1.25/1.5x·닫기) · 하단 바 `#tts-btn`.
  - `SEG_SELECTOR`(카드 종류별 읽기 블록): cover `.cover-title, .cover-oneliner, .ba-card.from, .ba-card.to, .cover-keyverse` / story `.story-item` / points `.point-card` / crossSummary `.sec-head .sec-title, .keyline, .csum-body` / overview `.meta-row, .ov-quote, .ba-card.from, .ba-card.to, .tong-quote .tq-label, .tong-quote .para` / section `.sec-head .sec-title, .keyline, p.para`. **diagrams 카드는 낭독·문장 span 없음.**
  - `wrapBlockSentences`: leaf(요소)마다 **DOM 텍스트 노드만** 문장 span `.tts-sent[data-seg=N]` 로 감싼다(볼드/용어 버튼 `.gl` 안 글자는 포함, 각주 위첨자 `.fn` 글자는 clean text 에서 제외). 각 leaf 에 `data-segmap`(로컬 오프셋→seg) 저장.
  - `applyHighlights`: `data-raw` 문단은 `richFromRaw(raw, ranges)` 로 다시 그린 뒤 `rewrapLeafByMap(el)` 로 문장 span 을 다시 입힌다(mark.hl 이 문장 span 을 감싸거나 공존). 문장 span 만 자식인 앵커는 `hlSliceHtml` 로 mark 삽입.
  - 재생·싱크: `startTtsForCurrent` → `startAudioTts`(정적 URL 을 바로 `Audio.src` 로) → `timeupdate` 마다 `updateSegHighlight`(현재 문장만 `.seg-reading-active`)·`followChapter`(챕터 경계에서 `isAutoFollowing` 로 카드 자동 넘김)·2초마다 위치 저장. 수동 카드 이동은 `seekAudioToStep`(챕터 시작 시크). 문장 탭 → `jumpToSeg`. 배속 `applyTtsRate`.
  - 이어듣기: `bookmarks[id].audioSec/audioDur` + `localStorage 'bible_docent_audio_pos_v1_<uid>'` → `openRecipe` 끝 `restoreAudioPosition()`(트레이·시크바·문장 하이라이트 복원, ▶ 누르면 저장 초부터). `pagehide`/`visibilitychange(hidden)` 에서 `saveAudioPosOnHide`.
  - 문장 탭 점프는 `#v-content` 클릭 위임에서 `.fn/.gl/[data-ref-all]/mark.hl/button` 클릭을 제외한 뒤 `.tts-sent[data-seg]` 로 처리한다.

## 7. 주의 (디자인·분리 원칙)
- **기존 `bible-recipe` 와 데이터·문서 완전 분리**: `bible_recipe_*` 컬렉션·`localStorage` 키(`bible_recipe_*`)·저장소·도메인을 건드리지 않는다.
- **브랜딩**: 앱 이름은 `성경 도슨트`. 기존 책 유래 용어(통성경·통트랙·통포인트·십자가 복음 레시피·레시피·p32~39 쪽수 표기)를 화면에 내보내지 않는다.
- 라이트(`data-theme="light"`)/다크(기본, 스페이스 그레이 `#26262A` 계열) 1px 미니멀 톤 유지. 새 CSS 는 `:root` 토큰만 사용.
- **색 규칙**: 쨍한 주황(`#E8551A`·`#C9430F`·`#FF7A3D`·`#F0721A`) 금지. 주요 CTA·배지 배경은 `var(--accent)`+`var(--on-accent)`(다크 `#D2BE94`/`#111113`, 라이트 `#1F2A44`/`#FFFFFF`), 지도 핀·경로·클러스터·말풍선은 `--pin`/`--pin-soft`/`--on-pin`(다크 `#D9BD8E`/`#141416`, 라이트 `#1F2A44`/`#FFFFFF`). 지도 경로·핀·클러스터는 CSS `var(--pin)` 를 그대로 쓴다(`#mm-live .mm-route .mm-r-line`, `.mm-cluster-bub`, `.mm-pin.active .mm-pin-dot`).

## 8. 2026-12-26 14:40 — 04~17편 일러스트 지도 통일 · 클러스터/자동 확대 · 앱 아이콘·헤더 · 삼성 인터넷 차단 · 회원가입 '실명' (v20261226-1440)
- **17편 전부 live 지도**: `EVENT_MAPS.r04~r17` 에도 `live:true`·`base:'ot'|'nt'`·`flow` 와 핀 `lat/lng` 를 붙였고, 옛 정적 `panels`(x/y %·routes·geos)는 지웠다. `r10` 5번(예루살렘 성벽)은 2번(예루살렘)과 좌표가 같아 핀에 표시 오프셋 `nx:26, ny:-30`(world px)을 둔다.
- **베이스 2종**: `MM_BASES = { ot, nt }` — ot=`assets/maps/bible_base_map.webp`(3200×4078, LON 24~55.5/LAT 45.5~11), nt=`assets/maps/bible_nt_map.webp`(3200×2455, LON 10~40/LAT 45.8~27.5, 로마~그리스·소아시아·이스라엘·이집트 북부, `assets/maps/bible_nt_borders.js` 의 `window.MM_NT_BORDERS_D`, `bible_nt_map.json`; 빌더 `tmp/docent_map5/{build_nt_dem,build_nt_base,mapbuild}.py`). `mmApplyBase(key)` 가 `--mm-w/--mm-h`·`#mm-base-img` src·국경 path·`#mm-route/#mm-borders` viewBox·상세 레이어를 베이스에 맞춘다. `MAP_LABELS = { ot:{ancient,modern}, nt:{ancient,modern} }` 로 지명 세트도 베이스별.
- **고배율 상세 레이어**: `#mm-detail-img`(world 좌표 안에 절대배치, 알파 페더 webp) — `detail_ot.webp`(LON 34.70~35.85/LAT 31.30~33.50, z10 DEM 1000×2266) · `detail_nt.webp`(LON 34.75~35.95/LAT 31.35~33.40, z11 DEM 1400×2832). `mmUpdateDecor` 가 `s >= detail.showS`(ot 1.45 / nt 1.35)일 때 `#mm-live.detail-on` 으로 페이드 표시. 빌더 `tmp/docent_map5/build_detail.py`.
- **클러스터 방지 + 자동 확대(01~17 공통)** *(클러스터링은 2026-12-26 15:00 완전 제거 — §9 참고)*: `mmUpdateDecor` 클러스터링에서 ① 현재 선택 핀(`state.mapModal.sel`)은 절대 묶지 않고 ② 2개짜리 묶음(`2 사건`)은 만들지 않는다(3개 이상 겹칠 때만). `mmLiveBuild` 가 핀별 `near`(가장 가까운 이웃까지 world px)를 계산하고 `mmPinZoom(p, idx)` = `max(MM_ZOOM[id][no] || MM_PIN_ZOOM_DEFAULT 0.8, MM_PIN_SEP 56 / near)` (상한 `MM_MAX_S = 12`) → 칩·핀 선택 시 `mmTweenTo(mmPinTarget(p, zs), 380)` 로 자동 확대돼 `r02 7 벧엘 ↔ 4 모리아산`(18px) 같은 이웃 핀도 56px 간격으로 각각 번호·이름표가 보인다. 경로 점선 굵기는 화면 7px(halo 14px) 상한으로 제한.
- **미니 지도 04~17편 확장**: `MINI_MAPS.overview.r04~r17`(편당 1장 — 촘촘한 핀은 자동으로 점(minor) 강등) · `MINI_MAPS.trans` 총 31개(r04 2, r05 2, r06 2, r07 2, r08 3, r09 2, r10 2, r11 3, r12 2, r13 2, r14 3, r15 3, r16 2, r17 1 — 섹션당 최대 1개). 미니 베이스 `assets/geo/mini/b_r04~r17-{light,dark}.webp` · `b_t_t_*-{light,dark}.webp` 960×540. 생성: `tmp/docent_map5/build_maps_data.py`(뷰 자동 맞춤·라벨 충돌 회피) → `gen_minis.py` → `patch_maps_data.py`(index.html EVENT_MAPS/MINI_MAPS 패치, 재실행 가능).
- **앱 아이콘·헤더**: `apple-touch-icon.png`·`favicon-32.png`·`icon-192/512/1024.png` 를 새 굵은 금빛 음각 아이콘으로 교체(`?v=icon4`). 앱 상단 헤더(`.top`)는 불투명 `var(--ground)`+blur 제거(스티키 배경 반투명으로 제목이 흐려 보이던 문제 해결), 왼쪽 `.brand-mark` 는 옛 인라인 SVG 대신 `apple-touch-icon.png?v=icon4` `<img>`.
- **안드로이드 삼성 인터넷 차단**: `#samsung-gate`(전면 게이트) — `SamsungBrowser && !standalone` 이면 표시, 로그인·앱 이용·홈 추가를 막고 `chromeIntentUrl()` `Chrome으로 바로 열기` 버튼만 노출. `guideSamsung()` 도 삼성 인터넷 설치 안내 대신 Chrome 바로 열기 안내로 통일(standalone 은 제외).
- **회원가입 이름 → 실명**: `label[for=signup-name]` `실명`, placeholder `실명을 입력해 주세요`.
- **테스트**: `tmp/docent_map5/test_all_maps.py`(17편 개요·전환 미니, 필터/전체 복귀, ot/nt 베이스, 콘솔 오류 0 → 840 통과; 칩 선택 클러스터 방지·이웃 간격 ≥52px → 242 통과), `tmp/docent_map4/test_filter.py`(01~03 회귀 222 통과). Playwright 에는 `LD_LIBRARY_PATH=/workspace/.chrome-libs/root/usr/lib/x86_64-linux-gnu` 필요.

## 9. 2026-12-26 15:00 — 가입 승인제(관리자 박도협) · 가족 실명 프리패스(해시) · 지도 클러스터 완전 제거 (v20261226-1503)
- **가입 승인제**: 새 `bible_docent_users/<uid>` 문서는 `approvalStatus`(`approved`|`pending`|`rejected`)·`approvalRequestedAt` 를 저장한다. 필드가 없는 기존 문서는 `approved`(`approvalStatusOf`). 아이디 회원가입·Google 첫 로그인 실명 동의 완료 시 `isFamilyFreePassName(name)` — `normRealName`(NFC·공백 제거) → `hashPin(name, 'bible-docent-family-v1')` 해시가 `FAMILY_PASS_HASHES`(가족 7명, SHA-256 해시만 · 실명 평문 없음)에 있으면 즉시 `approved`, 아니면 `pending`. pending/rejected 는 로그인·자동 로그인·Google 복귀 어느 경로든 `showApprovalScreen()` → `#lock-screen.approval-mode` 의 `#approval-screen` 만 표시하고 `#app-screen` 은 숨긴다(문구: pending `가입 신청이 접수되었어요. 관리자의 승인 후 이용할 수 있어요.` / rejected `가입이 승인되지 않았어요. 관리자에게 문의해 주세요.`). `#approval-recheck` `다시 확인 (새로고침)` → `recheckApproval()`(문서 재조회 → approved 면 `loadData→writeSession→enterApp`), `#approval-logout` → `lockNow()`. pending 도 세션을 저장해 새로고침 시 대기 화면 유지.
- **관리자 UI(도협 UID `g_hZJyLfwGLCN8eY4s3bjnLesEL4V2` 일 때만 — `isAdminUser()`)**: 앱 상단 `#admin-approvals-bar`(`가입 승인 대기 N명` + `.approval-badge`) · 목차 상단 `.toc-approvals-btn`(`가입 승인` + 뱃지). 비관리자(wife·가족·일반)에겐 절대 노출하지 않는다(`hidden` + `#approval-admin-modal` 미노출). 탭 → `#approval-admin-modal` → `fsList('bible_docent_users')` → **승인 대기** 행(실명 · 아이디/Google 이메일 · 가입 방식 · 신청 시각 + `승인`/`거절` → `adminSetApproval` → commit `approvalStatus`,`approvalUpdatedAt` 즉시 반영) · **승인 완료 N명** 접힘 목록(기존 approvalStatus 없는 문서 포함) · 거절 N명 접힘. `enterApp` 에서 `updateAdminUi()` 후 관리자면 `refreshAdminApprovals()`. 승인 게이트는 앱 코드의 UID 검사이며 Firestore REST 보안 규칙은 기존 그대로다.
- **지도 클러스터 완전 제거**: `mmUpdateDecor` 에서 그룹핑 코드 삭제 — `mmLive.cluster=null`, `#mm-cluster` 항상 `hidden`, `.off` 핀 0, 모든 핀은 개별 숫자 핀. 겹침 회피 우선순위: ① 활성 핀 말풍선 사진(`spx±42`, `spy-101~-16`) + 활성 이름표 → ② 지형 지명 → ③ 다른 핀 이름표(모든 핀 점 ±16 rect · 활성 말풍선 · 활성 이름표 · 지명 · 앞서 놓은 이름표와 겹치면 `tag-on` 없음=숨김). 활성 핀 이름표는 항상 표시. 자동 확대(`mmPinZoom` 56px 간격)는 그대로.
- **테스트**: `tmp/docent_auth3/test_approval.py` 71/71 (A 홍길동 pending·재확인·새로고침·로그아웃·재로그인, B 가족 실명 공백 변형 '한 대 희' 즉시 approved, C Google 김철수 pending, D 관리자 뱃지·모달·승인·[다시 확인] 진입·거절, E wife/가족/기존 문서 비노출, F r05 초기·8칩 + r02·r04·r08·r12·r15 클러스터 0·이름표 겹침 0). 기존 `tmp/docent_map5/test_all_maps.py zoom` 223/223, `tmp/docent_map4/test_filter.py` 227/227. (구 `tmp/docent_map3/test_consent.py` 는 신규 Google 유저가 곧바로 앱 진입한다는 전제라 이제 pending 화면을 기대하도록 수정 필요.)

## 10. 2026-12-26 15:30 — 잠금 화면 편 제목(MediaSession) · 다음 편 자동 이어듣기 · 오늘 탭 '이어 읽기' (v20261226-1530)
- **MediaSession**: `setupMediaSessionHandlers()`(init 에서 1회) · `setMediaSessionMeta()` — `navigator.mediaSession.metadata = new MediaMetadata({ title: '05 · 가나안 정복과 사사 시대', artist: '성경 도슨트 · 전체 본문|핵심 요약', album: '성경 도슨트', artwork: [icon-512.png 512×512, icon-192.png 192×192, apple-touch-icon.png 180×180 — 절대 URL `https://qkr29151202-png.github.io/bible-docent/`] })`. 호출: `openRecipe`(편 전환)·`setMode`(모드 전환)·`startAudioTts`·`a.on('play')`·`switchEpisodeOnAudio`. `syncMediaSessionPlayback()`(updateTtsUI 에서: mp3 audio 있으면 active&&!paused `playing`, active&&paused `paused`, 그 외 `none`) · `syncMediaSessionPosition()`(syncAudioBar·applyTtsRate·stopTtsAndClose; duration/playbackRate/position, audio 없으면 `setPositionState()` 초기화). 액션 핸들러: `play`→`mediaSessionPlay`(`ttsToggle`/`startTtsForCurrent`), `pause`→`a.pause()`, `seekbackward`/`seekforward`(details.seekOffset 양수면 그 값, 없으면 10초), `seekto`(details.seekTime) → `mediaSessionSeekTo`(chapterIdx·suppressUntil·pendingSeek·syncAudioBar·updateSegHighlight), `nexttrack`/`previoustrack` → `mediaSessionSkipEpisode(±1)`.
- **다음 편 자동 이어듣기**: `ended` 핸들러에서 `continueNextEpisode(a)` — `adjacentEpisodeId(curId, +1)`(uploadedRecipes 번호순)이 있으면 같은 HTMLAudioElement 의 `src`만 `audioTrackFor(next, state.mode)` 로 바꿔 `a.play()` (모드 유지, 백그라운드·잠금 화면에서도 같은 미디어 세션으로 이어짐). `switchEpisodeOnAudio(a, id, autoplay)` 가 `ensureItem`→`state.current`·`state.step=0`·헤더·`renderViewer`·`state.tts`·`tts-label`·`setMediaSessionMeta`·`markLastActive`·`scheduleBookmarkSave` 갱신. 마지막 편(r17) 끝이면 정지 + '읽어주기를 마쳤어요' 토스트. `nexttrack`/`previoustrack` 도 같은 함수(일시정지 중이면 일시정지 상태로 편만 바뀜; 오디오가 없으면 `openRecipe`).
- **오늘 탭 이어 읽기**: `progress.lastActiveId` / `lastActiveAt`(ISO) + `localStorage 'bible_docent_last_active_v1_<uid>'` 즉시 저장 + Firestore 600ms 디바운스(`flushLastActive`, `pagehide`/`visibilitychange(hidden)` 에서도 flush). `markLastActive(id)` 호출: `openRecipe`·`goStep`(페이지 이동·오디오 자동 넘김 포함)·`setMode`·`startAudioTts`·`a.on('play')`·`switchEpisodeOnAudio`. `normalizeProgress` 가 두 필드를 기본값 '' 로 보정, `adoptLocalLastActive()` 가 loadData/loadProgress 에서 로컬이 더 최신이면 채택. `resumeRecipe()` = `lastActiveId` 가 업로드 편이고 **미완료(!isDone)** 일 때만 그 편. `todayRecipe()` = resumeRecipe() 우선 → 없으면 기존 첫 미완료 → 전부 완료면 latestUploaded. `renderToday()`: 이어 읽기면 `#hero-ribbon` = `이어 읽기 · 05 · 가나안 정복과 사사 시대`, CTA = `바로 이어 읽기 →`, hero-meta 끝에 `지난번 3/5장`(bookmark page+1/total). `#hero-open` 클릭은 `todayRecipe()` 를 열므로 저장된 모드·페이지·오디오 위치로 바로 이어진다.
- **테스트**: `tmp/docent_mediasession/test_mediasession.py` 55/55 — ① r05 열람(핵심 요약 3/5장) → 오늘 탭 이어 읽기(r05, 리본·CTA·지난번 3/5장) → 새로고침(localStorage / localStorage 제거 후 Firestore 만) → 바로 이어 읽기 시 r05 3/5장 열림 → r05 완료 시 r02 폴백 ② MediaSession metadata(title/artist/album/artwork)·playbackState·setPositionState(재생·배속 1.5x)·핸들러 7종 등록 및 pause/play/seek±10/seekto 30 동작·모드 전환 artist 갱신·ended→r02 자동 전환(같은 오디오 계속 재생, 화면 1/5장, metadata.title 갱신)·nexttrack r03·previoustrack r02·r17 ended 정지. Playwright 는 `LD_LIBRARY_PATH=/workspace/.chrome-libs/root/usr/lib/x86_64-linux-gnu` (로컬 Range 서버 `/workspace/.work-docent/audio/range_server.py` 8896 + `harness.MockFirestore` + r05 fixture `/workspace/tmp/docent_mediasession/fixtures_r05.json`).

## 11. 2026-12-26 16:17 — 01~17편 고어체 인용구·표현 현대어화 (지도 핀 문구 포함) (v20261226-1617)
- 01~17편 본문·요약·퀴즈·용어 풀이·지도 핀 문구에서 읽다가 흐름이 끊기는 개역한글 고어체 표현(~관대·~하소서·~하였더라·~이로다·정결케 등)을 현대어 톤으로 다듬었다. **Ref. 각주 `quote`(개역한글 1961 원문)는 그대로 두었다.**
- 빌드 스크립트 `.work-docent/content_build.py`(r01) · `build_r02.py`~`build_r17.py`를 수정한 뒤 `r01_docent.json`~`r17_docent.json` 재생성 → Firestore `bible_docent_items/rNN` push (`audioSegs` 보존; 오디오 MP3·TTS 재생성은 하지 않음 — 03편 멀티보이스 샘플 컨펌 후 결정).
- `index.html` `EVENT_MAPS` title/sum/tag 문구(47곳)와 원본 생성 파일 `.work-docent/event_maps_*.js`·`build_event_maps*.py`도 같은 기준으로 손봄.
- 검증: 고어체 패턴 grep(`관대|가라사대|사오니|옵소서|하소서|하였거니와|시로다|이로다|리이다|하였느니라|하였더라|정결케`) 0건(본문·요약·용어·지도; Ref. verse quote 제외) · quickjs 문법검사 OK · Playwright 스모크 43/43 (`tmp/docent_archaic_smoke/test_smoke.py`: 17편 5/5장 렌더·Ref 팝업·콘솔 오류 0) · Firestore push 후 `audioSegs` 해시 동일 확인(17/17).

## 12. 2026-12-26 16:52 — 현대어화 반영 오디오북·문장 싱크 재생성·배포 (v20261226-1652)
- 01~17편 중 낭독 본문이 바뀐 **16편(r05 제외)**의 1인 도슨트 오디오북(`ko-kr-storyteller-9`, 24kHz mono 64kbps mp3)과 `audioSegs`를 최신 현대어 텍스트 기준으로 재생성했다. `r05`는 현대어화 전후 대본·문장 수가 완전히 같아 MP3·`audioSegs`를 그대로 두었다.
- 대본은 `.work-docent/r01~r17_docent.json` → `.work-docent/audio/live/rNN_live.json` → `build_scripts.py` 순으로 다시 뽑았다. 달라진 파트만 `speech`로 재합성(총 47콜: summary 16 + full p1 16 + full p2 15; r10 full-p2는 대본·블록이 동일해 기존 MP3 재사용). 1차 생성에서 r11 full-p1이 578s·r14 full-p1이 444s로 비정상적으로 느리게 나와 두 파트만 다시 생성(r11 363s→full 700.8s, r14 377s→full 726.7s).
- `align_docent.py`로 VAD·문자수 DP 문장 타이밍을 다시 계산 → `work/rNN/sync.json` 갱신. 문장 수가 바뀐 편(r03·r04·r07·r08·r09·r11·r12·r13·r14·r15·r16·r17)도 새 `audioSegs` 배열 길이(카드별 `.tts-sent` 수)에 맞춰졌다.
- **배포**: 새 MP3 32개(`rNN-summary.mp3`·`rNN-full.mp3`, 변경 16편)를 `repos/bible-docent/assets/audio/`에 덮어쓰고, `index.html`의 `AUDIO_TRACKS[rNN].chapters` 16편을 새 `sync.json` 챕터 초로 갱신 + `app-version` `20261226-1652`. Firestore `bible_docent_items/rNN.audioSegs`는 16편만 `updateMask=['audioSegs']`로 PATCH(다른 필드 해시 17/17 동일 확인, r05는 기존값 유지). 로컬 `rXX_docent.json`은 스키마상 `audioSegs`를 두지 않고(빌드 산출물) Firestore 문서가 `rXX_docent.json` + `audioSegs` 구조를 유지한다.
- **검증**: 34개 MP3 ffprobe(24kHz·mono·64kbps·길이==sync, 평균 −19~−24dB) · `verify_all.py` 34/34 + Firestore 무결성 · 스크립트가 현재 `rXX_docent.json`에서 새로 뽑은 대본과 17/17 일치 · Firestore `audioSegs` 카드별 길이 == doc 문장 수 17/17 · Playwright `tmp/docent_audio_modern/test_audio_modern.py` **70/70** (17편×2모드 DOM `.tts-sent` 수 == audioSegs, r01 재생·MediaSession·문장 탭 점프·슬라이더 시크 하이라이트·새로고침 이어듣기·복원 재생, r04/r08/r12/r17 요약 재생) · `tmp/docent_archaic_smoke/test_smoke.py` **43/43** · `tmp/docent_mediasession/test_mediasession.py` **55/55** (버전 상수만 20261226-1652로 갱신).
- 작업 파일: `.work-docent/audio/gen_modern.log`, `regen_jobs.json`, `work/rNN/{script_*.txt,blocks.json,sync.json,*.mp3}`, `work_pre_modernize/`(이전 대본·sink·mp3 백업), `live_pre_modernize/`(이전 문서 백업).

## 13. 2026-12-26 18:45 — 본문 이미지 전면 교체: 명화·도레 51장 → 고고학 유물·비문·유적·성경 지형 실사 51장 (v20261226-1845)
- **교체 범위**: 17편 × 3장 = 51장 중 **구스타브 도레 14장 전부 + 상상화·서양명화 27장 = 41장을 새 실사로 교체**(41개 파일 신규, 10장 유지: 명화 3 — 미켈란젤로 창조(r01-adam)·엘 그레코 오순절(r13-pentecost)·뒤러 네 기사(r17-horsemen), 유물·유적 7 — 텔 단 비석(r06-teldan)·검은 오벨리스크(r08-obelisk)·이슈타르 문(r09-ishtar)·라기스 부조(r09-lachish)·고레스 실린더(r10-cyrus)·에라스도 비문(r14-erastus)·로마 콜로세움/포룸(r15-rome)). **도레 잔존 0장.**
- **편별 구성(모두 Wikimedia Commons PD/CC0/CC BY/CC BY-SA, 사진 credits·소장처·시기 캡션 기재)**:
  - r01: 길가메시 홍수 점토판(대영 ME K 3375, BC 7세기) · 미켈란젤로 아담의 창조 · 이라크 남부 유프라테스강
  - r02: 우르 지구라트 · 마리 궁전 벽화 《짐리림의 즉위》(루브르) · 텔 베에르셰바(브엘세바) 발굴 터
  - r03: 메르넵타(이스라엘) 석비(카이로 JE 31408) · 홍해 누웨이바 해안 · 무사산(제벨 무사)
  - r04: 느보산 전망 · 친 계곡 아인 아브다트 · 바란 계곡(나할 파란)
  - r05: 텔 에스-술탄(여리고) 발굴 주거지 · 요단강 야르데니트 · 아마르나 서신(므깃도 왕 비리디아, 대영 EA 245)
  - r06: 텔 단 비석 · 엘라 골짜기 · 다윗성 기혼 샘
  - r07: 이스라엘 박물관 예루살렘 성전 모형(헤롯 제2성전) · 성전산 항공 전경 · 텔 메깃도 항공 전경
  - r08: 메사 석비(루브르 AO 5066) · 갈멜산 · 검은 오벨리스크
  - r09: 이슈타르 문 · 라기스 부조 · 실로암 비문(이스탄불 고고학 박물관)
  - r10: 고레스 실린더 · 페르세폴리스 · 예후드(유다) 은화
  - r11: 갈릴리 호수(감라에서) · 요단강 알-마그타스 · 가버나움 회당 유적
  - r12: 티투스 개선문 메노라 부조 · 가야바 납골함(이스라엘 박물관) · 본디오 빌라도 비문(이스라엘 박물관)
  - r13: 엘 그레코 오순절 · 테오도토스 비문(이스라엘 박물관) · 가이사랴 마리티마 항구
  - r14: 갈리오 비문(델포이 박물관, 파란 상자 안 ΓΑΛΛΙΩΝ) · 고린도 비마(재판석) · 에라스도 비문
  - r15: 아피아 가도 · 로마 콜로세움/포룸 · 에베소 대극장
  - r16: 시내산 사본(대영도서관) · 카파도키아 에르지예스산 · 시내산 사본 요한일서/이서 면
  - r17: 밧모섬 스칼라 전경 · 계시의 동굴 예배당 · 뒤러 네 기사
- **엄격 기준**: 위키·블로그 등 비공인 출처·유사과학(방주 '발견'·홍해 전차 바퀴·야발 알-라우즈)·사이비·특정 교파 색채의 사설 재현물/테마파크(팀나 성막 모형 등) 금지. 사진 캡션은 유물 명칭·연대·소장처·출토지·라이선스만 담백하게 사실대로 적고, 해석·사견·단정적 비약은 넣지 않았다("~로 지목·전해집니다"로 한정). 지도 팝업 `assets/geo/` 사진과 같은 파일을 피해 별도 고화질 Commons 파일을 골랐다(예: r03-sinai·r03-redsea·r04-nebo·r04-kadesh·r05-jericho·r06-elah·r06-jerusalem·r07-Temple Mount·r07-megiddo·r08-carmel·r11-capernaum·r11-jordan·r13-caesarea·r14-athens·r16-cappadocia·r17-patmos 모두 다른 원본).
- **파일·스크립트**: 새 매니페스트 `.work-docent/art_manifest.py`(keep=True 10장 + 신규 41장), 다운로드 `fetch_art_arch.py` → `art_src2/<id>.jpg`(Commons `Special:FilePath/<파일>?width=1920`, 1900px 이하 원본은 원본 크기), 변환(PIL RGB→1500px long edge WEBP q80) → `repos/bible-docent/assets/art/<id>.webp` 51개, 옛 webp 41개 삭제. `art_attach.REMAP={}`(배치는 매니페스트 `after`), `patch_art_arch.py` 가 17편 `rXX_docent.json` 의 `images`·`sections[].images` 만 교체(텍스트·refs·glossary·quiz 등 전 필드 동일 assert). `content_build.py`·`build_r02~r17.py` 도 `art_attach.attach` 를 쓰므로 재빌드 시 자동 반영. 백업 `art_manifest_pre_arch.py`·`art_src/`·`art_work/`·`AI_GUIDE_pre_arch.md`.
- **Firestore**: 17편 모두 `bible_docent_items/rNN` PATCH `updateMask=['images','sections']` — 다른 필드 전부 보존(`audioSegs` 포함, 라이브 대조 17/17 에서 차이는 `audioSegs` 뿐 = 로컬 JSON 에 없는 라이브 전용 필드). 라이브 images 51 · 본문 이미지 34(편당 2) · 누락 파일 0.
- **해상도**: 신규 41장 중 세로형(최장변 1500 기준) r01-gilgamesh 1392×1500·r05-amarna-megiddo 1239×1500·r08-mesha-stele 967×1500, 원본 소형 r04-paran-wadi 1000×750·r14-gallio-inscription 953×1007·r16-john-epistle-page 1150×1150 — 그 외 전부 가로 ≥1500px.
- **검증**: 로컬·라이브 HTTP 200 + Playwright 17편 전수 이미지 로드(`naturalWidth>0`)·콘솔 오류 0·overflow 0 · 라이트/다크 스크린샷.

## 14. 2026-12-26 19:41 — r01 '천지창조 인터랙티브 3D' 카드 (Three.js r170 로컬 번들·지연 로드) (v20261226-1941)
- **위치**: `r01` 전체 모드 첫 본문 섹션(`s_creation`, 도슨트 01 '창조')의 `.keyline` 바로 아래, 첫 `p.para` 직전에 16:10 카드(`.cr-card`)를 끼워 넣는다(`creation3dCardHtml()` → `renderSectionCard()` 안에서 `it.id === 'r01' && s.id === 's_creation'` 일 때만). **본문·유물 이미지·EVENT_MAPS·audioSegs 는 건드리지 않는다.** 카드 DOM 은 `SEG_SELECTOR`/`HL_SELECTOR` 밖이고 `.tts-sent`·`[data-tts]`·`.para`·`.keyline` 을 만들지 않아 읽어주기 문장 수·형광펜 앵커에 영향 0.
- **파일**: `assets/creation3d.js`(ES 모듈, 지연 로드) · `assets/vendor/three.module.min.js`(three r170 MIT, `three-LICENSE.txt`·`README.txt`) · `index.html` 의 `.cr-*`/`.cr3d-*` CSS · `#cr3d-modal` 마크업 · `syncCreation3d()`/`creation3dTeardown()` 훅(`renderViewer()` 끝에서 재마운트, `closeViewer()` 에서 정리). 모듈은 `#v-content .cr-card[data-cr3d]` 가 렌더될 때만 `import('./assets/creation3d.js?v=<APP_VERSION>')` → 초기 로딩 0.
- **6단계** (`CR_STAGES`, 무사견 자막·팩트는 개역한글(1961) 창세기 1:1~2:3):
  - `0 혼돈` “땅이 혼돈하고 공허하며” · 창세기 1:2 — **빛 없는 흑암**: 아주 어두운 먹빛 심연의 미세한 일렁임(배경 셰이더)만 + `탭하여 첫째 날 보기` 안내(관찰자 시점 — “창조 시작” 같은 안내 문구 금지). **행성 구체 없음, 금빛 성운·반짝이는 입자(dust) 없음**(`uNebula=0`, `dust.visible=false`). 금빛 먼지 입자는 **1일 ‘빛’을 누르는 순간부터** `uNebula` 0→0.85 로 나타났다가 2일로 가며 사라진다.
  - `1일 빛` “빛이 있으라” · 창세기 1:3~5 — **행성 구체 없이** 심연 중심의 황금/백금빛 빛의 코어(`coreGlow`·`coreRays`·`coreStreak`) + 사방으로 터지는 폭발 파티클(520)·충격파 링. 탭/칩 진입 시 `burstT=0` → `uBurst` 로 폭발.
  - `2일 궁창` “물 가운데 궁창이 있어” · 창세기 1:6~8 — 빛에서 물 구체가 뭉쳐 드러남(`sphere.scale` `ss(1.35,1.98,u)`), 사파이어 바다 + 프레넬 대기 셸(`atmoShell`) + 프레넬 샴페인 림. **궤도선·링 없음**.
  - `3일 땅과 바다` “뭍이 드러나라” · 창세기 1:9~13 — 프래그먼트 셰이더에서 3D 심플렉스 fbm 4옥타브로 대륙을 픽셀 단위 무한 해상도로 실시간 생성(텍스처 0KB). 해안선은 `fwidth(h)` 화면공간 미분으로 픽셀 폭 안티앨리어싱(확대해도 계단/도트 없음) + 금빛 해안선(`coast`)·에메랄드/올리브 식생·금빛 스윕.
  - `4일 해와 달과 별` “두 큰 광명을 만드사” · 창세기 1:14~19 — 태양 코어+코로나(빛줄기)·아나모픽 스트리크, 달이 궤도선 없이 자연스럽게 공전, 별 9000개가 `uCosmos` 로 순차 팝인·반짝임.
  - `5·6일 생명과 안식` “우리의 형상을 따라” · 창세기 1:26~2:3 — 대륙 위로 금빛 생명 입자 1600개가 피어오름(같은 noise 로 land 판정) + 샴페인 골드 후광(`haloShell`·`haloGlow`, 링 없음).
- **자막(시네마틱)**: 미니 카드 `.cr-sub` 와 모달 `#cr3d-m-sub` 모두 `transition: opacity .45s ease, transform .45s ease` — 단계 변경 시 `.on` 제거(페이드아웃 450ms) → 문구 교체 → 다음 프레임 `.on` 추가(페이드인). 문구 `“구절” · 창세기 x:y~z` 형식.
- **UI**: 미니 카드 — 카드 내부 탭(0→1→2→…→5→0 순환), 하단 칩 `혼돈·1일·2일·3일·4일·5·6일`, `다음 날 ›`(마지막엔 `처음으로 ↺`), 우상단 `3D 크게 보기`. 모달(`#cr3d-modal`, z 110) — 전체 화면, 한 손가락 360° 드래그 회전(관성, 이벤트 `timeStamp` 기준)·두 손가락 핀치 줌(0.62~2.3)·휠 줌, 하단 패널(날 제목·팩트 1줄·칩), 자막은 패널 바로 위 중앙, 키보드 ←/→/Esc. **모달과 미니 카드는 캔버스·렌더러 하나를 공유**(모달 열면 캔버스를 `#cr3d-m-stage` 로 옮겨 붙이고 닫으면 되돌림). `window.BDCreation3D` = `{ mount, unmountCard, closeModal, getState, settle, STAGES }`.
- **성능·정리**: 렌더러 `pixelRatio` = 모달 `min(devicePixelRatio, 2)` / 미니 `min(devicePixelRatio, 1.5)` (실기기에서 지속 저프레임일 때만 `adaptScale 0.8` 1회 — webdriver 테스트에선 끔). `IntersectionObserver` 로 미니 카드가 화면 밖이면 rAF 정지, `visibilitychange(hidden)` 정지, 모달 닫으면 미니만; 카드 언마운트·뷰어 닫기·모드/편 전환 시 rAF 취소 + geometry/material/renderTarget dispose + `forceContextLoss()`. 씬 = 배경 구 + 구체(128×128) + 대기/후광 셸 + 파티클 4종 + 빛 코어 + 해·달 + 블룸(1/4 해상도 bright→blur×2→ACES 합성). 셰이더 노이즈는 fbm4 + 단일 옥타브(구체 프래그먼트 snoise 5회).
- **검증**: `tmp/docent_creation3d/test_mini.py` · `test_modal.py`(MockFirestore + 로컬 서버, Playwright 390×844 DPR2; Playwright `LD_LIBRARY_PATH=/workspace/.chrome-libs/root/usr/lib/x86_64-linux-gnu`). 스크린샷 `tmp/docent_creation3d/shots/`.
