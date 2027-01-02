import test from 'node:test'
import assert from 'node:assert/strict'
import boards from './fixtures/december.mjs'
import archive from '../data/boards.json' with {type:'json'}
import * as pages from '../scripts/pages.mjs'
import {leafOf, lifeOf} from '../src/life.mjs'

test('고정 조합과 판별 최다를 나누고 9판의 135가지 결과를 원본 주소로 검산한다', () => {
  assert.equal(typeof pages.coverageOf, 'function')
  const {summary, rows, pairs} = pages.coverageOf([...archive, ...boards])
  assert.deepEqual(summary, {boards:9, questions:4, weeks:3, first:'2026-12-13', last:'2026-12-27',
    total:117, unique:69, fixed:85, best:109, pair:'BD', services:'네이버 AI 브리핑 + Gemini', wins:0})
  assert.equal(rows.length, 9)
  assert.equal(pairs.length, 15)
  for (const {board, scores} of rows) {
    const expected = {}
    for (const a of board.pages) for (const b of board.pages) if (a.letter < b.letter) {
      expected[a.letter+b.letter] = new Set([...a.items, ...b.items].map(x => x.slug)).size
    }
    assert.deepEqual(scores, expected, board.revision)
  }
  assert.deepEqual(pairs.map(p => [p.pair, p.fixed, p.wins]), [
    ['BD',85,0], ['CD',84,1], ['DF',84,2], ['DE',83,3], ['BE',79,1],
    ['EF',77,0], ['CE',75,1], ['CF',75,0], ['AD',71,0], ['BC',69,1],
    ['BF',68,1], ['AE',61,0], ['AF',61,0], ['AC',58,0], ['AB',56,0]
  ])
})

test('새 주와 정정판에서 날짜, 표본과 1위 조합이 바뀌며 같은 주소를 중복해서 세지 않는다', () => {
  assert.equal(pages.coverageOf(archive), null)
  const world = boards.find(b => b.slug.startsWith('influential') && b.week === '2026-12-20')
  const next = {...structuredClone(world), week:'2027-01-03', revision:'api-corrected'}
  next.pages.reverse()
  for (const p of next.pages) for (const x of p.items) x.id += p.letter
  const old = {...next, revision:'api-old', pages:boards[0].pages}
  const measured = [...boards, old, next]
  const coverage = pages.coverageOf(measured)
  assert.deepEqual(coverage.summary, {boards:10, questions:4, weeks:4, first:'2026-12-13', last:'2027-01-03',
    total:134, unique:69, fixed:101, best:126, pair:'CD', services:'Claude + Gemini', wins:2})
  const {body} = pages.lifePage(lifeOf(measured.map(leafOf)), coverage)
  for (const text of ['2027-01-03','10판','134건','101건','126건','Claude + Gemini','api-corrected']) assert.ok(body.includes(text), text)
  assert.ok(!body.includes('api-old'))
})

test('공개 표에서 9판의 검산과 질문 원문으로 갈 수 있고 단위, 동점, 해석 한계를 밝힌다', () => {
  const {body} = pages.lifePage(lifeOf(boards.map(leafOf)), pages.coverageOf(boards))
  const section = body.split('id="coverage"')[1]?.split('</section>')[0]
  assert.ok(section)
  for (const text of ['117건','85건','109건','24건','69개','9판','15가지','135가지','54건','0판','DE, DF','이용자 수','정확도']) {
    assert.ok(section.includes(text), text)
  }
  for (const {week, slug, question, revision} of boards) {
    assert.ok(section.includes(`href="/review/${week}/${slug}/${revision}/"`))
    assert.ok(section.includes(`href="https://www.genrank.com/ko-kr/q/${slug}"`))
    assert.ok(section.includes(question))
  }
  assert.equal((section.match(/<th scope="row">/g) ?? []).length, 9+15)
})
