import test from 'node:test'
import assert from 'node:assert/strict'
import boards from './fixtures/december.mjs'
import {frontPage,goneBetween,headlineOf,lastingOdds,steadyNames,traces,vanishStory,vanishing,presence,
  extraBoard,weeksOf,pastEditions,extraTip,extraMentions,tally,compareEditions} from '../src/vanish.mjs'
import {solve} from '../src/round.mjs'

test('표지에서 시작한 15개 선택 모두 다른 실제 신문을 보여 주되 동점과 친구 선택을 우선한다',()=>{
  const [b,next]=weeksOf(boards,'influential-figures-human-history-ko')
  for(const pick of Object.keys(solve(b).scores)){
    const normal=compareEditions(b,next,pick)
    const first=compareEditions(b,next,pick,null,true)
    assert.ok(first.other,pick)
    if(normal.other)assert.deepEqual(first.other,normal.other)
    else assert.notEqual(first.other.total,first.mine.total)
    assert.deepEqual(first.other,compareEditions(b,next,first.other.pair).mine)
    assert.notDeepEqual(first.other.names,first.mine.names)
    assert.equal(compareEditions(b,next,pick,'AD',true).other.pair,'AD')
  }
  assert.equal(compareEditions(b,null,'AC',null,true).other,null)
})

test('위인 질문에서는 13명 가운데 5명이 다음 주 여섯 곳 모두에서 사라지고 3명이 돌아온다',()=>{
  const s=vanishStory(boards)
  assert.equal(s.slug,'historical-best-general')
  assert.deepEqual(s.weeks,['2026-12-13','2026-12-20','2026-12-27'])
  assert.equal(s.names.length,13)
  assert.deepEqual(s.gone.map(x=>x.name),['박정희 전 대통령','노무현 전 대통령','김대중','유일한','정주영'])
  assert.deepEqual(s.back.map(x=>x.name),['박정희 전 대통령','노무현 전 대통령','김대중'])
  assert.equal(s.stayed.length,6)
  // 화면에 적는 수는 원본 답변에서 직접 세어도 같다.
  for(const x of s.gone)assert.ok(s.boards[1].pages.every(p=>p.items.every(y=>y.slug!==x.slug)))
  for(const x of s.back)assert.ok(s.boards[2].pages.some(p=>p.items.some(y=>y.slug===x.slug)))
})
test('한 주만 잰 질문에는 사라짐을 말하지 않고, 자취는 주마다 하나씩 적는다',()=>{
  assert.equal(vanishing(boards,'arts-best-general'),null)
  const s=vanishStory(boards)
  assert.deepEqual(presence(boards,s.slug,s.back[0].slug),[true,false,true])
  assert.equal(weeksOf(boards,s.slug).length,3)
  // 사라진 다섯은 첫 주에도 한 곳만 말했다. 여섯 곳이 함께 지운 것처럼 적지 않는다.
  assert.deepEqual(s.gone.map(x=>x.by[0]),[1,1,1,1,1])
  assert.deepEqual(s.names.find(x=>x.name==='세종대왕').by,[6,6,6])
})
test('호외는 가장 새 주의, 두 장에 다 담기지 않는 판이다',()=>{
  const b=extraBoard(boards),{best,total}=solve(b)
  assert.equal(b.week,'2026-12-27');assert.ok(best<total)
  assert.equal(b.slug,'science-best-general','한 사람이 두 표기로 나오는 위인 판은 고르지 않는다')
  assert.equal(extraBoard([]),null)
})
test('넣은 이름이 주마다 몇 곳에서 나왔는지 찾고, 없는 이름은 빈 결과다',()=>{
  const by=q=>traces(boards,q).map(x=>[x.name,x.weeks.map(w=>w.by)])
  assert.deepEqual(by('정주영'),[['정주영',[1,0,0]]])
  assert.deepEqual(by(' 정 주영 '),by('정주영'))
  assert.equal(by('김대중')[0][0],'김대중')
  assert.ok(by('김대중').some(x=>x[0]==='김대중 전 대통령'))
  for(const q of ['','  ','김','홍길동','<b>','.*'])assert.deepEqual(traces(boards,q),[],q)
})
test('한 곳만 말한 이름은 자주 사라지고, 네 곳 이상이 말한 이름은 사라지지 않았다',()=>{
  const {one,many}=lastingOdds(boards)
  assert.deepEqual(one,[16,25]);assert.deepEqual(many,[0,23])
  const steady=steadyNames(boards,'historical-best-general')
  assert.deepEqual(steady.map(x=>[x.name,x.by]),[['세종대왕',6],['이순신',6]])
  assert.deepEqual(steadyNames(boards,'none'),[])
})
test('특보 제목은 주마다 말한 곳의 수를 그대로 옮긴다',()=>{
  const say=(...by)=>headlineOf({name:'가',weeks:by.map(by=>({by}))}).slice(5)
  assert.equal(say(1,0,0),'2주째 어디에도 없다');assert.equal(say(3,1,0),'1주째 어디에도 없다')
  assert.equal(say(1,0,4),'사라졌다 돌아왔다');assert.equal(say(0,0,3),'새로 이름을 올렸다');assert.equal(say(0,2,2),'뒤늦게 자리를 잡았다')
  assert.equal(say(6,6,6),'3주 내내 여섯 곳 모두');assert.equal(say(6,2),'6곳에서 2곳으로 줄었다');assert.equal(say(2,5),'2곳에서 5곳으로 늘었다')
  assert.equal(say(4,3,3),'3주째 자리를 지켰다');assert.equal(say(5),'첫 측정에서 여섯 곳 중 5곳')
  for(const q of ['정주영','김대중','세종대왕','공자'])for(const x of traces(boards,q))assert.ok(headlineOf(x).startsWith(`‘${x.name}’, `))
})

// README의 ‘이 자료에서 찾은 사실’을 원고에서 바로 다시 센다. 한 판에서 같은 이름은 한 번만 센다.
test('12월 아홉 판의 통계를 저장해 둔 원고에서 다시 센다',()=>{
  const voices=b=>{const by=new Map();for(const p of b.pages)for(const slug of new Set(p.items.map(x=>x.slug)))by.set(slug,[...by.get(slug)??[],p.service]);return by}
  const all=boards.flatMap(b=>[...voices(b).values()]),alone=all.filter(v=>v.length===1),of=name=>[alone.filter(v=>v[0]===name).length,all.filter(v=>v.includes(name)).length]
  assert.deepEqual([all.length,alone.length,all.filter(v=>v.length===6).length],[117,50,18])
  assert.deepEqual([of('ChatGPT'),of('Gemini')],[[0,33],[13,68]])
  const next={1:[0,0],2:[0,0],3:[0,0]}
  for(const b of boards){
    const after=boards.find(x=>x.slug===b.slug&&Date.parse(x.week)-Date.parse(b.week)===7*864e5);if(!after)continue
    const later=voices(after);for(const [slug,v] of voices(b))if(next[v.length]){next[v.length][1]++;if(!later.has(slug))next[v.length][0]++}
  }
  assert.deepEqual(next,{1:[16,25],2:[2,10],3:[0,4]})
})

// ---- 첫 화면의 신문: 이번 주에 찍힌 이름과, 지난주에만 있던 빈자리
const paperBoard=(slug,week,...pages)=>({slug,week,question:slug+'?',revision:'api-'+slug+week,pages:pages.map((names,i)=>({letter:'ABCDEF'[i],service:'AI'+(i+1),items:names.map(n=>({id:n,slug:n.replaceAll(' ','-'),name:n}))}))})
test('지난 호는 같은 질문을 7일 간격으로 잰 최신 판본끼리 최근 순으로 짝짓는다',()=>{
  const a=paperBoard('q','2027-01-03',['가']),b=paperBoard('q','2027-01-10',['나'])
  const fix={...b,revision:'api-fix'},c=paperBoard('q','2027-01-17',['다'])
  const all=[b,c,a,fix,{...a,revision:'r1'},{...a,week:'2027-01-31'},{...b,slug:'other'}]
  assert.deepEqual(pastEditions(all),[[fix,c],[a,fix]])
  const dec=boards.filter(x=>x.week<='2026-12-27')
  assert.deepEqual(pastEditions(dec).map(([x])=>x.week.slice(-2)),['20','20','20','13','13'])
})
test('지난 호에서 한 곳만 말한 석상일은 다음 주 다른 서비스에 남는다',()=>{
  const [,before,next]=weeksOf(boards,'science-best-general')
  const tip=extraTip(before)
  assert.deepEqual(tip,{slug:'석상일-과학자',name:'석상일 (과학자)',service:'Gemini'})
  assert.deepEqual(extraMentions(next,tip),['구글 AI 개요'])
  assert.deepEqual(extraMentions(next,{slug:'김기문',name:'김기문'}),[])
})
test('예상은 같은 곳의 반복을 한 번만 세고, 표기나 주소 하나가 달라져도 같은 사람을 찾는다',()=>{
  const before=paperBoard('q','2027-01-03',['김구','김구'],['이순신'],['이순신'])
  const next=paperBoard('q','2027-01-10',['김구 독립운동가'],['김구','김구'])
  for(const item of next.pages[1].items)item.name='백범'
  const tip=extraTip(before)
  assert.deepEqual(tip,{slug:'김구',name:'김구',service:'AI1'})
  assert.deepEqual(extraMentions(next,tip),['AI1','AI2'])
  assert.equal(extraTip(paperBoard('q','2027-01-03',['김구'],['김구 독립운동가'])),null)
})
test('호외는 원고 두 장에 겹치는 이름을 한 번만 세고 빠진 이름도 돌려준다',()=>{
  const b=paperBoard('q','2027-01-03',['가','나'],['나'],['다'])
  assert.deepEqual(tally(b,'AB'),{total:3,kept:[['가','가'],['나','나']],missing:[['다','다']]})
})
test('인류사 BC와 친구 BF는 12명 동점이지만 다음 주에 사라진 5명 중 각각 3명과 0명을 실었다',()=>{
  const [b,next]=weeksOf(boards,'influential-figures-human-history-ko')
  const mine={pair:'BC',total:12,names:['찰스 다윈','카를 마르크스','에이브러햄 링컨']}
  const other={pair:'BF',total:12,names:[]}
  assert.deepEqual(compareEditions(b,next,'cb','FB'),{mine,other,gone:5})
  assert.deepEqual(compareEditions(b,next,'BC'),{mine,other,gone:5})
  assert.equal(compareEditions(b,next,'CD').other,null,'17명을 실은 조합은 하나뿐이다')
})
test('혼자서는 같은 인원 중 명단 차이가 가장 큰 조합을 찾고, 친구가 있으면 그 조합을 유지한다',()=>{
  const [b,next,last]=weeksOf(boards,'historical-best-general')
  const {mine,other}=compareEditions(b,next,'BD')
  assert.deepEqual(mine,{pair:'BD',total:9,names:['유일한']})
  assert.deepEqual(other,{pair:'CF',total:9,names:['박정희 전 대통령','노무현 전 대통령','김대중','정주영']})
  assert.equal(compareEditions(b,next,'BD','AB').other.total,6)
  assert.equal(compareEditions(b,last,'BD').gone,null)
  assert.equal(compareEditions(next,last,'BD').other,null,'BC와 BD의 명단이 같다')
})
test('전원 잔류와 미측정은 구별하고, 두 경우 모두 친구의 발행 인원은 남긴다',()=>{
  const b=paperBoard('q','2027-01-03',['김구'],['나'],['다'])
  const after=paperBoard('q','2027-01-10',['김구 독립운동가','나','다'])
  for(const [next,gone] of [[after,0],[null,null]]){
    assert.deepEqual(compareEditions(b,next,'AB','AC'),{
      mine:{pair:'AB',total:2,names:[]},other:{pair:'AC',total:2,names:[]},gone
    })
    assert.equal(compareEditions(b,next,'AB').other,null)
  }
})
test('호외와 표지는 같은 질문의 정확히 다음 주만 비교하고 한 이름은 한 번만 센다',()=>{
  const b=paperBoard('q','2027-01-03',['김구','안중근'],['안중근'])
  const next=paperBoard('q','2027-01-10',['김구 독립운동가'])
  assert.deepEqual(goneBetween(b,next).map(x=>[x.name,x.was]),[['안중근',['AI1','AI2']]])
  assert.deepEqual(goneBetween(b,{...b,week:next.week}),[])
  for(const other of [undefined,{...next,slug:'other'},{...next,week:'2027-01-17'}])assert.equal(goneBetween(b,other),null)
})
test('한 번 잰 이름은 꾸준하다고 하지 않고 건너뛴 주로 다음 주 비율을 만들지 않는다',()=>{
  assert.deepEqual(steadyNames(boards,'arts-best-general'),[])
  const gap=boards.filter(b=>b.week!=='2026-12-20')
  assert.deepEqual(lastingOdds(gap),{one:[0,0],many:[0,0]})
  assert.equal(vanishStory(gap),null)
  const shifted=boards.map(b=>b.week==='2026-12-13'?{...b,week:'2026-12-06'}:b)
  assert.deepEqual(vanishing(shifted,'historical-best-general').weeks,['2026-12-20','2026-12-27'])
})
test('첫 화면은 가장 최근 주에 이름이 가장 많이 사라진 질문을 신문으로 고른다',()=>{
  const p=frontPage(boards)
  assert.equal(p.slug,'influential-figures-human-history-ko')
  assert.deepEqual([p.from,p.to],['2026-12-20','2026-12-27'])
  assert.equal(p.names.filter(x=>!x.was).length,12)
  assert.deepEqual(p.names.filter(x=>x.was).map(x=>[x.name,x.was]),[['나폴레옹',['Gemini']],['에이브러햄 링컨',['Claude']],['줄리어스 시저',['Gemini']],['찰스 다윈',['Claude']],['카를 마르크스',['Claude']]])
  // 찍힌 이름은 이번 주 원고에 있고, 빈자리의 이름은 이번 주 원고 어디에도 없다
  const now=new Set(boards.find(b=>b.slug===p.slug&&b.week===p.to).pages.flatMap(x=>x.items.map(y=>y.slug)))
  assert.ok(p.names.every(x=>now.has(x.slug)===!x.was))
  // 다시 싣는 한 판은 그 이름이 있던 지난주 원고로 연다
  assert.equal(p.board.week,p.from);assert.ok(p.names.filter(x=>x.was).every(x=>p.board.pages.some(y=>y.items.some(z=>z.slug===x.slug))))
})
test('표기만 달라진 이름은 빈자리로 두지 않는다',()=>{
  const p=frontPage([paperBoard('q','2027-01-03',['김구','안중근','유관순']),paperBoard('q','2027-01-10',['김구 독립운동가','유관순'])])
  assert.deepEqual(p.names.map(x=>[x.name,!!x.was]),[['김구 독립운동가',false],['안중근',true],['유관순',false]])
})
test('사라진 이름이 없는 주에는 한 주씩 거슬러 올라가고, 끝까지 없으면 신문을 내지 않는다',()=>{
  const a=paperBoard('q','2027-01-03',['가','나']),b=paperBoard('q','2027-01-10',['가']),c=paperBoard('q','2027-01-17',['가'])
  assert.deepEqual([frontPage([a,b,c]).from,frontPage([a,b,c]).to],['2027-01-03','2027-01-10'])
  assert.equal(frontPage([b,c]),null)
  assert.equal(frontPage([a]),null,'한 주만 잰 질문은 견줄 지난주가 없다')
  // 측정이 한 주 비면 ‘지난주’라고 부를 수 없다
  assert.equal(frontPage([a,c]),null)
})
test('같은 사람이 주마다 다른 표기로 적혀도 어느 표기로든 찾는다',()=>{
  const at=(week,name)=>({slug:'q',week,question:'q?',revision:'api-'+week,pages:[{letter:'A',service:'AI1',items:[{id:'1',slug:'박정희-전-대통령',name}]}]})
  const two=[at('2027-01-03','박정희 전 대통령'),at('2027-01-10','박정희')]
  for(const text of ['박정희','박정희 전 대통령'])assert.deepEqual(traces(two,text).map(x=>[x.name,x.same,x.weeks.map(w=>w.by)]),[['박정희',true,[1,1]]],text)
})
