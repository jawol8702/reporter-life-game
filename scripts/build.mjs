import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Script } from 'node:vm'
import { careerRun } from '../src/ledger.mjs'
import { needsOverlap } from '../src/discovery.mjs'
import { page, printedName, safeText as esc } from '../src/page.mjs'
import { frontPage, headlineOf, inWords, sameFace, traces, vanishStory, vanishing } from '../src/vanish.mjs'
import { leafOf, lifeOf } from '../src/life.mjs'
import { notices, watchLoading } from '../src/notice.mjs'
import { categoryPages, coverageOf, lifePage, namePages, pageHead, questionPages, tabTitle } from './pages.mjs'
import { solve, explain, spotlight, sameSources, currentIndices } from '../src/round.mjs'

const site = URL.parse(process.env.SITE_ORIGIN || 'http://localhost:8080')
if (!site || !/^https?:$/.test(site.protocol) || site.username || site.password || site.search || site.hash ||
    !/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]*$/.test(site.pathname)) throw Error('SITE_ORIGIN의 경로를 확인하세요.')
if (process.argv.includes('--release')) {
  const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/
  if (site.protocol !== 'https:' || !domain.test(site.hostname) ||
      /\.(localhost|local|internal|test|invalid|example|home\.arpa)$/.test(site.hostname)) {
    throw Error('배포하려면 SITE_ORIGIN에 공개 HTTPS 도메인을 지정하세요.')
  }
}
const base = site.pathname.replace(/\/$/,'')
const url = path => new URL(base+path, site).href
const rooted = html => html.replace(/(href|src)="\//g, '$1="'+base+'/')
const src = file => readFileSync(join(import.meta.dirname, '../src', file), 'utf8')
const load = (file, fallback) => existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback
function write(file, content) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}

function slug(value) {
  if (typeof value !== 'string' || !/^[\p{L}\p{N}_-]+$/u.test(value)) throw Error('잘못된 slug')
  return value
}
function publish({ slug: key, week, revision, method, category, categoryName, title, question, aliases, pages, serviceCount }) {
  if (pages.map(p => p.letter).join('') !== 'ABCDEF' || pages.some(p => !p.items.length)) throw Error('기록 여섯 장을 확인하세요.')
  return {
    slug: slug(key), week: slug(week), revision: slug(revision), method, category: slug(category),
    categoryName, title: title || question, question, aliases,
    ...(serviceCount===8?{serviceCount}:{}),
    pages: pages.map(({ letter, service, modelId, items }) => ({
      letter, service, modelId, items: items.map(({ id, name, slug: key }) => ({ id, name, slug: slug(key) }))
    }))
  }
}

const archiveBoards = load('data/boards.json', [])
const editorial = load('data/editorial.json', {})
// Carry over a reviewed hypothesis only when the question and every service's set match.
function reviewedBoard(raw) {
  const {aliases: ignored, ...board} = publish(raw)
  const reviewed = archiveBoards.find(b => sameSources(board, b))
  if (reviewed) {
    board.title = reviewed.title
    const names = new Map(reviewed.pages.flatMap(p => p.items.map(x => [x.slug, x.name])))
    for (const p of board.pages) for (const x of p.items) x.name = names.get(x.slug)
  }
  const note = editorial[board.week]
  if (!note || note.slug !== board.slug) return board
  const original = archiveBoards.find(b=>b.week===board.week && b.slug===note.slug && b.revision===note.revision)
  if (!sameSources(board, original)) return board
  const ids = new Map(board.pages.flatMap(p=>p.items.map(x=>[x.slug,x.id])))
  if (ids.size!==solve(board).total) return board
  const pairs = Object.entries(note.aliases).map(pair=>pair.map(s=>ids.get(s)))
  if (pairs.length===2 && pairs.flat().every(Boolean)) board.aliases=Object.fromEntries(pairs)
  return board
}
const apiBoards = load(existsSync('data/live.json') ? 'data/live.json' : 'data/snapshot.json', []).map(reviewedBoard)
const boards = [...archiveBoards.map(publish), ...apiBoards]
const coverage = coverageOf(apiBoards)
// 이름의 수명은 더 받아 둔 지난 주(npm run history)까지 함께 센다. 게임에는 센 수만 넣는다.
const life = lifeOf([...load('data/history.json', []), ...apiBoards.map(leafOf)])
// Keep every previous URL stable. Prefer the most instructive case in the latest API week.
const candidates=currentIndices(boards).map(i=>({i,week:boards[i].week,live:i>=archiveBoards.length,lesson:spotlight(boards[i])}))
const latestChoice=candidates.sort((a,b)=>b.live-a.live || b.week.localeCompare(a.week) ||
  Number(!!boards[b.i].aliases)-Number(!!boards[a.i].aliases) ||
  (b.lesson?.twoCost??0)-(a.lesson?.twoCost??0) || (b.lesson?.oneCost??0)-(a.lesson?.oneCost??0) || b.i-a.i)[0]?.i??0
const start=candidates.find(x=>x.live && x.lesson && boards[x.i].slug===boards[latestChoice].slug && needsOverlap(boards[x.i]))?.i??latestChoice
const { message, checkedAt, state, failedCount } = load(existsSync('data/status.json') ? 'data/status.json' : 'data/verified.json', {})
const feedWarning = state==='retained'||state==='unavailable'||!!failedCount||/실패|오류|지연|보관판 유지/.test(message)
const checked = new Date(checkedAt)
let status = typeof message === 'string' ? message : ''
if (status && typeof checkedAt === 'string' && Number.isFinite(checked.getTime())) {
  status += ' · 검산 시각 ' + checked.toLocaleString('sv-SE', { timeZone:'Asia/Seoul', dateStyle:'short', timeStyle:'short' }) + ' KST'
}
const source = 'https://www.genrank.com/ko-kr'
const key = b => `${b.week}/${b.slug}/${b.revision}/`
const edition = b => {
  if (!b.revision.startsWith('api-')) return '보관판'
  const versions = boards.filter(x=>x.week===b.week && x.slug===b.slug && x.revision.startsWith('api-'))
  return 'API ' + b.method + (versions.length>1 ? ' · ' + (versions.indexOf(b)+1) + '판' : '')
}
const label = b => `${b.title} · ${b.week} · ${edition(b)}`
const sourceLine = b => `<p>측정 주 ${b.week} · ${esc(edition(b))}${b.serviceCount===8?' · 8곳 중 6곳 고정 비교':''}<br>출처: <a href="${source}/q/${b.slug}">GenRank.com</a></p>`
const playLink = b => `<a href="/play/${key(b)}">${esc(label(b))} 풀기</a>`
const itemsOf = b => new Map(b.pages.flatMap(p => p.items.map(item => [item.slug, item])))
const itemLinks = b => [...itemsOf(b)].map(([slug, item]) => `<a href="/e/${slug}/">${esc(printedName(item))}</a>`).join(' · ')

const css = ['fonts','game','tutorial','press','career','forecast','print'].map(name=>src(name+'.css')).join('\n')
// shortcut: local named imports only, replace with a bundler if module syntax expands.
const artFile = join(import.meta.dirname, '../src/woodcut.webp')
const art = existsSync(artFile) ? readFileSync(artFile) : null
const assets = [['woodcut.webp', 'image/webp', art], ...['title', 'type', 'text', 'text-bold'].map(name => [`fonts/${name}.woff2`, 'font/woff2', readFileSync(join(import.meta.dirname, `../src/fonts/${name}.woff2`))])].filter(([, , file]) => file)
// 한 파일짜리 게임에는 그림과 글꼴을 그대로 넣어 인터넷 없이도 같은 모양으로 보이게 한다
const offlineCSS = assets.reduce((text, [name, type, file]) => text.replace(`url(${name})`, `url(data:${type};base64,${file.toString('base64')})`), css)
for (const [name, , file] of assets) write('dist/' + name, file)
const js = ['round', 'play', 'discovery', 'newsroom', 'page', 'tutorial', 'press', 'ui', 'ledger', 'pay', 'desk-art', 'street', 'music', 'foley', 'motion', 'rub', 'vanish', 'forecast', 'paper', 'career'].map(name => src(name + '.mjs')
  .replace(/^import\s*\{[^}]*\}\s*from\s*['"]\.\/[^'"]+['"];?/gm, '')
  .replace(/^export\s+(?=function|const|let|class|async)/gm, '')).join('\n;\n')
new Script(js)
const json = x => JSON.stringify(x).replaceAll('<', '\\u003c')
const comparison = life.steps.length ? {from:life.steps[0].week,to:life.steps.at(-1).to,sources:life.sources} : null
const data = `globalThis.BOARDS=${json(boards)};\nglobalThis.FEED_STATUS=${json(status)};\nglobalThis.FEED_WARNING=${feedWarning};\nglobalThis.SITE_BASE=${json(base)};\nglobalThis.LIFE=${json({ next: life.next, answers: life.answers, comparison, coverage:coverage?.summary })};\n`
const game = (i, offline = false) => {
  const index = `globalThis.START_INDEX=${i};`
  const script = offline ? `<script>${data}${index}\n${js.replace(/<\/script/gi, '<\\/script')}</script>`
    : `<script>const retryGame=(${watchLoading})(${json(notices)},{find:id=>document.getElementById(id),loaded:()=>globalThis.BOARDS?.length,later:setTimeout,listen:addEventListener})</script><script src="/boards.js" onerror="retryGame('failed')"></script><script>${index}</script><script src="/game.js" onerror="retryGame('game')"></script>`
  // 첫 화면은 표지다. 자바스크립트가 돌기 전에도 이름 칸과 사실, 이름별 주소를 글로 읽을 수 있다.
  const cover = !offline && series.length && i === start
  const markup = cover ? '' : page(boards, i, undefined, false, '', '', false, status, !offline)
  const prologue=series.length&&i===start?`<section id="opening-note">${front(offline)}</section>`:''
  return `${offline?'':'<div id="loading" role="status" hidden>로딩 중 <a href="" onclick="location.reload();return false">다시 불러오기</a></div>'}${prologue}<div id="app"${cover ? ' class="later"' : ''}>${markup}</div><noscript>두 장을 선택하려면 자바스크립트를 켜 주세요.</noscript>${script}`
}

// 여러 주를 잰 질문에서 사라지고 돌아온 이름. 자바스크립트 없이도 읽히게 글로 적는다.
const nameLinks = list => list.map(x => `<a href="${source}/e/${x.slug}">${esc(x.name)}</a>`).join(', ')
const day = week => `${+week.slice(5, 7)}월 ${+week.slice(8)}일`
function front(offline) {
  const one = life.next[1], many = life.next[4]
  if (offline) return `<h1>기자의 인생</h1><p>${esc(intro)}</p>${sourceLine(series[0])}`
  const names = [...entities()].sort((a, b) => a[1].localeCompare(b[1], 'ko'))
  const once = f => [...new Map(apiBoards.map(f))]
  return `<h1>기자의 인생</h1><p>AI 여섯 곳의 실제 답으로 신문을 만드는 게임. 스물네 살 수습기자가 되어 원고 여섯 장 가운데 두 장만 싣습니다. 오늘 지운 이름은 훗날 돌아옵니다.</p>
    ${status?`<p role="status">${esc(status)}</p>`:''}
    ${coverage?`<p><a href="/life/#coverage">같은 두 장으로 ${coverage.summary.fixed}건, 판마다 고르면 ${coverage.summary.best}건. 전체 조합 확인</a></p>`:''}
    ${tornNote(frontPage(boards))}
    <form action="./"><label for="first-name">이름을 주면 1면으로 찍어 드려요. 내일 발표에 쓸 이름이라면, 오늘 밤 먼저 취재하세요.</label> <input id="first-name" name="name" maxlength="40" placeholder="예: 정주영"> <button>인쇄</button></form>
    ${specials()}
    ${one[1] ? `<h2>한 곳만 말한 이름은 다음 주에 ${Math.round(one[0] / one[1] * 100)}%가 사라졌다</h2>
    <p>${life.steps[0].week}부터 ${life.steps.at(-1).to}까지 AI 여섯 곳의 답을 비교했습니다. 한 곳만 말한 이름은 ${one[1]}번 중 ${one[0]}번${many[1] ? `, 네 곳 이상이 말한 이름은 ${many[1]}번 중 ${many[0]}번` : ''} 다음 주에 어느 곳의 답에도 없었습니다. <a href="/life/#comparison">GenRank.com 질문 원문과 ${one[1]}건의 기록 보기</a></p>` : ''}
    ${vanishNote(vanishStory(boards))}
    <h2>질문별 기록</h2><p>${once(b => [b.slug, b.question]).map(([k, q]) => `<a href="/q/${k}/">${esc(q)}</a>`).join(' · ')}</p>
    <h2>분야별 기록</h2><p>${once(b => [b.category, b.categoryName]).map(([k, q]) => `<a href="/c/${k}/">${esc(q)}</a>`).join(' · ')}</p>
    <h2>이름별 기록</h2><p>${names.map(([k, n]) => `<a href="/e/${k}/">${esc(n)}</a>`).join(' · ')}</p>
    <p>${esc(intro)}</p>`
}
// 첫 화면의 신문을 글로 적는다. 빈자리에 있던 이름과 그 이름을 말한 곳도 함께 읽힌다.
function tornNote(paper) {
  if (!paper) return ''
  const link = x => `<a href="/e/${x.slug}/">${esc(x.name)}</a>`
  return `<section class="torn"><h2>${inWords(paper.gone)} 이름이 사라졌다</h2>
    <p>${day(paper.to)}, AI 서비스 여섯 곳에 “${esc(paper.question)}”라고 물었을 때 나온 이름: ${paper.names.filter(x => !x.was).map(link).join(', ')}.</p>
    <p>${day(paper.from)}에는 나왔지만 ${day(paper.to)}에는 여섯 곳 모두에서 나오지 않은 이름: ${paper.names.filter(x => x.was).map(x => `${link(x)}(${x.was.map(esc).join(', ')})`).join(', ')}. 왜 사라졌는지는 알 수 없습니다. 출처: <a href="${source}/q/${paper.slug}">GenRank.com</a></p></section>`
}
// 이름 특보: 눈에 띄게 달라진 이름부터 여섯 건
function specials() {
  const all = [...entities()].flatMap(([slug, name]) => traces(boards, name).filter(x => x.item === slug && x.weeks.length > 1))
  // 한 사람이 ‘김구’와 ‘김구 독립운동가’처럼 갈려 적힌 이름은 늘고 줄었다고 쓰지 않는다
    .filter((x, i, list) => !list.some(y => y !== x && y.name !== x.name && sameFace(x.name, y.name)))
  const swing = x => Math.max(...x.weeks.map(w => w.by)) - Math.min(...x.weeks.map(w => w.by))
  return `<h2>이름 특보</h2><ul>${all.sort((a, b) => swing(b) - swing(a) || a.name.localeCompare(b.name, 'ko')).slice(0, 6).map(x => `<li><a href="/e/${x.item}/">${esc(headlineOf(x))}</a> ${x.weeks.map(w => `${day(w.week)} ${w.by}곳`).join(', ')}</li>`).join('')}</ul>`
}
function entities() { return new Map(apiBoards.flatMap(b => [...itemsOf(b)].map(([slug, item]) => [slug, printedName(item)]))) }
function vanishNote(v) {
  if (!v?.gone.length) return ''
  const later = v.weeks.slice(2)
  return `<section><h2>일주일 뒤, ${v.names.length}명 가운데 ${v.gone.length}명이 사라졌다</h2>
    <p>${v.weeks[0]}에 AI 서비스 여섯 곳에 “${esc(v.question)}”라고 물었을 때 나온 이름은 ${v.names.length}개입니다. ${v.weeks[1]}에 같은 질문을 하자 여섯 곳 모두의 답에서 빠진 이름이 있었습니다: ${nameLinks(v.gone)}.${v.gone.every(x => x.by[0] === 1) ? ' 모두 첫 주에 여섯 곳 가운데 한 곳에서만 나온 이름입니다.' : ''}</p>
    ${later.length ? `<p>${v.back.length ? `그 가운데 ${later.at(-1)}까지 다시 나온 이름은 이렇습니다: ${nameLinks(v.back)}.` : `${later.at(-1)}까지 다시 나온 이름은 없습니다.`} ${v.weeks.length}주 내내 나온 이름은 ${v.stayed.length}개입니다.</p>` : ''}
    <p>서비스마다 한 주에 한 번 측정한 답이며, GenRank.com 원본 주소가 같으면 같은 이름으로 셌습니다. 사라진 까닭은 이 자료로 알 수 없습니다. 출처: <a href="${source}/q/${v.slug}">GenRank.com</a></p></section>`
}

function preview(title, path) {
  const line = ({life:'한 곳만 말한 이름을 하나하나 센 기록',play:'원고 네 장을 빼고 두 장에 이름을 가장 많이 남겨 보세요.',review:'한 장을 바꿨을 때 사라지는 이름들',q:'같은 질문, 다른 주의 대답',e:'이 이름을 남긴 기록들',c:'이번 수업에 쓸 질문 고르기'})[path.split('/')[1]] ?? '빈자리를 문지르면 지난주 이름이 떠오른다'
  const units = [...title].reduce((sum, ch) => sum + (ch.charCodeAt(0) < 128 ? .62 : 1), 0)
  const size = Math.min(78, Math.floor(1040 / units))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#dedbce"/>
<path stroke="#201f1b" d="M72 60H1128 M72 263H1128 M72 269H1128 M72 565H1128"/>
<g fill="#1c1d1b" font-family="'Black Han Sans','Malgun Gothic',sans-serif">
<text x="72" y="198" font-size="104">한빛일보</text>
<path fill="#9e2633" d="M370 223 Q463 210 585 217 Q476 218 374 231 Z"/>
<text x="72" y="413" font-size="${size}">${esc(title)}</text>
<text x="72" y="508" font-size="34" fill="#9e2633" font-family="'Song Myung',Batang,serif">${line}</text>
</g></svg>`
}

const routes = new Set()
const canonicalPaths = new Map()
function document(title, description, body, path, cssName = 'archive') {
  const head = path ? pageHead({ title, description, path, canonical: canonicalPaths.get(path), css: cssName }, url)
    : `<title>${tabTitle(title)}</title><meta name="description" content="${esc(description)}"><style>${offlineCSS}</style>`
  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${head}</head><body>${body}</body></html>`
  if (!path) return write('기자의 인생.html', html)
  if (routes.has(path)) throw Error('중복된 판 주소 ' + path)
  routes.add(path)
  write('dist' + path + 'share.svg', preview(title, path))
  write('dist' + path + 'index.html', rooted(html))
}

function archive(path, title, description, body, heading = title, lead = description) {
  document(title, description, `<main><a class="brand" href="/">기자의 인생</a>
  <h1>${esc(heading)}</h1><p>${esc(lead)}</p>${body}</main>`, path)
}
function review(b) {
  const { total, best, pairs, minPages, scores } = solve(b)
  const combined = b.aliases && solve(b, new Map(Object.entries(b.aliases)))
  const names = new Map(b.pages.flatMap(p => p.items.map(i => [i.id, printedName(i)])))
  const why = pairs.map(pair => {
    const { missing, sources } = explain(b, pair)
    const omitted = missing.map(id => `${esc(names.get(id))} (${sources[id].join(', ')})`).join(', ')
    return `<li><b>${pair}</b> · ${omitted ? '빠진 항목과 해당 기록 — ' + omitted : '모든 항목을 남겼어요.'}</li>`
  }).join('')
  const rows = Object.keys(scores).sort().map(pair => `<tr><th scope="row">${pair}</th>
    <td>${scores[pair]}</td>${combined ? `<td>${combined.scores[pair]}</td>` : ''}</tr>`).join('')
  const links = [...itemsOf(b)].map(([slug, item]) => `<a href="${source}/e/${slug}">${esc(printedName(item))}</a>`)
  archive('/review/' + key(b), '해설 · ' + label(b), `${b.question} 원본 기준으로 ${total}개 중 최대 ${best}개를 남길 수 있습니다. ${b.week} 측정 · ${edition(b)}`,
    `${sourceLine(b)}${playLink(b)}
    <section><h2>가장 많이 남기는 조합</h2><ul>${why}</ul>
    <p>모든 항목을 남기려면 최소 ${minPages}장이 필요합니다. 같은 식별자는 한 번만 세며, 개수는 답변의 정확도나 중요도를 뜻하지 않습니다.</p></section>
    ${combined ? `<section><h2>같은 사람으로 보고 두 표기를 묶는다면?</h2><p>직함이 붙은 이름과 짧은 이름을 각각 한 사람으로 보는 실험입니다. 실제로 같은 사람인지는 원문을 읽고 판단해 보세요.</p><ul>${Object.entries(b.aliases).map(([id, to]) => `<li>${esc(names.get(to))} + ${esc(names.get(id))}</li>`).join('')}</ul>
    <p>각 쌍을 하나로 세면 ${combined.pairs.join(', ')} 조합이 ${combined.total}개 중 ${combined.best}개를 남깁니다. 어떤 근거가 있어야 두 표기를 합칠 수 있을까요?</p></section>` : ''}
    <section><h2>두 장으로 남긴 항목 수</h2><table><thead><tr><th>조합</th><th>원본 (개)</th>${combined ? '<th>묶음 가정 (개)</th>' : ''}</tr></thead><tbody>${rows}</tbody></table></section>
    <section><h2>여섯 기록의 출처</h2>${b.pages.map(p => `<p><b>${p.letter} · ${esc(p.service)}</b><br>${p.items.map(i => esc(printedName(i))).join(', ')}</p>`).join('')}
    <h2>원본 항목 확인</h2>${links.join(' · ')}</section>`,
    '해설 · ' + b.title, `${b.question} 여섯 기록의 ${total}개 항목 중 두 장으로 최대 ${best}개를 남길 수 있습니다.`)
}

write('dist/boards.js', data)
write('dist/game.js', 'if (globalThis.BOARDS) {\n'+js+'\n}')
write('dist/game.css', css)
write('dist/archive.css', src('fonts.css') + src('archive.css'))
const series=careerRun(boards)
const headline = series.length?'기자의 인생':'두 장에 서로 다른 이름을 가장 많이 남기세요'
const intro = series.length?'한빛일보의 수습기자가 되어 18번의 마감을 경험합니다. GenRank.com의 AI 원고를 골라 취재하고, 광고와 평판 사이에서 선택한 내 기사를 은퇴하는 날 다시 펼쳐 보세요. AI 여섯 곳의 답에서 일주일 만에 사라진 이름도 실제 측정값으로 보여 줍니다.':'오늘은 신문 편집자입니다. 같은 질문에 AI 여섯 곳이 보낸 원고에서 네 장을 빼고 두 장에 서로 다른 이름을 가장 많이 남겨 보세요.'
const empty = `<main><h1>이용할 수 있는 판이 없습니다</h1><p>${esc(status || '잠시 뒤 다시 시도하세요.')}</p><a href="">다시 시도</a></main>`
document(headline, intro, boards.length ? game(start) : empty, '/', boards.length ? 'game' : 'archive')
document(headline, intro, boards.length ? game(start, true) : empty)

const indexedBoards = []
for (const [i, b] of boards.entries()) {
  const match = i < archiveBoards.length && apiBoards.findLast(api => api.question === b.question && sameSources(api, b))
  if (match) {
    for (const prefix of ['/play/', '/review/']) canonicalPaths.set(prefix + key(b), prefix + key(match))
  }
  document(label(b), `${b.question} ${b.week} 측정 · ${edition(b)} 판에서 두 장을 골라 이름을 남겨 보세요.`, game(i), '/play/' + key(b), 'game')
  review(b)
  if (match) continue
  indexedBoards.push(b)
}
// 따로 열리는 쪽: 이름, 질문, 분야, 이름의 수명 (만드는 코드는 pages.mjs)
for (const page of [...namePages(indexedBoards, playLink), ...questionPages(indexedBoards, playLink, slug => vanishNote(vanishing(boards, slug))), ...categoryPages(indexedBoards, playLink), ...(life.cases.length || coverage ? [lifePage(life,coverage)] : [])]) archive(page.path, page.title, page.description, page.body)
write('dist/404.html', rooted(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>판을 찾지 못했습니다 | 마지막 두 장</title><link rel="stylesheet" href="/archive.css"></head><body><main><h1>판을 찾지 못했습니다</h1><p>주소를 확인하거나 다른 판을 선택하세요.</p><a href="/">첫 화면으로</a></main></body></html>`))
const sitemap = [...routes].filter(path => !canonicalPaths.has(path))
write('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map(path => `<url><loc>${url(path)}</loc></url>`).join('\n')}\n</urlset>`)
write('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${url('/sitemap.xml')}\n`)
console.log(`${indexedBoards.length}판 · ${routes.size}페이지 · 사이트맵 ${sitemap.length}개 · ${site.origin}${base} · 기자의 인생.html`)
