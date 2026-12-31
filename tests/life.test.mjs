import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {leafOf,lifeOf} from '../src/life.mjs'
import {collect} from '../scripts/history.mjs'
import {SourceError} from '../scripts/genrank.mjs'
const boards=JSON.parse(readFileSync('data/snapshot.json','utf8'))

test('저장해 둔 아홉 판에서 몇 곳이 말했느냐에 따라 다음 주에 사라진 수를 센다',()=>{
  const life=lifeOf(boards.map(leafOf))
  assert.deepEqual(life.next,{1:[16,25],2:[2,10],3:[0,4],4:[0,23]})
  assert.deepEqual([life.papers,life.answers,life.questions,life.weeks],[9,54,4,3])
  // 한 곳만 말한 경우를 하나도 빼지 않고 적는다
  assert.equal(life.cases.length,25);assert.equal(life.cases.filter(x=>x.gone).length,16)
  const darwin=life.cases.find(x=>x.name==='찰스 다윈')
  assert.deepEqual([darwin.by,darwin.week,darwin.to,darwin.gone],['Claude','2026-12-20','2026-12-27',true])
  // 사라진 뒤 한 주를 더 잰 이름만 돌아왔는지 말할 수 있다
  const later=life.cases.filter(x=>x.back!==null);assert.ok(later.length&&later.every(x=>x.gone));assert.equal(life.cases.find(x=>x.name==='정주영').back,false);assert.equal(life.cases.find(x=>x.name==='박정희 전 대통령').back,true)
})
test('같은 주 같은 질문은 한 번만 세고, 한 주가 비면 잇지 않는다',()=>{
  const leaf=(week,names)=>({slug:'q',question:'q',category:'c',week,names:Object.fromEntries(names.map(([n,by])=>[n,[n,by]]))})
  const life=lifeOf([leaf('2027-01-03',[['가',1],['나',63]]),leaf('2027-01-03',[['가',1],['나',63]]),leaf('2027-01-10',[['나',63]]),leaf('2027-01-24',[['다',1]])])
  assert.deepEqual([life.papers,life.next[1],life.next[4]],[3,[1,1],[0,1]])
})
test('지난 주를 받을 때는 있는 것을 건너뛰고, 한도에서 멈추고, 실패한 질문만 빼고 이어 간다',async()=>{
  const asked=[],kept=[],answer=(slug,week)=>({...structuredClone(boards.find(b=>b.slug==='historical-best-general')),slug,week})
  const read=async(slug,week)=>{asked.push(slug+week);if(slug==='b')throw new SourceError('질문이나 응답의 형식이 맞지 않습니다.');return answer(slug,week)}
  const done=await collect({saved:[{slug:'a',week:'2026-12-27'}],slugs:['a','b'],weeks:['2026-12-27','2026-12-20'],read,limit:9,pause:async()=>{},keep:async x=>kept.push(x.length)})
  assert.deepEqual(asked,['a2026-12-20','b2026-12-27','b2026-12-20']);assert.equal(done.saved.length,2);assert.deepEqual(done.skipped,['b 2026-12-27','b 2026-12-20']);assert.deepEqual(kept,[2])
  // 답변 글은 저장하지 않는다. 이름과, 말한 서비스만 남긴다
  assert.deepEqual(Object.keys(done.saved[1]).sort(),['category','names','question','slug','week'])
  assert.equal((await collect({saved:[],slugs:['a'],weeks:['2026-12-27','2026-12-20'],read,limit:1,pause:async()=>{},keep:async()=>{}})).more,true)
  await assert.rejects(collect({saved:[],slugs:['a'],weeks:['2026-12-27'],read:async()=>{throw new SourceError('GenRank 요청 실패 (HTTP 429).')},limit:9,pause:async()=>{},keep:async()=>{}}),/429/)
})
