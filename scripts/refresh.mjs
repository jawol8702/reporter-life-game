import { readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { solve, sameSources } from '../src/round.mjs'
import { isWeek, readRound, request, SourceError } from './genrank.mjs'

export async function save(file, data, commit = rename) {
  const temp = file + '.' + process.pid + '.tmp'
  try {
    await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flush: true })
    await commit(temp, file)
  } finally {
    await unlink(temp).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
}

async function load(file, fallback) {
  try {
    const data = JSON.parse(await readFile(file, 'utf8'))
    if (!Array.isArray(data)) throw new Error()
    return data
  } catch (error) {
    if (error.code === 'ENOENT') return fallback ? load(fallback) : []
    throw error
  }
}

function eligible({ total, pairs, best, scores }) {
  return total >= 6 && total <= 18 && pairs.length >= 1 && pairs.length <= 3 &&
    best - Math.min(...Object.values(scores)) >= 2
}

// Cross-check the solver against direct ID unions before persisting this import.
function inspectRound(board, archive, result) {
  const { slug, week, revision, method, pages } = board
  const ids = pages.map(p => new Set(p.items.map(item => item.id)))
  const counts = ids.map(set => set.size)
  const total = new Set(ids.flatMap(set => [...set])).size
  let best = -1
  const pairs = []
  for (let i = 0; i < pages.length; i++) {
    for (let j = i+1; j < pages.length; j++) {
      const pair = pages[i].letter + pages[j].letter
      const score = new Set([...ids[i], ...ids[j]]).size
      if (result.scores[pair] !== score) throw new SourceError('두 장의 검산 결과가 다릅니다.')
      if (score > best) { best = score; pairs.length = 0 }
      if (score === best) pairs.push(pair)
    }
  }
  if (Object.keys(result.scores).length !== 15 || result.total !== total ||
    result.best !== best || result.pairs.join() !== pairs.join()) throw new SourceError('최고 기록 검산에 실패했습니다.')
  const archiveMatch = archive?.pages ? sameSources(board, archive) : null
  return { slug, week, revision, method, counts, archiveMatch, total, best, pairs }
}

export const runsPath = '/runs?scope=national&weeks=26'
export function completedWeek({ runs }, week) {
  return runs.filter(r => r.status === 'completed' && r.language === 'ko' && r.scope === 'national' &&
    isWeek(r.week_start) && (!week || week === r.week_start)).map(r => r.week_start).sort().at(-1)
}

function retainedQuestion(seed, saved) {
  const kept = saved.filter(b => b.slug === seed.slug).sort((a, b) => b.week.localeCompare(a.week))[0]
  const name = [kept?.title, seed.title, kept?.question, seed.question, seed.slug]
    .find(value => typeof value === 'string' && value.trim())
  return '「' + name.trim() + '」 ' + (kept ? '보관판 유지(측정 주 ' + kept.week + ').' : '보관판 없음.')
}

export async function refresh({ dir = 'data', week, get = request, commit } = {}) {
  const file = join(dir, 'live.json')
  const saved = []
  const checked = []
  const failures = []
  let state = 'updated', reason
  try {
    const results = await Promise.allSettled([load(join(dir, 'boards.json')), load(file, join(dir, 'snapshot.json'))])
    for (const result of results) {
      if (result.status === 'fulfilled') saved.push(...result.value.filter(b => isWeek(b?.week)))
    }
    const failed = results.find(result => result.status === 'rejected')
    if (failed) throw failed.reason
    const [boards, live] = results.map(result => result.value)
    if (week !== undefined && !isWeek(week)) throw new SourceError('측정 주는 일요일 날짜로 지정하세요.')
    const catalog = [...boards, ...await load(join(dir, 'snapshot.json'))]
    const selected = catalog.filter(b => b.week === week)
    const seeds = new Map((selected.length ? selected : catalog).map(b => [b.slug, b]))
    if (!seeds.size) throw new SourceError('승인된 질문이 없습니다.')
    const date = completedWeek(await get(runsPath), week)
    if (!date) throw new SourceError('완료된 한국 전국 회차가 없습니다.')
    const added = []
    let verified = 0
    for (const seed of seeds.values()) {
      let round, received = false
      try {
        round = await readRound(seed.slug, date, async path => {
          const raw = await get(path)
          received = true
          return raw
        }, seed)
      } catch (error) {
        if (!received || !(error instanceof SourceError)) throw error
        failures.push({ seed, error })
        continue
      }
      const result = solve(round)
      if (!eligible(result)) continue
      const archive = boards.find(b => b.slug === round.slug && b.week === date)
      checked.push(inspectRound(round, archive, result))
      if (live.some(b => b.slug === round.slug && b.week === date && b.revision === round.revision)) verified++
      else added.push(round)
    }
    if (added.length) {
      await save(file, [...live, ...added], commit)
      saved.push(...added)
      reason = date + ' 기준 ' + added.length + '판을 추가했습니다.'
    } else {
      if (failures.length || !verified) throw failures[0]?.error ?? new SourceError('기준을 통과한 새 판이 없습니다.')
      state = 'verified'
      reason = date + ' 기준 기존 ' + verified + '판을 재검증했습니다. 변경 사항이 없습니다.'
    }
  } catch (error) {
    state = saved.length ? 'retained' : 'unavailable'
    reason = error instanceof SourceError ? error.message : '자료를 확인하거나 저장할 수 없습니다.'
  }
  const latest = saved.map(b => b.week).sort().at(-1) ?? null
  let message = reason
  if (failures.length) {
    message += ' 질문 ' + failures.length + '건 실패. ' + failures.map(({ seed }) => retainedQuestion(seed, saved)).join(' ')
  } else if (state === 'retained') message += ' ' + latest + ' 보관판을 유지합니다.'
  if (state === 'unavailable') message += ' 이용할 수 있는 판이 없습니다. 잠시 뒤 다시 시도하세요.'
  const status = { state, week: latest, message }
  if (failures.length) status.failedCount = failures.length
  if (state === 'updated' || state === 'verified') {
    status.checkedAt = new Date().toISOString()
    status.checked = checked
  }
  await save(join(dir, 'status.json'), status)
  return status
}

if (import.meta.main) {
  const weekly = process.argv[2] === '--weekly'
  let building = false
  try {
    const status = await refresh({ week: process.argv[weekly ? 3 : 2] })
    console.log(status.message)
    if (status.state === 'unavailable' || (weekly && status.state === 'retained')) process.exitCode = 1
    if (weekly) {
      building = true
      await import('./build.mjs')
    }
  } catch {
    console.error(building ? '빌드에 실패했습니다. 자료와 배포 경로를 확인하세요.' : '갱신 상태 기록 실패. 데이터 디렉터리를 확인하세요.')
    process.exitCode = 1
  }
}
