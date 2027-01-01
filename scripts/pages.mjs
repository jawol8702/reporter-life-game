// 따로 열리는 쪽을 만든다. 이름, 질문, 분야마다 주소가 하나씩 있고, 쪽마다 제목과 설명과 공유 그림이 다르다.
import { printedName, safeText as esc } from '../src/page.mjs'
import { headlineOf, traces } from '../src/vanish.mjs'

const source = 'https://www.genrank.com/ko-kr'
const day = week => `${+week.slice(5, 7)}월 ${+week.slice(8)}일`
const percent = ([gone, all]) => Math.round(gone / all * 100)
const num = n => n.toLocaleString('ko-KR')
const times = ([gone, all]) => all ? `${num(all)}번 중 ${num(gone)}번` : '표본 없음'
const origin = (kind, slug, text) => `<a href="${source}/${kind}/${slug}">${esc(text)}</a>`

export const tabTitle = title => esc(title === '기자의 인생' ? '기자의 인생 | 한빛일보' : title + ' | 기자의 인생')

// 검색 결과와 메신저에 보이는 제목, 설명, 대표 주소, 공유 그림. 쪽마다 다른 값을 받는다.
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
<meta property="og:image" content="${url(canonical + 'share.svg')}">
<meta property="og:image:alt" content="${full}">
<link rel="stylesheet" href="/${css}.css">`
}

// 이름마다 한 쪽: /e/찰스-다윈/
export function namePages(boards, playLink) {
  const people = new Map()
  for (const b of boards) for (const x of new Map(b.pages.flatMap(p => p.items).map(x => [x.slug, x])).values()) people.set(x.slug, { name: printedName(x), list: [...people.get(x.slug)?.list ?? [], b] })
  return [...people].map(([slug, { name, list }]) => {
    const found = traces(boards, name).filter(x => x.item === slug), plain = slug.replaceAll('-', ' '), title = name === plain ? name : `${name} (${plain})`
    const counts = found.map(x => `${x.question} ${x.weeks.map(w => `${day(w.week)} ${w.by}곳`).join(', ')}`).join(' / ')
    return {
      path: `/e/${slug}/`,
      title: found.length ? headlineOf({ name: title, weeks: found[0].weeks }) : title + ' 등장 기록',
      description: found.length ? `AI 서비스 여섯 곳 가운데 ‘${title}’ 이름을 말한 곳. ${counts}. 출처: GenRank.com` : `‘${title}’ 이름이 나온 ${list.length}개 판에서 이 이름을 담은 기록을 찾아보세요.`,
      body: found.map(x => `<section><h2>${esc(x.question)}</h2><table><thead><tr><th>측정 주</th><th>말한 곳</th></tr></thead><tbody>${x.weeks.map(w => `<tr><th scope="row">${w.week}</th><td>여섯 곳 중 ${w.by}곳</td></tr>`).join('')}</tbody></table></section>`).join('') +
        `<p><a href="/?name=${encodeURIComponent(name)}">이 이름을 1면으로 인쇄하고, 이 이름이 걸린 마감 하기</a></p><p>출처: ${origin('e', slug, 'GenRank.com 원본 항목')}</p>` +
        list.map(b => `<section><h2>${esc(b.question)}</h2><p>${b.week}에 말한 곳: ${b.pages.filter(p => p.items.some(i => i.slug === slug)).map(p => esc(p.service)).join(', ')}. 출처: ${origin('q', b.slug, 'GenRank.com 원본 질문')}</p>${playLink(b)}</section>`).join(''),
    }
  })
}

// 질문마다 한 쪽: /q/historical-best-general/
export function questionPages(boards, playLink, extra = () => '') {
  return Object.entries(Object.groupBy(boards, b => b.slug)).map(([slug, list]) => ({
    path: `/q/${slug}/`,
    title: list[0].question,
    description: `AI 서비스 여섯 곳에 ‘${list[0].question}’라고 ${list.length}번 물었을 때 나온 이름을 측정 주별로 견줍니다. 출처: GenRank.com`,
    body: `<p>출처: ${origin('q', slug, 'GenRank.com 원본 질문')} <a href="/c/${list[0].category}/">${esc(list[0].categoryName)} 전체 보기</a></p>${extra(slug)}` + list.toSorted((a, b) => a.week < b.week ? 1 : -1).map(b =>
      `<section><h2>${b.week} 측정</h2><p>${[...new Map(b.pages.flatMap(p => p.items).map(x => [x.slug, x])).values()].map(x => `<a href="/e/${x.slug}/">${esc(printedName(x))}</a>`).join(', ')}</p>${playLink(b)}</section>`).join(''),
  }))
}

// 분야마다 한 쪽: /c/people-historical/
export function categoryPages(boards, playLink) {
  return Object.entries(Object.groupBy(boards, b => b.category)).map(([category, list]) => ({
    path: `/c/${category}/`,
    title: list[0].categoryName + ' 기록',
    description: `AI 서비스 여섯 곳이 답한 ${list[0].categoryName} 분야의 질문과 측정 주를 모았습니다. 출처: GenRank.com`,
    body: `<p>출처: ${origin('c', category, 'GenRank.com 원본 분야')}</p>` + list.map(b => `<section><h2><a href="/q/${b.slug}/">${esc(b.question)}</a></h2><p>${b.week} 측정. 출처: ${origin('q', b.slug, 'GenRank.com 원본 질문')}</p>${playLink(b)}</section>`).join(''),
  }))
}

// 근거를 모두 펼친 쪽: /life/
export function lifePage(life) {
  const one = life.next[1], { comparison, spread } = life, count = list => [list.filter(x => x.gone).length, list.length]
  const row = (name, n) => {
    const counts = life.next[n]
    const cells = counts[1] ? `<td>${times(counts)}</td><td class="share" style="--share:${percent(counts)}%">${percent(counts)}%</td>` : '<td colspan="2">표본 없음</td>'
    return `<tr><th scope="row">${name}</th>${cells}</tr>`
  }
  const gone = Object.fromEntries(Object.entries(Object.groupBy(life.cases, x => x.by)).map(([by, list]) => [by, count(list)]))
  const asked = Object.values(Object.groupBy(life.cases, x => x.slug)).sort((a, b) => b.length - a.length)
  const known = life.cases.filter(x => x.back !== null)
  return {
    path: '/life/',
    title: one[1] ? `AI 한 곳만 말한 이름은 다음 주에 ${percent(one)}%가 사라졌다` : 'AI의 답에 나온 이름은 다음 주에도 남았을까',
    description: `AI 여섯 곳의 답 ${num(life.answers)}건에서 연속으로 두 주 이상 측정한 질문 ${num(comparison.questions)}개를 골랐습니다. 잇단 두 주 ${num(comparison.pairs)}쌍을 견줘 앞 주에 나온 이름 ${num(comparison.observations)}건이 다음 주에도 남았는지 확인했습니다.`,
    body: `<section><h2>몇 곳이 말한 이름이 다음 주에 사라졌나</h2><table><thead><tr><th>그 주에 말한 곳</th><th>다음 주에 모두에서 사라짐</th><th>비율</th></tr></thead><tbody>${row('한 곳', 1)}${row('두 곳', 2)}${row('세 곳', 3)}${row('네 곳 이상', 4)}</tbody></table></section>
    <section><h2>주마다 따로 세어도 그런가</h2><table><thead><tr><th>그 주</th><th>한 곳만 말한 이름</th><th>네 곳 이상이 말한 이름</th></tr></thead><tbody>${life.steps.map(x => `<tr><th scope="row">${day(x.week)}</th><td>${times(x.one)}</td><td>${times(x.many)}</td></tr>`).join('')}</tbody></table></section>
    ${known.length ? `<section><h2>사라진 이름은 돌아올까</h2><p>한 곳만 말하고 다음 주에 사라진 뒤 한 주 더 잰 ${num(known.length)}건 가운데 ${num(known.filter(x => x.back).length)}건은 다시 나왔다.</p></section>` : ''}
    <section><h2>어느 AI가 혼자 말한 이름인가</h2><table><thead><tr><th>AI</th><th>말한 이름</th><th>그 가운데 혼자 말함</th><th>다음 주에 사라짐</th></tr></thead><tbody>${Object.entries(life.alone).sort((a, b) => b[1][0] - a[1][0]).map(([by, [only, said]]) => `<tr><th scope="row">${esc(by)}</th><td>${num(said)}개</td><td>${num(only)}개</td><td>${gone[by] ? times(gone[by]) : '없음'}</td></tr>`).join('')}</tbody></table><p>마지막 주에 나온 이름은 다음 주를 아직 재지 않아 사라졌는지 세지 않았다.</p></section>
    <section><h2>한 곳만 말한 ${num(life.cases.length)}건의 기록</h2><p>원본 주소가 서로 다른 이름은 ${num(comparison.uniqueOne)}개다. 같은 이름도 질문이나 측정 주가 다르면 따로 셌다.</p>${asked.map((list, i) => `<details class="asked"${i || list.length > 30 ? '' : ' open'}><summary>“${esc(list[0].question)}” <b>${times(count(list))}</b></summary><table class="cases"><thead><tr><th>이름</th><th>혼자 말한 AI</th><th>그 주</th><th>다음 주</th></tr></thead><tbody>${list.map(x => `<tr class="case"><th scope="row"><a href="${source}/e/${x.item}">${esc(x.name)}</a></th><td>${esc(x.by)}</td><td>${day(x.week)}</td><td>${x.gone ? `<b>사라졌다</b>${x.back ? ', 그다음 주에 돌아왔다' : ''}` : '남았다'}</td></tr>`).join('')}</tbody></table></details>`).join('')}</section>
    <section><h2>어떻게 셌나</h2><p>${life.first}부터 ${life.last}까지 질문 ${num(life.questions)}개에서 나온 이름은 GenRank.com 원본 주소로 세면 ${num(spread.unique)}개다. 질문과 측정 주별로 한 번씩 세면 누적 ${num(spread.names)}건이다.</p><p>서비스마다 한 주에 한 번 물은 답이라 사라진 까닭은 알 수 없고, 다른 질문에도 그렇다고 말할 수 없다.</p><p>출처: <a href="${source}">GenRank.com</a></p></section>`,
  }
}
