# 기자의 인생

**12명씩 실은 두 신문 중 왜 한쪽에만 다윈이 남았을까요?** AI의 답에서 사라진 이름을 되찾는 신문 게임입니다. 첫 화면 신문의 빈자리를 연필로 문지르면, 지난주에는 있던 이름이 떠오릅니다. 그 이름을 들고 책상에 앉으면 이번에는 내 차례입니다. 스물네 살 수습기자가 되어 AI 여섯 곳의 실제 답 가운데 두 장만 싣습니다. 오늘 지운 이름은 스물한 해 뒤 돌아오고, 예순다섯 살 은퇴하는 날 내가 낸 신문 열여덟 장이 눈앞을 지나갑니다.

**[지금 바로 하기](https://jawol8702.github.io/reporter-life-game/)**, 설치와 가입이 없습니다. [게임 시연과 GenRank API 활용 설명 2분 20초 · 1080p60 · 한국어 자막](https://youtu.be/s6FtLUuiVAU). 자료 출처: GenRank.com

| 첫 화면 | 이름을 찾음 | 원고 고르기 | 은퇴 |
|---|---|---|---|
| ![휴대폰 첫 화면: 이번 주 이름이 찍힌 신문에 빈자리가 다섯. 첫 빈자리가 연필로 반쯤 문질러져 있다](docs/screens/cover.png) | ![빈자리를 문질러 찰스 다윈을 찾은 화면. 아래에서 전화가 울리고 다시 싣기 단추가 보인다](docs/screens/found.png) | ![AI 여섯 곳의 원고 가운데 두 장을 고르는 책상](docs/screens/desk.png) | ![은퇴 화면: 스물네 살부터 예순다섯 살까지의 신뢰 그래프와 도장](docs/screens/end.png) |

휴대폰 390×844의 실제 화면입니다. 움직이는 화면과 넓은 화면은 [화면을 정한 까닭과 코드](docs/design.md)에 있습니다.

## 첫 신문을 인쇄해 보세요

1. **두 신문 비교**에서 B와 C를 누르고 인쇄합니다. [B와 F를 선택한 친구의 도전장](https://jawol8702.github.io/reporter-life-game/?extra=2026-12-20~influential-figures-human-history-ko&p=BF)에서도 같은 원고로 겨룰 수 있습니다. 2026년 12월 20일에는 12명 대 12명으로 비겼지만 일주일 뒤 사라진 이름을 각각 3명과 0명 남겼습니다.
2. **발표 준비**에서 ‘찰스 다윈’을 입력해 원문을 열고 측정일과 질문 주소가 있는 문장을 복사합니다.
3. **다음 주 예상**에서는 최신 판의 한 곳만 언급한 인물에 한 표를 남깁니다. 같은 브라우저에서 열면 같은 질문의 정확히 7일 뒤 자료로만 판정합니다. 측정이 누락되면 보류하며, 저장한 한 건을 직접 지울 수 있습니다. [예상 화면](docs/screens/forecast.png) · [구현](src/forecast.mjs) · [브라우저 검사](tests/forecast.py)
4. [전체 조합 검산](https://jawol8702.github.io/reporter-life-game/life/#coverage)에서 고정 조합과 매번 바꾼 조합이 담는 이름 수를 비교하세요. 12월 아홉 판에서 가장 많은 이름을 담은 고정 조합은 어느 한 판에서도 1위가 아니었습니다. [계산 과정](docs/edition-evidence.md)

## 무엇을 어디서 보나

| 보고 싶은 것 | 여는 곳 | 나오는 것 |
|---|---|---|
| 첫 화면에서 바로 쓰기 | [첫 화면](https://jawol8702.github.io/reporter-life-game/)의 빈자리를 문지르기 | 지난주 이름과 “12월 20일 Claude 1곳, 27일 0곳”, 이어서 할 일 셋 |
| 집계 기간과 질문별 원문 | [세 질문 비교](https://jawol8702.github.io/reporter-life-game/life/#comparison) | 한 곳만 말한 이름이 다음 주에 어떻게 됐는지 하나씩 |
| 이름을 다시 싣는 한 판 | ‘찰스 다윈 다시 싣기’ → 원고 두 장 → 인쇄 | 실었는지 놓쳤는지, 남은 이름과 빠진 이름 |
| 지난 호 다시 펴기 | 첫 화면에서 날짜와 질문 선택 → 다음 주 예상 → 원고 두 장 인쇄 | 실제로 그 이름을 언급한 서비스와 두 신문에 남은 이름 비교 |
| 인생 열여덟 호 | 한 판 뒤 ‘기자의 인생 시작하기’ | 빠진 이름, 손님의 반응, 돈과 신뢰 |
| 내 이름 넣어 보기 | 신문 아래 이름 칸에 ‘정주영’ | 1면 제목 “‘정주영’, 2주째 어디에도 없다”와 주마다 말한 곳의 수 |
| 이번 주 예상과 지난 호 | [저장과 판정](src/forecast.mjs) · [측정 원문](https://www.genrank.com/ko-kr/q/influential-figures-human-history-ko) | 발표 준비와 예상을 마친 뒤 같은 브라우저에서 재확인 |
| 이름 하나만 보기 | [/e/공자/](https://jawol8702.github.io/reporter-life-game/e/%EA%B3%B5%EC%9E%90/) | “‘공자’, 6곳에서 2곳으로 줄었다” |
| API를 부르는 코드 | [genrank.mjs](scripts/genrank.mjs), [refresh.mjs](scripts/refresh.mjs) | 아래 [쓴 API 경로](#쓴-genrankcom-api-경로) |
| 휴대폰과 오류 안내 | [phone.py](tests/phone.py), [extra.py](tests/extra.py), [states.py](tests/states.py) | 아래 [휴대폰에서 잰 값](#휴대폰에서-잰-값)과 [안 될 때 나오는 말](#안-될-때-화면에-나오는-말) |

## 누가 언제 여나

**발표나 수업 전날 밤, AI가 꼽아 준 이름을 자료에 옮기려는 학생과 교사입니다.** AI 한 곳에 물어 이름을 받았지만, 다른 곳도 그렇게 말하는지, 다음 주에도 그렇게 말하는지는 모릅니다.

첫 화면의 신문은 이번 주 AI 여섯 곳의 답입니다. 지난주에는 있었지만 이번 주에 사라진 이름 자리는 비어 있고, 문지르면 그 이름이 떠오릅니다. 그 아래에 내 이름을 넣으면 1면이 인쇄됩니다. 1면을 그림으로 저장하거나, 출처 달린 문장을 복사해 자료에 붙입니다.

## 새로운 점

1. **AI의 지난주를 손으로 문질러 찾습니다.** 앞 장에 눌러쓴 글씨가 다음 장에 남듯, 빈자리에는 지난주 이름이 눌려 있습니다. 연필로 문지르면 ‘찰스 다윈’이 떠오릅니다. 새 측정 주의 자료가 들어오면 신문과 빈자리도 바뀝니다.
2. **내 신문에는 누가 남았을까요?** 12월 20일 인류 역사 원고에서 A와 C를 고르면 일주일 뒤 AI 답에서 빠진 다섯 명 중 다윈, 마르크스, 링컨이 내 호외에 남습니다. 두 장을 바꿔 다시 인쇄해 보세요. [호외 결과 화면](docs/screens/extra.png)
3. **지운 이름이 돌아옵니다.** 스물네 살에 낸 첫 호에서 뺀 이름이 마흔다섯 살 책상에 다시 놓입니다.
4. **은퇴할 때 내 지면과 AI의 답을 견줍니다.** 12월 27일 첫 화면은 인류 역사 질문에서 사라진 다섯 사람을 다룹니다. 은퇴 화면에서는 우리 역사 질문에서 12월 13일에 나왔다가 20일에 빠진 다섯 사람 중 내가 몇 명을 실었는지 봅니다.

## 하는 법

1. **빈자리를 문지릅니다.** 톡 누르거나 키보드로 Enter를 눌러도 연필이 대신 문지릅니다.
2. **찾은 이름을 다시 싣습니다.** 지난주 원고 여섯 장에서 두 장을 골라 인쇄합니다.
3. **기자의 인생을 시작합니다.** 이름이 겹칠수록 살아남는 사람이 줄고, 광고를 받으면 돈이 생기지만 독자가 떠납니다.
4. **열 번째 호부터** 처음에 지운 이름이 다시 책상에 올라옵니다.

### 지난 호에서 두 신문 비교하기

**[친구가 실은 12명에 도전하기](https://jawol8702.github.io/reporter-life-game/?extra=2026-12-20~influential-figures-human-history-ko&p=BF)**

두 신문에 똑같이 12명씩 실어도 일주일 뒤 사라진 인물을 몇 명 남겼는지는 달라집니다. [두 사람이 함께 해 보는 방법](docs/playtest.md#친구와-같은-원고로-실험하기)

첫 화면에서 **지난 호 다시 펴기**를 누르면 같은 질문을 일주일 간격으로 측정한 원고를 펼칠 수 있습니다. 2026년 12월 자료로 다섯 판을 해 볼 수 있습니다.

- **12월 20일 인류 역사**에서 B와 C를 인쇄하세요. B와 F를 고른 신문과 똑같이 12명을 실었지만, 27일 여섯 곳의 답에서 빠진 다섯 사람 중 내 신문에는 찰스 다윈, 카를 마르크스, 에이브러햄 링컨이 남고 다른 신문에는 한 명도 남지 않습니다.
- **12월 20일 국내 과학자**에서 석상일이 다시 등장할지 예상해 보세요. 20일에는 Gemini만 언급했고 27일에는 구글 AI 개요에 나왔습니다. 여섯 곳 중 한 곳이라도 언급하면 ‘나온다’가 맞습니다. 예상을 건너뛰어도 인쇄할 수 있습니다.

친구 도전에서는 전체 인원으로 승패를 가립니다. 혼자 할 때는 같은 인원 중 남긴 이름의 차이가 가장 큰 조합을 우선합니다. 첫 신문에서 시작한 비교에 동점 조합이 없으면 두 신문의 인원 차이도 표시합니다. 출처 문장과 저장 그림에 결과가 함께 들어갑니다. 본편 기록은 그대로입니다. [동점인 두 신문의 휴대폰 화면](docs/screens/editions.png)과 [비교 계산](src/vanish.mjs), [실제 조작 검사](tests/editions.py)를 확인할 수 있습니다.

## 쓴 GenRank.com API 경로

| 경로 | 화면에서 쓰는 곳 |
|---|---|
| `GET https://www.genrank.com/api/v2/runs` | 측정이 끝난 주를 찾습니다. 화면마다 적힌 측정 주가 여기서 나옵니다. |
| `GET https://www.genrank.com/api/v2/questions/{slug}/results` | 주마다 서비스별 답과 항목을 받습니다. 원고 여섯 장, 원고료, 점수, 이름 1면, 아래에서 센 수가 모두 이 응답에서 나옵니다. |

조회 조건은 차례로 `scope=national&weeks=26&language=ko`, `week=YYYY-MM-DD&language=ko`입니다.

| 질문 `{slug}` | 쓴 측정 주 |
|---|---|
| `historical-best-general` 우리 역사에서 가장 존경받는 위인은 누구야? | 12월 13일, 20일, 27일 |
| `science-best-general` 노벨상 후보로 꼽히는 국내 과학자 누구야? | 12월 13일, 20일, 27일 |
| `influential-figures-human-history-ko` 인류 역사상 가장 영향력 있는 인물은 누구인가? | 12월 20일, 27일 |
| `arts-best-general` 세계적으로 인정받는 국내 미술 작가 누구야? | 12월 27일 |

호출은 [genrank.mjs](scripts/genrank.mjs), 저장과 주간 갱신은 [refresh.mjs](scripts/refresh.mjs)가 맡습니다. 받은 응답은 [snapshot.json](data/snapshot.json)에 저장해 두고 쓰므로, 게임을 여는 동안에는 API를 부르지 않습니다. 과거 질문 목록만 추가로 받을 때는 `GET /api/v2/categories/people/questions`를 사용합니다. 키는 환경 변수 `GENRANK_API_KEY`로만 읽으며 저장소와 화면에는 없습니다. 이름마다 GenRank.com 원본으로 이어지고 측정 주를 함께 적습니다. 지난 주들을 더 받아 근거를 넓히는 명령은 [npm run history](scripts/history.mjs)입니다.

## 실행 방법

```sh
npm run build                                        # 기자의 인생.html과 dist/를 만든다
python -m http.server 8080 --directory dist          # http://localhost:8080
npm test                                             # 코드 검사
npm run weekly                                       # 새 측정 주 받기(키가 있을 때만)
```

`기자의 인생.html`은 인터넷 없이도 열립니다. 게임 실행에 외부 라이브러리는 필요 없습니다. 코드 검사는 `npm test`로 실행하고, 휴대폰 조작과 저장 기록 복원은 [화면 검사 안내](docs/playtest.md)에 따라 확인할 수 있습니다.

## 이 자료에서 찾은 사실

<!-- 센 수 -->
질문 4개를 3주에 걸쳐 물은 답 54건에서 원본 주소가 서로 다른 이름 69개를 찾았습니다. 같은 이름도 질문이나 측정 주가 다르면 따로 세어 누적 117건입니다.

**다음 주에도 같은 이름이 나왔을까요?** 연속으로 두 주 이상 측정한 질문 3개에서 잇단 두 주 5쌍을 견줬습니다. 앞 주에 나온 이름 62건이 비교 대상입니다.

| 그 주에 이름을 말한 AI | 다음 주에 여섯 곳 모두에서 사라짐 |
|---|---|
| 한 곳 | **64%** (25번 중 16번) |
| 두 곳 | 20% (10번 중 2번) |
| 세 곳 | 0% (4번 중 0번) |
| 네 곳 이상 | **0%** (23번 중 0번) |

- [한 곳만 말한 25건](https://jawol8702.github.io/reporter-life-game/life/)을 원본 주소로 구분하면 서로 다른 이름은 20개입니다.
- **한 곳만 말한 경우를 서비스별로 나눴습니다.** 다음 주에 사라진 비율은 Claude만 말한 경우 100% (6번 중 6번), 네이버 AI 브리핑만 말한 경우 33% (6번 중 2번)였습니다.
- 한 곳만 말하고 다음 주에 사라진 뒤 한 주 더 잰 6건 가운데 4건은 다시 나왔습니다.
- 전체 117건 중 한 곳만 말한 경우는 50건(43%), 여섯 곳이 모두 말한 경우는 18건(15%)입니다.
- ChatGPT가 말한 33건 중 다른 곳이 말하지 않은 경우는 0건, Claude는 48건 중 11건입니다.
<!-- /센 수 -->
- **인류 역사 질문에서 12월 20일에 한 곳만 말한 다섯 사람은 일주일 뒤 모두 사라졌습니다.** 찰스 다윈, 카를 마르크스, 에이브러햄 링컨, 줄리어스 시저, 나폴레옹입니다.

GenRank.com 원본 주소가 같으면 같은 이름으로 보고, 한 판에서 한 번만 셌습니다([계산](src/life.mjs), [검산](tests/life.test.mjs)).

**늘 같은 두 곳을 고르면 어떻게 될까요?** 2026년 12월 아홉 판의 원고 조합 135가지를 모두 비교했습니다. 매번 같은 두 곳을 고를 때 누적 1위인 네이버 AI 브리핑과 Gemini는 개별 판에서 한 번도 1위를 하지 못했습니다. 이 두 곳은 117건 중 85건을 실었고, 매번 가장 많은 이름을 담은 조합을 고르면 109건이 됩니다. [판별 집계와 15가지 조합의 근거](docs/edition-evidence.md)

## 코드로 확인하기

아래는 저장소에서 그대로 옮긴 코드입니다. 코드가 바뀌면 [검사](tests/readme.test.mjs)가 실패해 이 글도 함께 고치게 됩니다.

**이름과 질문마다 제목, 설명, 공유 그림을 따로 만듭니다.** [자료 페이지 검사](tests/pages.test.mjs)와 [배포 빌드 검사](tests/build.test.mjs)에서 모든 쪽의 제목, 설명과 공유 그림을 대조합니다. 같은 내용을 담은 옛 보관판은 API판과 대표 주소를 함께 쓰고, 공유 그림에는 보관판 제목을 넣습니다.

<!-- 코드: scripts/pages.mjs -->
```js
export function pageHead({ title, description, path, canonical = path, css = 'archive' }, url) {
  const full = tabTitle(title)
  return `<title>${full}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url(canonical)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${full}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url(canonical)}">
<meta property="og:image" content="${url(path + 'share.svg')}">
<meta property="og:image:alt" content="${full}">
<link rel="stylesheet" href="/${css}.css">`
}
```

**이름, 질문, 분야마다 따로 열리는 주소를 만듭니다.**

<!-- 코드: scripts/pages.mjs -->
```js
export function namePages(boards, playLink) {
  const people = new Map()
  // …
      path: `/e/${slug}/`,
      title: found.length ? headlineOf({ name: title, weeks: found[0].weeks }) : title + ' 등장 기록',
```

<!-- 코드: scripts/build.mjs -->
```js
for (const page of [...namePages(indexedBoards, playLink), ...questionPages(indexedBoards, playLink, slug => vanishNote(vanishing(boards, slug))), ...categoryPages(indexedBoards, playLink), ...(life.cases.length || coverage ? [lifePage(life,coverage)] : [])]) archive(page.path, page.title, page.description, page.body)
```

**새 측정 주가 끝났는지 확인하고, 있으면 다시 읽어 저장합니다.** 실패하면 마지막으로 검산한 자료를 그대로 씁니다.

<!-- 코드: scripts/refresh.mjs -->
```js
export const runsPath = '/runs?scope=national&weeks=26'
export function completedWeek({ runs }, week) {
  return runs.filter(r => r.status === 'completed' && r.language === 'ko' && r.scope === 'national' &&
    isWeek(r.week_start) && (!week || week === r.week_start)).map(r => r.week_start).sort().at(-1)
}
```

<!-- 코드: scripts/refresh.mjs -->
```js
    const date = completedWeek(await get(runsPath), week)
    if (!date) throw new SourceError('완료된 한국 전국 회차가 없습니다.')
    // …
    if (added.length) {
      await save(file, [...live, ...added], commit)
      saved.push(...added)
      reason = date + ' 기준 ' + added.length + '판을 추가했습니다.'
    // …
    state = saved.length ? 'retained' : 'unavailable'
    reason = error instanceof SourceError ? error.message : '자료를 확인하거나 저장할 수 없습니다.'
```

인증이 설정된 저장소에서는 월요일과 화요일 오전 9시(한국 시간)에 [주간 갱신](.github/workflows/weekly.yml)을 예약합니다. 새 판을 받으면 통계와 글꼴을 확인하고 전체 단위 검사와 배포용 빌드를 마친 뒤 소스와 사이트를 함께 갱신합니다. Pages가 배포한 커밋까지 대조합니다. [검사](tests/build.test.mjs)에서 12월 사례를 재현하는 한편 새로 받은 판이 사이트맵과 게임에 들어갔는지도 따로 확인합니다.

<!-- 코드: .github/workflows/weekly.yml -->
```yaml
on:
  schedule:
    - cron: '0 0 * * 1,2' # 월요일과 화요일 오전 9시(한국). 측정 주는 일요일에 시작한다
  workflow_dispatch:
```

**느리거나 실패하면 화면에 까닭과 ‘다시 불러오기’를 띄웁니다.**

<!-- 코드: src/notice.mjs -->
```js
export const notices={
  slow:'불러오는 데 시간이 걸립니다.',
  failed:'기록을 불러오지 못했습니다.',
  broken:'측정 기록이 비어 있거나 깨져 있습니다.',
  game:'게임을 불러오지 못했습니다.',
  stopped:'게임을 열다 멈췄습니다.',
}

// 4초가 지나도 게임이 뜨지 않거나, 파일을 받지 못하거나, 자료가 깨지면 까닭과 ‘다시 불러오기’를 띄운다.
export function watchLoading(notices,{find,loaded,later,listen}){
  const show=why=>{
    const hint=find('loading') // 게임이 뜨면 사라지는 칸이라 부를 때마다 찾는다
    if(!hint?.hidden)return
    find('app').inert=true
    hint.hidden=false
    hint.firstChild.textContent=notices[why]+' '
    globalThis.scrollTo?.(0,0)
  }
  later(()=>show('slow'),4000)
  listen('error',e=>{if(e.error)show(loaded()?'stopped':'broken')})
  return show
}
```

**휴대폰 화면의 디자인 코드**는 실제 화면과 함께 [화면을 정한 까닭과 코드](docs/design.md)에 있습니다.

## 휴대폰에서 잰 값

첫 화면, 이름을 찾은 첫 화면, 이름 1면, 전화, 책상, 두 장을 고른 책상, 인쇄 결과, 은퇴까지 여덟 화면을 Chrome에서 쟀습니다. `python tests/phone.py`가 같은 값을 다시 잽니다.

| 화면 크기 | 옆으로 넘침 | 누르는 것의 가장 작은 크기 | 가장 작은 글자 |
|---|---|---|---|
| 320×640 | 0px | 44×44px (책상의 돈 칸과 원고 자리만 높이 34px) | 12px (은퇴 도장, 책상의 빠진 이름), 나머지 13px |
| 360×740 | 0px | 44×44px | 12px (은퇴 도장), 나머지 13px |
| 390×844 | 0px | 44×44px | 13px |
| 1280×800 | 0px | 44×44px | 13px |

- **내리지 않고 시작합니다.** 390×844에서 안내 글은 위에서 307px, 첫 빈자리는 354px, 신문은 675px 안에 끝납니다. 이름을 찾으면 ‘다시 싣기’ 단추가 786px에 붙습니다. 320×640에서는 385px 안에서 문지르기를 시작합니다.
- **배포본에서 잰 속도입니다.** 2027-01-01에 측정한 배포본은 글꼴 파일 네 개까지 438KB였습니다. 느린 4G 흉내(1.6Mbps, 지연 150ms, 처리 속도 4분의 1)로 세 번 열어 보니 가운뎃값으로 첫 글은 0.9초, 전부는 3.0초에 떴습니다.
- **움직임을 줄일 수 있습니다.** 기기에서 ‘동작 줄이기’를 켜면 윤전기와 종이의 움직임 없이 바로 결과가 나옵니다.

글줄 속 출처 링크는 단추가 아니어서 크기를 재지 않았습니다. 실제 아이폰의 Safari에서는 확인하지 못했습니다.

## 안 될 때 화면에 나오는 말

| 상황 | 화면에 나오는 말 | 이어서 할 수 있는 일 |
|---|---|---|
| 없는 이름을 넣음 | 저장해 둔 질문 4개의 답에는 없는 이름이에요. 다른 표기로 넣거나 GenRank.com에서 찾아보세요. | GenRank.com으로 가는 링크 |
| 4초 넘게 걸림 | 불러오는 데 시간이 걸립니다. | 다시 불러오기 |
| 자료를 못 받음 | 기록을 불러오지 못했습니다. | 다시 불러오기 |
| 자료가 비었거나 깨짐 | 측정 기록이 비어 있거나 깨져 있습니다. | 다시 불러오기 |
| 새 주를 받다 실패 | 실패한 까닭을 화면 아래에 적습니다. | 마지막으로 검산한 자료로 계속 하기 |
| 측정이 오래됨 | 마지막 측정은 2026-12-27입니다. GenRank.com에 더 새로운 주가 있을 수 있어요. | 그대로 계속 하기 |
| 받은 도전장이 낡음 | 받은 도전장의 원고를 찾지 못했어요. | 이번 주 원고로 겨루기 |
| 복사가 막힘 | 복사가 막혀 있어요. 이 글을 직접 옮겨 주세요. | 글을 화면에 펼쳐 보여 줌 |
| 저장이 막힘 | 저장소를 사용할 수 없어 이 창을 닫으면 진행이 사라집니다. | 창을 닫기 전까지 계속 하기 |

일부러 고장 내 확인합니다([extra.py](tests/extra.py), [states.py](tests/states.py)).

## 다시 여는 까닭

- **새 신문:** 새 측정 주의 자료가 들어오면 첫 화면의 신문과 빈자리가 바뀝니다. 신문 아래에 다음 신문이 나올 날을 적어 둡니다.
- **지켜보던 이름:** 찾은 이름에 ‘돌아오는지 지켜보기’를 누르면 취재수첩에 남고, 다시 온 날 첫 화면이 “0곳에서 2곳으로, 돌아왔다”처럼 먼저 알려 줍니다.
- **같은 원고, 다른 인생:** 은퇴하면 “그날로 돌아가도 같은 기사를 쓰겠습니까?”라고 묻고, 같은 원고로 다시 살아 볼 수 있습니다.
- **도전장:** 내가 고른 두 장을 주소로 보내면 받은 사람이 같은 원고로 겨룹니다. 가입은 없습니다.

새 주는 `npm run weekly` 한 번으로 받아 검산하고 다시 빌드합니다.

## 따로 열리는 주소

이름 69개, 질문 4개, 분야 3개, 이름의 수명 한 쪽이 저마다 정적 HTML입니다. 쪽마다 제목, 설명, 공유 그림(1200×630)이 다르고 첫 화면에서 모두 이어집니다([build.mjs](scripts/build.mjs)).

| 주소 | 예 |
|---|---|
| `/e/{이름}/` | [‘공자’, 6곳에서 2곳으로 줄었다](https://jawol8702.github.io/reporter-life-game/e/%EA%B3%B5%EC%9E%90/) |
| `/q/{질문}/` | [우리 역사에서 가장 존경받는 위인은 누구야?](https://jawol8702.github.io/reporter-life-game/q/historical-best-general/) |
| `/c/{분야}/` | [역사적 인물](https://jawol8702.github.io/reporter-life-game/c/people-historical/) |

## 한계와 지어낸 것

- 게임에 쓴 아홉 판은 질문마다 측정한 기간이 1~3주로 다릅니다. 12월 13일, 20일, 27일의 [측정 방법 버전](docs/api.md)도 각각 7.1, 7.2, 7.3입니다. 서비스마다 한 주에 한 번씩 잰 결과를 다른 질문에 일반화할 수 없습니다.
- 이름이 사라진 까닭은 알 수 없습니다. 사라진 이름이 틀렸거나 덜 중요하다는 뜻도 아닙니다.
- 같은 사람이 다른 표기로 따로 기록된 경우도 있습니다.
- 돈, 신뢰, 광고, 등장인물은 지어낸 설정입니다. 실제 이름에 지어낸 비리나 거래를 붙이지 않습니다.

규칙과 연봉, 수업 활용은 [자세한 안내](docs/guide.md)에 있습니다.
