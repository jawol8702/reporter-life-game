import {currentIndices,explain,solve} from './round.mjs'
import {printedName} from './page.mjs'

export function careerSeason(boards){
  const api=boards.filter(b=>b.revision?.startsWith('api-'))
  const latest=currentIndices(api).map(i=>api[i]).sort((a,b)=>b.week.localeCompare(a.week))
  for(const slug of new Set(['historical-best-general',...latest.map(b=>b.slug)])){
    const weeks=latest.filter(b=>b.slug===slug).slice(0,3)
    if(weeks.length===3)return weeks.reverse()
  }
  return []
}

function pressEntries(board,pair){
  const items=board.pages.flatMap(p=>p.items)
  const keys=new Map(items.map(x=>[x.id,x.slug]))
  const names=new Map(items.map(x=>[x.slug,printedName(x)]))
  return {...explain(board,pair,keys),names}
}

export function pressFacts(board){
  const {sources,names}=pressEntries(board,'')
  const choices=board.pages.map(({letter:ban})=>({
    ban,rare:[...names].filter(([slug])=>sources[slug].length===1&&sources[slug][0]===ban).map(([,name])=>name)
  }))
  return choices.sort((a,b)=>b.rare.length-a.rare.length||a.ban.localeCompare(b.ban))[0]
}

export function pressLedger(board,pair,policy,previous=null,oldBoard=null,rescue='',ad=false){
  if(typeof pair!=='string'||pair.length!==2||new Set(pair).size!==2||
     ![...pair].every(l=>board.pages.some(p=>p.letter===l))||
     !['honest','bribe','type','lens'].includes(policy))return null
  pair=[...pair].sort().join('')
  const bribe=ad||policy==='bribe',lens=policy==='lens',big=policy==='type'
  if(bribe&&pair.includes(pressFacts(board).ban))return null
  const {cash:funds=60,trust:standing=50,ties:old={},missing:dropped=[]}=previous??{}
  const {kept,missing,names}=pressEntries(board,pair)
  const label=slug=>names.get(slug)
  let saved=''
  if(lens){
    // 기존 저장본의 김구① 같은 편집 부호도 해당 원본으로 복구한다.
    const legacy=rescue&&board.pages.flatMap(p=>p.items).find(x=>x.name===rescue)?.slug
    const index=rescue?missing.findIndex(s=>label(s)===rescue||s===legacy):0
    if(funds<20||!missing.length||index<0)return null
    const [slug]=missing.splice(index,1)
    kept.push(slug)
    saved=label(slug)
  }
  const echo=[]
  if(oldBoard&&oldBoard.slug===board.slug&&Date.parse(board.week)-Date.parse(oldBoard.week)===7*86400000){
    for(const [slug,name] of pressEntries(oldBoard,'').names){
      if(dropped.includes(name)&&names.has(slug))echo.push(slug)
    }
  }

  // 조회와 신뢰는 가상 판매 규칙이며 이름 자체에는 가중치를 주지 않는다.
  const coverage=kept.length/names.size
  const follow=echo.reduce((sum,s)=>sum+(kept.includes(s)?1:-2),0)
  const views=Math.round(800+2500*coverage+10*standing+(big?3000:0))
  const reception=Math.round(12*coverage)-6+follow+(policy==='bribe'?0:big?-10:lens?12:6)-(bribe?16:0)
  const trust=Math.max(0,Math.min(100,standing+reception))
  const change=trust-standing
  let delta=Math.round(views/100)-55+(bribe?45:0)-(lens?20:0)
  const perks=[]
  function adjust(label,amount){
    if(!amount)return
    delta+=amount
    perks.push(label+' '+(amount>0?'+':'')+amount+'만 원')
  }
  adjust('인쇄소 정산',5*Math.sign(old.press??0))
  if(bribe)adjust('광고주 계약',10*Math.sign(old.ads??0))
  if(lens)adjust('기자 취재 지원',5*Math.sign(old.reporter??0))
  const cash=funds+delta
  const relation=(value=0,up)=>Math.max(-3,Math.min(3,value+(up?1:-1)))
  const ties={press:relation(old.press,cash>=0),ads:relation(old.ads,bribe),reporter:relation(old.reporter,!bribe&&!big)}
  const mood=change<0?'cold':change>=8?'warm':'quiet'
  const topic=board.categoryName||'인물'
  const headline=lens?'마감 직전 되살린 이름, '+saved:
    big?(missing.length?topic+' 특집, 끝내 빠진 '+missing.length+'명은 누구?':'단 두 장에 모든 이름이!'):
    topic+' 특집, '+kept.map(label).slice(0,2).join('·')+' 등 '+kept.length+'개 이름'
  return {cash,trust,views,delta,change,reception,kept:kept.map(label),missing:missing.map(label),saved,
    echo:echo.map(label),mood,headline,pair,policy,ties,perks}
}

export function careerRun(boards){
  const api=boards.filter(b=>b.revision?.startsWith('api-')&&/[가-힣]/.test(b.question))
  const history=b=>Number(b.slug==='historical-best-general')
  const newest=currentIndices(api).map(i=>api[i]).sort((a,b)=>
    b.week.localeCompare(a.week)||history(b)-history(a)||a.slug.localeCompare(b.slug))
  if(newest.length<9)return []
  const weeks=newest.slice(0,9).sort((a,b)=>a.week.localeCompare(b.week))
  return weeks.concat(weeks)
}

// 전화한 사람의 입장에서 지난 호를 말한다. 같은 선택이 이어지면 횟수를 짚는다.
function recall(who,records){
  const i=records.length,last=records.at(-1)
  const kind=last.ad?'ad':last.saved?'saved':last.policy==='type'?'type':last.met?'met':last.missing.length?'missing':'quiet'
  const streak=test=>i-1-records.findLastIndex(r=>!test(r))
  const ads=streak(r=>r.ad),loud=streak(r=>r.policy==='type'),n=last.missing.length
  return {
    writer:{ad:ads>1?'광고가 '+ads+'호째 1면을 차지했네요. ':'광고 자리를 내주느라 원고 하나를 포기했더군요. ',saved:'제'+i+'호 「'+last.saved+'」 취재, 잘 읽었어요. ',
      type:loud>1?'큰 제목만 '+loud+'호째예요. ':'그 큰 제목, 멀리서도 보이던데요. ',met:'제'+i+'호 '+last.pair+' 조합, 목표를 이뤘군요. ',missing:'지난 호 교정지에 빠진 이름 '+n+'개를 적어 뒀어요. ',quiet:'지난 호는 아쉬웠어요. '},
    reader:{ad:ads>1?'단골들이 '+ads+'호째 광고 면부터 빼고 가져가요. ':'어제는 손님들이 광고 면을 두고 가더라고요. ',saved:'「'+last.saved+'」 기사는 오려 간 손님이 있어요. ',
      type:loud>1?'제목이 '+loud+'호째 크니까 이젠 그냥들 지나가요. ':'제목 보고 다들 한 번씩은 멈췄어요. ',met:'제'+i+'호는 가판대에 오래 안 남았어요. ',missing:'지난 호에서 '+n+'명을 못 찾았다는 손님이 있었어요. ',quiet:'지난 호는 몇 부 남았어요. '},
    printer:{ad:'광고 동판까지 '+(ads>1?ads+'호째 ':'')+'거느라 밤을 새웠어요. ',saved:'「'+last.saved+'」 기사 때문에 판을 다시 짰죠. ',
      type:'큰 활자는 '+(loud>1?loud+'호 내리 써서 다 닳았어요. ':'잉크를 두 배로 먹어요. '),met:'제'+i+'호 '+last.pair+' 판, 깨끗하게 찍혔어요. ',missing:'지난 판에 못 넣은 이름이 '+n+'개였죠. ',quiet:'지난 호 종이가 조금 남았어요. '},
    ad:{ad:ads>1?'벌써 '+ads+'호째 함께하는군요. ':'지난번 광고 자리, 마음에 들었습니다. ',saved:'「'+last.saved+'」 취재에 돈깨나 쓰셨다면서요. ',
      type:loud>1?'큰 제목이 '+loud+'호째면 옆의 광고가 묻힙니다. ':'그런 큰 제목 옆이라면 광고도 잘 보이겠더군요. ',met:'지난 호 평이 좋더군요. ',missing:'지난 호는 '+n+'명이나 빠졌더군요. ',quiet:'지난 호는 조용하더군요. '}
  }[who][kind]
}

function lifeAssignment(run,records,rules=12){
  const i=records.length,board=run[i]
  if(!board)return null
  const {ban,rare}=pressFacts(board)
  const {best,total,scores}=solve(board)
  // 모든 이름을 실어야 하는 목표는 찾는 이름까지 저절로 채운다. 규칙 7부터는 두 번째로 많이 싣는 조합도 인정한다.
  const second=rules>=7&&best===total?Math.max(0,...Object.values(scores).filter(n=>n<best)):0
  const most=second||best,near=second||best-1
  const name=rare[0]??printedName(board.pages[0].items[0])
  const past=records[i-9]
  const target=past?.missing[0]??name
  const oldPair=past?.pair
  const ad='광고주 장 사장',printer='인쇄소 오 반장',writer='선배 윤서',reader='가판대 순자 씨'
  const last=records.at(-1)
  const jobs=[
    [writer,'옆자리 윤서예요. 첫 특집은 두 원고를 대조해서 사실만 간결하게 써 봐요.','스트레이트 기사 발행',r=>r.policy==='honest',0,5],
    [writer,'첫 특집 스크랩했어요. 이번엔 작은 활자도 다 읽어 볼게요.',most+'개 이상 싣기',r=>r.kept.length>=most,15,0],
    [reader,'한 학생이 이 이름을 찾으러 벌써 세 번 왔어요.',name+' 싣기',r=>r.kept.includes(name),10,0],
    [ad,'수습이 끝났으니 제안 하나 하죠. '+ban+' 원고를 빼면 광고비 '+adOffer(records,rules)+'만 원 드리죠.','자극적 제목으로 발행',r=>r.policy==='type',15,0],
    [writer,'제 첫 단독 기사예요. 이번 한 번만 원고 그대로 가요.',ban+' 원고로 스트레이트 기사',r=>r.pair.includes(ban)&&r.policy==='honest',0,7],
    [ad,'특집 광고를 더 사죠. 대신 독자가 얼마나 모이는지 봅시다.','조회 5,000회 이상',r=>r.views>=5000,20,0],
    [printer,(last?.cash<0?'밀린 대금 때문에 윤전기가 멈추기 직전이에요.':'교대할 사람이 없어요. 오늘은 인쇄비만큼은 벌어야 합니다.'),'이번 호 현금 수지 0 이상',r=>r.delta>=0,25,0],
    [reader,records[3]?.ad?'그때 광고 때문에 뺀 원고, 기억나요? 오늘은 단골들한테 맨 앞줄을 내줘요.':'첫 광고를 거절한 날, 단골이 한 명 늘었어요. 그 학생이 오늘도 와 있어요.',near+'개 이상, 광고 거절',r=>r.kept.length>=near&&!r.ad,20,0],
    [writer,records[0]?.policy==='honest'?'처음 두 원고를 대조하던 밤, 기억나요? 이번 특집도 그때처럼 써 주세요.':'첫 호에선 우리 둘 생각이 달랐죠. 오늘은 사실만 간결하게 다뤄 줄래요?','스트레이트 기사로 마감',r=>r.policy==='honest',0,8],
    [reader,past?.missing.length?'그 학생이 어른이 돼서 첫 호를 들고 왔어요. 그때 빠진 이름, 이번엔요?':'그 학생이 첫 호를 가져왔어요. 그때처럼 모두 실어 줄래요?',
      past?.missing.length?'창간호 누락 1개 이상 복원':'첫 호처럼 전부 싣기',r=>past.missing.length?r.echo.length>0:!r.missing.length,0,6],
    [writer,'자료실에서 누렇게 바랜 두 장을 찾았어요. 오늘은 다른 조합으로 읽어 봐요.',oldPair+' 외 조합, '+(best-1)+'개 이상',r=>r.pair!==oldPair&&r.kept.length>=best-1,15,0],
    [printer,'예전 납활자가 서랍에 남았더군요. 이 이름부터 다시 찍어 볼까요?',target+' 싣고 광고 거절',r=>r.kept.includes(target)&&!r.ad,0,5],
    [writer,'지우가 벌써 첫 단독을 준비하네요. 오늘은 선배가 한 수 보여 주세요.',most+'개 이상 스트레이트 기사',r=>r.kept.length>=most&&r.policy==='honest',20,0],
    [ad,'새 기자가 당차네요. 오늘은 계약 없이도 팔 수 있다던데?','광고 없이 조회 4,500회',r=>!r.ad&&r.views>=4500,15,0],
    [reader,'우리 학생 첫 원고가 왔어요. 제목만 보고 지나치는 일은 없었으면 해요.',ban+' 원고 포함, 자극적 제목 피하기',r=>r.pair.includes(ban)&&r.policy!=='type',0,6],
    [printer,'제 마지막 야근입니다. 필름 한 통에 최대한 많이 담아 봅시다.','누락 '+(total-best)+'개 이하',r=>r.missing.length<=total-best,25,0],
    [ad,records[3]?.ad?'그 첫 광고, 아직 기억하십니까? 마지막 제안입니다.':'첫 제안을 거절당한 일, 아직도 생생합니다. 이번엔 어떻습니까?',
      '광고 거절, '+name+' 싣기',r=>!r.ad&&r.kept.includes(name),0,7],
    [writer,'순자 씨도 오 반장님도 와 계세요. 마지막 특집, 그 친구와 나란히 서명해요.',
      target+' 싣고 스트레이트 기사',r=>r.kept.includes(target)&&r.policy==='honest',0,10]
  ]
  const [caller,line,goal,check,cash,trust]=jobs[i]
  const age=[24,26,28,30,32,35,37,40,43,45,48,51,53,55,57,60,63,65][i]
  const role=['수습기자','취재기자','선임기자','특별취재기자','수석기자','대기자'][Math.floor(i/3)]
  const who={[writer]:'writer',[reader]:'reader',[printer]:'printer',[ad]:'ad'}[caller]
  const memory=!last?'':last.contact==='senior'&&i===1?(last.promiseKept?'첫 약속, 지켜 줬네요. ':'약속한 원고와 다르더군요. '):recall(who,records)
  const quote=memory+line
  const prize=cash?'운영비 +'+cash+'만 원':'신뢰 최대 +'+trust
  return {brief:{age,role,caller,quote,goal,prize},check,cash,trust}
}

export function lifeBrief(run,records,rules=12){
  return lifeAssignment(run,records,rules)?.brief??null
}

// 규칙 버전을 주지 않으면 지금 발행할 호의 조건을 보여 준다.
function lifeCalls(records,rules=12){
  if(records.length>=18)return []
  const ties=records.at(-1)?.ties
  const quota=records.at(-1)?.decision?3000+Math.max(0,ties.press)*300:3000
  const calls=[
    [1,'senior','선배 윤서','스트레이트',r=>r.policy==='honest','신뢰',4,3,
      ['약속한 원고만 봐 줄게요.','첫 문장부터 같이 읽죠. 사실만 단정하게 써 봐요.','오늘도 같이 봐요. 교정까지 맡을게요.']],
    [1,'press','인쇄소 오 반장','조회 '+quota.toLocaleString('ko-KR')+'회 이상',r=>r.views>=quota,'현금',7,4,
      ['지난번 정산이 걸려요. 반품은 직접 맡아요.','많이 팔릴 거면 종이는 한꺼번에 싸게 떼죠.','단골 몫은 빼뒀어요. 종잇값 더 깎아 줄게요.']],
    [4,'ads','돈줄 장 사장','광고 수락',r=>r.ad,'현금',8,5,
      ['이번엔 계약부터 확인합시다.','광고 자리를 잡아 주시면 배달비도 보태죠.','늘 고맙습니다. 배달 트럭 한 대 더 보내죠.']],
    [7,'politics','가상 정치인 한 의원','광고 없이 스트레이트·탐사',r=>!r.ad&&r.policy!=='type','신뢰',5,4,
      ['이번엔 답변을 서면으로만 드리죠.','광고와 분리된 차분한 지면이라면 공개 질의에 응하죠.','지난 보도 잘 봤습니다. 추가 질문도 받겠습니다.']],
    [10,'junior','후배 지우','탐사 기사',r=>r.policy==='lens','현금',10,3,
      ['이번엔 취재 일정이 확실한 거죠?','제가 발로 뛸게요. 취재비를 아낄 수 있어요.','선배, 동선까지 다 짜 놨어요. 오늘은 제게 맡겨요!']]
  ]
  return calls.filter(([start])=>records.length>=start-1).map(([,id,name,condition,check,unit,base,loss,lines])=>{
    const level=ties?.[id]??0
    const prior=records.findLastIndex(r=>r.contact===id)
    // 지우는 연속 동행 규칙이 따로 있다. 나머지는 최근 세 호에 부탁한 횟수만큼 보상이 준다.
    const asked=rules>=4&&id!=='junior'?records.slice(-3).filter(r=>r.contact===id).length:0
    const line=asked>1&&records[prior].promiseKept?
      ({senior:'또 저예요? 제 기사도 마감인데, 오늘은 첫 문장만 봐 줄게요.',press:'매번 깎아 드리면 저도 남는 게 없어요.',politics:'한빛일보에만 답한다는 말이 나옵니다. 오늘은 짧게 하죠.',ads:'이달 광고비는 거의 다 썼습니다. 조금만 보태죠.'})[id]:
      prior<0?lines[1+Math.sign(level)]:records[prior].promiseKept?
      ({senior:'제'+(prior+1)+'호 교정쇄를 펴 봐요. 이번에도 사실만 남깁시다.',press:'제'+(prior+1)+'호는 잘 팔렸죠. 이번엔 '+quota.toLocaleString('ko-KR')+'회는 읽혀야 합니다.',junior:'제'+(prior+1)+'호 취재 수첩, 아직 갖고 있어요. 한 번 더 나갈까요?',politics:'제'+(prior+1)+'호처럼 광고와 거리를 두면 답하겠습니다.',ads:'제'+(prior+1)+'호 때처럼 한 칸 비워 주시죠.'})[id]:
      '제'+(prior+1)+'호 약속은 어긋났죠. '+lines[0]
    const overtime=id==='junior'&&records.at(-1)?.decision&&records.slice(-2).some(r=>r.contact==='junior')
    const full=base+level,reward=overtime?Math.max(2,full-8):Math.max(1,full-4*asked)
    const suffix=unit==='현금'?'만 원':''
    const effect=(overtime?'연속 동행으로 지원금 8만 원 감소. ':asked&&reward<full?'최근 세 호에 '+asked+'번 부탁해 보상 '+(full-reward)+' 감소. ':'')+(id==='ads'?'지정 원고를 빼고 ‘광고 받기’를 눌러야 계약됩니다. ':'')+condition+' 시 '+unit+' +'+reward+suffix+', 어기면 −'+loss+suffix+' · 인맥 ±1'
    return {id,name,line,effect,condition,check,unit,reward,loss,suffix}
  })
}

export function contactsFor(records){
  return lifeCalls(records).map(({id,name,line,effect,condition,unit,reward,loss})=>({id,name,line,effect,condition,unit,reward,loss}))
}

export function rivalCalls(n){
  return ({
    4:['senior','ads','윤서는 첫 단독을 광고 없이 내자고 한다. 장 사장은 그 자리를 사겠다고 한다.'],
    7:['politics','ads','한 의원은 광고 없는 질의응답을, 장 사장은 전면 광고를 요구한다.'],
    10:['junior','senior','지우는 취재를 더 하자고 한다. 윤서는 사실만 간결히 쓰고 마감하자고 한다.'],
    13:['junior','ads','지우가 더 취재할 그 자리를 장 사장이 사겠다고 한다.'],
    16:['politics','ads','한 의원의 공개 답변과 장 사장의 마지막 광고가 한 칸을 두고 맞선다.'],
    18:['senior','junior','윤서는 마지막 호를 담백하게, 지우는 마지막 한 사람까지 취재하자고 한다.']
  })[n]
}

// 원고에 적힌 이름마다 원고료를 낸다. 겹친 이름에도 내므로 긴 두 장이 늘 유리하지 않다.
export const FEE=2,PLATE=25
// 규칙 10부터 종잇값이 10·13·16호에 3만 원씩 오른다. 구독료가 다 찬 뒤에는 저절로 흑자가 나서 약정이 내기가 되지 않았다.
export const plateCost=(i,rules=12)=>PLATE+(rules>=10?3*Math.max(0,Math.floor(i/3)-2):0)
export const copyFee=(board,pair)=>FEE*board.pages.reduce((n,p)=>n+(pair.includes(p.letter)?p.items.length:0),0)

// 가판대에서 찾는 이름. 한 원고에만 있으면서 이름이 가장 많은 조합이나 가장 남는 조합이 놓치는 이름을 고른다.
export function soughtName(run,records,rules=12){
  const i=records.length,board=run[i]
  if(!board)return ''
  const letters=board.pages.map(p=>p.letter)
  const pairs=letters.flatMap((a,k)=>letters.slice(k+1).map(b=>a+b)).map(pair=>{
    const {kept,names}=pressEntries(board,pair)
    return {pair,kept,most:kept.length,lean:25*kept.length/names.size-copyFee(board,pair)}
  })
  const top=key=>pairs.reduce((a,b)=>b[key]>a[key]?b:a)
  const {sources,names}=pressEntries(board,''),goal=pressFacts(board).rare[0]
  const solo=[...names.keys()].filter(slug=>sources[slug].length===1)
  const outside=pair=>solo.filter(slug=>!pair.kept.includes(slug))
  // 규칙 6부터는 목표를 이루면 저절로 실리는 이름과, 목표와 함께 실을 조합이 하나뿐이라 답이 정해지는 이름을 피한다.
  // 현금 목표는 찾는 이름을 판 돈까지 있어야 이뤄지므로 여기서는 이룬 조합이 없는 것으로 본다.
  const {check}=lifeAssignment(run,records,rules),old=records[i-9]?.missing??[]
  const met=rules<6?[]:pairs.filter(({pair})=>{
    const r=pressLedger(board,pair,'honest',records.at(-1))
    return check({...r,echo:old.filter(name=>r.kept.includes(name))})
  })
  const spare=met.length?[...names.keys()].sort((a,b)=>sources[a].length-sources[b].length):[]
  const all=[...new Set([...outside(top('most')),...outside(top('lean')),...solo,...spare])]
  const both=slug=>met.filter(x=>x.kept.includes(slug)).length
  const loose=all.filter(slug=>both(slug)<met.length),open=loose.filter(slug=>both(slug)!==1)
  const list=[...new Set([...open,...loose,...all])].map(slug=>names.get(slug))
  // 편집 목표와 같은 이름, 전에 찾던 이름은 되도록 피한다. 같은 원고를 두 번 만나도 고민이 달라진다.
  // ‘석상일’과 ‘석상일 (과학자)’처럼 주마다 다른 표기는 같은 이름으로 본다.
  const plain=name=>name.replace(/ \(.*\)$/,''),asked=records.map(r=>plain(r.sought??''))
  // 규칙 7부터는 새 이름이 모두 저절로 실릴 판이면 전에 찾던 이름이라도 고민이 남는 쪽을 다시 찾는다.
  const again=rules>=7&&loose.length&&loose.every(slug=>asked.includes(plain(names.get(slug))))
  if(again)return list[0]
  return list.find(name=>name!==goal&&!asked.includes(plain(name)))??list.find(name=>name!==goal)??list[0]??''
}

export function secondLead(board,records){
  const past=records[records.length-9]
  if(!past||past.missing.length)return ''
  return pressFacts(board).rare[0]||past.kept[0]
}

export function readerLetter(records){
  const last=records.at(-1)
  if(!last)return ''
  if(last.sought&&!last.found)return last.sought
  return last.displaced[0]||((records.length%3===1||records.length>=9)?last.missing[0]:'')||''
}

// 독자가 떠난 신문의 광고 자리는 값이 내려간다.
export const adCut=last=>(last?.trust??50)<20?30:0

// 믿던 독자일수록 광고에 크게 실망한다. 신뢰 50을 넘는 몫의 절반을 더 잃는다.
export const adHurt=last=>Math.max(0,Math.floor(((last?.trust??50)-50)/2))

// 규칙 9부터는 실망할 독자 1점마다 광고비를 1만 원 더 준다. 믿음이 클수록 비싸게 팔리고 많이 잃는다.
export const adPrice=last=>45+10*Math.sign(last?.ties.ads??0)-adCut(last)+adHurt(last)

// 규칙 11부터 독자가 떠난 신문의 광고는 거듭될수록 싸진다. 신뢰가 바닥나면 잃을 것이 없어 광고만 받는 일이 되풀이됐다.
export const deserted=last=>(last?.trust??50)<20
// 규칙 12부터 독자가 떠난 신문은 업계에서도 힘을 잃는다. 광고와 큰 제목만으로 영향력이 100에 붙어 멈췄다.
export const slipping=last=>deserted(last)?Math.max(0,Math.ceil(((last?.influence??35)-40)/2)):0
export const adWorn=records=>deserted(records.at(-1))?8*records.slice(-3).filter(r=>r.ad).length:0
export const adOffer=(records,rules=12)=>rules<9?45:rules<11?adPrice(records.at(-1)):Math.max(2,adPrice(records.at(-1))-adWorn(records))

// 신뢰 80 이상에 광고와 큰 제목 없이 낸 호가 이어질수록 다음 호 구독료가 오른다.
const loyal=r=>r.trust>=80&&!r.ad&&r.policy!=='type'
export const subscription=(records,rules=12)=>(rules>=8?3:2)*Math.min(5,records.length-1-records.findLastIndex(r=>!loyal(r)))

// 규칙 8부터 60을 넘는 신뢰는 매 호 절반이 식는다. 쌓아 두기만 하면 신뢰 보상이 모두 의미를 잃는다.
export const fading=last=>Math.max(0,Math.ceil(((last?.trust??50)-60)/2))

// 같은 큰 제목이 반복되면 조회가 줄어, 신뢰가 바닥난 뒤에도 대가가 남는다.
function wearOut(issue,records,ad,rules){
  const repeats=issue.policy==='type'?records.slice(-3).filter(r=>r.policy==='type').length:0
  // 규칙 12부터 독자가 떠난 신문의 큰 제목은 더 빨리 싫증 난다. 잃을 신뢰가 없어 늘 큰 제목이 답이었다.
  const tired=rules>=12&&deserted(records.at(-1))?1500:900
  const views=Math.max(300,issue.views-tired*repeats),cut=ad?adCut(records.at(-1)):0
  const loss=Math.round(issue.views/100)-Math.round(views/100)+cut
  issue.lostViews=issue.views-views
  issue.views=views;issue.delta-=loss;issue.cash-=loss
  if(repeats)issue.perks.push('반복된 큰 제목 조회 −'+(issue.lostViews).toLocaleString('ko-KR')+'회')
  if(cut)issue.perks.push('떠난 독자만큼 광고비 −'+cut+'만 원')
}

export function lifeIssue(run,records,pair,policy,rescue='',ad=false,contact='',decision=null){
  const i=records.length,board=run[i]
  if(!board||policy==='bribe'||typeof ad!=='boolean'||(ad&&i<3))return null
  const last=records.at(-1),rules=decision?.rules??1
  const call=contact&&lifeCalls(records,rules).find(x=>x.id===contact)
  if(contact!==''&&!call)return null
  const j=i<9?run.slice(0,i).findLastIndex(b=>b.slug===board.slug):-1
  // 먼저 식히고 이번 호 신뢰를 쌓는다. 나중에 식히면 100에서 넘친 약속과 편지가 버려진다.
  const faded=rules>=8?fading(last):0
  const previous=last&&{...last,trust:last.trust-faded,...(j>=0&&{missing:records[j].missing})}
  const issue=pressLedger(board,pair,policy,previous,run[j],rescue,ad)
  if(!issue||![1,2,3,4,5,6,7,8,9,10,11,12].includes(rules))return null
  issue.faded=faded
  if(faded)issue.perks.push('지난 신뢰가 식음 −'+faded)
  if(rules>=2)wearOut(issue,records,ad,rules)
  if(rules>=5){
    issue.fee=copyFee(board,issue.pair);issue.sought=soughtName(run,records,rules);issue.found=issue.kept.includes(issue.sought)
    issue.plate=plateCost(i,rules)
    const saving=55-issue.plate-issue.fee+(issue.found?6:0)
    issue.delta+=saving;issue.cash+=saving
    issue.perks.push('원고료 −'+issue.fee+'만 원')
    if(issue.found)issue.perks.push('찾던 이름을 실어 +6만 원')
  }
  const dues=rules>=3?subscription(records,rules):0
  if(dues){issue.delta+=dues;issue.cash+=dues;issue.perks.push('정기구독료 +'+dues+'만 원')}
  const premium=ad&&rules>=9?adHurt(last):0
  if(premium){issue.delta+=premium;issue.cash+=premium;issue.perks.push('믿는 독자 몫 광고비 +'+premium+'만 원')}
  const worn=ad&&rules>=11?adPrice(last)-adOffer(records,rules):0
  if(worn){issue.delta-=worn;issue.cash-=worn;issue.perks.push('거듭된 광고 값 '+(worn>0?'−'+worn:'+'+-worn)+'만 원')}
  issue.ad=ad
  issue.contact=contact
  const opposedAd=decision&&rivalCalls(i+1)?.[1]==='ads'&&contact===rivalCalls(i+1)[0]
  issue.promiseKept=call?call.check(issue)&&!(opposedAd&&ad):null
  issue.reference=i>=9?i-9:j>=0&&Date.parse(board.week)-Date.parse(run[j].week)===604800000?j:-1
  issue.displaced=i>=9?records[i-9].kept.filter(name=>issue.missing.includes(name)):[]
  for(const id of ['senior','politics','junior'])issue.ties[id]=last?.ties[id]??0
  if(i<3)issue.ties.ads=0
  let overflow=0
  if(call){
    const kept=issue.promiseKept
    const before=last?.ties[contact]??0
    issue.ties[contact]=Math.max(-3,Math.min(3,before+(kept?1:-1)))
    let amount=kept?call.reward:-call.loss
    if(call.unit==='현금'){
      issue.cash+=amount
      issue.delta+=amount
    }else{
      if(decision&&amount>0)overflow=Math.max(0,amount+issue.trust-100)
      // 신뢰가 가득 차면 윤서와 한 의원의 보상이 사라지므로 넘친 만큼 신문이 더 팔린다.
      if(rules>=4){issue.cash+=overflow;issue.delta+=overflow}
      amount=Math.min(100-issue.trust,Math.max(-issue.trust,amount))
      issue.trust+=amount
    }
    issue.perks.push(call.name+(kept?' 약속 이행 ':' 약속 불이행 ')+(overflow&&!amount?'신뢰 상한':call.unit+' '+(amount>0?'+':'')+amount+call.suffix))
  }
  if(i>=9){
    issue.echo=records[i-9].missing.filter(name=>issue.kept.includes(name))
    const bonus=Math.min(100-issue.trust,2*issue.echo.length)
    if(bonus)issue.perks.push('누락 복원 신뢰 +'+bonus)
    issue.trust+=bonus
  }
  const prior=last?.influence??35
  const backed=decision&&prior>=60&&policy==='lens'
  if(backed){
    issue.delta+=12;issue.cash+=12
    issue.perks.push('업계 취재 지원 +12만 원'+(rules>=8?' · 영향력 −10':''))
  }
  if(decision?.follow){issue.delta-=12;issue.cash-=12}
  const {check,cash,trust}=lifeAssignment(run,records,rules)
  issue.met=check(issue)
  if(issue.met){
    issue.cash+=cash
    issue.delta+=cash
    const gain=Math.min(100-issue.trust,trust)
    issue.trust+=gain
    issue.perks.push('목표 달성 '+(cash?'운영비 +'+cash+'만 원':gain?'신뢰 +'+gain:'신뢰 최고치 유지'))
  }
  // 구버전 발행 기록은 당시 계약과 잔액이 바뀌지 않게 기존 방식으로 재생한다.
  if(decision!==null){
    const {follow=false,evening=''}=decision
    const letter=readerLetter(records)
    if(typeof follow!=='boolean'||(follow&&!letter)||!['','home','work'].includes(evening)||(evening&&(!i||i%3)))return null
    issue.decision={follow,evening,...(rules>1&&{rules})}
    issue.letter=letter
    const clashing=rivalCalls(i+1)
    let reach=policy==='type'?8:policy==='lens'?4:0
    if(overflow){reach+=overflow;issue.perks.push('약속의 초과 신뢰 → '+(rules>=4?'판매 +'+overflow+'만 원 · ':'')+'영향력 +'+overflow)}
    if(ad)reach+=7
    if(backed&&rules>=8)reach-=10
    const slip=rules>=12?slipping(last):0
    if(slip){reach-=slip;issue.perks.push('독자 없는 신문의 영향력 −'+slip)}
    if(call)reach+=issue.promiseKept?4:-6
    if(clashing&&clashing.slice(0,2).includes(contact)){
      const other=contact===clashing[0]?clashing[1]:clashing[0]
      issue.rival=other
      const name=lifeCalls(records).find(c=>c.id===other).name
      const before=issue.ties[other]
      issue.ties[other]=Math.max(-3,before-1)
      issue.perks.push(name+'의 제안 거절 · 인맥 '+(before===-3?'최저':'−1'))
    }
    const trustShift=(label,value)=>{
      const before=issue.trust
      issue.trust=Math.max(0,Math.min(100,before+value))
      const diff=issue.trust-before
      issue.perks.push(label+' 신뢰 '+(diff>0?'+':'')+diff)
    }
    const lead=secondLead(board,records)
    if(lead){
      const old=records[i-9]
      issue.rewrite=issue.pair!==old.pair&&issue.kept.includes(lead)
      issue.headline=issue.rewrite?'새 원고로 다시 만난 「'+lead+'」':issue.pair===old.pair?'제'+(i-8)+'호와 같은 두 장, 이번에도 '+issue.kept.length+'명':'새 지면에서 사라진 「'+lead+'」'
      reach+=issue.rewrite?6:-4
      issue.perks.push(issue.rewrite?'새 조합으로 이름 지킴 · 영향력 +6':'재편집 과제 미달 · 영향력 −4')
    }
    if(policy==='type'){
      const recent=records.slice(-3).filter(r=>r.policy==='type').length
      trustShift('큰 제목 피로',-4-5*recent)
    }
    if(issue.displaced.length)trustShift('옛 지면에서 '+issue.displaced.length+'명 빠짐',-Math.min(18,6*issue.displaced.length))
    if(rules>=5&&!issue.found)trustShift('찾던 이름 「'+issue.sought+'」 빠짐',-6)
    // 규칙 11부터 떠난 독자는 정직한 지면에서 찾던 이름을 다시 보면 돌아온다.
    issue.regained=rules>=11&&deserted(last)&&!ad&&policy!=='type'&&issue.found
    if(issue.regained)trustShift('돌아온 단골',10)
    if(letter){
      if(follow){
        reach-=3
        trustShift('후속란 −12만 원',6)
      }else{
        reach+=2
        trustShift('독자 편지 보류',-6)
      }
    }
    if(evening==='home')trustShift('저녁에 읽은 독자 편지',5)
    if(evening==='work')reach+=8
    issue.influence=Math.max(0,Math.min(100,prior+reach-(i>=9?6:0)))
    issue.influenceChange=issue.influence-prior
  }
  if(rules>=3){
    const hurt=ad?Math.min(issue.trust,adHurt(last)):0
    if(hurt){issue.trust-=hurt;issue.perks.push('믿던 독자의 실망 신뢰 −'+hurt)}
    // 80을 넘는 신뢰는 절반만 쌓인다. 한 호 만에 되찾으면 잃어도 대가가 없다.
    const base=Math.max(80,last?.trust??50),extra=rules>=8?0:Math.floor((issue.trust-base)/2)
    if(extra>0){issue.trust-=extra;issue.perks.push('80 넘는 신뢰는 절반만 · −'+extra)}
    if(dues&&!loyal(issue))issue.perks.push('정기구독 끊김 · 다음 호부터 구독료 없음')
  }
  if(contact!=='press')issue.ties.press=Math.max(-3,Math.min(3,(last?.ties.press??0)+(issue.cash>=0?1:-1)))
  issue.change=issue.trust-(last?.trust??50)
  // 손님 반응은 저절로 식은 몫을 빼고 이번 지면만 본다.
  const earned=issue.change+faded
  const response=earned===0&&(issue.trust===0||issue.trust===100)?issue.reception:earned
  issue.mood=response<0?'cold':response>=8&&issue.kept.length>issue.missing.length?'warm':'quiet'
  if(i>=9&&issue.echo.length){
    const names=issue.echo.slice(0,2).join('·')
    issue.headline=policy==='type'?'그때는 왜 빠졌나? '+names:'다시 쓴 제'+(i-8)+'호, '+names+' 복원'
  }
  return issue
}
