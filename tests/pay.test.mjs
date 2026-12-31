import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/snapshot.json' with {type:'json'}
import {careerRun,lifeIssue} from '../src/ledger.mjs'
import {payReview} from '../src/pay.mjs'

const run=careerRun(data)
function issues(policies){
  const records=[]
  for(const [i,policy] of policies.entries()){
    const issue=lifeIssue(run,records,['CD','DE','BE'][i]??'AB',policy,'',false,i<3?'press':'')
    assert.ok(issue)
    records.push(issue)
  }
  return records
}
const first=['honest','honest','honest']

test('세 호 전에는 계약할 수 없고 첫 심사에서 실적과 근거를 보여 준다',()=>{
  const records=issues(first)
  const before=payReview(records.slice(0,2),['base'])
  assert.deepEqual([before.salary,before.bonus,before.role,before.review],[3200,0,'수습기자',null])
  const {review}=payReview(records)
  assert.ok(review.promoted&&review.bonus>0)
  const [base,story,sales]=review.offers
  assert.ok(story.available&&sales.available)
  assert.match(story.evidence,/3호.*신사임당/)
  assert.match(sales.evidence,/3호.*4,?050/)
  const signed=payReview(records,['base'])
  assert.equal(signed.salary,3200+base.amount)
  assert.equal(signed.bonus,review.bonus)
  assert.equal(signed.review,null)
  assert.ok(signed.last)
})

test('실적 없는 역제안과 알 수 없는 키는 계약이 되지 않는다',()=>{
  const records=issues(Array(3).fill('type'))
  const state=payReview(records)
  assert.equal(state.review.promoted,false)
  assert.equal(state.role,'기자')
  assert.equal(state.review.offers[1].available,false)
  for(const key of ['story','invalid'])assert.deepEqual(payReview(records,[key]),state)
})

test('취재 계약은 다음 세 호 흑자 두 번을 채우고 심사에 들어가야 편입된다',()=>{
  const records=issues([...first,'type','type','honest'])
  const [base,story]=payReview(records.slice(0,3)).review.offers
  assert.ok(story.amount>base.amount)
  assert.match(payReview(records.slice(0,3),['story']).pledge,/흑자.*0\/2/)
  const pending=payReview(records.slice(0,4),['story'])
  assert.equal(pending.salary,3200)
  assert.match(pending.pledge,/흑자.*1\/2/)
  const settled=payReview(records,['story'])
  assert.equal(settled.salary,3200+story.amount)
  assert.match(settled.review.settled,/달성/)
  assert.equal(payReview(records,['sales']).salary,3200)
})

test('평판 100에도 최근 목표가 부족하면 보류되고 미달한 계약은 기존 연봉을 지킨다',()=>{
  const records=issues([...first,'lens','honest','honest'])
  assert.equal(records.at(-1).trust,100)
  const missed=payReview(records,['story'])
  assert.equal(missed.review.promoted,false)
  assert.match(missed.review.settled,/미달/)
  assert.equal(missed.salary,3200)
  const sales=payReview(records.slice(0,3)).review.offers[2]
  assert.equal(payReview(records,['sales']).salary,3200+sales.amount)
})

test('15호 약속은 18호에 정산하고 마지막 계약은 개인 성과급에만 한 번 더한다',()=>{
  const records=issues([...first,...Array(15).fill('type')])
  const original=structuredClone(records)
  const choices=['base','base','base','base']
  const offer=payReview(records.slice(0,15),choices).review.offers[2]
  choices.push('sales')
  const final=payReview(records,choices)
  assert.ok(offer.available)
  assert.match(final.review.settled,/미달/)
  choices.push('sales')
  const done=payReview(records,choices)
  assert.equal(done.salary,final.salary)
  assert.equal(done.bonus,final.bonus+final.review.offers[2].amount)
  assert.equal(done.pledge,'')
  assert.match(done.last,/^18호 판매 공로 · 은퇴 성과급/)
  assert.equal(done.review,null)
  assert.deepEqual(payReview(original,JSON.parse(JSON.stringify(choices))),done)
  assert.deepEqual(records,original)
  const fulfilled=issues([...first,...Array(12).fill('type'),'lens','type','type'])
  const retired=payReview(fulfilled,choices)
  assert.equal(retired.salary,done.salary+offer.amount)
  assert.equal(retired.pledge,'')
})

test('새 경력은 취재 두 건이 필요하며 기존 계약은 한 건 조건을 유지한다',()=>{
  const legacy=issues([...first,'lens','type','type'])
  const updated=legacy.map(r=>({...r,decision:{}}))
  assert.equal(payReview(updated,['sales']).salary,3200)
  assert.ok(payReview(legacy,['sales']).salary>3200)
  const third=updated.slice(0,3)
  const sales=payReview(third).review.offers[2]
  assert.match(sales.commitment,/2회 약정/)
  assert.ok(payReview(third,['sales']).last.includes(sales.commitment))
})
