import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { globSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { Script } from 'node:vm'
import boards from '../data/boards.json' with { type: 'json' }
import editorial from '../data/editorial.json' with { type: 'json' }
import current from '../data/snapshot.json' with { type: 'json' }
import snapshot from './fixtures/december.mjs'

const origin = 'https://example.org'
const play = '/play/2026-12-27/historical-best-general/r1/'
const review = play.replace('/play/', '/review/')
function setup(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'two-pages-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'data'))
  const save = (key, data) => writeFileSync(join(cwd, 'data', key + '.json'), JSON.stringify(data))
  save('boards', boards)
  const read = path => readFileSync(join(cwd, path), 'utf8')
  const build = (site=origin, ...args) => execFileSync(process.execPath, [resolve('scripts/build.mjs'), ...args], {
    cwd, env: { ...process.env, SITE_ORIGIN: site, GENRANK_API_KEY: 'sensitive-test-marker' }, stdio: 'pipe'
  })
  return { cwd, save, build, read, html: path => read('dist' + path + 'index.html') }
}

test('긴 표지를 읽기 전에도 로딩 실패를 알리고 실제 재검증 상태와 기록 주소를 보여 준다',t=>{
  const {build,save,html,read}=setup(t)
  save('snapshot',snapshot)
  save('status',{state:'retained',message:'수집 실패. 보관판 유지.'})
  build()
  const home=html('/')
  assert.ok(home.indexOf('id="loading"')<home.indexOf('id="opening-note"'))
  assert.ok(home.includes('수집 실패. 보관판 유지.'))
  assert.ok(home.includes('/life/#coverage'))
  assert.match(home,/2026-12-13.*2026-12-27.*25번 중 16번.*href="\/life\/#comparison"/)
  assert.ok(html('/life/').includes('id="comparison"'))
  assert.ok(read('dist/boards.js').includes('"fixed":85'))
})

test('모든 판과 자료 페이지가 고유한 설명, 공유 그림과 출처를 포함한다', t => {
  const { build, read, html } = setup(t)
  build()
  const paths = [...read('dist/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => {
    assert.equal(new URL(url).origin, origin)
    return decodeURI(new URL(url).pathname)
  })
  for (const path of ['/', play, review, '/q/historical-best-general/', '/c/people-historical/', '/e/다산-정약용/']) {
    assert.ok(paths.includes(path), path)
  }
  const titles = new Set(), descriptions = new Set(), images = new Set()
  for (const path of paths) {
    const document = html(path)
    const body = document.split('<body>')[1].split('<script')[0]
    titles.add(document.match(/<title>(.+?)<\/title>/)[1])
    descriptions.add(document.match(/name="description" content="(.+?)"/)[1])
    const url = new URL(document.match(/property="og:image" content="(.+?)"/)[1])
    assert.equal(url.origin, origin)
    images.add(read('dist' + decodeURI(url.pathname)))
    assert.match(body, /2026-12-(20|27)/)
    assert.match(body, /https:\/\/www\.genrank\.com\/ko-kr\/(q|e)\//)
    assert.doesNotMatch(document, /sensitive-test-marker/)
  }
  for (const set of [titles, descriptions, images]) assert.equal(set.size, paths.length)
  assert.match(read('dist/robots.txt'), /https:\/\/example.org\/sitemap.xml/)
  assert.match(read('dist/404.html'), /href="\/"/)
  assert.doesNotMatch(html(play).split('<script')[0], /ChatGPT|Gemini|Claude|\/review\/|>CE</)
  assert.match(html(review), /CE/)
  assert.match(html(review), /정약용/)
  assert.match(html(review), /CD/)
})

test('하위 경로에서 재시도·색인·분야 출처·정적 파일 링크가 모두 유지된다', t => {
  const { build, html, read } = setup(t)
  build(origin+'/last-two-pages/')
  assert.match(html('/'), /src="\/last-two-pages\/game.js"/)
  assert.match(html('/'), /다시 불러오기/)
  assert.match(html(play), /href="\/last-two-pages\/q\//)
  assert.match(html('/c/people-historical/'), /https:\/\/www.genrank.com\/ko-kr\/c\/people-historical/)
  assert.match(read('dist/sitemap.xml'), /example.org\/last-two-pages\/play\//)
  assert.match(read('dist/404.html'), /href="\/last-two-pages\/"/)
  const invalid = new URL(origin)
  invalid.username = 'invalid-test-user'
  assert.throws(()=>build(invalid.href))
})

test('로컬 기본 주소는 허용하고 배포 빌드는 공개 HTTPS 도메인을 먼저 확인한다', t => {
  const { build, read, html } = setup(t)
  build('')
  assert.match(html('/'), /href="http:\/\/localhost:8080\/"/)
  const before = read('dist/sitemap.xml')
  for (const site of ['', 'http://example.org', 'https://localhost', 'https://a.localhost',
    'https://127.1', 'https://[::1]', 'https://192.168.0.1', 'https://server.local', 'https://intranet']) {
    assert.throws(() => build(site, '--release'), /SITE_ORIGIN/, site)
    assert.equal(read('dist/sitemap.xml'), before)
  }
  build(origin + '/contest/', '--release')
  assert.ok(read('dist/sitemap.xml').includes('<loc>' + origin + '/contest' + play + '</loc>'))
})

test('동일한 보관판의 검색·목록은 API 판으로 통합하고 공유 그림은 판본에 맞춘다', t => {
  const { save, build, read, html } = setup(t)
  const copy = structuredClone(boards[1])
  copy.revision = 'api-copy'
  for (const p of copy.pages) for (const item of p.items) item.id = 'new-' + item.slug
  save('editorial', editorial)
  save('snapshot', [copy])
  build(origin + '/contest/')
  const sitemap = read('dist/sitemap.xml')
  for (const path of [play, review]) {
    const target = origin + '/contest' + path.replace('r1/', 'api-copy/')
    assert.ok(html(path).includes('rel="canonical" href="' + target + '"'))
    assert.ok(html(path).includes('property="og:url" content="' + target + '"'))
    assert.ok(html(path).includes('property="og:image" content="' + origin + '/contest' + path + 'share.svg"'))
    assert.ok(!sitemap.includes(path))
    assert.ok(sitemap.includes('<loc>' + target + '</loc>'))
  }
  assert.ok(html(play).includes('START_INDEX=1;'))
  for (const path of ['/q/historical-best-general/', '/c/people-historical/', '/e/다산-정약용/']) {
    assert.ok(!html(path).includes(play), path)
    assert.ok(html(path).includes(play.replace('r1/', 'api-copy/')), path)
  }
})

test('주차 또는 여섯 원고의 항목이 바뀌면 이전 판과 별도로 색인한다', t => {
  const { save, build, read, html } = setup(t)
  const changed = structuredClone(boards[1])
  changed.revision = 'api-edit'
  changed.pages[0].items.pop()
  save('live', [changed, { ...boards[1], week:'2027-01-03', revision:'api-next' }])
  build()
  const sitemap = read('dist/sitemap.xml')
  for (const path of [play, review]) {
    for (const page of [path, path.replace('r1/', 'api-edit/'), path.replace('r1/', 'api-next/').replace('2026-12-27', '2027-01-03')]) {
      assert.ok(html(page).includes('rel="canonical" href="' + origin + page + '"'), page)
      assert.ok(sitemap.includes('<loc>' + origin + page + '</loc>'), page)
    }
  }
})

test('갱신 후 기존 판과 단일 파일을 유지하고 원문과 인증 자료를 제외한다', t => {
  const { build, save, read, html } = setup(t)
  const live = structuredClone(boards[0])
  live.revision = 'api-1'
  delete live.title
  live.pages[0].response_text = 'sensitive-test-marker'
  save('live', [live])
  save('status', { message: '보관판 </script><script>공격' })
  build()
  assert.match(html(play), /두 이름의 비밀/)
  assert.match(html('/play/2026-12-20/historical-best-general/api-1/'), /2026-12-20/)
  assert.match(html(play).split('<script')[0], /보관판 &lt;\/script&gt;/)
  assert.doesNotMatch(read('dist/boards.js'), /sensitive-test-marker/)
  const single = read('기자의 인생.html')
  assert.doesNotMatch(single, /sensitive-test-marker|<script src=|<link rel="stylesheet"|<script>공격/)
  assert.match(single, /보관판/)
  assert.match(single, /@media print/)
  const scripts = [...single.matchAll(/<script>(.*?)<\/script>/gs)]
  assert.ok(scripts.length)
  for (const [, code] of scripts) new Script(code)
})

test('검산 시각은 한국 시간으로 표시하고 일부 질문 실패는 게임 상단에 알린다', t => {
  const { save, build, html, read } = setup(t)
  const result = { state:'updated', message:'2026-12-27 기준 1판을 추가했습니다.', checkedAt:'2026-12-30T19:30:25.725Z' }
  save('verified', result)
  build()
  const source = html('/').split('<script')[0].split('class="source"')[1]
  assert.ok(source.includes('2026-12-31 04:30 KST'))
  save('status', { ...result, message:result.message + ' 질문 1건 실패.' })
  build()
  for (const doc of [html('/'), read('기자의 인생.html')]) {
    const banner = doc.split('class="desk"')[0]
    assert.ok(banner.includes('질문 1건 실패'))
    assert.ok(banner.includes('2026-12-31 04:30 KST'))
  }
  save('status', { state:'retained', message:'보관판을 유지합니다.' })
  build()
  assert.doesNotMatch(read('dist/boards.js'), /KST|Invalid Date/)
  save('status', { message:null, checkedAt:'잘못된 시각' })
  build()
  assert.doesNotMatch(html('/'), /class="feed"|Invalid Date/)
})

test('보관판이 없으면 재시도할 수 있고 게임을 시작하지 않는다', t => {
  const { save, build, html, read } = setup(t)
  save('boards', [])
  build()
  for (const document of [html('/'), read('기자의 인생.html')]) {
    assert.match(document, /다시 시도/)
    assert.doesNotMatch(document, /<script/)
  }
})

test('파일 경계를 벗어나는 항목 주소를 거부한다', t => {
  const { save, build } = setup(t)
  const bad = structuredClone(boards[0])
  bad.pages[0].items[0].slug = '../outside'
  save('boards', [bad])
  assert.throws(build, /slug/)
})
test('최신 API 판을 대표로 고르고 종전 URL·서비스 수·출처를 보존한다', t => {
  const {build,save,html,read}=setup(t)
  const b={...boards[1], week:'2027-01-10', title:'다음 수업', revision:'api-aaaa',method:'v8.0', serviceCount:8}
  delete b.aliases
  save('live',[b,{...b,week:'2027-01-03',revision:'api-bbbb'}])
  build()
  assert.ok(html('/').includes('다음 수업'))
  assert.ok(html('/').includes('2027-01-10'))
  assert.ok(html('/').includes('8곳 중 6곳'))
  assert.ok(html('/').includes('START_INDEX=3;'))
  assert.ok(read('기자의 인생.html').includes('START_INDEX=3;'))
  assert.ok(html(play).includes('START_INDEX=1;'))
  assert.ok(!html('/play/2027-01-10/historical-best-general/api-aaaa/').split('<script')[0].includes('>CE<'))
})
test('검토한 판과 여섯 출처가 일치할 때만 표기 실험을 API 식별자에 연결한다', t=>{
  const {build,save,html}=setup(t)
  const live=structuredClone(boards[1])
  delete live.aliases
  live.revision='api-aaa'
  live.method='7.3'
  for(const p of live.pages) for(const x of p.items) x.id='new-'+x.slug
  save('editorial',editorial)
  save('live',[live])
  build()
  const reviewPage=review.replace('r1/','api-aaa/')
  assert.ok(html('/life/').includes('id="coverage"'))
  assert.ok(html('/life/').includes(reviewPage))
  assert.ok(!html('/life/').includes('다음 주에 0%'))
  assert.match(html(reviewPage),/표기를 묶는다면/)
  assert.match(html(reviewPage),/CD 조합이 12개 중 12개/)
  live.pages[0].items.pop()
  save('live',[live])
  build()
  assert.doesNotMatch(html(reviewPage),/표기를 묶는다면/)
})
test('같은 주 동일한 질문에서 이전 판이 더 어려워도 최신 수정판을 먼저 연다', t=>{
  const {build,save,html}=setup(t)
  const old={...boards[1],revision:'api-0001',method:'7.3'}
  const corrected={...boards[0],week:old.week,revision:'api-0002',method:'7.3'}
  save('live',[old,corrected])
  build()
  assert.ok(html('/').includes('START_INDEX=4;'))
  assert.ok(html(play.replace('r1/','api-0001/')).includes('START_INDEX=3;'))
})

test('두 주의 API 판이 보관판과 겹치면 최신 주 동점에서 표기 실험이 있는 판을 먼저 연다', t=>{
  const {build,save,html,read}=setup(t)
  const [early,late,science]=boards
  // 마지막 과학 판도 같은 난이도로 만들어 입력 순서만으로는 한국사 판을 고를 수 없게 한다.
  const live=structuredClone([early,science,late,{...science,week:late.week,pages:late.pages}])
  for (const [i,b] of live.entries()) {
    delete b.aliases
    delete b.title
    b.method=i<2?'7.2':'7.3'
    b.revision='api-'+i
    for(const p of b.pages) for(const x of p.items) x.id='id-'+x.slug
  }
  save('editorial',editorial)
  save('snapshot',live.slice(0,2))
  save('verified',{message:'첫 주 두 판 확인'})
  build()
  assert.ok(html('/').includes('첫 주 두 판 확인'))
  assert.ok(html('/play/2026-12-20/historical-best-general/api-0/').includes('START_INDEX=3;'))
  save('live',live)
  save('status',{message:'최신 주 두 판 확인'})
  build()
  for(const doc of [html('/'),read('기자의 인생.html')]) {
    const body=doc.split('<script')[0]
    assert.ok(doc.includes('START_INDEX=5;'))
    assert.ok(body.includes('정약용 지키기'))
    assert.match(body,/두 장에 서로 다른 이름을 가장 많이 남기세요/)
    assert.ok(body.includes('신문 편집자') && body.includes('가장 많이'))
    assert.ok(body.includes('최신 주 두 판 확인'))
    assert.ok(!body.includes('첫 주 두 판 확인'))
  }
  for (const [i,b] of [...boards,...live].entries()) {
    const path=`/${b.week}/${b.slug}/${b.revision}/`
    assert.ok(html('/play'+path).includes(`START_INDEX=${i};`),path)
    assert.equal(html('/review'+path).includes('표기를 묶는다면'),i===1||i===5,path)
  }
})

test('배포 빌드는 현재 스냅샷의 모든 판을 사이트맵과 웹·단일 파일에 싣는다', t => {
  const { cwd, build, save, read, html } = setup(t)
  const site = origin + '/contest'
  save('snapshot', current)
  save('editorial', editorial)
  build(site, '--release')
  assert.match(html('/'), /id="opening-note"/)
  const sitemap = read('dist/sitemap.xml')
  const web = read('dist/boards.js'), offline = read('기자의 인생.html')
  const files = globSync('**/index.html', {cwd:join(cwd,'dist')})
  const titles = new Set(), descriptions = new Set(), cards = new Set(), canonical = new Set()
  for (const file of files) {
    const page = read('dist/' + file)
    titles.add(page.match(/<title>(.+?)<\/title>/)[1])
    descriptions.add(page.match(/name="description" content="(.+?)"/)[1])
    canonical.add(page.match(/rel="canonical" href="(.+?)"/)[1])
    const path = file.replaceAll('\\','/').replace(/index\.html$/, 'share.svg')
    assert.ok(page.includes('property="og:image" content="' + site + '/' + encodeURI(path) + '"'), file)
    cards.add(read('dist/' + path))
  }
  for (const set of [titles, descriptions, cards]) assert.equal(set.size, files.length)
  assert.equal(canonical.size, sitemap.match(/<loc>/g).length)
  assert.match(html('/life/'), /id="coverage"/)
  for (const { week, slug, revision } of current) {
    const path = `/play/${week}/${slug}/${revision}/`
    assert.ok(sitemap.includes(`<loc>${site}${encodeURI(path)}</loc>`), path)
    assert.ok(web.includes(revision) && offline.includes(revision), path)
  }
})

test('새 측정 주가 들어오면 첫 화면의 신문과 빈자리가 그 주로 바뀐다', t => {
  const { build, save, html } = setup(t)
  save('snapshot', snapshot); build()
  assert.match(html('/'), /12월 27일, AI 서비스 여섯 곳에 “인류 역사상/)
  save('live',snapshot.map(b=>b.week==='2026-12-20'?{...b,week:'2026-11-29'}:b));build()
  assert.match(html('/'),/id="opening-note"/)
  assert.doesNotMatch(html('/'),/다음 주에 0%가 사라졌다|일주일 뒤, \d+명 가운데/)
  // 다음 주에 공자가 사라지고 찰스 다윈이 돌아왔다면
  const last = snapshot.find(b => b.slug.startsWith('influential') && b.week === '2026-12-27'), darwin = snapshot.find(b => b.slug.startsWith('influential') && b.week === '2026-12-20').pages.flatMap(p => p.items).find(x => x.name === '찰스 다윈')
  const next = { ...structuredClone(last), week: '2027-01-03', revision: 'api-000000000001' }
  for (const p of next.pages) p.items = [...p.items.filter(x => x.name !== '공자'), darwin]
  save('live', [...snapshot, next]); build()
  const torn = html('/').split('class="torn"')[1].split('</section>')[0]
  assert.match(torn, /한 이름이 사라졌다/); assert.match(torn, /1월 3일, AI 서비스 여섯 곳에/)
  assert.ok(torn.split('나오지 않은 이름:')[1].includes('공자')); assert.ok(torn.split('나오지 않은 이름:')[0].includes('찰스 다윈'))
})
