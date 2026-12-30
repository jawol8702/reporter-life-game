# 마지막 두 장

**정약용을 꼭 남기려면 어느 원고를 바꿔야 할까?** 중·고교 국어·사회 시간에 신문 편집자가 되어 보는 퍼즐입니다. AI 여섯 곳이 같은 질문에 답한 내용을 원고 한 장씩으로 정리했습니다. 두 장만 실을 수 있는 지면에 서로 다른 이름을 최대한 많이 남겨 보세요.

**바로 실행**　`Last-Two-Pages.html`을 브라우저에서 여세요. 한국사·과학·세계사·미술 질문 네 개를 세 주에 걸쳐 수집한 아홉 판이 들어 있습니다. 인터넷 연결이나 인증 없이 플레이할 수 있습니다. 소스만 있다면 아래 명령으로 파일을 만듭니다. GenRank 원본 링크를 열 때는 인터넷 연결이 필요합니다.

## 5분 수업

1. **혼자 2분**　신문 상단의 호수를 눌러 제 02호 ‘두 이름의 비밀’(2026-12-27)을 엽니다. ‘정약용 지키기’에서 두 장을 남길 때의 차이를 예상합니다. 원고 네 장을 빼고 ‘이 두 장으로 확정’을 누릅니다.
2. **짝과 1분**　‘교정 결과’에서 사라진 이름을 확인한 다음 원고 한 장만 바꿔 봅니다. 얻은 이름과 잃은 이름을 찾아 서로 설명합니다.
3. **토론 2분**　김구와 김대중의 원본 항목 네 곳을 열어 봅니다. 직함이 붙은 표기와 짧은 표기를 한 사람으로 셀지 판단하고 근거를 한 줄로 적습니다.

‘내 기록 저장’과 ‘판단 카드 인쇄’로 예측과 결론을 남길 수 있습니다. 다른 호를 열면 메모가 지워지므로 먼저 저장하세요. 작성한 근거는 서버로 보내지 않습니다. 웹 공유 링크에는 판과 선택한 도전 대상만 담깁니다.

<details>
<summary>교사용 해설과 다른 주 비교</summary>

12월 27일 역사 판에서 A·B·D·F를 제외하면 C·E가 14개 중 13개를 남깁니다. 이때 빠진 정약용은 D에만 있습니다. E를 D로 바꾸면 정약용을 얻고 김구②와 김대중②를 잃습니다. C에 남은 ①은 원본에서 이름에 직함이 붙은 항목입니다.

| 세는 기준 | 조건 없이 최대 | 정약용을 지키면 최대 | 차이 |
|---|---:|---:|---:|
| 원본 한 장 | 9개 | 5개 | 4개 |
| 원본 두 장 | 13개 | 12개 | 1개 |
| 두 표기 쌍을 각각 묶은 두 장 | 12개 | 12개 | 0개 |

**4 → 1 → 0**은 같은 기준에서 정약용을 지키느라 줄어드는 최대 항목 수입니다. 표기를 묶으면 전체 항목 수도 14개에서 12개로 바뀝니다. 동일인 여부는 토론을 위한 가정입니다.

과학 판에서는 D·E가 12월 20일에 11개를 모두 남기고 27일에는 10개를 남깁니다. 결과 화면에서 다른 주와 비교해 무엇이 달라졌는지 찾아보세요. 이 기록은 AI가 언급한 이름을 집계한 자료입니다. 실제 수상 후보 여부나 인물의 가치를 뜻하지 않습니다.

</details>

## 소스에서 다시 만들기

Node.js 26에서 별도 패키지 설치 없이 프로젝트 루트에서 실행합니다.

```sh
npm test
npm run build
```

단일 파일은 `outputs/Last-Two-Pages.html`, 웹용 파일은 `dist/`에 생깁니다. 배포본과 같은 단일 파일을 만들려면 `SITE_ORIGIN`을 설정하지 않은 새 소스 사본에서 실행합니다. 기본 빌드는 로컬에 포함된 자료를 읽습니다.

- [API 측정값](data/snapshot.json)에는 2026년 12월 13일·20일·27일의 아홉 판이 있습니다. [검산 기록](data/verified.json)은 12월 27일 한국사·과학 두 판의 표본입니다. 전체 정답은 [호별 검산표](docs/playtest.md)에서 확인하세요.
- [기존 보관판](data/boards.json) 세 판은 날짜별 공개 화면을 정리한 자료입니다. 같은 주와 질문의 API 판에서 여섯 서비스별 항목 주소가 모두 일치했습니다. 이전 판본의 웹 주소는 유지합니다.
- [표기 묶기 근거](data/editorial.json)는 12월 27일 역사 판의 두 쌍에만 적용합니다. [계산 코드](src/round.mjs)에서 63개 부분집합과 두 장 조합 15개를 검산할 수 있습니다.

## GenRank API 사용 경로

[수집기](scripts/genrank.mjs)와 [갱신 스크립트](scripts/refresh.mjs)가 `https://www.genrank.com`에서 아래 두 경로를 호출합니다. 게임을 여는 동안에는 API를 호출하지 않습니다.

| API 경로 | 조회 조건과 쓰임 |
|---|---|
| `GET /api/v2/runs` | `scope=national&weeks=26&language=ko`로 한국어 전국 회차 중 측정이 끝난 주를 찾습니다. |
| `GET /api/v2/questions/{slug}/results` | `week=YYYY-MM-DD&language=ko`로 해당 주 질문의 서비스별 응답과 항목 ID를 읽어 여섯 원고를 만듭니다. |

예를 들어 ‘두 이름의 비밀’에 사용한 결과 경로는 `GET /api/v2/questions/historical-best-general/results?week=2026-12-27&language=ko`입니다. 각 질문의 원본 주소에서 마지막 부분이 `{slug}`에 들어갑니다.

| GenRank 원본 | 질문 식별자 | 수록한 측정 주 |
|---|---|---|
| [한국사](https://www.genrank.com/ko-kr/q/historical-best-general) | `historical-best-general` | 12월 13일·20일·27일 |
| [과학](https://www.genrank.com/ko-kr/q/science-best-general) | `science-best-general` | 12월 13일·20일·27일 |
| [세계사](https://www.genrank.com/ko-kr/q/influential-figures-human-history-ko) | `influential-figures-human-history-ko` | 12월 20일·27일 |
| [미술](https://www.genrank.com/ko-kr/q/arts-best-general) | `arts-best-general` | 12월 27일 |

2026-12-30에 회차 목록 2건과 질문 결과 12건을 인증 요청으로 조회했습니다. 14건 모두 HTTP 200으로 응답했습니다. 질문 결과 중 9건을 게임에 담고 고유 항목이 18개를 넘은 3건은 제외했습니다.

새 측정값이 필요할 때만 인증이 구성된 비공개 환경에서 `npm run weekly`를 실행합니다. [주간 갱신 절차](docs/api.md)에 따라 로컬의 `data/live.json`과 `data/status.json`이 각각 기본 자료와 검산 기록보다 우선합니다. 이 두 파일은 저장소와 소스 압축본에서 제외합니다.

## 웹에서 확인하기

빌드 후 Python 3으로 다음 명령을 실행하고 [로컬 첫 화면](http://127.0.0.1:8080/)을 엽니다. 서버를 종료하려면 Ctrl+C를 누릅니다.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

웹용 주소를 바꿀 때는 새 작업 디렉터리에서 아래 예시를 승인된 도메인과 하위 경로로 바꿔 실행합니다. PowerShell 명령은 로컬 파일만 만듭니다.

```powershell
$env:SITE_ORIGIN = "https://example.org"
npm run build:web
```

`build:web`은 Python Playwright와 Chrome을 사용해 정적 페이지와 1200×630 공유용 PNG, 메타 태그까지 한 번에 만듭니다. 외부에 업로드하지 않습니다. 웹 공개 전에는 `dist/`의 사이트맵, 검색·공유 페이지, `robots.txt`, `404.html` 연결과 자료 이용 조건을 확인하세요.

[검산 결과와 테스트 방법](docs/playtest.md) · [GenRank API 안내](https://www.genrank.com/data/api)
