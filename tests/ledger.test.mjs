import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../data/snapshot.json' with {type:'json'}
import {careerSeason,pressFacts,pressLedger,careerRun,lifeBrief,lifeIssue,contactsFor,adCut,adHurt,subscription,adPrice,soughtName,copyFee,readerLetter,plateCost,adOffer,adWorn,slipping} from '../src/ledger.mjs'

const [first,second,last]=data.filter(b=>b.slug==='historical-best-general').sort((a,b)=>a.week.localeCompare(b.week))
const rare=['신사임당 (조선 시대 예술가)','이이','이황']

test('같은 질문의 최신 완료 3주와 재발행 판본을 고른다',()=>{
  const revised={...last,revision:'api-revised'}
  const next={...last,week:'2027-01-03'}
  assert.deepEqual(careerSeason([...data,revised,next]),[second,revised,next])
  assert.deepEqual(careerSeason([first,second,{...last,revision:'archive'},first]),[])
  assert.deepEqual(careerSeason(data.filter(b=>b!==last)).map(b=>b.slug),Array(3).fill('science-best-general'))
})

test('단독 이름으로 광고 조건을 고르고 동점은 앞 글자에 준다',()=>{
  assert.deepEqual(pressFacts(first),{ban:'B',rare})
  const tie={pages:['B','A'].map(letter=>({letter,items:[{id:letter,slug:letter,name:letter}]}))}
  assert.deepEqual(pressFacts(tie),{ban:'A',rare:['A']})
  assert.equal(pressLedger(first,'BC','bribe'),null)
  assert.equal(pressLedger(first,'CC','honest'),null)
  assert.equal(pressLedger(first,'CZ','type'),null)
})

test('봉투와 큰 활자는 각각 현금과 조회를 늘리고 신뢰를 잃는다',()=>{
  const honest=pressLedger(first,'DC','honest')
  const deal=pressLedger(first,'CD','bribe')
  const big=pressLedger(first,'CD','type')
  assert.equal(honest.pair,'CD')
  assert.equal(honest.kept.length,9)
  assert.deepEqual(deal.missing,[...rare,'정주영'])
  assert.ok(deal.cash>honest.cash&&big.views>honest.views)
  assert.ok(deal.trust<50&&big.trust<50&&honest.trust>50)
  assert.ok(pressLedger(first,'BC','honest').cash>honest.cash)
})

test('추가 취재로 살린 이름은 누락과 후속에서 제외한다',()=>{
  assert.equal(pressLedger(second,'BE','lens'),null)
  assert.equal(pressLedger(first,'CD','lens',{cash:19,trust:50}),null)
  const extra=pressLedger(first,'CD','lens',null,null,'이황')
  assert.equal(extra.saved,'이황')
  assert.ok(extra.kept.includes('이황')&&!extra.missing.includes('이황'))
  assert.equal(pressLedger(first,'CD','lens').saved,rare[0])
  const changed=structuredClone(second)
  changed.pages[1].items[3].name='율곡 이이'
  const next=pressLedger(changed,'BE','honest',extra,first)
  assert.deepEqual(next.echo,[rare[0],'율곡 이이'])
  const dropped=pressLedger(first,'CD','bribe')
  assert.deepEqual(pressLedger(second,'CD','honest',dropped,first).echo,rare)
  for(const old of [null,{...first,slug:'other'},{...first,week:'2026-12-06'}]){
    assert.deepEqual(pressLedger(second,'CD','honest',dropped,old).echo,[])
  }
})

test('첫 호 생존 후 적자 상태에서도 3호까지 정산하며 신뢰 한계를 지킨다',()=>{
  let previous=null,old=null
  for(const b of [first,second,last]){
    const issue=pressLedger(b,'AF','honest',previous,old)
    assert.equal(issue.cash,(previous?.cash??60)+issue.delta)
    assert.equal(issue.trust,(previous?.trust??50)+issue.change)
    if(!previous)assert.ok(issue.cash>0)
    previous=issue
    old=b
  }
  assert.ok(previous.cash<0)
  assert.equal(pressLedger(first,'BC','honest',{cash:0,trust:99}).trust,100)
  assert.equal(pressLedger(first,'CD','bribe',{cash:0,trust:1}).trust,0)
})

test('인맥은 다음 호의 해당 거래에만 영향을 준다',()=>{
  const deal=pressLedger(first,'CD','bribe')
  assert.deepEqual(deal.ties,{press:1,ads:1,reporter:-1})
  assert.deepEqual(deal.perks,[])
  for(const [policy,difference] of [['bribe',15],['lens',0],['honest',5]]){
    const next=pressLedger(second,'CD',policy,deal,first)
    const base=pressLedger(second,'CD',policy,{...deal,ties:undefined},first)
    assert.equal(next.delta-base.delta,difference)
    assert.equal(next.perks.length,policy==='honest'?1:2)
  }
})

test('전부 실은 호의 큰 활자 제목에 누락을 암시하지 않는다',()=>{
  const issue=pressLedger(second,'BE','type')
  assert.deepEqual(issue.missing,[])
  assert.doesNotMatch(issue.headline,/놓친|누락/)
})

test('한국어 완료판 9개가 있어야 같은 판본으로 두 번 살아본다',()=>{
  const newer={...last,revision:'api-updated'}
  const run=careerRun([...data,newer])
  assert.equal(run.length,18)
  assert.deepEqual(run.slice(0,9),run.slice(9))
  assert.deepEqual([run[0],run[2],run[5]],[first,second,newer])
  assert.equal(careerRun([...data.slice(1),newer,{...second,question:'Who?'}]).length,0)
  const more=careerRun([...data,{...first,week:'2027-01-03'}])
  assert.equal(more[8].week,'2027-01-03')
  assert.ok(!more.includes(data.find(b=>b.week===first.week&&b.slug==='science-best-general')))
})

test('윤서가 첫 스트레이트를 맡기고 다른 질문을 건너뛰어 누락을 찾는다',()=>{
  const run=careerRun(data)
  assert.match(lifeBrief(run,[]).caller,/윤서/)
  const start=lifeIssue(run,[],'CD','honest')
  assert.equal(start.met,true)
  assert.equal(start.trust,pressLedger(first,'CD','honest').trust+5)
  assert.equal(lifeIssue(run,[],'CD','type').met,false)
  const middle=lifeIssue(run,[start],'DE','honest')
  const missed=lifeIssue(run,[start],'AB','honest')
  assert.equal(middle.cash,pressLedger(run[1],'DE','honest',start).cash+15)
  assert.notEqual(lifeBrief(run,[start,middle]).quote,lifeBrief(run,[start,missed]).quote)
  assert.deepEqual(lifeIssue(run,[start,middle],'BE','honest').echo,rare)
})

test('수습 동안 광고와 인맥이 잠기고 4호부터 세 기사 유형마다 광고를 고른다',()=>{
  const run=careerRun(data),records=[]
  for(let i=0;i<3;i++){
    assert.doesNotMatch(JSON.stringify(lifeBrief(run,records)),/광고|봉투|장 사장/)
    assert.equal(lifeIssue(run,records,'AF','bribe'),null)
    assert.equal(lifeIssue(run,records,'AF','type','',true),null)
    const issue=lifeIssue(run,records,'CD','type')
    assert.equal(issue.ad,false)
    assert.equal(issue.ties.ads,0)
    records.push(issue)
  }
  assert.match(lifeBrief(run,records).quote,/C.*45/)
  assert.equal(lifeIssue(run,records,'AB','bribe'),null)
  for(const policy of ['honest','lens','type']){
    assert.equal(lifeIssue(run,records,'AC',policy,'',true),null)
    const deal=lifeIssue(run,records,'AB',policy,'',true)
    const plain=lifeIssue(run,records,'AB',policy)
    assert.deepEqual([deal.policy,deal.ad,deal.ties.ads,plain.ties.ads],[policy,true,1,-1])
    assert.equal(deal.cash-plain.cash,45)
    assert.ok(deal.trust<plain.trust)
    assert.deepEqual(deal.kept,plain.kept)
    assert.notEqual(lifeBrief(run,[...records,deal]).quote,lifeBrief(run,[...records,plain]).quote)
  }
})

test('18호의 목표에 도달할 수 있고 전반 누락을 후반에 되찾으면 신뢰에 반영한다',()=>{
  const run=careerRun(data),records=[],goals=new Set(),roles=new Set()
  for(let i=0;i<18;i++){
    const brief=lifeBrief(run,records)
    if(i===0||i===17)assert.equal(brief.age,i===0?24:65)
    goals.add(brief.goal)
    roles.add(brief.role)
    const choices=[]
    for(const a of 'ABCDEF')for(const b of 'ABCDEF')if(a<b){
      for(const policy of ['honest','type','lens'])for(const ad of [false,true]){
        const result=lifeIssue(run,records,a+b,policy,'',ad)
        if(result)choices.push(result)
      }
    }
    assert.ok(choices.some(x=>x.met),brief.goal)
    const issue=lifeIssue(run,records,i===9?'BC':'CD','type')
    const previous=records.at(-1)
    if(i===9){
      assert.deepEqual(issue.echo,rare)
      assert.ok(issue.trust>pressLedger(first,'BC','type',previous).trust)
    }
    assert.equal(issue.cash,(previous?.cash??60)+issue.delta)
    assert.equal(issue.trust,(previous?.trust??50)+issue.change)
    assert.ok(issue.trust<=100&&issue.trust>=0)
    records.push(issue)
  }
  assert.equal(goals.size,18)
  assert.equal(roles.size,6)
  assert.equal(lifeIssue(run,records,'AB','honest'),null)
  assert.equal(lifeBrief(run,records),null)
})

test('경력에 따라 통화 상대가 열리며 잠긴 상대와 복수 통화는 거부한다',()=>{
  const run=careerRun(data),records=[],ids=['senior','press','ads','politics','junior']
  for(let i=0;i<18;i++){
    const available=ids.slice(0,2+Math.floor(i/3))
    assert.deepEqual(contactsFor(records).map(x=>x.id),available)
    for(const id of [...ids.slice(available.length),'unknown',['press','senior']]){
      assert.equal(lifeIssue(run,records,'AB','type','',false,id),null)
    }
    const issue=lifeIssue(run,records,'AB','type')
    assert.equal(issue.contact,'')
    assert.deepEqual([issue.ties.senior,issue.ties.politics,issue.ties.junior],[0,0,0])
    records.push(issue)
  }
  assert.deepEqual(contactsFor(records),[])
})

test('선배와의 약속은 당일 신뢰와 다음 통화의 대사·보상에 반영되고 건너뛰어도 관계가 남는다',()=>{
  const run=careerRun(data)
  const good=lifeIssue(run,[],'AB','honest','',false,'senior')
  const bad=lifeIssue(run,[],'AB','type','',false,'senior')
  assert.equal(good.contact,'senior')
  assert.ok(good.trust>lifeIssue(run,[],'AB','honest').trust)
  assert.ok(bad.trust<lifeIssue(run,[],'AB','type').trust)
  assert.deepEqual([good.ties.senior,bad.ties.senior],[1,-1])
  assert.match(good.perks.join(' '),/윤서/)
  assert.notEqual(contactsFor([good])[0].line,contactsFor([bad])[0].line)
  assert.notEqual(contactsFor([good])[0].effect,contactsFor([bad])[0].effect)
  assert.equal(lifeIssue(run,[good],'AB','type').ties.senior,1)
})

test('인쇄소·돈줄·가상 정치인·후배와의 약속은 지키면 이득이고 어기면 손실이다',()=>{
  const run=careerRun(data),records=[]
  for(const [i,id,good,bad,resource] of [
    [0,'press','type','honest','cash'],[3,'ads','type','type','cash'],
    [6,'politics','honest','type','trust'],[9,'junior','lens','type','cash']
  ]){
    while(records.length<i)records.push(lifeIssue(run,records,'CD',records.length<2?'honest':'type'))
    for(const ok of [true,false]){
      const policy=ok?good:bad,ad=ok&&id==='ads'
      const issue=lifeIssue(run,records,'AB',policy,'',ad,id)
      const base=lifeIssue(run,records,'AB',policy,'',ad)
      assert.ok(ok?issue[resource]>base[resource]:issue[resource]<base[resource],id)
      assert.equal(issue.ties[id],ok?1:-1)
      assert.equal(issue.cash,(records.at(-1)?.cash??60)+issue.delta)
      assert.equal(issue.trust,(records.at(-1)?.trust??50)+issue.change)
    }
  }
})

test('신뢰가 바닥이어도 약속 불이행은 인맥에 남고 차감액을 부풀리지 않는다',()=>{
  const run=careerRun(data),records=[]
  while(records.length<6)records.push(lifeIssue(run,records,'AB','type'))
  const broken=lifeIssue(run,records,'AB','type','',false,'politics')
  assert.equal(broken.trust,0)
  assert.equal(broken.ties.politics,-1)
  assert.match(broken.perks.join(' '),/불이행 신뢰 0/)
})
test('같은 원칙 보도라도 이름을 적게 실은 첫 호와 가장 많이 실은 첫 호의 가판대는 다르다',()=>{
  const run=careerRun(data)
  assert.equal(lifeIssue(run,[],'AF','honest').mood,'quiet')
  assert.equal(lifeIssue(run,[],'BC','honest').mood,'warm')
})

test('신뢰가 상한과 하한에 닿아도 지면에 대한 독자 반응은 사라지지 않는다',()=>{
  const run=careerRun(data)
  const old=lifeIssue(run,[],'BC','honest')
  const popular=lifeIssue(run,[{...old,trust:100}],'DE','honest')
  const rejected=lifeIssue(run,[{...old,trust:0}],'AB','type')
  assert.equal(popular.change,0)
  assert.equal(popular.mood,'warm')
  assert.equal(rejected.change,0)
  assert.equal(rejected.mood,'cold')
})
test('주간 실측에서 되돌아온 이름과 첫 지면을 다시 맡은 결과를 구별한다',()=>{
  const run=careerRun(data),rs=[]
  for(let i=0;i<10;i++)rs.push(lifeIssue(run,rs,i===9?'BC':'CD','honest'))
  assert.equal(rs[2].reference,0)
  assert.equal(rs[9].reference,0)
  assert.deepEqual(rs[9].echo,rare)
  assert.deepEqual(rs[9].displaced,rs[0].kept.filter(x=>!rs[9].kept.includes(x)))
  assert.equal(rs[0].reference,-1)
})
test('제목, 대사와 정산은 지면과 약속의 결과를 따로 기억한다',()=>{
  const run=careerRun(data)
  const a=lifeIssue(run,[],'CD','honest','',false,'senior')
  const b=lifeIssue(run,[],'CD','type','',false,'senior')
  assert.equal(a.promiseKept,true)
  assert.equal(b.promiseKept,false)
  assert.match(lifeBrief(run,[b]).quote,/약속/)
  assert.match(lifeBrief(run,[a]).quote,/약속/)
  assert.notEqual(a.headline,lifeIssue(run,[],'AC','honest').headline)
  assert.equal(lifeIssue(run,[],'AB','honest').promiseKept,null)
})

test('직함이 다른 두 원본의 이름을 명확히 구분하고 과거 호의 탐사 선택도 읽는다',()=>{
  const b=structuredClone(last)
  for(const p of b.pages)for(const item of p.items){
    if(item.slug==='김구-독립운동가')item.name='김구①'
    if(item.slug==='김구')item.name='김구②'
  }
  const report=pressLedger(b,'CE','honest')
  assert.ok(report.kept.includes('김구 독립운동가')&&report.kept.includes('김구'))
  assert.equal(pressLedger(b,'DE','lens',null,null,'김구①').saved,'김구 독립운동가')
})

test('한 호의 독자 편지가 다음 호 후속란이 되며 원본 명단과 운영비를 구분한다',()=>{
  const run=careerRun(data)
  const a=lifeIssue(run,[],'CD','honest','',false,'',{})
  assert.equal(a.influence,35)
  const pass=lifeIssue(run,[a],'AB','honest','',false,'',{})
  const reply=lifeIssue(run,[a],'AB','honest','',false,'',{follow:true})
  assert.equal(reply.letter,a.missing[0])
  assert.deepEqual(reply.kept,pass.kept)
  assert.equal(reply.cash,pass.cash-12)
  assert.ok(reply.trust>pass.trust&&reply.influence<pass.influence)
  assert.equal(lifeIssue(run,[],'AB','honest','',false,'',{follow:true}),null)
})

test('같은 지면이라도 저녁과 인맥의 약속이 다음 취재와 상대편에 영향을 준다',()=>{
  const run=careerRun(data),history=[]
  for(let i=0;i<3;i++)history.push(lifeIssue(run,history,'BE','type','',false,'',{}))
  const saved=structuredClone(history)
  const home=lifeIssue(run,history,'AB','honest','',false,'senior',{evening:'home'})
  const work=lifeIssue(run,history,'AB','honest','',false,'senior',{evening:'work'})
  const neutral=lifeIssue(run,history,'AB','honest','',false,'',{})
  assert.ok(home.trust>work.trust&&home.influence<work.influence)
  assert.equal(home.rival,'ads')
  assert.equal(home.ties.ads,neutral.ties.ads-1)
  assert.equal(lifeIssue(run,history,'AB','honest','',false,'',{evening:'bad'}),null)
  assert.deepEqual(history,saved)
})

test('한계에 닿은 독자 신뢰도 재편집에서 밀려난 이름과 후속 보도에 따라 달라진다',()=>{
  const run=careerRun(data),history=[]
  for(let i=0;i<9;i++)history.push(lifeIssue(run,history,'BC','honest','',false,'',{}))
  const later=lifeIssue(run,history,'CD','honest','',false,'',{})
  assert.ok(later.displaced.length>0&&later.trust<100)
  const next=lifeIssue(run,[...history,later],'BE','honest','',false,'',{follow:true})
  assert.equal(next.letter,later.displaced[0])
})


test('제7호 현금 목표와 인쇄소 관계는 취재 지원 및 후속 비용을 반영하고 심사한다',()=>{
  const run=careerRun(data),past=[]
  for(let i=0;i<6;i++)past.push(lifeIssue(run,past,'BC','type','',false,'',{}))
  past[5]={...past[5],cash:20,influence:70,ties:{...past[5].ties,press:0}}
  const low=lifeIssue(run,past,'BC','lens','',false,'',{})
  assert.ok(low&&low.perks.includes('업계 취재 지원 +12만 원'))
  assert.equal(low.cash,20+low.delta)
  const one=lifeIssue(run,past.slice(0,1),'BE','honest','',false,'',{follow:true})
  const prev={...past[0],cash:-one.delta-1}
  const loss=lifeIssue(run,[prev],'BE','honest','',false,'',{follow:true})
  assert.equal(loss.cash,-1)
  assert.equal(loss.ties.press,prev.ties.press-1)
})


test('완벽했던 지면은 다른 조합으로 이름을 지켜야 하며 같은 제목을 반복하지 않는다',()=>{
  const run=careerRun(data),records=[]
  for(let i=0;i<9;i++)records.push(lifeIssue(run,records,i===2?'BE':'CD','honest','',false,'',{}))
  assert.equal(records[2].missing.length,0)
  records.push(lifeIssue(run,records,'CD','honest','',false,'',{}))
  records.push(lifeIssue(run,records,'CD','honest','',false,'',{}))
  const copy=lifeIssue(run,records,'BE','honest','',false,'',{})
  assert.equal(copy.rewrite,false)
  assert.notEqual(copy.headline,records[2].headline)
  const other=['AB','AC','AD','AE','AF','BC','BD','BF','CD','CE','CF','DE','DF','EF'].map(pair=>lifeIssue(run,records,pair,'honest','',false,'',{}))
  assert.ok(other.some(x=>x.rewrite))
})

test('큰 제목을 연달아 쓰면 신뢰 하락이 커진다',()=>{
  const run=careerRun(data)
  const a=lifeIssue(run,[],'CD','type','',false,'',{})
  const b=lifeIssue(run,[a],'BC','type','',false,'',{})
  const c=lifeIssue(run,[{...a,policy:'honest'}],'BC','type','',false,'',{})
  assert.ok(b.trust<c.trust)
})

const life=careerRun(data),fresh={evening:'',follow:false,rules:2},v13={evening:'',follow:false}
const publish=(count,choice)=>{
  const records=[]
  while(records.length<count)records.push(lifeIssue(life,records,...choice(records.length)))
  return records
}

test('큰 제목을 되풀이하면 조회가 줄고 신뢰를 잃은 신문은 광고비도 깎인다',()=>{
  const loud=n=>['AD','type','',n>=3,'',fresh]
  const records=publish(7,n=>[n===6?'AB':'AD',...loud(n).slice(1)])
  const again=lifeIssue(life,records,'AB','type','',false,'',fresh)
  const old=lifeIssue(life,records,'AB','type','',false,'',v13)
  assert.equal(old.views-again.views,2700)
  assert.equal(old.delta-again.delta,27)
  assert.ok(records.at(-1).trust<20)
  assert.equal(adCut(records.at(-1)),30)
  const ad=['DE','honest','',true,'']
  assert.equal(lifeIssue(life,records,...ad,v13).delta-lifeIssue(life,records,...ad,fresh).delta,30)
  assert.equal(adCut(publish(3,()=>['CD','honest','',false,'',fresh]).at(-1)),0)
  // 처음 쓰는 큰 제목은 종전과 같다.
  assert.equal(lifeIssue(life,[],'CD','type','',false,'',fresh).views,lifeIssue(life,[],'CD','type','',false,'',v13).views)
})

test('v13에서 저장한 발행은 당시 규칙으로 재생하고 새 규칙 표시는 저장된다',()=>{
  const old=publish(8,n=>['AD','type','',n>=3,'',v13])
  assert.deepEqual([old[7].views,old[7].cash,old[7].decision],[4425,392,v13])
  assert.deepEqual(publish(1,()=>['CD','honest','',false,'',fresh])[0].decision,fresh)
  assert.equal(lifeIssue(life,[],'CD','honest','',false,'',{...fresh,rules:13}),null)
})

// 매 호 이름을 가장 많이 싣는 신문. 광고를 받는 호에는 지정된 원고를 피한다.
const fullest=(count,rules,ads=()=>false)=>{
  const records=[]
  while(records.length<count){
    const ad=ads(records.length)
    records.push(allPairs.map(p=>lifeIssue(life,records,p,'honest','',ad,'',rules)).filter(Boolean).sort((a,b)=>b.kept.length-a.kept.length)[0])
  }
  return records
}
const allPairs=['AB','AC','AD','AE','AF','BC','BD','BE','BF','CD','CE','CF','DE','DF','EF']

test('높은 신뢰는 더디게 쌓이고 광고 한 번에 크게 무너지며 한 호 만에 돌아오지 않는다',()=>{
  const now={...fresh,rules:3},records=fullest(6,now),prior=records.at(-1).trust
  assert.ok(prior>=90)
  const pair=allPairs.find(p=>!p.includes(pressFacts(life[6]).ban))
  const plain=lifeIssue(life,records,pair,'honest','',false,'',now)
  const deal=lifeIssue(life,records,pair,'honest','',true,'',now)
  assert.equal(adHurt(records.at(-1)),Math.floor((prior-50)/2))
  assert.ok(deal.trust<80&&plain.trust>=80,`${plain.trust} ${deal.trust}`)
  // 같은 선택이 이전 규칙에서는 신뢰를 거의 잃지 않았다.
  assert.ok(lifeIssue(life,records,pair,'honest','',true,'',fresh).trust-deal.trust>=15)
  assert.ok(allPairs.every(p=>lifeIssue(life,[...records,deal],p,'honest','',false,'',now).trust<prior))
  assert.equal(adHurt({trust:50}),0)
})

test('광고와 큰 제목 없이 신뢰를 지키면 구독료가 쌓이고 깨지면 처음부터 다시 쌓는다',()=>{
  const now={...fresh,rules:3},records=fullest(9,now)
  const first=records.findIndex(r=>r.trust>=80)
  assert.deepEqual(records.map((_,i)=>subscription(records.slice(0,i+1),3)),records.map((_,i)=>i<first?0:Math.min(10,2*(i-first+1))))
  const next=lifeIssue(life,records,'BC','honest','',false,'',now)
  assert.equal(next.delta-lifeIssue(life,records,'BC','honest','',false,'',fresh).delta,10)
  assert.ok(next.perks.includes('정기구독료 +10만 원'))
  const loud=lifeIssue(life,records,'BC','type','',false,'',now)
  assert.ok(loud.perks.some(x=>x.startsWith('정기구독 끊김')))
  assert.equal(subscription([...records,loud]),0)
  assert.equal(subscription([]),0)
})

test('이전 규칙으로 저장한 발행은 구독료와 광고 실망 없이 그대로 재생한다',()=>{
  const old=fullest(8,fresh,n=>n>=3)
  assert.ok(old[7].ad&&old.every(r=>!r.perks.some(x=>/구독|실망|절반/.test(x))))
  assert.deepEqual(old.at(-1).decision,fresh)
})

test('같은 상대에게 거듭 부탁하면 보상이 줄고 세 호를 쉬면 돌아온다',()=>{
  const now={...fresh,rules:4},paid=(records,rules)=>{
    const r=lifeIssue(life,records,'BC','type','',false,'press',{...fresh,rules})
    assert.equal(r.promiseKept,true)
    return +r.perks.find(x=>x.startsWith('인쇄소 오 반장 약속')).match(/현금 \+(\d+)/)[1]
  }
  const base=fullest(6,now).map(r=>({...r,ties:{...r.ties,press:3}}))
  const asked=n=>base.map((r,i)=>i>=6-n?{...r,contact:'press',promiseKept:true}:r)
  assert.deepEqual([0,1,2,3].map(n=>paid(asked(n),4)),[10,6,2,1])
  assert.deepEqual([0,3].map(n=>paid(asked(n),3)),[10,10])
  assert.equal(paid(asked(6).map((r,i)=>i>=3?{...r,contact:''}:r),4),10)
  // 통화 전에 줄어든 보상과 이유를 알 수 있고, 다른 상대의 보상은 그대로다.
  const calls=contactsFor(asked(2)),of=id=>calls.find(x=>x.id===id)
  assert.match(of('press').effect,/최근 세 호에 2번 부탁해 보상 8 감소.*현금 \+2만 원/)
  assert.doesNotMatch(of('senior').effect,/감소/)
  assert.notEqual(of('press').line,contactsFor(asked(1)).find(x=>x.id==='press').line)
})

test('신뢰가 가득 차 넘친 약속 보상은 판매 수입으로 돌아온다',()=>{
  const now={...fresh,rules:4},records=fullest(8,now).map(r=>({...r,trust:100}))
  const pay=rules=>lifeIssue(life,records,'BC','honest','',false,'senior',{...fresh,rules})
  assert.equal(pay(4).delta-pay(3).delta,4)
  assert.equal(pay(4).cash-pay(3).cash,4)
  assert.ok(pay(4).perks.includes('약속의 초과 신뢰 → 판매 +4만 원 · 영향력 +4'))
  assert.ok(pay(3).perks.includes('약속의 초과 신뢰 → 영향력 +4'))
  // 넘치지 않으면 돈이 되지 않는다.
  const low=records.map(r=>({...r,trust:50})),at=rules=>lifeIssue(life,low,'BC','honest','',false,'senior',{...fresh,rules}).delta
  assert.equal(at(4),at(3))
})

test('찾는 이름은 가장 많이 싣는 조합과 어긋나고 되도록 되풀이되지 않는다',()=>{
  const now={...fresh,rules:7},records=fullest(18,now),names=records.map(r=>r.sought)
  assert.ok(names.every(Boolean)&&new Set(names.map(x=>x.replace(/ \(.*/,''))).size>=16,names.join(' '))
  records.forEach((r,i)=>{
    const board=life[i],kept=p=>pressLedger(board,p,'honest').kept
    assert.equal(board.pages.filter(p=>pressLedger(board,p.letter+(p.letter==='A'?'B':'A'),'honest').kept.includes(r.sought)).length>0,true)
    assert.equal(r.fee,2*board.pages.filter(p=>r.pair.includes(p.letter)).reduce((n,p)=>n+p.items.length,0))
    assert.equal(r.found,kept(r.pair).includes(r.sought))
  })
  // 이름 많은 순으로 세 조합만 펼쳐 보는 방법으로는 절반도 맞히지 못한다.
  const value=r=>r.delta+r.trust,open=[]
  let easy=0
  for(let i=0;i<9;i++){
    const all=allPairs.map(p=>lifeIssue(life,open,p,'honest','',false,'',now))
    const best=[...all].sort((a,b)=>value(b)-value(a))[0]
    if([...all].sort((a,b)=>copyFee(life[i],b.pair)-copyFee(life[i],a.pair)).slice(0,3).includes(best))easy++
    open.push(best)
  }
  assert.ok(easy<=4,`${easy}/9`)
})

// 편집 목표를 이루면 찾는 이름까지 저절로 실리는 호. 광고와 큰 제목 없이 이룰 수 있는 목표만 본다.
const handed=rules=>{
  const records=fullest(18,{...fresh,rules})
  return records.flatMap((r,i)=>{
    const met=allPairs.map(p=>lifeIssue(life,records.slice(0,i),p,'honest','',false,'',{...fresh,rules})).filter(x=>x.met)
    return met.length&&met.every(x=>x.found)?[i+1]:[]
  })
}

test('편집 목표를 이룬다고 찾는 이름까지 저절로 실리지 않는다',()=>{
  // 2·8·13호는 모든 이름을 싣는 것이 목표이고, 7호는 찾는 이름을 판 돈이 있어야 흑자가 된다.
  assert.deepEqual(handed(6),[2,7,8,13])
  const records=fullest(18,{...fresh,rules:6}),names=records.map(r=>r.sought.replace(/ \(.*/,''))
  assert.ok(names.every(Boolean)&&new Set(names).size>=16,names.join(' '))
  // 3호는 목표 이름과 함께 실을 조합이 여럿이면서 전부는 아니다. 하나뿐이면 두 이름을 찾는 순간 답이 정해진다.
  const joint=allPairs.map(p=>lifeIssue(life,records.slice(0,2),p,'honest','',false,'',{...fresh,rules:6})).filter(x=>x.met)
  assert.deepEqual([joint.length,joint.filter(x=>x.found).length],[5,3])
  // 찾는 이름은 어떤 두 장으로든 실을 수 있어야 한다.
  records.forEach((r,i)=>assert.ok(allPairs.some(p=>pressLedger(life[i],p,'honest').kept.includes(r.sought))))
})

test('모든 이름을 실어야 했던 목표는 두 번째로 많이 싣는 조합까지 인정한다',()=>{
  const now={...fresh,rules:7},records=fullest(18,now)
  // 7호는 찾는 이름을 판 돈이 있어야 흑자가 된다.
  assert.deepEqual(handed(7),[7])
  const met=(n,rules)=>allPairs.map(p=>lifeIssue(life,records.slice(0,n-1),p,'honest','',false,'',{...fresh,rules})).filter(x=>x.met).length
  assert.deepEqual([2,8,13].map(n=>[met(n,6),met(n,7)]),[[2,5],[1,5],[1,6]])
  assert.deepEqual([2,8,13].map(n=>lifeBrief(life,records.slice(0,n-1)).goal),['10개 이상 싣기','10개 이상, 광고 거절','14개 이상 스트레이트 기사'])
  // 이전 규칙으로 낸 호는 화면에도 당시 목표를 적는다.
  assert.deepEqual([2,8,13].map(n=>lifeBrief(life,records.slice(0,n-1),6).goal),['11개 이상 싣기','11개 이상, 광고 거절','17개 이상 스트레이트 기사'])
  assert.equal(new Set(records.map(r=>r.sought.replace(/ \(.*/,''))).size>=16,true)
})

test('이전 규칙으로 저장한 호의 찾는 이름은 그대로다',()=>{
  const records=fullest(18,{...fresh,rules:5})
  assert.deepEqual(records.map(r=>r.sought),['유일한','석상일 (과학자)','이이','카를 마르크스','조장희','다산 정약용','김아영','알렉산드로스 대왕','준숙 로','정주영','선양국','이황','에이브러햄 링컨','석상일 (과학자)','이건희 삼성그룹 회장','크리스틴 선 킴','칭기즈칸','준숙 로'])
  assert.ok([3,5,11,12,15].every(n=>handed(5).includes(n)))
  assert.deepEqual(fullest(18,{...fresh,rules:6}).map(r=>r.sought),['유일한','석상일 (과학자)','유관순 열사','카를 마르크스','이상엽','다산 정약용','김아영','알렉산드로스 대왕','준숙 로','정주영','이호왕','김구','에이브러햄 링컨','조장희','안중근','크리스틴 선 킴','칭기즈칸','김필립'])
  // 규칙 5로 저장한 호 다음에 새 규칙으로 이어서 발행할 수 있다.
  const next=lifeIssue(life,records.slice(0,2),'BE','honest','',false,'',{...fresh,rules:6})
  assert.equal(next.sought,soughtName(life,records.slice(0,2),6))
  assert.notEqual(next.sought,records[2].sought)
})

test('찾던 이름을 실으면 더 팔리고 빠지면 신뢰를 잃으며 다음 호 편지로 돌아온다',()=>{
  const now={...fresh,rules:7},first=p=>lifeIssue(life,[],p,'honest','',false,'',now),wanted=soughtName(life,[])
  const hit=allPairs.map(first).find(r=>r.found),miss=allPairs.map(first).find(r=>!r.found)
  assert.ok(hit.kept.includes(wanted)&&hit.perks.includes('찾던 이름을 실어 +6만 원'))
  assert.ok(miss.perks.some(x=>x.startsWith('찾던 이름 「'+wanted+'」 빠짐 신뢰 -')))
  assert.equal(readerLetter([miss]),wanted)
  // 탐사로도 지킬 수 있다.
  const saved=lifeIssue(life,[],miss.pair,'lens',wanted,false,'',now)
  assert.ok(saved.found&&saved.saved===wanted)
  // 이전 규칙의 호에는 원고료도 찾는 이름도 없다.
  const old=lifeIssue(life,[],miss.pair,'honest','',false,'',{...fresh,rules:4})
  assert.ok(old.sought===undefined&&old.fee===undefined)
  assert.equal(miss.delta-old.delta,30-miss.fee)
})

test('지난 호를 떠올리는 말은 상대마다 다르고 같은 말이 이어지지 않는다',()=>{
  const pair=n=>pressFacts(life[n]).ban==='D'?'AC':'AD'
  for(const choice of [n=>[pair(n),'type','',n>=3,'',fresh],n=>['AD','type','',false,'',fresh],()=>['CD','honest','',false,'',fresh]]){
    const records=publish(17,choice)
    const lines=records.map((_,i)=>lifeBrief(life,records.slice(0,i+1)).quote.split(/(?<=[.?!]) /)[0])
    lines.slice(1).forEach((line,i)=>assert.notEqual(line,lines[i],`${i+2}·${i+3}호`))
    assert.ok(Math.max(...lines.map(x=>lines.filter(y=>y===x).length))<=3,lines.join('\n'))
  }
  const deal=publish(5,n=>['AD','honest','',n>=3,'',fresh])
  assert.doesNotMatch(lifeBrief(life,deal).quote,/얘기 들었/)
})

// 규칙 7에서 화면만 보고 끝까지 낸 18호. [두 장, 제목, 살린 이름, 약속, 후속란, 저녁]
const played=[
  ['BD','honest','','',0,''],
  ['DF','honest','','press',1,''],
  ['BE','honest','','press',0,''],
  ['CF','lens','알렉산드로스 대왕','',0,'work'],
  ['BE','honest','','senior',0,''],
  ['CD','lens','김구','',0,''],
  ['EF','honest','','press',0,'work'],
  ['BF','honest','','senior',1,''],
  ['CD','honest','','press',0,''],
  ['BC','lens','정주영','',0,'work'],
  ['CD','lens','이호왕','junior',0,''],
  ['BC','lens','장영실','junior',0,''],
  ['CD','honest','','press',0,'work'],
  ['DE','type','','press',0,''],
  ['CF','honest','','politics',0,''],
  ['DF','lens','크리스틴 선 킴','politics',1,'home'],
  ['AF','lens','칭기즈칸','junior',0,''],
  ['DE','honest','','senior',0,'']]
const replay=(rules,edits=played)=>edits.reduce((records,[pair,policy,saved,contact,follow,evening,ad=0])=>
  [...records,lifeIssue(life,records,pair,policy,saved,!!ad,contact,{evening,follow:!!follow,rules})],[])

test('규칙 7로 끝낸 저장본은 신뢰와 잔액이 그대로 재생된다',()=>{
  const records=replay(7)
  assert.deepEqual(records.map(r=>r.trust),[63,81,87,94,94,97,99,100,100,88,91,93,94,88,82,91,88,88])
  assert.equal(records.at(-1).cash,261)
  assert.equal(records.at(-1).influence,100)
  assert.ok(records.every(r=>!r.perks.some(x=>/식음|영향력 −10/.test(x))))
})

test('규칙 8부터 60을 넘는 신뢰는 호마다 넘는 몫의 절반이 식는다',()=>{
  const records=replay(8)
  assert.ok(records.every(r=>r.trust<95),records.map(r=>r.trust).join(' '))
  records.forEach((r,i)=>{
    const before=i?records[i-1].trust:50
    assert.equal(r.faded,Math.max(0,Math.ceil((before-60)/2)))
    assert.ok(!r.perks.some(x=>x.includes('절반만')))
  })
  // 신뢰가 가득 차서 버려지지 않으므로, 높은 신뢰에서도 윤서의 약속과 저녁의 편지가 그대로 남는다.
  const high=records.slice(0,3).map(r=>({...r,trust:88})),at=(contact,evening)=>lifeIssue(life,high,'CD','honest','',false,contact,{evening,follow:false,rules:8}).trust
  assert.equal(at('senior','')-at('',''),4)
  assert.equal(at('','home')-at('',''),5)
  // 저절로 식은 몫 때문에 잘 만든 지면을 손님이 냉대하지는 않는다.
  const good=lifeIssue(life,high,'CD','honest','',false,'',{evening:'',follow:false,rules:8})
  assert.ok(good.change<=0&&good.mood!=='cold')
})

test('규칙 8의 구독료는 호마다 3만 원씩 15만 원까지 오르고 취재 지원은 영향력 10을 쓴다',()=>{
  const records=replay(8)
  const steady=records.slice(0,9).map(r=>({...r,trust:85,ad:false,policy:'honest'}))
  assert.deepEqual([1,2,5,9].map(n=>subscription(steady.slice(0,n))),[3,6,15,15])
  assert.deepEqual([1,5].map(n=>subscription(steady.slice(0,n),7)),[2,10])
  const rich=records.slice(0,6).map(r=>({...r,influence:70})),poor=rich.map(r=>({...r,influence:59}))
  const lens=(before,rules)=>lifeIssue(life,before,'EF','lens','',false,'',{evening:'',follow:false,rules})
  assert.equal(lens(rich,8).influenceChange-lens(rich,7).influenceChange,-10)
  assert.equal(lens(poor,8).influenceChange,lens(poor,7).influenceChange)
  assert.ok(lens(rich,8).perks.includes('업계 취재 지원 +12만 원 · 영향력 −10'))
})

// 규칙 8에서 화면만 보고 끝까지 낸 18호.
const cooled=[
  ['BD','honest','','press',0,''],
  ['DF','honest','','senior',0,''],
  ['BE','honest','','press',0,''],
  ['CD','type','','press',0,'home'],
  ['BE','honest','','senior',0,''],
  ['CD','lens','김구','',0,''],
  ['EF','honest','','politics',0,'home'],
  ['BF','honest','','press',0,''],
  ['CD','honest','','senior',0,''],
  ['BC','lens','정주영','junior',0,'work'],
  ['CD','lens','이호왕','politics',0,''],
  ['BE','honest','','press',0,''],
  ['CD','honest','','politics',0,'home'],
  ['DE','honest','','press',0,''],
  ['CE','honest','','senior',0,''],
  ['DF','lens','크리스틴 선 킴','junior',0,'work'],
  ['AF','lens','칭기즈칸','',0,''],
  ['DE','honest','','senior',0,'']]

test('규칙 8로 끝낸 저장본도 그대로 재생되고 광고가 없으면 규칙 9와 같다',()=>{
  const records=replay(8,cooled)
  assert.deepEqual(records.map(r=>r.trust),[63,71,77,65,81,87,91,81,92,88,92,93,96,92,94,82,83,87])
  assert.equal(records.at(-1).cash,298)
  const now=replay(9,cooled)
  assert.deepEqual(now.map(r=>[r.cash,r.trust,r.influence]),records.map(r=>[r.cash,r.trust,r.influence]))
})

test('규칙 9부터 광고는 실망할 독자 1점마다 1만 원을 더 주고 화면에 적힌 값과 같다',()=>{
  const records=replay(9,cooled).slice(0,8),ban=pressFacts(life[8]).ban
  const pair=allPairs.find(p=>!p.includes(ban))
  const at=(trust,rules,ad)=>lifeIssue(life,records.map(r=>({...r,trust})),pair,'honest','',ad,'',{...fresh,rules})
  for(const trust of [90,60,50,30,10]){
    const before={...records.at(-1),trust},extra=Math.max(0,Math.floor((trust-50)/2))
    assert.equal(at(trust,9,true).delta-at(trust,8,true).delta,extra)
    assert.equal(at(trust,9,true).trust,at(trust,8,true).trust)
    assert.equal(at(trust,9,true).delta-at(trust,9,false).delta,adPrice(before))
  }
  assert.ok(lifeBrief(life,replay(9,cooled).slice(0,3)).quote.includes('광고비 '+adPrice(replay(9,cooled)[2])+'만 원'))
  assert.ok(lifeBrief(life,replay(8,cooled).slice(0,3),8).quote.includes('광고비 45만 원'))
})

test('규칙 10부터 종잇값이 10·13·16호에 3만 원씩 올라 후반의 흑자가 저절로 나지 않는다',()=>{
  assert.deepEqual([0,8,9,11,12,14,15,17].map(i=>plateCost(i)),[25,25,28,28,31,31,34,34])
  assert.equal(plateCost(17,9),25)
  const before=replay(9,cooled),now=replay(10,cooled)
  assert.deepEqual(now.map((r,i)=>before[i].delta-r.delta),[0,0,0,0,0,0,0,0,0,3,3,3,6,6,6,9,9,9])
  assert.deepEqual(now.map(r=>r.plate),now.map((_,i)=>plateCost(i)))
  const profits=rows=>[9,12,15].map(k=>rows.slice(k,k+3).filter(r=>r.delta>0).length)
  assert.deepEqual([profits(before),profits(now)],[[3,3,3],[3,2,2]])
  assert.ok(now.every(r=>r.cash>=50))
})

// 규칙 10에서 끝까지 낸 두 인생. 하나는 정직하게, 하나는 광고와 큰 제목으로 돈만 좇았다.
const honestLife=[
  ['BD','honest','','press',0,'',0],
  ['DF','honest','','senior',0,'',0],
  ['BE','honest','','press',0,'',0],
  ['CD','type','','press',0,'home',0],
  ['BE','honest','','senior',0,'',0],
  ['CD','lens','김구','',0,'',0],
  ['EF','honest','','politics',0,'home',0],
  ['BF','honest','','press',0,'',0],
  ['CD','honest','','senior',0,'',0],
  ['BC','lens','정주영','junior',0,'work',0],
  ['CD','lens','이호왕','politics',0,'',0],
  ['BE','honest','','press',0,'',0],
  ['CD','honest','','press',0,'home',0],
  ['DE','honest','','press',0,'',0],
  ['CD','honest','','senior',0,'',0],
  ['DF','lens','크리스틴 선 킴','junior',0,'work',0],
  ['AF','lens','칭기즈칸','junior',0,'',0],
  ['DE','honest','','senior',0,'',0]]
const soldLife=[
  ['BC','type','','press',0,'',0],
  ['DF','type','','',0,'',0],
  ['BE','type','','',0,'',0],
  ['BD','type','','ads',0,'work',1],
  ['BD','honest','','',0,'',0],
  ['DE','honest','','ads',0,'',1],
  ['DE','honest','','',0,'work',1],
  ['BC','type','','',0,'',1],
  ['CE','honest','','',0,'',1],
  ['CD','honest','','ads',0,'home',1],
  ['BE','honest','','',0,'',1],
  ['CE','type','','',0,'',1],
  ['BD','honest','','ads',0,'work',1],
  ['BD','honest','','',0,'',1],
  ['DE','type','','',0,'',1],
  ['BD','honest','','',0,'work',1],
  ['BC','honest','','',0,'',1],
  ['BC','type','','',0,'',1]]

test('규칙 10으로 끝낸 두 인생이 그대로 재생된다',()=>{
  const kept=replay(10,honestLife),sold=replay(10,soldLife)
  assert.deepEqual([kept.at(-1).cash,kept.at(-1).trust,kept.at(-1).influence],[253,87,71])
  assert.deepEqual([sold.at(-1).cash,sold.at(-1).trust,sold.at(-1).influence],[334,0,100])
  assert.ok([...kept,...sold].every(r=>!r.perks.some(x=>/거듭된 광고|돌아온 단골/.test(x))))
  // 독자가 떠나지 않은 신문에는 규칙 11이 아무것도 바꾸지 않는다.
  assert.deepEqual(replay(11,honestLife).map(r=>[r.cash,r.trust]),kept.map(r=>[r.cash,r.trust]))
})

test('규칙 11부터 독자가 떠난 신문의 광고는 거듭될수록 싸지고 화면의 값과 장부가 같다',()=>{
  const sold=replay(11,soldLife)
  assert.ok(sold.at(-1).cash<=334-150,sold.at(-1).cash)
  const base=sold.slice(0,8),ban=pressFacts(life[8]).ban,pair=allPairs.find(p=>!p.includes(ban))
  for(const ads of [0,1,2,3]){
    const before=base.map((r,i)=>({...r,ad:i>=8-ads,trust:0})),at=ad=>lifeIssue(life,before,pair,'honest','',ad,'',{...fresh,rules:11})
    assert.equal(adWorn(before),8*ads)
    assert.equal(at(true).delta-at(false).delta,adOffer(before))
    assert.ok(adOffer(before)>=2)
  }
  const trusted=base.map(r=>({...r,ad:true,trust:60}))
  assert.equal(adWorn(trusted),0)
})

test('규칙 11부터 떠난 독자는 정직한 지면에서 찾던 이름을 다시 보면 돌아온다',()=>{
  const low=replay(11,soldLife).slice(0,6).map(r=>({...r,trust:5})),want=soughtName(life,low)
  const all=(policy,ad,rules)=>allPairs.map(p=>lifeIssue(life,low,p,policy,'',ad,'',{evening:'home',follow:false,rules})).filter(Boolean)
  for(const now of all('honest',false,11)){
    const old=lifeIssue(life,low,now.pair,'honest','',false,'',{evening:'home',follow:false,rules:10})
    assert.equal(now.trust-old.trust,now.kept.includes(want)?10:0)
    assert.equal(now.regained,now.kept.includes(want))
  }
  assert.ok([...all('type',false,11),...all('honest',true,11)].every(r=>!r.regained))
  const fine=low.map(r=>({...r,trust:20}))
  assert.ok(allPairs.every(p=>!lifeIssue(life,fine,p,'honest','',false,'',{evening:'home',follow:false,rules:11}).regained))
})

test('규칙 11로 끝낸 저장본은 그대로 재생되고, 규칙 12부터 독자가 떠난 신문은 영향력도 잃는다',()=>{
  const before=replay(11,soldLife),now=replay(12,soldLife)
  assert.equal(before.filter(r=>r.influence===100).length,12)
  assert.ok(now.every(r=>r.influence<100)&&now.at(-1).influence<70,now.map(r=>r.influence).join(' '))
  now.forEach((r,i)=>{
    const slip=slipping(now[i-1])
    assert.equal(r.perks.includes('독자 없는 신문의 영향력 −'+slip),slip>0)
  })
  assert.equal(slipping({trust:20,influence:100}),0)
  assert.equal(slipping({trust:19,influence:100}),30)
  assert.deepEqual(replay(12,honestLife).map(r=>[r.cash,r.trust,r.influence]),replay(11,honestLife).map(r=>[r.cash,r.trust,r.influence]))
})

test('규칙 12부터 독자가 떠난 신문의 되풀이한 큰 제목은 1,500회씩 싫증 난다',()=>{
  const base=replay(12,soldLife).slice(0,7),views=(trust,loud,rules)=>lifeIssue(life,base.map((r,i)=>({...r,trust,policy:i>=7-loud?'type':'honest'})),'BF','type','',false,'',{...fresh,rules}).views
  for(const loud of [0,1,2,3]){
    assert.equal(views(5,0,12)-views(5,loud,12),1500*loud)
    assert.equal(views(5,0,11)-views(5,loud,11),900*loud)
    assert.equal(views(60,0,12)-views(60,loud,12),900*loud)
  }
})
