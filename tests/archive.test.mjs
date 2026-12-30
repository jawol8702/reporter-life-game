import test from 'node:test'
import assert from 'node:assert/strict'
import boards from '../data/boards.json' with {type:'json'}
import * as view from '../src/page.mjs'

test('보관소는 같은 주의 옛 판본을 최신판으로 표시하지 않는다',()=>{
  const mix=[...boards,{...boards[1],revision:'api-new'}]
  const button=i=>view.page(mix,i).match(/data-act="library">([\s\S]*?)<\/button>/)[1]
  assert.match(button(3),/최신.*2026-12-27/)
  assert.doesNotMatch(button(1),/최신/)
  assert.match(button(0),/2026-12-20/)
})

test('주간 변화는 원고 순서와 내부 ID가 달라도 같은 AI의 원본 주소를 비교한다',()=>{
  const before=boards[0], now=structuredClone(before)
  now.pages.reverse()
  for(const p of now.pages)for(const a of p.items)a.id='new-'+a.id
  assert.match(view.editionChange(now,before),/그대로/)
  now.pages[0].items.push({id:'new',name:'추가',slug:'added'})
  assert.match(view.editionChange(now,before),/원고 1장.*새 이름 1개.*빠진 이름 0개/)
  now.pages[0].service='다른 AI'
  assert.match(view.editionChange(now,before),/AI 구성 변경/)
  delete now.pages[0].items[0].slug
  assert.match(view.editionChange(now,before),/비교 불가/)
})
