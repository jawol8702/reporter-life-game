// 지난 주들의 답을 더 받아 data/history.json에 쌓는다. 근거를 깊게 하려는 자료라서 게임의 판은 바꾸지 않는다.
// 쓰는 법: npm run history            (키는 실행 환경의 GENRANK_API_KEY에서 읽고, 없으면 터미널에서 한 번 묻는다)
//          npm run history -- 900 28   (이번에 보낼 요청 수와 1분에 보낼 수. 기본 90과 8은 무료 키의 하루 100건, 1분 10건에 맞춘 값이다.
//                                       공모전 참가자는 2027-01-19까지 하루 1,000건, 1분 30건이고 일요일만 무료 키와 같다)
import { readFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { readRound, request, SourceError } from './genrank.mjs'
import { runsPath, save } from './refresh.mjs'
import { leafOf } from '../src/life.mjs'

const file = 'data/history.json'
const read = async (path, fallback) => { try { return JSON.parse(await readFile(path, 'utf8')) } catch (error) { if (error.code === 'ENOENT') return fallback; throw error } }

// 붙여 넣을 때 섞이는 조종 글자와 줄바꿈을 걷어 낸다. 지움(백스페이스)은 앞 글자를 지운다.
export function typedKey(text) {
  let key = ''
  for (const c of text.replace(/\x1b\[[0-9;]*~/g, '')) key = c === '\x7f' || c === '\b' ? key.slice(0, -1) : /[!-~]/.test(c) ? key + c : key
  return key
}
// 키가 설정돼 있지 않으면 사람에게 묻는다. 화면에는 글자 수만 보이고, 이 실행이 끝나면 사라진다. 어디에도 저장하지 않는다.
export function askKey(message, input = process.stdin, say = x => process.stdout.write(x)) {
  return new Promise(done => {
    let text = ''
    say(message)
    input.setRawMode(true).setEncoding('utf8').resume()
    input.on('data', function hear(part) {
      if (part.includes('\x03')) process.exit(1)
      text += part
      const key = typedKey(text)
      if (!/[\r\n]/.test(part) || !key) return
      input.off('data', hear)
      input.setRawMode(false).pause()
      say(`${key.length}글자를 받았습니다. 확인합니다.\n`)
      done(key)
    })
  })
}
export const whyRefused = key => /^grk_[0-9a-f]{64}$/.test(key) ? '모양은 맞지만 지금 쓸 수 있는 키가 아닙니다. 새로 발급받으셨다면 가장 최근 키를 넣어 주세요.'
  : `키는 grk_로 시작하는 68글자인데 ${key.length}글자가 들어왔습니다. 처음부터 끝까지 한 번만 복사해 주세요.`
// 키가 거절되면 까닭을 알리고 다시 묻는다.
async function openRuns() {
  for (;;) {
    process.env.GENRANK_API_KEY ||= process.stdin.isTTY ? await askKey('GenRank 키를 붙여 넣고 Enter를 누르세요(화면에 보이지 않습니다): ') : ''
    try { return await request(runsPath) } catch (error) {
      if (!process.stdin.isTTY || !/HTTP (401|403)/.test(error.message)) throw error
      console.log('GenRank가 이 키를 받지 않았습니다. ' + whyRefused(process.env.GENRANK_API_KEY.trim()) + '\n발급하는 곳: https://www.genrank.com/api-key\n')
      process.env.GENRANK_API_KEY = ''
    }
  }
}

// 이미 받은 주는 건너뛰고, 형식이 다른 답은 빼고, 한도나 인증 문제에는 그때까지 받은 것을 남기고 멈춘다.
export async function collect({ saved, slugs, weeks, since = new Map(), read, limit, pause, keep }) {
  const have = new Set(saved.map(x => x.slug + x.week)), skipped = []
  let asked = 0
  for (const slug of slugs) for (const week of weeks) {
    if (have.has(slug + week) || week < since.get(slug)) continue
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
    const { runs } = await openRuns()
    const weeks = runs.filter(r => r.status === 'completed' && r.language === 'ko' && r.scope === 'national').map(r => r.week_start).sort().reverse()
    // 게임에 쓰는 질문부터, 그다음 같은 인물 분야에서 오래 잰 질문부터
    const more = await request('/categories/people/questions?limit=200').then(x => x.questions, () => [])
    more.sort((a, b) => b.weeks_measured - a.weeks_measured)
    const since = new Map(more.map(q => [q.slug, q.first_measured_week ?? '']))
    const slugs = [...new Set([...boards.map(b => b.slug), ...more.map(q => q.slug)])].filter(Boolean)
    const known = new Set(saved.map(x => x.slug + x.week))
    for (const b of boards) if (!known.has(b.slug + b.week)) saved.push(leafOf(b))
    const [limit, pace] = [Number(process.argv[2]) || 90, Number(process.argv[3]) || 8]
    console.log(`끝난 주 ${weeks.length}개, 질문 ${slugs.length}개. 1분에 ${pace}번씩, 이번에 ${limit}건까지 받습니다.`)
    const left = slugs.reduce((n, s) => n + weeks.filter(w => !(w < since.get(s)) && !saved.some(x => x.slug === s && x.week === w)).length, 0)
    console.log(`더 받을 판 ${left}개, 이번에 약 ${Math.ceil(Math.min(left, limit) / pace)}분 걸립니다.`)
    const done = await collect({ saved, slugs, weeks, since, read: readRound, limit, pause: () => wait(60000 / pace), keep: x => save(file, x) })
    console.log(`모두 ${done.saved.length}판. 형식이 달라 뺀 것 ${done.skipped.length}건.${done.more ? ' 한도까지 받았습니다. 내일 다시 실행하면 이어서 받습니다.' : ''}`)
  } catch (error) {
    console.error(error instanceof SourceError ? error.message + ' 그때까지 받은 자료는 남아 있습니다.' : '지난 주를 받지 못했습니다.')
    process.exitCode = 1
  }
}
