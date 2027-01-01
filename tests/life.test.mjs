import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {leafOf,lifeOf} from '../src/life.mjs'
import {EventEmitter} from 'node:events'
import {askKey,collect,typedKey,whyRefused} from '../scripts/history.mjs'
import {SourceError} from '../scripts/genrank.mjs'
const boards=JSON.parse(readFileSync('data/snapshot.json','utf8'))

test('저장해 둔 아홉 판에서 몇 곳이 말했느냐에 따라 다음 주에 사라진 수를 센다',()=>{
  const life=lifeOf(boards.map(leafOf))
  assert.deepEqual(life.next,{1:[16,25],2:[2,10],3:[0,4],4:[0,23]})
  assert.deepEqual([life.papers,life.answers,life.questions,life.weeks],[9,54,4,3])
  assert.deepEqual(life.comparison,{questions:3,pairs:5,observations:62,uniqueOne:20})
  // 한 곳만 말한 경우를 하나도 빼지 않고 적는다
  assert.equal(life.cases.length,25);assert.equal(life.cases.filter(x=>x.gone).length,16)
  const darwin=life.cases.find(x=>x.name==='찰스 다윈')
  assert.deepEqual([darwin.by,darwin.week,darwin.to,darwin.gone],['Claude','2026-12-20','2026-12-27',true])
  // 주마다 따로 센 수를 더하면 전체와 같고, 혼자 말한 이름을 AI마다 더해도 같다
  const sum=(list,key)=>list.reduce(([a,b],x)=>[a+x[key][0],b+x[key][1]],[0,0])
  assert.deepEqual(life.steps.map(x=>x.week+'→'+x.to),['2026-12-13→2026-12-20','2026-12-20→2026-12-27']);assert.deepEqual([sum(life.steps,'one'),sum(life.steps,'many')],[life.next[1],life.next[4]])
  assert.deepEqual([life.spread,life.alone.ChatGPT,life.alone.Gemini],[{names:117,unique:69,one:50,all:18},[0,33],[13,68]]);assert.equal(Object.values(life.alone).reduce((n,x)=>n+x[0],0),life.spread.one)
  // 사라진 뒤 한 주를 더 잰 이름만 돌아왔는지 말할 수 있다
  const later=life.cases.filter(x=>x.back!==null);assert.ok(later.length&&later.every(x=>x.gone));assert.equal(life.cases.find(x=>x.name==='정주영').back,false);assert.equal(life.cases.find(x=>x.name==='박정희 전 대통령').back,true)
})
test('같은 주 같은 질문은 한 번만 세고, 한 주가 비면 잇지 않는다',()=>{
  const leaf=(week,names)=>({slug:'q',question:'q',category:'c',week,names:Object.fromEntries(names.map(([n,by])=>[n,[n,by]]))})
  const life=lifeOf([leaf('2027-01-03',[['가',1],['나',63]]),leaf('2027-01-03',[['가',1],['나',63]]),leaf('2027-01-10',[['나',63]]),leaf('2027-01-24',[['다',1]])])
  assert.deepEqual([life.papers,life.next[1],life.next[4]],[3,[1,1],[0,1]])
  assert.deepEqual(life.comparison,{questions:1,pairs:1,observations:2,uniqueOne:1})
  assert.deepEqual([life.spread.names,life.spread.unique],[4,3])
})
test('지난 주를 받을 때는 있는 것을 건너뛰고, 한도에서 멈추고, 실패한 질문만 빼고 이어 간다',async()=>{
  const asked=[],kept=[],answer=(slug,week)=>({...structuredClone(boards.find(b=>b.slug==='historical-best-general')),slug,week})
  const read=async(slug,week)=>{asked.push(slug+week);if(slug==='b')throw new SourceError('질문이나 응답의 형식이 맞지 않습니다.');return answer(slug,week)}
  const done=await collect({saved:[{slug:'a',week:'2026-12-27'}],slugs:['a','b'],weeks:['2026-12-27','2026-12-20'],read,limit:9,pause:async()=>{},keep:async x=>kept.push(x.length)})
  assert.deepEqual(asked,['a2026-12-20','b2026-12-27','b2026-12-20']);assert.equal(done.saved.length,2);assert.deepEqual(done.skipped,['b 2026-12-27','b 2026-12-20']);assert.deepEqual(kept,[2])
  // 그 질문을 처음 잰 주보다 앞은 묻지 않는다
  const early=[];await collect({saved:[],slugs:['a','c'],weeks:['2026-12-27','2026-12-20','2026-12-13'],since:new Map([['c','2026-12-20']]),read:async(slug,week)=>{early.push(slug+week);return answer(slug,week)},limit:9,pause:async()=>{},keep:async()=>{}})
  assert.deepEqual(early,['a2026-12-27','a2026-12-20','a2026-12-13','c2026-12-27','c2026-12-20'])
  // 답변 글은 저장하지 않는다. 이름과, 말한 서비스만 남긴다
  assert.deepEqual(Object.keys(done.saved[1]).sort(),['category','names','question','slug','week'])
  assert.equal((await collect({saved:[],slugs:['a'],weeks:['2026-12-27','2026-12-20'],read,limit:1,pause:async()=>{},keep:async()=>{}})).more,true)
  await assert.rejects(collect({saved:[],slugs:['a'],weeks:['2026-12-27'],read:async()=>{throw new SourceError('GenRank 요청 실패 (HTTP 429).')},limit:9,pause:async()=>{},keep:async()=>{}}),/429/)
})
test('터미널에 붙여 넣은 키에서 줄바꿈과 조종 글자를 걷어 낸다',()=>{
  assert.equal(typedKey('\x1b[200~ab_12\x1b[201~\r'),'ab_12');assert.equal(typedKey(' ab_12x\x7f \n'),'ab_12');assert.equal(typedKey('\r'),'')
})
test('키를 두 번 물어도 받고, 화면에는 글자 수만 남긴다',async()=>{
  const said=[],raw=[],input=Object.assign(new EventEmitter(),{setRawMode(on){raw.push(on);return this},setEncoding(){return this},resume(){return this},pause(){return this}})
  const ask=(...parts)=>{const answer=askKey('키: ',input,x=>said.push(x));for(const p of parts)input.emit('data',p);return answer}
  assert.equal(await ask('grk_','abc','\r'),'grk_abc');assert.equal(await ask('\r','grk_z\r\n'),'grk_z','남은 Enter는 흘려보낸다')
  assert.ok(!said.join('').includes('grk_')&&said.join('').includes('7글자'));assert.deepEqual(raw,[true,false,true,false]);assert.equal(input.listenerCount('data'),0)
})
test('거절된 까닭을 글자 수로 가려 준다',()=>{
  assert.match(whyRefused('grk_'+'a'.repeat(64)),/새로 발급/);assert.match(whyRefused('grk_'+'a'.repeat(60)),/64글자/);assert.match(whyRefused('grk_'+'a'.repeat(64)+'grk_'+'a'.repeat(64)),/136글자/)
})
