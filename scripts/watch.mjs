import { execFileSync } from 'node:child_process'
import { readFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { request } from './genrank.mjs'
import { completedWeek, refresh, runsPath, save } from './refresh.mjs'

async function read(file, fallback) {
  try { return JSON.parse(await readFile(file, 'utf8')) }
  catch (error) {
    if (error.code !== 'ENOENT') throw error
    return fallback
  }
}

export async function watch({ root = '.', env = process.env, get = request, sleep = wait, preview } = {}) {
  if (!env.GENRANK_API_KEY?.trim()) throw Error('비공개 API 인증 설정이 없습니다.')
  const dir = join(root, 'data')
  const ready = join(root, 'work', 'weekly-ready.json')
  const file = join(dir, 'status.json')
  async function build() {
    execFileSync(process.execPath, [join(import.meta.dirname, 'build.mjs')], {
      cwd:root, env:{SITE_ORIGIN:env.SITE_ORIGIN}, stdio:'pipe'
    })
    const paths = /^(PATH|HOME|USERPROFILE|LOCALAPPDATA|APPDATA|TEMP|TMP|TMPDIR|SYSTEMROOT|WINDIR|PROGRAMFILES|PROGRAMFILES\(X86\)|PROGRAMW6432)$/i
    await preview?.('python', [join(import.meta.dirname,'preview.py')], {
      cwd:root, env:Object.fromEntries(Object.entries(env).filter(([name]) => paths.test(name))), stdio:'pipe'
    })
  }
  const saved = await read(join(dir, 'snapshot.json'), [])
  let done = saved.map(b => b.week).sort().at(-1) ?? ''
  const previous = await read(ready, null)
  if (previous > done && (await read(join(dir,'live.json'), [])).some(b => b.week === previous)) done = previous

  for (;;) {
    try {
      let runs, week
      try {
        runs = await get(runsPath)
        week = completedWeek(runs)
      } catch { runs = null }
      const prior = await read(file, null)
      if (!week || week > done) {
        const status = await refresh({ dir, week, get: path => path === runsPath ? runs ?? {runs:[]} : get(path) })
        const success = status.state === 'updated' || status.state === 'verified'
        if (!success) {
          const beforeWatch = prior?.beforeWatch ?? prior ?? await read(join(dir,'verified.json'), {})
          const reason = week ? '새 판 갱신 실패.' : runs ? '완료된 한국 전국 회차가 없습니다.' : '회차 확인 실패.'
          const kept = status.week ? status.week + ' 보관판을 유지합니다.' : '이용할 수 있는 판이 없습니다.'
          status.message = reason + ' ' + kept + ' 24시간 뒤 자동으로 다시 시도합니다.'
          const { checked, checkedAt } = beforeWatch
          await save(file, { ...status, checked, checkedAt, beforeWatch })
        }
        console.log(status.message)
        await build()
        if (success && !status.failedCount) {
          await mkdir(join(root, 'work'), { recursive:true })
          await save(ready, week)
          done = week
        }
      } else {
        if (prior?.beforeWatch) {
          await save(file, prior.beforeWatch)
          try { await build() }
          catch (error) { await save(file, prior); throw error }
        }
        console.log(week + ' 기준 새 회차가 없습니다.')
      }
    } catch {
      console.error('회차 확인 또는 빌드 실패. 다음 확인 때 다시 시도합니다.')
    }
    await sleep(86400000)
  }
}

if (import.meta.main) {
  watch({ preview:execFileSync }).catch(() => {
    console.error('감시를 시작할 수 없습니다. API 인증 설정과 로컬 자료를 확인하세요.')
    process.exitCode = 1
  })
}
