import test from 'node:test'
import assert from 'node:assert/strict'
import snapshot from '../data/snapshot.json' with {type:'json'}
import december from './fixtures/december.mjs'
import boards from '../data/boards.json' with {type:'json'}
import {trios, explain, solve, openingTrio, flipTrio, doubleAnswer} from '../src/round.mjs'
import {page, gradingExample} from '../src/page.mjs'

test('첫 문제는 숫자 표기를 피하고 한 이름을 바꿀 때 15쌍 판정이 뒤집힌다',()=>{
 for(const b of [boards[1],...snapshot]){
   const first=openingTrio(b,'다산-정약용')
   assert.equal(new Set(first).size,3)
   const proof=trios(b,new Map(),first)
   const other=flipTrio(b,first)
   if(b===boards[1]){
     assert.ok(first.includes('다산-정약용'))
     assert.equal(proof.pairs.length,1)
     assert.ok(!b.pages.flatMap(p=>p.items).some(x=>first.includes(x.id)&&/[①②]/.test(x.name)))
     assert.ok(other)
   }
   if(!other){assert.equal(proof.blocked,0);continue}
   assert.equal(other.filter((id,i)=>id!==first[i]).length,1)
   assert.equal(new Set(other).size,3)
   assert.notEqual(!!proof.pairs.length,!!trios(b,new Map(),other).pairs.length)
 }
})

test('모든 판의 세 이름을 15쌍과 직접 대조하고 12월 아홉 판의 합계를 확인한다',()=>{
 let total=0, missed=0
 for(const b of snapshot){
   const proof=trios(b)
   const pairs=Object.keys(solve(b).scores).map(pair=>new Set(explain(b,pair).kept))
   const ids=Object.keys(explain(b,'').sources)
   let count=0
   for(const [i,x] of ids.entries())for(const [j,y] of ids.slice(i+1).entries())for(const z of ids.slice(i+j+2)){
     if(!pairs.some(s=>s.has(x)&&s.has(y)&&s.has(z)))count++
   }
   assert.equal(proof.blocked,count)
   assert.equal(proof.total,ids.length*(ids.length-1)*(ids.length-2)/6)
   assert.equal(proof.pairs.length>0,count===0)
   if(december.includes(b)){
     total+=proof.total
     missed+=proof.blocked
   }
 }
 assert.deepEqual([total,missed],[2981,116])
})
test('두 표기를 묶으면 원본 명단에서 동시에 불가능하던 세 이름이 들어간다',()=>{
 const b=boards[1], aliases=new Map(Object.entries(b.aliases))
 const base=trios(b,new Map(),[],'다산-정약용')
 assert.equal(base.blocked,10)
 assert.ok(base.ids.includes('다산-정약용'))
 const merged=trios(b,aliases,base.ids)
 assert.equal(merged.blocked,0)
 assert.ok(merged.pairs.includes('CD'))
 const alt=trios(b,new Map(),Object.keys(explain(b,'CE').sources).filter(x=>explain(b,'CE').kept.includes(x)).slice(0,3))
 assert.ok(alt.pairs.includes('CE'))
 assert.equal(trios(b,new Map(),['xxx','xxx','xxx']).blocked,10)
 assert.equal(trios({pages:[{letter:'A',items:[]}]}),null)
 const html=page(boards,1,{removed:'ABDF',sealed:true,duo:false})
 assert.match(html,/364가지 중 10가지/)
 assert.match(html,/세 이름/)
})
test('표기를 바꿔 서로 다른 두 원본이 합쳐질 때는 세 항목으로 오해할 수 없도록 알린다',()=>{
 const b=boards[1], [a,c]=Object.entries(b.aliases)[0]
 const chosen=[a,c,'다산-정약용'], state={removed:'ABDF',sealed:true,duo:false}
 const result=merge=>page(boards,1,state,merge,'','',false,'',false,'','',chosen)
 assert.doesNotMatch(result(false),/세 이름을 2개 항목으로/)
 assert.match(result(true),/세 이름을 2개 항목으로/)
 assert.doesNotMatch(result(true),/선택한 이름이 모두 남습니다/)
})

test('대표판의 답 단추 위치가 고정되지 않고 이전 주 BE가 현재 9개만 남기는 근거를 보여준다',()=>{
 const mix=[...boards,...snapshot]
 const variants=new Set()
 for(let i=3;i<mix.length;i++){
   const html=page(mix,i,undefined,false,'','',false,'',false,'','',[],false,false,true)
   const choice=html.match(/data-act="choose-([01])"/)
   if(choice)variants.add(choice[1])
 }
 assert.equal(variants.size,2)
 const after=list=>page(list,1,undefined,false,'','',false,'',false,'','',openingTrio(list[1]),true)
 const sample=after(boards)
 assert.match(sample,/지난주.*10개.*이번 주.*정약용/)
 assert.doesNotMatch(page([boards[1]],0),/지난주 정답/)
 const reordered=structuredClone(boards)
 for(const p of reordered[1].pages)p.letter=({A:'B',B:'A'})[p.letter]??p.letter
 assert.match(after(reordered),/이번 주.*A.*E.*9개/)
})

test('한 표기만 묶었을 때 두 답이 모두 성립하는지 확인한다',()=>{
 const b=boards[1], first=openingTrio(b), second=flipTrio(b,first)
 const found=doubleAnswer(b,first,second)
 assert.deepEqual([found.x,found.y],['김구','김구-독립운동가'])
 const sample=gradingExample(b)
 assert.equal(sample.answer,'김구')
 assert.equal(sample.twin,'김구')
 assert.deepEqual(sample.rest.map(id=>explain(b,'').sources[id][0]).sort(),['C','D'])
 assert.equal(sample.entry,'김구 독립운동가')
 assert.equal(sample.pair,'CD')
 const {sources}=explain(b,'')
 assert.ok(sources[found.y].includes(sample.clip))
 assert.ok(!sources[found.x].some(l=>sample.pair.includes(l)))
 assert.equal(gradingExample({...b,aliases:null}),null)
 const live=snapshot.find(x=>x.slug===b.slug&&x.week===b.week)
 const ids=new Map(live.pages.flatMap(p=>p.items.map(x=>[x.slug,x.id])))
 const api=gradingExample({...live,aliases:Object.fromEntries(Object.entries(b.aliases).map(([x,y])=>[ids.get(x),ids.get(y)]))})
 assert.equal(api.entry,sample.entry)
 assert.equal(api.answer,sample.answer)
 assert.equal(api.pair,sample.pair)
 for(const id of api.rest)assert.ok(api.prompt.includes(live.pages.flatMap(p=>p.items).find(x=>x.id===id).name))
 assert.deepEqual([found.firstPair,found.secondPair],['CD','CD'])
 assert.equal(doubleAnswer({...b,aliases:undefined},first,second),null)
 assert.equal(doubleAnswer(b,first,first),null)
 assert.equal(doubleAnswer(b,second,second),null)
})
