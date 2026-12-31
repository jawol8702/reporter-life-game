// 지난 주들의 답을 더 받아 data/history.json에 쌓는다. 근거를 깊게 하려는 자료라서 게임의 판은 바꾸지 않는다.
// 쓰는 법: npm run history            (키는 실행 환경의 GENRANK_API_KEY에서만 읽는다)
//          npm run history -- 60       (이번에 보낼 요청 수. 기본 90, 무료 키의 하루 한도는 100)
import { readFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { readRound, request, SourceError } from './genrank.mjs'
import { runsPath, save } from './refresh.mjs'
import { leafOf } from '../src/life.mjs'

const file = 'data/history.json'
const read = async (path, fallback) => { try { return JSON.parse(await readFile(path, 'utf8')) } catch (error) { if (error.code === 'ENOENT') return fallback; throw error } }

// 이미 받은 주는 건너뛰고, 형식이 다른 답은 빼고, 한도나 인증 문제에는 그때까지 받은 것을 남기고 멈춘다.
export async function collect({ saved, slugs, weeks, read, limit, pause, keep }) {
  const have = new Set(saved.map(x => x.slug + x.week)), skipped = []
  let asked = 0
  for (const slug of slugs) for (const week of weeks) {
    if (have.has(slug + week)) continue
    if (asked === limit) return { saved, skipped, more: true }
    if (asked++) await pause()
    try {
      saved.push(leafOf(await read(slug, week)))
      await keep(saved)
    } catch (error) {
      if (!(error instanceof SourceError) || /HTTP (401|403|429)|인증/.test(error.message)) throw error
      skipped.push(slug + ' ' + week)
    }
  }
  return { saved, skipped, more: false }
}

if (import.meta.main) {
  try {
    const boards = await read('data/snapshot.json', []), saved = await read(file, [])
    const { runs } = await request(runsPath)
    const weeks = runs.filter(r => r.status === 'completed' && r.language === 'ko' && r.scope === 'national').map(r => r.week_start).sort().reverse()
    // 게임에 쓰는 질문부터, 그다음 같은 인물 분야의 다른 질문
    const more = await request('/categories/people/questions?limit=200').then(x => x.questions ?? x.items ?? [], () => [])
    const slugs = [...new Set([...boards.map(b => b.slug), ...more.map(q => q.slug)])].filter(Boolean)
    const known = new Set(saved.map(x => x.slug + x.week))
    for (const b of boards) if (!known.has(b.slug + b.week)) saved.push(leafOf(b))
    console.log(`끝난 주 ${weeks.length}개, 질문 ${slugs.length}개. 1분에 여덟 번씩 받습니다.`)
    const done = await collect({ saved, slugs, weeks, read: readRound, limit: Number(process.argv[2]) || 90, pause: () => wait(7500), keep: x => save(file, x) })
    console.log(`모두 ${done.saved.length}판. 형식이 달라 뺀 것 ${done.skipped.length}건.${done.more ? ' 한도까지 받았습니다. 내일 다시 실행하면 이어서 받습니다.' : ''}`)
  } catch (error) {
    console.error(error instanceof SourceError ? error.message + ' 그때까지 받은 자료는 남아 있습니다.' : '지난 주를 받지 못했습니다.')
    process.exitCode = 1
  }
}
