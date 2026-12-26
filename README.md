# 📖 성경 도슨트 (Bible Docent)

도협님의 공개용 성경 도슨트 웹앱 **성경 도슨트** — 성경 본문이 기록한 사건·인물·언약과 고대 근동의 지리·역사 배경을 박물관 도슨트처럼 풀어 주는 앱입니다.
구약 전체를 역사순 10개 편으로 담았습니다 — **01 원역사**(창세기 1~11장)에서 **10 포로 귀환과 재건**(에스라~말라기)까지. 기존 개인용 앱 `bible-recipe`(통성경)와 저장소·Firestore 컬렉션은 완전히 분리되어 있습니다.

| 편 | 제목 | 성경 범위 |
|---|---|---|
| 01 | 원역사 | 창세기 1~11장 |
| 02 | 족장 시대 | 창세기 12~50장 |
| 03 | 출애굽과 시내산 | 출애굽기·레위기 |
| 04 | 광야 40년과 모세의 고별 | 민수기·신명기 |
| 05 | 가나안 정복과 사사 시대 | 여호수아·사사기·룻기 |
| 06 | 통일왕국: 사울과 다윗 | 사무엘상하·역대상·시편 |
| 07 | 솔로몬과 지혜의 시대 | 열왕기상 1~11·역대하 1~9·잠언·전도서·아가 |
| 08 | 분열왕국과 선지자들 | 열왕기상 12~22·열왕기하 1~17·역대하·선지서 |
| 09 | 유다의 멸망과 바벨론 포로 | 열왕기하 18~25·역대하·예레미야·애가·에스겔·다니엘·에스더 |
| 10 | 포로 귀환과 재건 | 에스라·느헤미야·학개·스가랴·말라기 |

- **라이브**: https://qkr29151202-png.github.io/bible-docent/
- **홈 화면 추가**: 일반 브라우저로 열면 로그인 화면 폼 위에 큰 샴페인 골드 버튼 **홈 화면에 앱 추가하고 편하게 보기**, 로그인 후에는 상단 슬림 배너 **앱으로 설치하면 훨씬 편해요 · 홈 화면에 추가 ›** 가 보입니다(홈 화면 앱으로 열면 모두 100% 숨김). Android Chrome 은 네이티브 설치 팝업, iPhone Safari 는 공유 → 홈 화면에 추가 단계별 미니 아이폰 그림 안내, 카톡 등 인앱 브라우저는 `카톡 밖(Safari / Chrome)으로 열어야 홈에 추가돼요` 배너 + Chrome 바로 열기 / Safari 여는 법 보기(나침반 아이콘 그림) 안내 (PWA, 전체화면)
- **로그인 · 회원가입**: **로그인** 탭은 `아이디` + `비밀번호`, **회원가입** 탭은 `아이디` + `이름`(앱 표시 이름) + 비밀번호(4자리 이상) + 비밀번호 확인입니다. 도협은 `도협`/`dohyeob`(PIN `0523`), 아내는 `아내`/`wife`(PIN `0926`), 기존 계정 `한진영`·`진퐁` 도 그대로 로그인됩니다. 로그인·가입 후에는 localStorage 세션으로 다음 접속부터 자동 로그인되고, 오늘 탭 아래 **로그아웃**으로 로그인 화면으로 돌아갑니다. `?user=<아이디>` 주소는 로그인 아이디칸을 미리 채웁니다.
- **문체 원칙**: 강의·설교조가 아닌 **박물관 전시 해설 + 역사 다큐멘터리 내레이션**. 사견·영적 비약 0%, 본문 팩트 + 고대 근동 배경만. 해석이 갈리는 대목은 한쪽을 단정하지 않고 주요 관점을 병기합니다.
- **Google 간편 로그인**: 로그인 카드 아래 `Google로 계속하기` 버튼(직접 Google OAuth 2.0 Implicit Flow · `id_token` 을 받아 Firebase `signInWithCredential` 로 세션 생성 — 팝업·`firebaseapp.com` 경유 없이 같은 창 리다이렉트라 iPhone Safari·홈 화면 PWA 에서도 동작). 프로필은 `bible_docent_users/g_<uid>` 에 자동 생성됩니다. 카톡 등 인앱 브라우저에서는 Safari/Chrome 안내 시트로 유도합니다. Google Cloud 콘솔 OAuth 클라이언트 `374604669814-2jishnuq9lmbue167lhin411tme19nep` 에 승인된 리다이렉트 URI `https://qkr29151202-png.github.io/bible-docent/`·승인된 자바스크립트 원본 `https://qkr29151202-png.github.io` 가 등록돼 있어야 하며, Firebase 콘솔 `Authentication → Sign-in method` 에서 Google 을 켜고 승인된 도메인에 `qkr29151202-png.github.io` 를 추가해야 실제 로그인이 동작합니다(미설정 시 “준비 중입니다 (관리자 설정 필요)” 안내).
- **첫 진입 안내(코치마크)**: 본문 뷰어 첫 진입 시 하루 1회 하단 버튼(오디오 듣기·내 메모·사건 지도·성경 원문·출처·통독 완료)을 반투명 오버레이로 안내합니다. 헤더 `?` 버튼으로 언제든 다시 볼 수 있습니다.
- **각주 Ref.**: 본문 문장 끝 위첨자 `¹` `²` `³`… 을 누르면 아래 시트에 **개역한글(1961) 원문** 또는 **역사·원어·해석 관점 출처**가 열립니다. 하단 `Ref.` 버튼(또는 메타 카드의 `Ref. 전체 보기`)으로 해당 편의 모든 각주 목록을 볼 수 있습니다.
- **명화·유물 이미지**: 각 편 요약 모드 4/5장 `그림으로 다시 보기` 카드에 해당 편 명화·유물 3장(대표 1 + 본문 2), 본문 도슨트 장에도 글 사이사이 2장이 들어갑니다. 그림을 탭하면 `#img-modal` 핀치 확대가 열립니다.
- **인라인 용어(점선 밑줄)**: 본문 속 생소한 한자어·성경 용어(예: `궁창`, `역청`, `번제`, `유월절`, `쉐마`, `새 언약`)는 점선 밑줄로 표시되며, 누르면 같은 바텀시트에 쉬운 현대어 뜻풀이가 열립니다(`item.glossary`).
- **본문 원칙**: 학자 간 이견·논쟁은 본문 흐름에 넣지 않고 각주 `Ref.` 와 `더 읽기 · 용어와 배경`에만 둡니다. 퀴즈는 장·절 번호나 단순 수치 암기가 아니라 사건·흐름·맥락 이해 문제로만 냅니다.
- **출처 기준**: 성경 본문은 저작재산권이 소멸한 **개역한글(1961)**, 배경·원어·관점은 복음주의 표준 주석·어휘집(IVP 성경배경주석(구약), Wenham WBC, Mathews NAC, Waltke, BDB, HALOT)만. 위키백과·블로그·유튜브 등 비공인 웹 출처는 쓰지 않습니다.

## 구성

| 파일 | 내용 |
|---|---|
| `index.html` | 단일 파일 앱(CSS·JS 인라인, Firestore REST + Firebase Auth(Google 로그인)·로컬 코치마크) |
| `assets/geo/*.webp` | 01~10편 사건 지도(`rNN-map.webp`, `r08-wide/zoom`, `r09-wide`, `r10-wide`, `r02-canaan`)와 현장 사진 40여 장. Sémhur · Eric Gaba/NordNordWest 지형도(CC BY-SA) · Wikimedia Commons 사진, 캡션에 출처 표기 |
| `assets/art/*.webp` | 01~10편 명화·유물 이미지 30장(편당 3장 — 대표 1장 + 본문 2장). Wikimedia Commons 퍼블릭 도메인(미켈란젤로·렘브란트·브뤼헐·루벤스·도레 등)·박물관 CC BY-SA 사진. 요약 모드 `그림으로 다시 보기` 카드와 본문 글 사이사이에 배치, 캡션에 작가·소장처·출처 표기, 탭 시 핀치 확대 |
| `manifest.json`, `icon-*.png`, `apple-touch-icon.png`, `favicon-32.png` | PWA 메타·아이콘 |
| `scripts/docent_quick.py` | Firestore `bible_docent_*` 업로드·조회 CLI |
| `AI_GUIDE.md` | 유지보수·새 편 추가·오디오 재연결 안내 |

## Firestore 구조 (`fitness-log-bf1c3`, 기존 `bible-recipe`와 분리)

| 문서 | 내용 |
|---|---|
| `bible_docent_meta/catalog` | 코스 목록 · 편 목록 (`no, id, title, scripture, pages, uploaded, hook`) |
| `bible_docent_items/rNN` | 도슨트 본문 — `schemaVersion, id, no, kicker, title, scripture, era, oneLiner, keyVerse, beforeAfter, overview, summary, sections[], cross, quiz[], refs[], images[]` |
| `bible_docent_users/<uid>` | 새 사용자 인증 레코드 (`userId, nickname, pinAlgo, pinSalt, pinHash, createdAt, updatedAt`) — 도협(`dohyeob`)·아내(`wife`)는 코드에 해시 내장 |
| `bible_docent_progress/<uid>` | 사용자별 진도 — `completed`, `bookmarks`, `memos`, `highlights`, `updatedAt` |

- 각 항목(`sections[].paragraphs[]`, `keyLine`, `summary`, `overview.tongPoint[]`, 표·스텝·용어 등)에 `[[n]]` 을 넣으면 위첨자 각주 버튼이 되고, `refs[]` 의 `n` 번째 각주가 열립니다.
- `refs[]`: `{ n, kind: 'verse'|'history'|'view'|'source', label, title, text, src }`
- 뷰어는 **핵심 요약**(5장: 한눈 핵심·2분 줄거리·핵심 포인트·도식 한눈에·한눈에 정리)과 **전체 본문**(메타 카드 + 도슨트 4장 = 5장) 두 모드. 마지막 페이지에서 `✓` → `quiz` 8문제 중 랜덤 5문제 100% 통과 시 N독 완료, `−1독 되돌리기` 지원.
- 오디오(성우 MP3·문장 싱크)는 이번 단계에서 제외했습니다. 다시 붙이는 방법은 [AI_GUIDE.md](AI_GUIDE.md) 6장 참고.

## CLI

```bash
python3 scripts/docent_quick.py get bible_docent_items/r01
python3 scripts/docent_quick.py push r01_docent.json      # bible_docent_items/<id>
python3 scripts/docent_quick.py catalog catalog.json      # bible_docent_meta/catalog
python3 scripts/docent_quick.py progress dohyeob
python3 scripts/docent_quick.py users
```

배포: `main` 과 `gh-pages` 브랜치를 함께 푸시. GitHub Pages 소스는 `gh-pages`(root). 배포 후 `index.html` 의 `<meta name="app-version">` 을 올립니다.
