import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { explain, pledge, singlePage, solve } from '../src/round.mjs'

const boards = JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8'))
assert.ok(new Set(boards.map(b => b.week + '/' + b.slug)).size >= 9, '검산할 스냅샷이 누락됨')
const maximum = rows => Math.max(...rows.map(row => row.slugs.size))
const winners = (rows, best) => rows.filter(r => r.slugs.size === best).map(r => r.key).sort()

for (const board of boards) test(`${board.week} ${board.slug} — 모든 선택·약속을 원본 슬러그로 검산`, () => {
  const items = board.pages.flatMap(p => p.items)
  const ids = new Map(items.map(i => [i.slug, i.id]))
  for (const { slug, id } of items) {
    assert.ok(slug && id)
    assert.equal(ids.get(slug), id)
  }
  assert.equal(new Set(ids.values()).size, ids.size)
  const difference = (a, b) => [...a.keys()].filter(s => !b.has(s)).map(s => ids.get(s)).sort()

  // Expand each existing selection with the next page, using only source slugs.
  const rows = [{ key: '', slugs: new Set() }]
  for (const { letter, items } of board.pages) {
    const page = items.map(i => i.slug)
    rows.push(...rows.map(({ key, slugs }) => ({
      key: [...key, letter].sort().join(''),
      slugs: new Set([...slugs, ...page])
    })))
  }
  const budgets = [1, 2, 3, 4, 5, 6].map(n => rows.filter(r => r.key.length === n))
  assert.deepEqual(budgets.map(group => group.length), [6, 15, 20, 15, 6, 1])
  assert.equal(new Set(rows.map(r => r.key)).size, 64)
  const maxima = budgets.map(maximum)
  const [singles, pairs] = budgets
  const sources = Object.fromEntries([...ids].map(([slug, id]) => [
    id, singles.filter(r => r.slugs.has(slug)).map(r => r.key).sort()
  ]))
  for (const [index, group] of budgets.entries()) {
    const counts = group.map(({ key, slugs }) => {
      const { kept, missing, sources: actual } = explain(board, key)
      assert.deepEqual(kept.sort(), [...slugs].map(s => ids.get(s)).sort(), key)
      assert.deepEqual(missing.sort(), difference(ids, slugs), key)
      assert.deepEqual(actual, sources, key)
      return kept.length
    })
    assert.equal(Math.max(...counts), maxima[index])
  }

  const [one, two] = maxima
  const solution = solve(board)
  assert.equal(solution.total, ids.size)
  assert.equal(solution.minPages, maxima.indexOf(ids.size) + 1)
  assert.deepEqual(solution.scores, Object.fromEntries(pairs.map(r => [r.key, r.slugs.size])))
  assert.equal(solution.best, two)
  assert.deepEqual(solution.pairs, winners(pairs, two))

  for (const [slug, id] of ids) {
    const contains = row => row.slugs.has(slug)
    const protectedBest = maximum(singles.filter(contains))
    assert.deepEqual(singlePage(board, id), { best: one, protectedBest, cost: one - protectedBest }, slug)
    const eligible = pairs.filter(contains)
    const best = maximum(eligible)
    const optimal = winners(eligible, best)
    for (const { key, slugs } of pairs) {
      const actual = pledge(board, key, id)
      const sharesPage = p => [...p].some(letter => key.includes(letter))
      const example = optimal.includes(key) ? key : optimal.find(sharesPage) ?? optimal[0]
      const next = pairs.find(r => r.key === example).slugs
      const label = `${key} / ${slug}`
      assert.equal(actual.best, best, label)
      assert.equal(actual.cost, two - best, label)
      assert.equal(actual.kept, slugs.has(slug), label)
      assert.deepEqual(actual.pairs, optimal, label)
      assert.equal(actual.example, example, label)
      assert.deepEqual(actual.gain.sort(), difference(next, slugs), label)
      assert.deepEqual(actual.loss.sort(), difference(slugs, next), label)
    }
  }
})
