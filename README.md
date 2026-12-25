# 📖 성경 도슨트 (Bible Docent)

도협님의 공개용 성경 도슨트 웹앱 **성경 도슨트** — 성경 본문이 기록한 사건·인물·언약과 고대 근동의 지리·역사 배경을 박물관 도슨트처럼 풀어 주는 앱입니다.
첫 편은 **`01 · 원역사` (창세기 1~11장)** 이며, 기존 개인용 앱 `bible-recipe`(통성경)와 저장소·Firestore 컬렉션이 완전히 분리되어 있습니다.

- **라이브**: https://qkr29151202-png.github.io/bible-docent/
- **홈 화면 추가**: iPhone Safari → 공유 → 홈 화면에 추가 (PWA, 전체화면)
- **잠금**: 사용자별 4자리 PIN + Face ID(WebAuthn). 기본 주소는 도협(`?user=` 없음 → `dohyeob`), `?user=wife` 는 아내. 처음이면 **새 사용자로 시작**에서 닉네임과 PIN을 만들면 `bible_docent_users/<닉네임>` 문서가 생기고 `?user=<닉네임>` 주소로 열립니다.
- **문체 원칙**: 강의·설교조가 아닌 **박물관 전시 해설 + 역사 다큐멘터리 내레이션**. 사견·영적 비약 0%, 본문 팩트 + 고대 근동 배경만. 해석이 갈리는 대목은 한쪽을 단정하지 않고 주요 관점을 병기합니다.
- **각주 Ref.**: 본문 문장 끝 위첨자 `¹` `²` `³`… 을 누르면 아래 시트에 **개역한글(1961) 원문** 또는 **역사·원어·해석 관점 출처**가 열립니다. 하단 `Ref.` 버튼(또는 메타 카드의 `Ref. 전체 보기`)으로 해당 편의 모든 각주 목록을 볼 수 있습니다.
- **출처 기준**: 성경 본문은 저작재산권이 소멸한 **개역한글(1961)**, 배경·원어·관점은 복음주의 표준 주석·어휘집(IVP 성경배경주석(구약), Wenham WBC, Mathews NAC, Waltke, BDB, HALOT)만. 위키백과·블로그·유튜브 등 비공인 웹 출처는 쓰지 않습니다.

## 구성

| 파일 | 내용 |
|---|---|
| `index.html` | 단일 파일 앱(CSS·JS 인라인, Firestore REST만 사용) |
| `assets/geo/r01-*.webp` | 01 원역사 사건 지도(① 에덴 → ② 아라랏산 → ③ 시날 평지)와 현장 사진. Sémhur 지형도(CC BY-SA 4.0) · Wikimedia Commons 사진, 캡션에 출처 표기 |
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
