import test from 'node:test'
import assert from 'node:assert/strict'
import boards from '../data/boards.json' with {type:'json'}
import {page} from '../src/page.mjs'
import {pledge, singlePage, spotlight, weeklyPairs} from '../src/round.mjs'

test('매주 같은 두 장은 최신판의 원본 15쌍을 서비스별로 비교하고 최대 손해가 같은 조합을 모두 싣는다',()=>{
 const make=(week,sizes,letters='ABCDEF')=>({
   slug:'weekly',question:'주간 기록',week,method:'공개 기록',
   pages:sizes.map((n,i)=>({letter:letters[i],service:'서비스'+(i+1),
     items:Array.from({length:n},(_,j)=>({id:week+'-'+i+'-'+j,slug:i+'-'+j,name:i+'-'+j}))}))
 })
 const first=make('2026-12-06',[5,4,2,2,1,1])
 const old=make('2026-12-13',[1,1,1,1,8,8])
 const second=make('2026-12-13',[5,1,4,2,1,1],'ACBDEF')
 const third=make('2026-12-20',[5,4,2,4,1,1])
 second.pages[0].items.push({...second.pages[0].items[0],id:'duplicate'})
 const mix=[first,old,third,second,{...first,slug:'other'}]
 assert.equal(weeklyPairs([old,second],0,'AB'),null)
 assert.equal(weeklyPairs([first,second],0,'AB').weeks.length,2)
 const r=weeklyPairs(mix,0,'AB')
 assert.equal(r.loss,2)
 assert.deepEqual(r.pairs.map(c=>[c.pair,c.scores]),[['AC',[7,9,7]],['AD',[7,7,9]]])
 assert.deepEqual(r.weeks.map(w=>[w.index,w.mine,w.best]),[[0,9,9],[3,6,9],[2,9,9]])
 assert.deepEqual(weeklyPairs(mix,1,'AB').weeks,r.weeks)
 const state={removed:'CDEF',sealed:true,duo:false}
 const html=page(mix,0,state,false,'AC')
 assert.match(html,/매주 같은 두 장/)
 assert.match(html,/3주간 15가지 조합/)
 assert.match(html,/제안 1 · 서비스1 \+ 서비스3/)
 assert.match(html,/제안 2 · 서비스1 \+ 서비스4/)
 assert.match(html,/내 선택 6개 · 제안 1 9개 · 제안 2 7개 · 최고 9개/)
 assert.match(html,/가장 큰 차이 3개/)
 const own=page(mix,0,{...state,removed:'BDEF'},false,'','',false,'',true)
 assert.match(own,/내 선택 · 제안 1/)
 assert.doesNotMatch(own,/내 선택 \d+개 · 제안 1 \d+개/)
 assert.match(own,/해당 주 해설/)
 assert.match(html,/data-act="board-3"/)
 assert.doesNotMatch(html,/data-act="board-1"/)
 assert.doesNotMatch(page([first],0,state),/매주 같은 두 장/)
 assert.doesNotMatch(page(mix,0),/매주 같은 두 장/)
 const changed=structuredClone(second)
 changed.pages[5].service='다른 서비스'
 assert.equal(weeklyPairs([first,changed],0,'AB'),null)
 const same=make('2026-12-27',[5,4,2,2,1,1])
 assert.equal(weeklyPairs([first,same],0,'AB').loss,0)
 assert.doesNotMatch(page([first,same],0,state),/가장 큰 차이/)
})
test('약속이 있으면 전체 최고보다 약속을 지킨 조합을 먼저 평가한다',()=>{
 const view=removed=>page(boards,1,{removed,sealed:true,duo:false},0,'','',false,'',false,'다산-정약용')
 assert.match(view('ABDF'),/CE · 약속 실패/)
 assert.match(view('ABEF'),/CD · 약속 달성/)
 assert.match(view('ABEF'),/약속을 지킨 최고 조합/)
 assert.doesNotMatch(view('ABEF'),/다른 조합이 있습니다|‘김대중’와/)
})

test('교정 지면은 제외한 답에 교정선을 긋고 확정 후 빠진 이름부터 차례로 보여 준다',()=>{
 const view=page(boards,1,{removed:'ABDF',sealed:true,duo:false})
 assert.equal((view.match(/class="strike"/g)??[]).length,4)
 assert.ok(view.indexOf('사라진 이름 확인하기')>=0)
 assert.ok(view.indexOf('사라진 이름 확인하기')<view.indexOf('한 장만 바꾼다면'))
 assert.ok(view.indexOf('한 장만 바꾼다면')<view.indexOf('id="reason-note"'))
})
test('지난 판에서 다음 도전으로 넘어갈 때는 같은 질문의 최신 판본을 연다',()=>{
 const mix=[...boards,{...boards[0],revision:'api-first'},{...boards[1],revision:'api-second'}]
 const sealed=page(mix,3,{removed:'ACDF',sealed:true,duo:false})
 assert.match(sealed,/다음 도전 · 정약용/)
 assert.doesNotMatch(sealed,/제 4장/)
})
test('수업 주인공은 이름을 하드코딩하지 않고 실제 등장 조합으로 정한다',()=>{
 const b=structuredClone(boards[1])
 for (const p of b.pages) for(const x of p.items) if(x.id==='다산-정약용') x.name='학자'
 const f=spotlight(b)
 assert.deepEqual([f.name,f.oneCost,f.twoCost,f.free,f.protectedPair],['학자',4,1,'CE','CD'])
 assert.equal(spotlight(boards[0]).twoCost,0)
 assert.deepEqual(spotlight({...b,pages:b.pages.toReversed()}),f)
 assert.match(page([b],0),/학자 지키기/)
 assert.match(page([b],0,undefined,false,'','',false,'',false,'','',[],true),/학자 · 여섯 장 중 한 장/)
 assert.doesNotMatch(page([b],0),/정약용 지키기/)
})
test('정약용 약속의 기회비용이 한 장 4, 두 장 1, 묶으면 0이 된다',()=>{
 const b=boards[1],id='다산-정약용'
 assert.deepEqual(singlePage(b,id),{best:9,protectedBest:5,cost:4})
 const r=pledge(b,'CE',id)
 assert.equal(r.cost,1)
 assert.equal(r.example,'CD')
 assert.deepEqual(r.gain,[id])
 assert.deepEqual(new Set(r.loss),new Set(['김구','김대중']))
 const linked=pledge(b,'CD',id,new Map(Object.entries(b.aliases)))
 assert.equal(linked.cost,0)
 assert.equal(linked.kept,true)
 assert.equal(pledge(b,'CE','없는이름'),null)
})
test('결과에서 원고를 바꾸기 전에도 세 가지 기준과 교체의 득실이 보인다',()=>{
 const state={removed:'ABDF',sealed:true,duo:false}
 const html=page(boards,1,state,0,'','',false,'',false,'다산-정약용','1')
 const ink=html.match(/<div class="mission">([\s\S]*?)<div class="ledger">/)[1].replace(/<[^>]*>/g,' ')
 assert.match(ink,/CE\s*→\s*CD/)
 assert.match(ink,/잃음\s*김구, 김대중/)
 assert.match(ink,/한 장\s*4개[\s\S]*두 장\s*1개[\s\S]*묶기\s*0개/)
 assert.doesNotMatch(page(boards,1,undefined,0,'','',false,'',false,'다산-정약용'),/data-act="balance"/)
})
test('수업 첫 행동과 봉인 이후 주차 비교를 구분한다',()=>{
 const intro=page(boards,0)
 assert.match(intro,/수업 5분/)
 assert.doesNotMatch(intro,/최적 기록|Gemini|Claude/)
 const sealed=page(boards,0,{removed:'ACDF',sealed:true,duo:false})
 assert.match(sealed,/14개 중 <b>5개를 놓칩니다/)
 assert.match(sealed,/2장 → 3장/)
})
test('두 표기 쌍의 네 가지 가정을 각각 판정하고 한 줄 근거를 남긴다',()=>{
 const state={removed:'ABDF',sealed:true,duo:false}
 for (const [i,n] of ['13/14','12/13','12/13','11/12'].entries()){
   const html=page(boards,1,state,i)
   assert.match(html,new RegExp('data-act="group-'+i+'"[^>]*aria-pressed="true"'))
   assert.ok(html.includes('CE '+n))
   assert.match(html,/id="reason-note"/)
 }
})
test('다른 주 비교에서 봉인한 CE와 교체 중인 CD를 구분해 둘 다 검산한다',()=>{
 const state={removed:'ABDF',sealed:true,duo:false}
 const html=page(boards,1,state,false,'CD')
 assert.match(html,/<h1>[^<]*CD/)
 assert.match(html,/확정 CE · 7\/10/)
 assert.match(html,/교체 CD · 5\/10/)
 assert.match(html,/2026-12-20/)
})
