import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { request } from '../scripts/genrank.mjs'
import { refresh } from '../scripts/refresh.mjs'
import boards from '../data/boards.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

const week = '2026-12-27', old = '2026-12-20'
const seed = { slug: 'history', week: old, category: 'people', categoryName: '인물', revision: 'original' }
const run = { status: 'completed', language: 'ko', scope: 'national', week_start: week }
function api(path) {
  if (path.startsWith('/runs')) return { runs: [run, { ...run, week_start: old },
    { ...run, status: 'running', week_start: '2027-01-03' }] }
  const models = ['ChatGPT','네이버 AI 브리핑','Claude','Gemini','구글 AI 개요','네이버 AI탭']
    .map((name, i) => ({ name, model_id: 'm' + i }))
  const date = path.includes(old) ? old : week
  return {
    meta: { language:'ko', scope:'national', region_id:null },
    week_start: date, methodology_version: '7.3',
    question: { slug: 'history', text: '누구?', region_id: null, categories: ['people'] },
    models, responses: models.map(({ model_id }, i) => ({
      model_id, week_start: date, status: 'ok', response_text: '제외할 원문',
      entities: [...['123','456','1','2','3','4'][i]].map(id => ({ id, slug: '인물-' + id, name: '인물' + id }))
    }))
  }
}

for (const [status, expected] of [[401,1],[503,3],['timeout',3],['stale',3]]) {
  test(status + ' 응답을 제한적으로 처리한다', async () => {
    let calls = 0
    const fetch = async () => {
      calls++
      if (status === 'timeout') throw new DOMException('timeout', 'TimeoutError')
      if (status === 'stale') return Response.json({}, { headers: { 'X-GenRank-Stale': '1' } })
      return new Response('제외할 원문', { status })
    }
    await assert.rejects(request('/runs', { key:'test', fetch, sleep: async () => {} }), e => !e.message.includes('제외할 원문'))
    assert.equal(calls, expected)
  })
}

test('429에서 Retry-After를 기다린 뒤 재시도하고 URL에 키를 남기지 않는다', async () => {
  const waits = []
  const fetch = async (url, options) => {
    assert.equal(String(url), 'https://www.genrank.com/api/v2/runs?language=ko')
    assert.equal(options.headers.Authorization, 'Bearer test')
    return waits.length ? Response.json({ runs:[run] }) : new Response(null, { status:429, headers:{ 'Retry-After':'7' } })
  }
  const result = await request('/runs', { key:'test', fetch, sleep: async ms => waits.push(ms) })
  assert.deepEqual(waits, [7000])
  assert.deepEqual(result.runs, [run])
})

async function setup(t, boards = [seed]) {
  const dir = await mkdtemp(join(tmpdir(), 'genrank-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeFile(join(dir, 'boards.json'), JSON.stringify(boards))
  return { dir, get: api }
}
const read = (dir, name = 'live') => readFile(join(dir, name+'.json'), 'utf8').then(JSON.parse)
test('검증된 스냅샷에서 추가한 질문도 주간 조회 대상이다', async t => {
  const opts=await setup(t)
  await writeFile(join(opts.dir,'snapshot.json'),JSON.stringify([{...seed,slug:'artist'}]))
  const status=await refresh({...opts,get:path=>{
    const response=api(path)
    if(path.includes('/artist/'))response.question.slug='artist'
    return response
  }})
  assert.deepEqual(status.checked.map(b=>b.slug),['history','artist'])
})

test('깨끗한 설치의 인증판은 재수집 시 중복되지 않고 이후 회차에도 유지된다', async t => {
  const opts = await setup(t)
  const baseline = { ...seed, revision:'api-saved' }
  await writeFile(join(opts.dir,'snapshot.json'), JSON.stringify([baseline]))
  assert.equal((await refresh(opts)).state, 'updated')
  const all = await read(opts.dir)
  assert.deepEqual(all.map(x=>x.week),[old,week])
  assert.deepEqual(all[0],baseline)
  assert.equal((await refresh(opts)).state,'verified')
  assert.deepEqual(await read(opts.dir),all)
})

test('완료된 한국 전국 회차만 추가하고 중복 실행 및 과거판 조회 시 기존 판을 보존한다', async t => {
  const opts = await setup(t)
  assert.equal((await refresh(opts)).state, 'updated')
  const again = await refresh({ ...opts, week, commit: async () => { throw new Error('중복 저장') } })
  assert.equal(again.state, 'verified')
  assert.match(again.message, /2026-12-27.*재검증/)
  await refresh({ ...opts, week: old })
  const live = await read(opts.dir)
  assert.deepEqual(live.map(r => r.week), [week, old])
  assert.equal(live[0].categoryName, '인물')
  assert.deepEqual(await read(opts.dir, 'boards'), [seed])
  assert.doesNotMatch(JSON.stringify(live), /제외할 원문/)
})

test('같은 주 원본의 주소가 일치하는지 검산하고 실패 시 이전 성공 내역을 재사용하지 않는다', async t => {
  const opts = await setup(t)
  const probe = await refresh(opts)
  const [b] = await read(opts.dir)
  assert.equal(probe.checked[0].archiveMatch,null)
  assert.deepEqual(probe.checked[0].counts,[3,3,1,1,1,1])
  assert.equal(probe.checked[0].revision,b.revision)
  assert.deepEqual(probe.checked[0].pairs,['AB'])
  assert.equal(probe.checked[0].best,6)
  assert.equal(probe.checked[0].total,6)
  assert.ok(Number.isFinite(Date.parse(probe.checkedAt)))
  assert.doesNotMatch(JSON.stringify(probe),/제외할 원문|response_text|Authorization/)
  const archive = {...b, revision:'r1',pages:b.pages.toReversed()}
  const file = join(opts.dir,'boards.json')
  await writeFile(file, JSON.stringify([archive]))
  assert.equal((await refresh(opts)).checked[0].archiveMatch,true)
  archive.pages[0].items[0].slug='다른-사람'
  await writeFile(file, JSON.stringify([archive]))
  assert.equal((await refresh(opts)).checked[0].archiveMatch,false)
  await refresh({...opts,get:()=>{throw new Error('private')}})
  const failed = await read(opts.dir,'status')
  assert.equal(failed.state,'retained')
  assert.equal(failed.checked,undefined)
  assert.equal(failed.checkedAt,undefined)
})

test('잘못된 주차는 조회하지 않고, 지정한 주의 승인 질문만 중복 없이 조회한다', async t => {
  const opts = await setup(t, [seed, seed, { ...seed, week, slug:'other' }])
  const paths = []
  const get = path => { paths.push(path); return api(path) }
  assert.equal((await refresh({ ...opts, week:'2026-12-21', get })).state, 'retained')
  assert.equal((await refresh({ ...opts, week:old, get })).state, 'updated')
  assert.deepEqual(paths, ['/runs?scope=national&weeks=26', '/questions/history/results?week=' + old])
})

test('새 주차의 8개 서비스 응답은 한 번만 저장하고 게임에 6개를 쓴다', async t => {
  const opts = await setup(t, [seed, { ...seed, week }])
  const date = '2027-01-10'
  const get = path => {
    if (path.startsWith('/runs')) return { runs:[{ ...run, week_start:date }] }
    const raw = api(path)
    raw.week_start = date
    raw.methodology_version = '8.0'
    for (const name of ['Grok','Perplexity']) {
      raw.models.push({ name, model_id:name })
      raw.responses.push({ ...raw.responses[0], model_id:name })
    }
    for (const answer of raw.responses) answer.week_start = date
    return raw
  }
  assert.equal((await refresh({ ...opts, get })).state, 'updated')
  assert.equal((await refresh({ ...opts, week:date, get })).state, 'verified')
  const live = await read(opts.dir)
  assert.deepEqual(live.map(b => [b.week, b.serviceCount, b.pages.length]), [[date, 8, 6]])
})

test('weekly는 새 판과 재검증에 성공하고 인증 실패 시 직전 판을 빌드한 뒤 오류를 반환한다', async t => {
  const { dir } = await setup(t)
  const data = join(dir, 'data')
  await mkdir(data)
  await writeFile(join(data, 'boards.json'), JSON.stringify([{ ...boards[0], ...seed }]))
  const [node, script, option] = (pkg.scripts.weekly || '').split(' ')
  assert.equal(node, 'node')
  const stub = `globalThis.fetch = async url => Response.json(url.pathname.endsWith('/runs') ?
    ${JSON.stringify(api('/runs'))} : ${JSON.stringify(api('/questions/history/results'))})`
  const execute = key => spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(stub),
    resolve(script), option, week], { cwd:dir, encoding:'utf8', env:{ GENRANK_API_KEY:key } })
  for (const [state, code] of [['updated',0], ['verified',0], ['retained',1]]) {
    const result = execute(code ? '' : 'test-only-marker')
    assert.equal(result.status, code, result.stderr)
    const status = await read(data, 'status')
    assert.equal(status.state, state)
    const html = await readFile(join(dir, 'outputs', 'Last-Two-Pages.html'), 'utf8')
    assert.ok(html.includes(status.message))
    assert.ok(html.includes((await read(data))[0].revision))
    assert.doesNotMatch(html, /test-only-marker|제외할 원문/)
  }
})

test('회차 미완료, 후보 미달, 쓰기 중단 시 기존 판과 날짜를 지킨다', async t => {
  const opts = await setup(t)
  await refresh(opts)
  const before = await read(opts.dir)
  for (const change of [
    { week: '2027-01-03' },
    { get: () => ({ runs:[{ ...run, language:'en' }, { ...run, scope:'regional' }] }) },
    { get: path => {
      const raw = api(path)
      for (const page of raw.responses ?? []) page.entities = raw.responses[0].entities
      return raw
    } },
    { week: old, commit: async () => { throw new Error('제외할 원문') } }
  ]) {
    await refresh({ ...opts, ...change })
    const status = await read(opts.dir, 'status')
    assert.equal(status.state, 'retained')
    assert.match(status.message, /2026-12-27/)
    assert.doesNotMatch(status.message, /제외할 원문/)
    assert.deepEqual(await read(opts.dir), before)
  }
})

test('직전 판이 없으면 이용 불가와 재시도를 안내한다', async t => {
  const opts = await setup(t, [])
  const status = await refresh(opts)
  assert.equal(status.state, 'unavailable')
  assert.match(status.message, /다시/)
  await assert.rejects(read(opts.dir), { code:'ENOENT' })
})

const bad = { ...seed, slug: 'bad', title:'한국의 과학자들' }
function incomplete(path) {
  const raw = api(path)
  if (path.includes('/bad/')) {
    raw.question.slug = bad.slug
    raw.responses[0].status = 'failed'
  }
  return raw
}

for (const boards of [[seed, bad], [bad, seed]]) {
  test(boards[0].slug + ' 먼저 조회해도 정상 판만 추가한다', async t => {
    const opts = await setup(t, boards)
    const status = await refresh({ ...opts, get: incomplete })
    assert.equal(status.state, 'updated')
    assert.match(status.message, /질문 1건 실패\. .*한국의 과학자들.*측정 주 2026-12-20/)
    assert.deepEqual((await read(opts.dir)).map(b => b.slug), [seed.slug])
    const next = await refresh({ ...opts, get: incomplete })
    assert.equal(next.state, 'retained')
    assert.match(next.message, /형식/)
    assert.match(next.message, /한국의 과학자들.*측정 주 2026-12-20/)
  })
}

test('실패한 질문별로 유효한 최신 보관 주만 표시하고, 보관판이 없으면 구별한다', async t => {
  const opts = await setup(t, [seed, bad, { ...bad, slug:'music', title:[], question:'어떤 음악?', week:'2026-12-06' }])
  await writeFile(join(opts.dir, 'live.json'), JSON.stringify([
    { ...bad, week:'2026-12-13' }, { ...bad, week:'2026-12-31' }
  ]))
  await writeFile(join(opts.dir, 'snapshot.json'), JSON.stringify([{ ...seed, slug:'missing', title:'   ' }]))
  const status = await refresh({ ...opts, get:incomplete })
  assert.equal(status.state, 'updated')
  assert.equal(status.week, week)
  assert.match(status.message, /질문 3건 실패\. .*한국의 과학자들.*측정 주 2026-12-20.*어떤 음악\?.*측정 주 2026-12-06.*missing.*보관판 없음/)
  assert.doesNotMatch(status.message, /2026-12-31|누구\?|제외할 원문/)
})

for (const failure of [401, 429, 'network']) {
  test(failure + ' 요청 실패 시 다음 질문과 부분 저장을 중단한다', async t => {
    const opts = await setup(t, [seed, bad, { ...seed, slug: 'last' }])
    const paths = []
    const status = await refresh({ ...opts, get: path => {
      paths.push(path)
      if (!path.includes('/bad/')) return api(path)
      return request(path, { key: 'test', sleep: async () => {}, fetch: async () => {
        if (failure === 'network') throw new TypeError()
        return new Response(null, { status: failure })
      } })
    } })
    assert.equal(paths.length, 3)
    assert.equal(status.state, 'retained')
    await assert.rejects(read(opts.dir), { code: 'ENOENT' })
  })
}

test('승인 목록 손상 시 직전 판과 주차를 유지한다', async t => {
  const opts = await setup(t)
  await refresh(opts)
  const file = join(opts.dir, 'live.json')
  const before = await readFile(file)
  await writeFile(join(opts.dir, 'boards.json'), '{')
  await refresh(opts)
  const status = await read(opts.dir, 'status')
  assert.equal(status.state, 'retained')
  assert.equal(status.week, week)
  assert.deepEqual(await readFile(file), before)
})
