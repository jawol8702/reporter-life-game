import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import boards from '../data/boards.json' with { type:'json' }
import { watch } from '../scripts/watch.mjs'

async function workspace(t) {
  const root = await mkdtemp(join(tmpdir(), 'weekly-watch-'))
  t.after(() => rm(root, { recursive:true, force:true }))
  return root
}

test('인증이 없는 경우 감시는 요청이나 쓰기 없이 종료한다', async t => {
  const root = await workspace(t)
  let calls = 0
  await assert.rejects(watch({ root, env:{}, get: () => calls++, sleep: assert.fail }), /인증/)
  assert.equal(calls, 0)
  assert.deepEqual(await readdir(root), [])
})

for (const failure of ['요청 오류', '완료 회차 없음', '질문 전체 실패']) {
  test(failure + ' 시 모든 판과 검산 기록을 보존하고 같은 주 복구 시 안내를 지운다', async t => {
    const root = await workspace(t)
    const data = join(root, 'data')
    await mkdir(data)
    const week = '2026-12-27'
    const run = {week_start:week, language:'ko', scope:'national', status:'completed'}
    const seeds = boards.slice(1).map(b=>({...b,week}))
    const original = {state:'verified',week,message:'검산 완료',checked:[{slug:seeds[0].slug}]}
    const status = join(data,'status.json'), html = join(root,'outputs','Last-Two-Pages.html')
    await writeFile(join(data,'snapshot.json'), JSON.stringify(seeds))
    await writeFile(status, JSON.stringify(original))
    const check = get => assert.rejects(watch({root,env:{GENRANK_API_KEY:'test-only'},get,
      sleep: () => { throw Error('stop') }}), /stop/)
    await check(path => {
      if (failure === '요청 오류') throw Error('private detail')
      if (failure === '완료 회차 없음') return {runs:[]}
      return path.startsWith('/runs') ? {runs:[{...run,week_start:'2027-01-03'}]} : {}
    })
    const retained = JSON.parse(await readFile(status))
    assert.equal(retained.state,'retained')
    assert.deepEqual(retained.checked,original.checked)
    assert.match(retained.message,/2026-12-27.*자동.*시도/)
    const failed = await readFile(html,'utf8')
    assert.ok(failed.includes(retained.message))
    assert.ok(!/test-only|private detail/.test(failed))
    for (const b of seeds) assert.ok(failed.includes(b.slug))
    await check(() => ({runs:[run]}))
    assert.deepEqual(JSON.parse(await readFile(status)),original)
    assert.ok(!(await readFile(html,'utf8')).includes(retained.message))
    await writeFile(html,'unchanged')
    await check(() => ({runs:[run]}))
    assert.equal(await readFile(html,'utf8'),'unchanged')
  })
}

test('매일 완료된 전국 회차만 확인하고 요청·부분·빌드·미리보기 실패를 재시도한 뒤 같은 주는 건너뛴다', async t => {
  const root = await workspace(t)
  const data = join(root, 'data')
  await mkdir(data)
  const seeds = [boards[1], {...boards[2],week:boards[1].week}]
  await writeFile(join(data, 'snapshot.json'), JSON.stringify(seeds))
  const week = '2027-01-03', later = '2027-01-10'
  const run = {week_start:week, language:'ko', scope:'national', status:'completed'}
  let day = 0
  const questions = [], checks = [], waits = [], previews = []
  const ready = join(root,'work','weekly-ready.json')
  const opts = {
    root, env:{GENRANK_API_KEY:'test-only'},
    get(path) {
      if (path.startsWith('/runs')) {
        checks.push(day)
        if (day === 1) throw Error('temporary')
        return {runs:[{...run,week_start:day ? week : seeds[0].week},
          {...run,week_start:later,status:'running'}, {...run,week_start:later,language:'en'},
          {...run,week_start:later,scope:'regional'}]}
      }
      questions.push(day)
      const b = seeds.find(b => path === '/questions/' + b.slug + '/results?week=' + week)
      if (day === 2 && b === seeds[1]) return {}
      return {
        meta:{language:'ko',scope:'national',region_id:null}, methodology_version:'7.3',
        question:{slug:b.slug,text:b.question,categories:[b.category]},week_start:week,
        models:b.pages.map(p=>({model_id:p.letter,name:p.service})),
        responses:b.pages.map(p=>({model_id:p.letter,week_start:week,status:'ok',response_text:'test',entities:p.items}))
      }
    },
    async preview(command, args, options) {
      const page = await readFile(join(options.cwd,'dist','index.html'),'utf8')
      previews.push({day, command, script:args[0], env:options.env, built:page.includes('share.svg')})
      if (day === 4) throw Error('preview failed')
    },
    async sleep(ms) {
      waits.push(ms)
      day++
      if (day >= 3) throw Error('stop')
    }
  }
  const status = async () => JSON.parse(await readFile(join(data,'status.json')))
  await assert.rejects(watch(opts), /stop/)
  assert.equal((await status()).failedCount, 1)
  opts.env.SITE_ORIGIN = 'invalid'
  await assert.rejects(watch(opts), /stop/)
  delete opts.env.SITE_ORIGIN
  await assert.rejects(watch(opts), /stop/)
  await assert.rejects(readFile(ready), { code:'ENOENT' })
  await assert.rejects(watch(opts), /stop/)
  assert.equal(JSON.parse(await readFile(ready)), week)
  await assert.rejects(watch(opts), /stop/)
  assert.deepEqual(previews.map(p=>p.day), [1,2,4,5])
  for (const {command, script, env, built} of previews) {
    assert.equal(command,'python')
    assert.ok(script.endsWith(join('scripts','preview.py')))
    assert.equal(env.GENRANK_API_KEY,undefined)
    assert.ok(built)
  }
  assert.deepEqual(checks, [0,1,2,3,4,5,6])
  assert.deepEqual(questions, [2,2,3,3,4,4,5,5])
  assert.deepEqual(waits, Array(7).fill(86400000))
  assert.equal((await status()).checked.length, 2)
  const html = await readFile(join(root,'outputs','Last-Two-Pages.html'),'utf8')
  assert.ok(html.includes(week))
  assert.ok(!html.includes('test-only'))
})
