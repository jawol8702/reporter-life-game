import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import boards from './fixtures/december.mjs'

test('12월 검산표의 판별 최다와 고정 15쌍 누계를 서비스별 원본 주소로 다시 센다', () => {
  assert.equal(boards.length, 9)
  const services = {A:'ChatGPT', B:'네이버 AI 브리핑', C:'Claude', D:'Gemini', E:'구글 AI 개요', F:'네이버 AI탭'}
  const questions = {'historical-best-general':'한국사', 'science-best-general':'과학',
    'influential-figures-human-history-ko':'세계사', 'arts-best-general':'미술'}
  const letters = Object.keys(services)
  const pairs = letters.flatMap((a,i) => letters.slice(i+1).map(b => a+b))
  const results = boards.map(({week,slug,pages}) => {
    const names = new Map(pages.map(p => [p.service, new Set(p.items.map(x => x.slug))]))
    const total = new Set([...names.values()].flatMap(set => [...set])).size
    const count = Object.fromEntries(pairs.map(([a,b]) =>
      [a+b, names.get(services[a]).union(names.get(services[b])).size]))
    const best = Math.max(...Object.values(count))
    const link = `[${questions[slug]}](https://www.genrank.com/ko-kr/q/${slug})`
    return {label:week+' '+link, total, count, best, winners:pairs.filter(p => count[p] === best)}
  })
  const sum = fn => results.reduce((n,r) => n+fn(r), 0)
  const all = sum(r => r.total), most = sum(r => r.best)
  const byWeek = results.map(r => [r.label, r.total, r.count.BD, r.best, r.winners.join(', '), r.total-r.best])
  byWeek.push(['합계', all, sum(r => r.count.BD), most, '—', all-most])
  const byPair = pairs.map(p => {
    const kept = sum(r => r.count[p])
    return [p, [...p].map(l => services[l]).join(' + '), kept, all-kept, sum(r => r.winners.includes(p))]
  })
  const doc = readFileSync('docs/edition-evidence.md','utf8')
  const rows = doc.split(/\r?\n\r?\n/).filter(block => block.startsWith('|'))
    .flatMap(table => table.trim().split(/\r?\n/).slice(2))
  assert.deepEqual(rows.map(row => row.split('|').slice(1,-1).map(x => x.trim())).sort(),
    [...byWeek, ...byPair].map(row => row.map(String)).sort())
})
