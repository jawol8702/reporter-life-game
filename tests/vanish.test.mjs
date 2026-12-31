import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {headlineOf,lastingOdds,steadyNames,traces,vanishStory,vanishing,presence,extraBoard,weeksOf} from '../src/vanish.mjs'
import {solve} from '../src/round.mjs'
const boards=JSON.parse(readFileSync(new URL('../data/snapshot.json',import.meta.url),'utf8'))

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
test('README에 적은 수는 저장해 둔 원고를 다시 센 값과 같다',()=>{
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
