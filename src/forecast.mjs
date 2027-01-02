import {printedName,safeText} from './page.mjs'
import {weeksOf,extraTip,extraMentions} from './vanish.mjs'

export function createForecast(boards){
  const slot='press:forecast:1',world='influential-figures-human-history-ko'
  const measured=boards.filter(b=>b.revision?.startsWith('api-')&&typeof b.week==='string'&&new Date(b.week).toJSON()?.slice(0,10)===b.week)
  const latest=measured.map(b=>b.week).sort().at(-1)
  const complete=b=>b?.pages?.length===6&&b.pages.every(p=>p.items?.length&&p.service)&&new Set(b.pages.map(p=>p.service)).size===6
  const due=b=>new Date(Date.parse(b.week)+7*864e5).toISOString().slice(0,10)
  // 최신 주에 후보가 없어도 이미 답을 아는 지난주로 돌아가지 않는다.
  const candidates=new Map([[world,null]])
  for(const b of measured)if(b.week===latest)candidates.set(b.slug,b)
  let current
  for(const b of candidates.values()){
    if(!complete(b))continue
    const tip=extraTip(b)
    if(tip){current={b,tip};break}
  }

  function restore(raw){
    let x
    try{x=JSON.parse(raw)}catch{return {}}
    if(!x||typeof x.slug!=='string'||!['나온다','안 나온다'].includes(x.guess))return {}
    const weeks=weeksOf(measured,x.slug),b=weeks.find(w=>w.week===x.week)
    if(!complete(b))return {}
    const item=b.pages.flatMap(p=>p.items).find(i=>i.slug===x.item)
    if(!item)return {}
    const tip={slug:item.slug,name:printedName(item)},by=extraMentions(b,tip)
    if(by.length!==1)return {}
    tip.service=by[0]
    const next=weeks.find(w=>w.week===due(b)&&w.question===b.question)
    return {b,tip,guess:x.guess,services:complete(next)?extraMentions(next,tip):null}
  }
  let saved,notice='',blocked=false
  try{
    const raw=localStorage.getItem(slot)
    if(raw!==null)saved=restore(raw)
  }catch{blocked=true;notice='이 브라우저에서는 저장한 예상을 읽을 수 없어요.'}
  const canPick=()=>current&&!blocked&&(!saved||saved.services)
  function act(key){
    if(key==='forecast-delete'&&saved){
      try{
        localStorage.removeItem(slot)
        saved=null;notice='예상을 지웠어요.'
      }catch{notice='예상을 지우지 못했어요.'}
    }else if((key==='forecast-yes'||key==='forecast-no')&&canPick()){
      const {b,tip}=current,guess=key==='forecast-yes'?'나온다':'안 나온다'
      try{
        localStorage.setItem(slot,JSON.stringify({week:b.week,slug:b.slug,item:tip.slug,guess}))
        saved={b,tip,guess};notice='이 브라우저에 저장했어요.'
      }catch{notice='예상을 저장하지 못했어요. 브라우저의 저장 설정을 확인하세요.'}
    }else return false
    return true
  }

  const button=(key,label)=>`<button type="button" data-job="forecast-${key}">${label}</button>`
  const dateTag=week=>`<time>${week}</time>`
  const source=b=>`<small>${dateTag(b.week)} 측정 · <a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(b.slug)}" target="_blank" rel="noopener noreferrer">GenRank.com 원문</a></small>`
  function previous(){
    if(!saved)return ''
    const {b,tip,guess,services}=saved
    const verdict=services?((guess==='나온다')===!!services.length?'맞혔다':'빗나갔다'):'판정 대기'
    const result=services?services.map(safeText).join(', ')||'0곳':'측정 자료가 들어오면 이곳에서 확인하세요.'
    return `<div class="week-row"><div>${b?`<small><b>${verdict}</b> · 내 예상 ‘${guess}’</small>
      <h3>${safeText(tip.name)}</h3><p>${dateTag(b.week)} ${safeText(tip.service)}<br>${dateTag(due(b))} ${result}</p>
      <small>“${safeText(b.question)}”</small>${source(b)}`:'저장한 예상과 원고를 대조할 수 없어 판정을 보류했어요.'}</div>
      <div class="week-options">${button('delete','예상 지우기')}</div></div>`
  }
  function prompt(){
    if(!canPick())return ''
    const {b,tip}=current
    return `<div class="week-row"><div><small><b>다음 주 예상</b> · ${safeText(tip.service)} 한 곳만 언급</small>
      <h3><span class="person-name">${safeText(tip.name)},</span> 다음 주에도 나올까?</h3>
      <p>“${safeText(b.question)}”</p>${source(b)}</div>
      <div class="week-options"><small>${dateTag(due(b))}에 한 곳이라도 언급할까?</small>
      ${button('yes','나온다')}${button('no','안 나온다')}<small>${saved?'선택하면 이전 예상을 바꿉니다.':'선택하면 이 브라우저에만 저장합니다.'}</small></div></div>`
  }
  function view(){
    if(!current&&!saved&&!notice)return ''
    return `<section class="week-pick" aria-label="다음 주 예상" tabindex="-1">
      ${notice?`<p role="status">${notice}</p>`:''}${previous()}${prompt()}</section>`
  }
  const label=()=>saved?.services?'결과 확인':saved?'내 예상 확인':'다음 주 예상'
  return {view,act,label}
}
