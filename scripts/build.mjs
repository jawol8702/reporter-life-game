import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Script } from 'node:vm'
import { careerRun } from '../src/ledger.mjs'
import { needsOverlap } from '../src/discovery.mjs'
import { page, printedName, safeText as esc } from '../src/page.mjs'
import { headlineOf, lastingOdds, traces, vanishStory, vanishing } from '../src/vanish.mjs'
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
// Keep every previous URL stable. Prefer the most instructive case in the latest API week.
const candidates=currentIndices(boards).map(i=>({i,week:boards[i].week,live:i>=archiveBoards.length,lesson:spotlight(boards[i])}))
const latestChoice=candidates.sort((a,b)=>b.live-a.live || b.week.localeCompare(a.week) ||
  Number(!!boards[b.i].aliases)-Number(!!boards[a.i].aliases) ||
  (b.lesson?.twoCost??0)-(a.lesson?.twoCost??0) || (b.lesson?.oneCost??0)-(a.lesson?.oneCost??0) || b.i-a.i)[0]?.i??0
const start=candidates.find(x=>x.live && x.lesson && boards[x.i].slug===boards[latestChoice].slug && needsOverlap(boards[x.i]))?.i??latestChoice
const { message, checkedAt } = load(existsSync('data/status.json') ? 'data/status.json' : 'data/verified.json', {})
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

const css = src('game.css') + '\n' + src('tutorial.css') + '\n' + src('press.css') + '\n' + src('career.css') + '\n' + src('print.css')
// shortcut: local named imports only, replace with a bundler if module syntax expands.
const artFile = join(import.meta.dirname, '../src/woodcut.webp')
const art = existsSync(artFile) ? readFileSync(artFile) : null
const offlineCSS = art ? css.replace('url(woodcut.webp)', 'url(data:image/webp;base64,'+art.toString('base64')+')') : css
if (art) write('dist/woodcut.webp',art)
const js = ['round', 'play', 'discovery', 'newsroom', 'page', 'tutorial', 'press', 'ui', 'ledger', 'pay', 'desk-art', 'street', 'music', 'foley', 'motion', 'vanish', 'paper', 'career'].map(name => src(name + '.mjs')
  .replace(/^import\s*\{[^}]*\}\s*from\s*['"]\.\/[^'"]+['"];?/gm, '')
  .replace(/^export\s+(?=function|const|let|class|async)/gm, '')).join('\n;\n')
new Script(js)
const json = x => JSON.stringify(x).replaceAll('<', '\\u003c')
const data = `globalThis.BOARDS=${json(boards)};\nglobalThis.FEED_STATUS=${json(status)};\nglobalThis.SITE_BASE=${json(base)};\n`
const game = (i, offline = false) => {
  const index = `globalThis.START_INDEX=${i};`
  const script = offline ? `<script>${data}${index}\n${js.replace(/<\/script/gi, '<\\/script')}</script>`
    : `<script>
    function retryGame(message){
      const hint=document.getElementById('loading')
      if(hint){
        document.getElementById('app').inert=true
        hint.hidden=false
        hint.firstChild.textContent=message
        scrollTo(0,0)
      }
    }
    // 자료가 비었거나 깨져 게임이 뜨지 못하면 느리다고 하지 않고 그대로 알린다.
    addEventListener('error',e=>{
      if(e.error&&document.getElementById('loading')?.hidden)retryGame(globalThis.BOARDS?.length?'게임을 열다 멈췄습니다. ':'측정 기록이 비어 있거나 깨져 있습니다. ')
    })
    setTimeout(()=>{
      if(document.getElementById('loading')?.hidden)retryGame('불러오는 데 시간이 걸립니다. ')
    },4000)
    </script><script src="/boards.js" onerror="retryGame('기록을 불러오지 못했습니다. ')"></script><script>${index}</script><script src="/game.js" onerror="retryGame('게임을 불러오지 못했습니다. ')"></script>`
  // 첫 화면은 표지다. 자바스크립트가 돌기 전에도 이름 칸과 사실, 이름별 주소를 글로 읽을 수 있다.
  const cover = !offline && series.length && i === start
  const markup = cover ? '' : page(boards, i, undefined, false, '', '', false, status, !offline)
  const prologue=series.length&&i===start?`<section id="opening-note">${front(offline)}</section>`:''
  return `${prologue}${offline?'':'<div id="loading" role="status" hidden>로딩 중 <a href="" onclick="location.reload();return false">다시 불러오기</a></div>'}<div id="app">${markup}</div><noscript>두 장을 선택하려면 자바스크립트를 켜 주세요.</noscript>${script}`
}

// 여러 주를 잰 질문에서 사라지고 돌아온 이름. 자바스크립트 없이도 읽히게 글로 적는다.
const nameLinks = list => list.map(x => `<a href="${source}/e/${x.slug}">${esc(x.name)}</a>`).join(', ')
const day = week => `${+week.slice(5, 7)}월 ${+week.slice(8)}일`
const percent = ([gone, all]) => all ? Math.round(gone / all * 100) : 0
function front(offline) {
  const { one, many } = lastingOdds(boards)
  if (offline) return `<h1>기자의 인생</h1><p>${esc(intro)}</p>${sourceLine(series[0])}`
  const names = [...entities()].sort((a, b) => a[1].localeCompare(b[1], 'ko'))
  const once = f => [...new Map(apiBoards.map(f))]
  return `<h1>기자의 인생</h1><p>AI 여섯 곳의 실제 답으로 신문을 만드는 게임. 스물네 살 수습기자가 되어 원고 여섯 장 가운데 두 장만 싣습니다. 오늘 지운 이름은 훗날 돌아옵니다.</p>
    <form action="./"><label for="first-name">이름을 주면 1면으로 찍어 드려요. 내일 발표에 쓸 이름이라면, 오늘 밤 먼저 취재하세요.</label> <input id="first-name" name="name" maxlength="40" placeholder="예: 정주영"> <button>인쇄</button></form>
    ${specials()}
    <h2>한 곳만 말한 이름은 다음 주에 ${percent(one)}%가 사라졌다</h2>
    <p>AI 서비스 여섯 곳 가운데 한 곳만 말한 이름은 ${one[1]}번 중 ${one[0]}번, 네 곳 이상이 말한 이름은 ${many[1]}번 중 ${many[0]}번 다음 주에 어느 곳의 답에도 없었습니다. 출처: <a href="${source}">GenRank.com</a></p>
    ${vanishNote(vanishStory(boards))}
    <h2>질문별 기록</h2><p>${once(b => [b.slug, b.question]).map(([k, q]) => `<a href="/q/${k}/">${esc(q)}</a>`).join(' · ')}</p>
    <h2>분야별 기록</h2><p>${once(b => [b.category, b.categoryName]).map(([k, q]) => `<a href="/c/${k}/">${esc(q)}</a>`).join(' · ')}</p>
    <h2>이름별 기록</h2><p>${names.map(([k, n]) => `<a href="/e/${k}/">${esc(n)}</a>`).join(' · ')}</p>
    <p>${esc(intro)}</p>`
}
// 이름 특보: 눈에 띄게 달라진 이름부터 여섯 건
function specials() {
  const all = [...entities()].flatMap(([slug, name]) => traces(boards, name).filter(x => x.item === slug && x.weeks.length > 1))
  // 한 사람이 ‘김구’와 ‘김구 독립운동가’처럼 갈려 적힌 이름은 늘고 줄었다고 쓰지 않는다
    .filter((x, i, list) => !list.some(y => y !== x && (y.name.startsWith(x.name + ' ') || x.name.startsWith(y.name + ' '))))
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
  const line = ({play:'원고 네 장을 빼고 두 장에 이름을 가장 많이 남겨 보세요.',review:'한 장을 바꿨을 때 사라지는 이름들',q:'같은 질문, 다른 주의 대답',e:'이 이름을 남긴 기록들',c:'이번 수업에 쓸 질문 고르기'})[path.split('/')[1]] ?? '24세 수습기자부터 65세 은퇴까지 · 18번의 마감'
  const units = [...title].reduce((sum, ch) => sum + (ch.charCodeAt(0) < 128 ? .62 : 1), 0)
  const size = Math.min(78, Math.floor(1040 / units))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#f7f4e9"/>
<path stroke="#201f1b" d="M72 60H1128 M72 263H1128 M72 269H1128 M72 565H1128"/>
<g fill="#211e19" font-family="'Noto Serif KR',Batang,serif">
<text x="72" y="198" font-size="102" font-weight="900" letter-spacing="-7">한빛일보</text>
<path fill="#9d2f1d" d="M370 223 Q463 210 585 217 Q476 218 374 231 Z"/>
<text x="72" y="413" font-size="${size}" font-weight="bold">${esc(title)}</text>
<text x="72" y="508" font-size="32" fill="#9d2f1d">${line}</text>
</g></svg>`
}

const routes = new Set()
const canonicalPaths = new Map()
function document(title, description, body, path, cssName = 'archive') {
  const canonical = canonicalPaths.get(path) ?? path
  const full = esc(title==='기자의 인생'?title+' | 한빛일보':title + ' | 기자의 인생')
  const style = path ? `<link rel="stylesheet" href="/${cssName}.css">` : `<style>${offlineCSS}</style>`
  const meta = path ? `<link rel="canonical" href="${url(canonical)}">
<meta property="og:type" content="website"><meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${full}"><meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url(canonical)}"><meta property="og:image" content="${url(canonical + 'share.svg')}">
<meta property="og:image:alt" content="${full}">` : ''
  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${full}</title><meta name="description" content="${esc(description)}">
${meta}${style}</head><body>${body}</body></html>`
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
write('dist/archive.css', src('archive.css'))
const series=careerRun(boards)
const headline = series.length?'기자의 인생':'두 장에 서로 다른 이름을 가장 많이 남기세요'
const intro = series.length?'한빛일보의 수습기자가 되어 18번의 마감을 경험합니다. GenRank.com의 AI 원고를 골라 취재하고, 광고와 평판 사이에서 선택한 내 기사를 은퇴하는 날 다시 펼쳐 보세요. AI 여섯 곳의 답에서 일주일 만에 사라진 이름도 실제 측정값으로 보여 줍니다.':'오늘은 신문 편집자입니다. 같은 질문에 AI 여섯 곳이 보낸 원고에서 네 장을 빼고 두 장에 서로 다른 이름을 가장 많이 남겨 보세요.'
const empty = `<main><h1>이용할 수 있는 판이 없습니다</h1><p>${esc(status || '잠시 뒤 다시 시도하세요.')}</p><a href="">다시 시도</a></main>`
document(headline, intro, boards.length ? game(start) : empty, '/', boards.length ? 'game' : 'archive')
document(headline, intro, boards.length ? game(start, true) : empty)

const people = new Map()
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
  for (const [slug, item] of itemsOf(b)) {
    if (!people.has(slug)) people.set(slug, { name: item.name, list: [] })
    people.get(slug).list.push(b)
  }
}
for (const [slug, list] of Object.entries(Object.groupBy(indexedBoards, b => b.slug))) {
  const b = list[0]
  archive('/q/' + slug + '/', b.question, `${b.categoryName} 분야의 질문 ‘${b.question}’을 다룬 ${list.length}개 판에서 측정 주별로 등장하는 이름을 비교해 보세요.`,
    `<a href="/c/${b.category}/">${esc(b.categoryName)} 전체 보기</a>` + vanishNote(vanishing(boards, slug)) + list.map(round =>
      `<section><h2>${playLink(round)}</h2>${sourceLine(round)}<p>${itemLinks(round)}</p></section>`).join(''),
    b.question, `${list.length}개 판에 나온 이름을 살펴보세요. 이름을 누르면 해당 기록과 원본 링크를 확인할 수 있습니다.`)
}
for (const [category, list] of Object.entries(Object.groupBy(indexedBoards, b => b.category))) {
  const title = list[0].categoryName
  archive('/c/' + category + '/', title + ' 기록', `여섯 AI가 답한 ${title} 분야의 기록입니다. 제목을 눌러 퍼즐을 시작하세요.`,
    `<a href="${source}/c/${category}">GenRank.com · ${esc(title)} 원본 분야</a>`+
    list.map(b => `<section><h2>${playLink(b)}</h2><a href="/q/${b.slug}/">${esc(b.question)}</a>${sourceLine(b)}</section>`).join(''))
}
for (const [slug, { name, list }] of people) {
  const kept = traces(boards, printedName({ name })).filter(x => x.item === slug)
  const told = kept.map(x => `${x.question} ${x.weeks.map(w => `${day(w.week)} ${w.by}곳`).join(', ')}`).join(' / ')
  const title = name === slug ? name : `${name} (${slug.replaceAll('-', ' ')})`
  archive('/e/' + slug + '/', kept.length ? headlineOf({ name: title, weeks: kept[0].weeks }) : title + ' 등장 기록', told ? `AI 서비스 여섯 곳 가운데 ‘${title}’ 이름을 말한 곳. ${told}. 출처: GenRank.com` : `‘${title}’ 항목이 나온 ${list.length}개 판에서 이 이름을 담은 기록을 찾아보세요.`,
    kept.map(x => `<section><h2>${esc(x.question)}</h2><table><thead><tr><th>측정 주</th><th>말한 곳</th></tr></thead><tbody>${x.weeks.map(w => `<tr><th scope="row">${w.week}</th><td>여섯 곳 중 ${w.by}곳</td></tr>`).join('')}</tbody></table></section>`).join('') +
    `<p><a href="/?name=${encodeURIComponent(printedName({ name }))}">이 이름을 1면으로 인쇄하고, 이 이름이 걸린 마감 하기</a></p><p>출처: <a href="${source}/e/${slug}">GenRank.com 원본 항목</a></p>` + list.map(b => {
      const letters = b.pages.filter(p => p.items.some(i => i.slug === slug)).map(p => p.letter)
      return `<section><h2>${esc(b.question)}</h2><p>여섯 장 중 ${letters.length}장 · ${letters.join(', ')}</p>${sourceLine(b)}${playLink(b)}</section>`
    }).join(''))
}
write('dist/404.html', rooted(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>판을 찾지 못했습니다 | 마지막 두 장</title><link rel="stylesheet" href="/archive.css"></head><body><main><h1>판을 찾지 못했습니다</h1><p>주소를 확인하거나 다른 판을 선택하세요.</p><a href="/">첫 화면으로</a></main></body></html>`))
const sitemap = [...routes].filter(path => !canonicalPaths.has(path))
write('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map(path => `<url><loc>${url(path)}</loc></url>`).join('\n')}\n</urlset>`)
write('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${url('/sitemap.xml')}\n`)
console.log(`${indexedBoards.length}판 · ${routes.size}페이지 · 사이트맵 ${sitemap.length}개 · ${site.origin}${base} · 기자의 인생.html`)
