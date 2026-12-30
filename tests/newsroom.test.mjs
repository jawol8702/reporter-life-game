import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/snapshot.json' with {type:'json'}
import {newsCycle,followIssue} from '../src/newsroom.mjs'
const first=data.findIndex(x=>x.week==='2026-12-13'&&x.slug==='historical-best-general')
const issue={week:data[first].week,slug:data[first].slug,revision:data[first].revision,pair:'CD',mode:0,headline:'첫 선택',note:'근거'}
test('오래된 주부터 시작하고 이미 마감한 주에는 다시 쓰지 않는다',()=>{
 const desk=newsCycle(data,[])
 assert.equal(desk.week,issue.week)
 assert.equal(desk.pitches.length,2)
 assert.equal(desk.pitches[0],first)
 const next=newsCycle(data,[issue])
 assert.equal(next.week,'2026-12-20')
 assert.equal(next.pitches.length,3)
 assert.equal(newsCycle([data[first]],[issue]).week,undefined)
 assert.equal(newsCycle(data,[{...issue,pair:'CC'},null]).week,issue.week)
})
test('지난 호에 빠진 이이와 이황이 돌아와도 같은 두 AI에는 없다. 서비스로 추적한다',()=>{
 const next=data.find(b=>b.week==='2026-12-20'&&b.slug===issue.slug)
 const result=followIssue(data[first],issue,next)
 assert.equal(result.count,5)
 assert.equal(result.best,10)
 assert.deepEqual(result.missedAgain.sort(),['신사임당 (조선 시대 예술가)','이이','이황'].sort())
 assert.deepEqual(result.absent,['정주영'])
 const moved=structuredClone(next)
 for(const p of moved.pages)p.letter='FEDCBA'['ABCDEF'.indexOf(p.letter)]
 assert.equal(followIssue(data[first],issue,moved).count,5)
 assert.equal(followIssue(data[first],issue,{...next,slug:'other'}),null)
 assert.equal(followIssue(data[first],issue,undefined),null)
 assert.equal(followIssue(data[first],issue,{...next,pages:next.pages.slice(0,1)}),null)
})

test('직접 살린 이름은 이번 호의 실제 선택으로만 판단한다. 새 주에는 다음 안건이 열린다',()=>{
 const b=data[first],next=data.find(x=>x.week==='2026-12-20'&&x.slug===b.slug)
 assert.deepEqual(followIssue(b,issue,next,'BE').returned.sort(),['신사임당 (조선 시대 예술가)','이이','이황'].sort())
 assert.equal(followIssue(b,issue,next,'CD').returned.length,0)
 const newBoard={...b,week:'2027-01-03',revision:'api-new'}
 assert.equal(newsCycle([b,newBoard],[issue]).week,newBoard.week)
})
