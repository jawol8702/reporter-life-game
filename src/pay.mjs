const ranks=['기자','취재기자','선임기자','특별취재기자','수석기자','대기자','편집국장']
const restored=r=>r.echo.find(name=>r.kept.includes(name))
const reporting=r=>r.saved||restored(r)
const profitable=r=>r.delta>0
function contractRule(key,record){
  if(key==='sales'&&record.decision)return {goal:'탐사 또는 누락 복원',need:2,check:reporting}
  return conditions[key]
}
const conditions={
  story:{goal:'흑자',need:2,check:profitable},
  sales:{goal:'탐사 또는 누락 복원',need:1,check:reporting}
}

export function payReview(records,choices=[]){
  const state={salary:3200,bonus:0,role:'수습기자',pledge:'',review:null,last:''}
  let rank=0,pending=null
  for(let start=0;start<=records.length;start+=3){
    const group=records.slice(start,start+3)
    let settled=''
    if(pending){
      const {goal,need,check}=contractRule(pending.key,records[start-1])
      const count=group.filter(check).length
      const progress=goal+' '+count+'/'+need+'회'
      if(group.length<3){
        state.pledge=progress+' · '+(start+3)+'호 심사 때 달성 시 연봉 +'+pending.amount+'만 원'
        break
      }
      if(count>=need)state.salary+=pending.amount
      settled=goal+' '+count+'회 (목표 '+need+'회)'+(count>=need?' 달성 · 연봉 +'+pending.amount+'만 원':' 미달 · 연봉 동결')
    }
    if(group.length<3)break
    const end=start+3,final=end===18
    const goals=group.filter(r=>r.met).length,calls=group.filter(r=>r.promiseKept).length
    const reports=group.filter(reporting).length,profits=group.filter(profitable).length
    const trust=group[2].trust,threshold=60+rank*5
    const promoted=trust>=threshold&&goals>=2&&(calls+reports>0||goals===3)
    if(promoted)rank++
    state.role=ranks[rank]
    const reason=(start+1)+'~'+end+'호 신뢰 '+trust+'점 · 목표 '+goals+'회 · 약속 이행 '+calls+'회 · 탐사·복원 '+reports+'회. 승진하려면 신뢰 '+threshold+'점 이상에 목표 2회와 약속 이행 또는 탐사·복원 1회가 필요합니다. 목표 3회면 추가 조건은 면제됩니다.'
    const best=group.reduce((a,b)=>a.views>=b.views?a:b)
    const lead=group.find(reporting)??group.find(r=>r.met)??group[0]
    const issue=r=>(start+group.indexOf(r)+1)+'호 '
    const story=issue(lead)+(lead.saved?'탐사로 살린 ':restored(lead)?'다시 실은 ':'게재 ')+(reporting(lead)||lead.kept[0])
    const sales=issue(best)+'조회 '+best.views.toLocaleString('ko-KR')+'회 · 흑자 '+profits+'회'
    const bonus=10*goals+5*calls+10*reports+5*profits+Math.floor(best.views/1000)*5
    state.bonus+=bonus
    const base=promoted?120:60
    function offer(key,title,evidence,amount,available=true){
      const rule=contractRule(key,group[2])
      const terms=final?'은퇴 성과급 +'+amount+'만 원':!rule?'연봉 +'+amount+'만 원 즉시 확정':
        '다음 세 호에서 '+rule.goal+' '+rule.need+'회 이상이면 연봉 +'+amount+'만 원, 미달 시 동결'
      const commitment=final?{base:'기본 성과급',story:'취재 공로',sales:'판매 공로'}[key]:!rule?title:rule.goal+' '+rule.need+'회 약정'
      return {key,title,evidence,amount,available,terms,commitment}
    }
    const offers=[
      offer('base','회사 기본안',issue(group[2])+group[2].kept[0]+' 게재 · 신뢰 '+trust+'점 · 목표 '+goals+'회',base),
      offer('story','취재 역제안',story+' · 신뢰 50점 이상에 목표 2회 또는 탐사·복원 1회 필요',base+70+20*reports+10*calls,trust>=50&&(goals>=2||reports>0)),
      offer('sales','수익 역제안',sales+' · 조회 4천 회 또는 흑자 1회 필요',base+50+20*profits+10*Math.floor(best.views/1000),best.views>=4000||profits>0)
    ]
    const deal=offers.find(o=>o.available&&Array.isArray(choices)&&o.key===choices[start/3])
    if(!deal){
      state.review={promoted,role:state.role,reason,facts:{trust,threshold,goals,extra:calls+reports},settled,bonus,offers}
      break
    }
    pending=null
    if(final)state.bonus+=deal.amount
    else if(deal.key==='base')state.salary+=deal.amount
    else pending=deal
    state.last=end+'호 '+deal.commitment+' · '+(pending?'조건부 계약 체결':deal.terms)
  }
  return state
}
