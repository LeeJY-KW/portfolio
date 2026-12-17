# 웹 CV 내용 파일(cv.json) 안내

웹 CV의 내용은 `cv.json` 한 파일에만 있습니다. 화면 파일은 이 파일을 읽어서 그리기만 합니다. 이력서를 자동으로 갱신할 때는 `cv.json`만 고치면 되고, HTML은 건드리지 않습니다.

## 공개 페이지 두 개

| 주소 | 파일 | 버전 |
|---|---|---|
| `/` (메인) | `index.html` | AI 개발자용 (`profiles.general`) |
| `/research-cv/` | `research-cv/index.html` | 연구용 (`profiles.research`) |
| `/item/?id=<id>` | `item/index.html` | 논문, 프로젝트 상세 페이지 (`id`로 항목을 찾음) |

두 페이지는 디자인(`cv-site.css`, `cv-site.js`)과 내용(`cv.json`)을 함께 씁니다. 페이지 파일은 `<html data-variant="...">`로 어느 버전인지만 정합니다. 문구와 섹션 순서를 바꾸려면 `cv.json`의 `profiles`를, 디자인을 바꾸려면 `cv-site.css`와 `cv-site.js`를 고칩니다. 하위 폴더 페이지는 `data-base="../"`로 `cv.json`과 사진 위치를 찾습니다.

## 갱신 순서

1. `cv.json`을 고칩니다(항목 추가, 수정, 삭제).
2. `updated`를 오늘 날짜(`YYYY-MM-DD`)로 바꿉니다.
3. 내려받기용 이력서를 다시 만듭니다: `python -I tools/build_cv.py` (`cv/` 안의 연구용, 개발자용 페이지와 PDF, Chrome이나 Edge 필요)
4. 검사를 실행합니다: `python -I tools/check_cv.py cv.json` (3번을 빼먹으면 여기서 알려 줍니다)
5. `OK`가 나오면 커밋하고 push합니다. 서버(joonyoung-lee.site)가 약 5분 안에 받아 갑니다.

## 내려받기용 이력서(cv/)

메뉴의 `CV 다운로드` 버튼은 페이지에 맞는 PDF를 내려받습니다. 메인(AI 개발용)과 그 상세 페이지는 `cv/Joon_Young_Lee_Developer_CV.pdf`, 연구용과 그 상세 페이지는 `cv/Joon_Young_Lee_Research_CV.pdf`입니다.

| 버전 | 페이지 | 순서 |
|---|---|---|
| 연구용 | `cv/index.html` | 학력, 경력, 연구과제, 논문(저자, 쪽, DOI까지), 프로젝트, 수상, 특허, 기술 |
| 개발자용 | `cv/developer.html` | 요약, 프로젝트(설명, 스택, 코드와 데모 주소), 기술, 수상, 학력, 경력, 논문(한 줄씩), 연구과제, 특허 |

둘 다 `tools/build_cv.py`가 `cv.json`에서 만들며, 영상과 그림은 넣지 않습니다. 머리말 문구와 꼬리말은 `cv.json`의 `paper`(`title`, `subtitle`, `site`, `footer`)에서 가져오고, 개발자용은 `profiles.general.paper`에 적은 값으로 덮어씁니다. 개발자용 요약은 `profiles.general.statement`입니다.

PDF에는 프로젝트의 역할(`role`)과 링크를 넣지 않습니다. 프로젝트에 `cvDetail`이 있으면 PDF에서는 `detail` 대신 그 짧은 설명을, `cvStack`이 있으면 `stack` 대신 그 목록을 씁니다(빈 목록이면 스택 줄을 뺍니다). 웹사이트는 계속 `detail`과 `stack`을 씁니다. 손으로 고치지 말고 `cv.json`을 고친 뒤 다시 만드세요.

같은 페이지를 다른 폴더에 만들려면 `--out`을 씁니다. 예: `python -I tools/build_cv.py --out ../LeeJY-KW.github.io`

## 자동으로 처리되는 것

- 논문 정렬: 학술지, 투고 중, 학술대회 순서로 묶고 각 묶음 안에서는 최신 연도부터 보여줍니다.
- 연도별 기록: 학력, 경력, 논문, 특허, 과제, 프로젝트, 수상 목록의 날짜에서 자동으로 만듭니다.
- BibTeX: 논문 항목(저자, 학술지, 권호, 쪽, DOI 링크)에서 자동으로 만듭니다. 심사 중 원고는 만들지 않습니다.
- 실적 요약 문장: 학술지, 학술대회, 심사 중, 특허, 연구과제 건수를 매번 다시 셉니다.
- 본인 이름 굵게 표시: 저자 목록에서 `이준영`, `Joon Young Lee`, `Joon-Young Lee`로 시작하는 이름을 굵게 하고 `role`을 괄호로 붙입니다.
- 학력, 과제, 특허, 프로젝트: 시작일 기준 최신순으로 정렬합니다.

## 주요 필드

| 필드 | 설명 |
|---|---|
| `publications[].kind` | `journal`(학술지 게재), `submitted`(투고/심사 중), `conf`(학술대회) |
| `publications[].thread` | 연구 질문 id(`threads[].id`). 논문 아래에 어떤 연구 질문에서 나왔는지 표시되고, 연구 질문 카드의 관련 성과 목록에 링크로 나옵니다. |
| `publications[].tags` | 사용한 신호(`tagNames`의 키). 색 점으로 표시됩니다(논문 목록 위에 색 설명이 나옴). |
| `publications[].authors` | 저자 배열. 원문 표기를 그대로 씁니다. |
| `publications[].role` | 본인 역할(예: `제1저자`, `공동 제1저자`). 본인 이름 뒤에 괄호로 붙습니다. |
| `patents[].status` | `출원`, `등록` 등. 출원과 등록을 구분해 적습니다. |
| `grants[].role` | `연구책임자` 또는 `참여연구원`. 연구책임자 건수는 요약 문장에 따로 셉니다. |
| `results` | 대표 연구 칸의 결과 막대. `thread`의 첫 학술지 논문이 대표 논문으로 나오고, 그 연구 질문은 연구 질문 목록에서 빠집니다. |
| `publications[].id`, `projects[].id` | 상세 페이지 주소(`/item/?id=...`). 소문자, 숫자, `-`만 쓰고 겹치면 안 됩니다. 한 번 정한 id는 바꾸지 않습니다(바꾸면 예전 주소가 끊깁니다). |
| `publications[].figure` | (선택) 논문의 모델 구조 그림. `{ "src": "media/파일.png", "caption": "그림 설명" }`. 파일은 `media/`에 넣습니다. 없으면 그림 없이 글만 나옵니다. |
| `publications[].abstract` | (선택) 논문 초록 원문. 상세 페이지의 "초록" 칸에 나옵니다. 금지 문자(긴 대시 등)는 `,`나 `-`로 바꿔 넣습니다. |
| `projects[].videos` | (선택) 유튜브 영상 `{ "id": "11자 영상 id", "label": "소개 영상(예선)" }` 배열. 누르기 전에는 미리보기 그림만 보이고, 누르면 youtube-nocookie 주소로 재생합니다. |
| `projects[].photos` | (선택) 사진 `{ "src": "media/...", "caption": "..." }` 배열. 영상과 함께 탭으로 고릅니다. 기본은 첫 영상이 먼저 보이고, `"cover": "photo"`를 적으면 사진이 먼저 보입니다. 영상은 `videos`에 적은 순서대로 나옵니다. |
| `projects[].role`, `projects[].stack` | 본인 역할(카드의 검은 배지)과 사용 기술 목록. |
| `threads[].data` | (선택) 그 연구 질문에서 사용한 데이터 목록(문자열 배열). 연구 질문 카드와 상세 페이지에 나옵니다. |
| `honors[].photo`, `honors[].project` | (선택) 수상 사진 `{ "src", "caption" }`. 있으면 수상과 기술 맨 위에 사진 카드로 나옵니다. `project`에 프로젝트 id를 적으면 그 프로젝트로 가는 버튼이 붙습니다. |
| `profiles` | 버전별 문구. `research`(연구용)는 기본 필드를 그대로 쓰고, `general`(AI 개발자용)은 `hero`, `statement`, `focus`, `keywords`를 덮어씁니다(`skillsExtra`를 적으면 그 버전에만 기술 묶음을 더합니다). `lead`에 적은 섹션(`projects`, `skills` 등)이 앞으로 옵니다. 메인(`/`)은 `general`, `/research-cv/`는 `research`를 씁니다. 논문, 과제 같은 사실 목록은 두 버전이 함께 씁니다. |
| `results.ablation` | (선택) 구성요소 유무 비교. `label`과 `items`(`name`, 숫자 `value`) 배열. 대표 연구 칸에 막대 그래프로 나옵니다. |
| `publications[].date` | (선택) `YYYY.MM`. 있으면 연도별 기록과 논문 목록에 월까지 나옵니다. |
| `honors[].type` | `수상` 또는 `활동`. 연도별 기록의 필터와 배지가 이 값으로 나뉩니다. |
| `hero` | 첫 화면 문구. `roles`는 타이핑으로 번갈아 나오는 직함, `meta`는 사진 아래 소속/과정/분야 칸입니다. 소개 문단은 `statement`를 씁니다. |
| `keywords` | 검색엔진용 구조화 정보(JSON-LD)의 관심 분야로 들어갑니다. |
| `contact` | (선택) 연락 칸에 보일 `phone`, `email`. GitHub 주소(`github`)와 함께 세 줄로 나옵니다. 전화는 누르면 전화 걸기, 이메일은 메일 쓰기로 열립니다. 빼고 싶은 항목은 지우면 됩니다. |
| `signals` | (선택) 첫 화면 신호 줄에 재생할 실제 데이터 파일 경로(예: `media/signals.json`). 형식은 `{ "source": "출처 표기", "channels": [{ "label": "ECG", "fs": 125, "data": [...] }] }`이고, 몇십 초 분량을 반복 재생합니다. 없으면 EEG 3채널(전두 Fp1의 눈 깜빡임, 중심 Cz의 뮤파, 후두 O1의 알파파)과 심박에 맞춘 ECG/PPG 모델 신호가 흐릅니다. 채널 이름은 화면에 표시하지 않습니다. 재배포가 허용된 공개 데이터나 본인 데이터만 넣습니다. |
| `photo`, `location` | 첫 화면 사진 파일 경로와 연락 섹션의 위치. |
| 날짜 | `start`/`end`는 `YYYY.MM`, 진행 중이면 `end`에 `현재`. 한 시점이면 `date`. |

연도별 기록은 따로 적지 않습니다. 학력, 경력, 논문, 특허, 과제, 프로젝트, 수상 목록에서 날짜를 읽어 자동으로 만듭니다.

## 작성 규칙

- 가운뎃점(`·`), 둥근 따옴표, 낫표, 긴 대시(`—`, `–`), 화살표(`→`)는 쓰지 않습니다. `,`, `/`, `-`, `~`와 조사(`와/과`, `및`)로 바꿉니다. 검사 도구가 잡아냅니다.
- 연락처(이메일, 전화번호)는 넣지 않습니다.
- 게재 확정과 투고 중, 특허 출원과 등록, 졸업 예정과 졸업을 구분합니다.
- 링크는 `https://`로 시작하는 공개 주소만 넣습니다.
- 사진과 그림은 `media/`에 넣고 가로 800~1200px, 300KB 이하 JPG/PNG로 줄여서 올립니다. 검사 도구가 파일이 있는지 확인합니다.

링크 점검: `python -I tools/check_cv.py cv.json --links`를 실행하면 cv.json의 모든 링크를 실제로 열어 보고 깨진 링크를 알려 줍니다. 인터넷이 필요해서 기본 검사에서는 꺼 두었습니다. 출판사 사이트가 자동 접속을 막는 경우(403 등)는 깨진 링크로 보지 않습니다.

## CSS/JS를 고친 뒤

사이트 앞단의 Cloudflare가 CSS/JS를 몇 시간씩 저장해 두기 때문에, 페이지는 `cv-site.css?v=...`처럼 파일 내용으로 만든 버전을 붙여 불러옵니다. `cv-site.css`, `cv-core.js`, `cv-ui.js`, `cv-site.js`를 고쳤다면 커밋 전에 `python -I tools/check_cv.py cv.json --stamp`를 한 번 실행해 세 페이지의 버전을 맞춥니다. 맞추지 않으면 검사가 알려 줍니다. `cv.json`만 고칠 때는 필요 없습니다.
