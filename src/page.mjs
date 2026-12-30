import { discovery, frequencyContrast, lengthChallenge, needsOverlap } from './discovery.mjs'
import { initial, remaining, currentPlayer } from './play.mjs'
import { explain, solve, pledge, singlePage, spotlight, currentIndices, weeklyPairs, trios, openingTrio, flipTrio, doubleAnswer } from './round.mjs'
export function safeText(x) {
  return String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function inkIcon(key) {
  const paths={
    sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
    mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2q-2 1-2 3 M12 17v.3',
    book:'M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14',
    undo:'M9 5 3 11l6 6 M4 11h10q7 0 7 8',
    reset:'M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h6',
    seal:'M5 16v-3q5-1 4-5c-3-8 9-8 6 0q-1 4 4 5v3z M4 20h16',
    close:'M6 6l12 12m0-12L6 18',down:'M6 9l6 6 6-6',
    share:'M12 15V3m-5 5 5-5 5 5 M4 12v9h16v-9',
    users:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M1 20q1-11 14 0 M16 4q7 4 0 8 M17 15q5 1 5 5'
  }
  return `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`
}
function inkBtn(act,text,cls='',disabled=false) {
  return `<button type="button" class="${cls}" data-act="${safeText(act)}"${disabled?' disabled':''}>${text}</button>`
}
function dataReference(b){
  return `<div class="data-ref">${safeText(b.week)} 측정 · ${archiveLink({...b,question:'출처: GenRank.com'})}<br>원본 링크에는 최신 결과가 나올 수 있어요.</div>`
}
function archiveLink(b,item) {
  const path=item?'e/'+encodeURIComponent(item.slug):'q/'+encodeURIComponent(b.slug)
  return `<a href="https://www.genrank.com/ko-kr/${path}" rel="noopener noreferrer" target="_blank">${safeText(item?printedName(item):b.question)}&nbsp;↗</a>`
}
export function printedName(item) {
  return item.slug&&/[①②]/.test(item.name)?item.slug.replaceAll('-',' '):item.name
}
function namePairs(b) {
  const items=new Map(b.pages.flatMap(p=>p.items.map(x=>[x.id,x])))
  return Object.entries(b.aliases??{}).map(([short,long])=>{
    const raw=id=>safeText(printedName(items.get(id)))
    const name=raw(short)
    const particle=(name.charCodeAt(name.length-1)-0xac00)%28?'과':'와'
    return `‘${name}’${particle} ‘${raw(long)}’`
  })
}
function moveResult(b,last,remainingPages,result) {
  const items=b.pages.find(p=>p.letter===last).items
  const lost=items.filter(x=>result.missing.includes(x.id))
  if(lost.length)return `${last}에서 빠진 이름 · ${lost.map(printedName).join(', ')}`
  const same=items[0],other=result.sources[same.id].find(l=>remainingPages.includes(l))
  return `${last}를 빼도 이름 수는 그대로예요. ${other}에도 남은 이름 · ${printedName(same)}`
}
function puzzleCard(p,state,focus,aliases,labels,keep,clues) {
  const off=state.removed.includes(p.letter), fixed=state.sealed||state.removed.length===4
  const names=[...new Set(p.items.map(x=>aliases.get(x.id)??x.id))]
  return inkBtn(p.letter,`<span class="edge"><strong>${p.letter}</strong><small>${state.sealed?safeText(p.service):names.length+'개'}</small></span>
    <span class="words">${names.map(id=>`<span class="${clues?.includes(id)?'clue':id===focus?'point':''}${id===keep?' pledged':''}">${safeText(labels.get(id))}</span>`).join(' ')}</span>
     ${off?'<svg class="strike" aria-hidden="true" viewBox="0 0 270 130" preserveAspectRatio="none"><path d="M8 120Q94 85 260 7L254 8Q124 77 9 122M16 11Q111 44 254 119L247 118Q155 67 16 14Z"/></svg>':''}<span class="foot">${off?'제외됨':fixed?'보존':inkIcon('close')+'빼기'}</span>`, `sheet${off?' off':''}${names.includes(focus)?' marked':''}`, off||fixed||!!clues)
}
function grouping(b,merge){
  const mode=merge===true?3:Number(merge)||0
  const labels=new Map(b.pages.flatMap(p=>p.items.map(x=>[x.id,x.name])))
  const aliases=new Map()
  for(const [x,y] of Object.entries(b.aliases??{})){
    const names=[labels.get(x),labels.get(y)].join(' ')
    const bit=names.includes('김대중')?2:names.includes('김구')?1:0
    if(mode===3||(mode&bit)){
      aliases.set(x,y)
      for(const id of [x,y])labels.set(id,labels.get(id).replace(/[①②]/g,'').trim())
    }
  }
  for(const p of b.pages)for(const item of p.items){
    if(/[①②]/.test(labels.get(item.id)))labels.set(item.id,printedName(item))
  }
  const title=['원본 기준','김구만 묶기','김대중만 묶기','두 쌍 모두 묶기'][mode]
  return {mode,title,aliases,labels}
}
// 원본 주소(slug)를 이름의 기준으로 삼아 주간 기록을 비교한다.
function readWeek(board,services) {
  const x={...board,pages:board.pages.map(p=>({...p,items:p.items.map(a=>({...a,id:a.slug??a.id}))}))}
  const pair=services.map(s=>x.pages.find(p=>p.service===s)?.letter)
  const tally=solve(x), service=l=>x.pages.find(p=>p.letter===l).service
  const pairs=tally.pairs.map(k=>[...k].map(service).sort().join(' + ')).sort()
  return {
    week:board.week, total:tally.total, minPages:tally.minPages,
    best:`${pairs.slice(0,2).join(' / ')}${pairs.length>2?` 외 ${pairs.length-2}쌍`:''} (${tally.best}개)`,
    names:new Map(x.pages.flatMap(p=>p.items).map(a=>[a.id,printedName(a)])),
    missing:pair.every(Boolean)?explain(x,pair).missing:null,
    perfect:tally.best===tally.total?tally.pairs:[]
  }
}
function weeklyLead(b,lastWeek,focus) {
  if(!lastWeek||!b.slug||lastWeek.slug!==b.slug||Date.parse(b.week)-Date.parse(lastWeek.week)!==7*864e5)return ''
  for(const board of [b,lastWeek]){
    const {pages}=board
    if(new Set(pages.map(p=>p.service)).size!==pages.length||pages.some(p=>!p.service||p.items.some(x=>!x.slug)))return ''
  }
  const past=readWeek(lastWeek,[])
  if(!past.total||!past.perfect.length)return ''
  const items=b.pages.flatMap(p=>p.items)
  const preferred=items.find(x=>x.id===(focus?.id??focus))?.slug
  const letters=new Map(b.pages.map(p=>[p.service,p.letter]))
  let choice,priority=-1
  for(const pair of past.perfect){
    const services=[...pair].map(l=>lastWeek.pages.find(p=>p.letter===l).service)
    const now=readWeek(b,services)
    if(!now.missing?.length)continue
    for(const slug of now.missing){
      const added=!past.names.has(slug)
      const rank=Number(slug===preferred)*2+Number(added)
      if(rank<=priority)continue
      priority=rank
      choice={pair,current:services.map(s=>letters.get(s)).sort().join(''),now,slug,added}
    }
  }
  if(!choice)return ''
  const {pair,current,now,slug,added}=choice
  const title=past.perfect.length>1?'지난주 공동 1위 중':'지난주 정답'
  const mapped=current===pair?'같은 두 장':current.split('').join('와 ')
  const name=now.names.get(slug)
  return safeText(`${title} ${pair.split('').join('와 ')}에는 ${past.total}개가 모두 실렸어요. 이번 주 ${mapped}에는 ${now.total-now.missing.length}개만 남고 ${added?'새로 등장한 ':''}${name} 이름이 빠졌어요.`)
}
function weekNotes(boards,index,picked,trial,web) {
  const b=boards[index], week=i=>boards[i].week
  const others=currentIndices(boards).filter(i=>boards[i].slug===b.slug&&week(i)!==b.week).sort((x,y)=>week(x).localeCompare(week(y)))
  const near=[['이전 측정',others.filter(i=>week(i)<b.week).at(-1)],['다음 측정',others.find(i=>week(i)>b.week)]].filter(([,i])=>i!==undefined)
  if(!near.length)return ''
  const servicesOf=pair=>[...pair].map(l=>b.pages.find(p=>p.letter===l).service)
  const services=servicesOf(picked)
  const now=readWeek(b,services)
  const list=names=>names.length?names.map(safeText).join(', '):'없음'
  const shift=(x,y)=>x===y?`${safeText(x)} 그대로`:`${safeText(x)} → ${safeText(y)}`
  const only=(x,y)=>[...x.names].filter(([slug])=>!y.names.has(slug)).map(([,name])=>name)
  const source=x=>`<small>측정 ${safeText(x.week)} · ${archiveLink({...x,question:'GenRank 원본'})}</small>`
  const cards=near.map(([label,i])=>{
    const other=readWeek(boards[i],services)
    const alternate=trial&&trial!==picked&&readWeek(boards[i],servicesOf(trial))
    const count=x=>x.missing?(x.total-x.missing.length)+'/'+x.total:'비교 불가'
    // 이전·다음 어느 쪽이든 변화는 오래된 주 → 최근 주 순서로 읽는다.
    const [from,to]=other.week<now.week?[other,now]:[now,other]
    return `<div class="week"><h4>${label}</h4>${source(boards[i])}
    ${alternate?`<p><b>확정 ${picked} · ${count(other)}　교체 ${trial} · ${count(alternate)}</b><br>교체 시 놓치는 이름 · ${alternate.missing?list(alternate.missing.map(slug=>alternate.names.get(slug))):'비교 불가'}</p>`:''}
    <p>${other.missing?`내 두 기록을 그대로 남기면 ${other.total}개 중 <b>${other.missing.length}개를 놓칩니다.</b> 이번 판에서는 ${now.total}개 중 ${now.missing.length}개를 놓쳤습니다.${other.missing.length?`<br>그 주에 놓치는 이름 · ${list(other.missing.map(slug=>other.names.get(slug)))}`:''}`:'그 주에는 내가 고른 두 AI의 기록이 모두 있지 않아 비교할 수 없습니다.'}</p>
    <dl><dt>변화 방향</dt><dd>${safeText(from.week)} → ${safeText(to.week)}</dd>
    <dt>빠진 이름</dt><dd>${list(only(from,to))}</dd>
    <dt>새로 나온 이름</dt><dd>${list(only(to,from))}</dd>
    <dt>최적 기록</dt><dd>${shift(from.best,to.best)}</dd>
    <dt>모두 남길 최소 장수</dt><dd>${shift(from.minPages+'장',to.minPages+'장')}</dd></dl>
    ${inkBtn('board-'+i,`${label} ${safeText(other.week)} 판 열기 →`,'line')}</div>`
  }).join('')
  const fixed=weeklyPairs(boards,index,picked)
  const maxGap=fixed&&Math.max(...fixed.weeks.map(w=>w.best-w.mine))
  const proposal=j=>'제안'+(fixed.pairs.length>1?' '+(j+1):'')
  const report=fixed?`<div class="fixed-choices"><h4>매주 같은 두 장</h4>
    <p>${fixed.weeks.length}주간 15가지 조합을 비교했습니다. ${fixed.loss===0?'매주 최고 기록과 같은 수의 항목을 남긴 조합입니다.':`아래 조합은 어느 주에도 그 주의 최고 기록보다 ${fixed.loss}개 넘게 뒤처지지 않았습니다.`}</p>
    <p>${fixed.pairs.map((c,j)=>`<b>${c.pair===picked?'내 선택 · ':''}${proposal(j)} · ${c.services.map(safeText).join(' + ')}</b>`).join('<br>')}</p>
    ${fixed.weeks.map((w,i)=>{
      const gap=w.best-w.mine, worst=gap>0&&gap===maxGap
      const other=fixed.pairs.flatMap((c,j)=>c.pair===picked?[]:[proposal(j)+' '+c.scores[i]+'개'])
      const x=boards[w.index]
      return `<div class="week-row">
        <div class="row">${inkBtn('board-'+w.index,safeText(w.week)+' 판 열기 →','line')}
        <b class="${worst?'loss':''}">${worst?'가장 큰 차이 '+gap+'개':gap?'차이 '+gap+'개':'최고와 동점'}</b></div>
        <span>${['내 선택 '+w.mine+'개',...other,'최고 '+w.best+'개'].join(' · ')}</span>
        <small>${archiveLink({...x,question:'GenRank 원본'})}${web?`　<a href="/review/${x.week}/${x.slug}/${x.revision}/">해당 주 해설</a>`:''}</small></div>`
    }).join('')}</div>`:''
  return `<details class="weeks"><summary>다른 주에도 이 두 장이 통할까요?</summary>
    <p>확정 ${picked} · <b>${services.map(safeText).join(' + ')}</b>${trial&&trial!==picked?`<br>교체 ${trial} · <b>${servicesOf(trial).map(safeText).join(' + ')}</b>`:''}<br>원본 기준 · 같은 질문의 이름을 원본 주소별로 비교합니다.<br><small>GenRank 원본은 최신 결과로 바뀔 수 있습니다. 당시 기록은 해당 판을 열어 확인하세요.</small></p><div class="week-spread"><div class="week-grid">${cards}</div>${report}</div><details class="mini"><summary>측정 판본 확인</summary>${currentIndices(boards).map(i=>boards[i]).filter(x=>x.slug===b.slug).map(x=>`<p>${safeText(x.week)} · 판본 ${safeText(x.revision)}</p>`).join('')}</details></details>`
}
function balanceStages(b,pair,keep){
  const one=singlePage(b,keep)
  return [['한 장',one.best,one.protectedBest],...(b.aliases?[0,3]:[0]).map(n=>{
    const {aliases}=grouping(b,n)
    const p=pledge(b,pair,keep,aliases)
    return [n?'두 쌍 묶기':'두 장',p.best+p.cost,p.best]
  })]
}
function proofSheet(b,proof,aliases,title,pair,confirmed=pair) {
  if(!proof)return ''
  const items=[...new Map(b.pages.flatMap(page=>page.items.map(item=>[item.id,item]))).values()]
  const {sources}=explain(b,'',aliases)
  const examples=proof.pairs
  const result=examples.includes(pair)?pair:examples[0]
  const rows=proof.ids.map((id,i)=>{
    const item=items.find(x=>x.id===id)
    const letters=sources[aliases.get(id)??id]
    const options=items.map((x,k)=>`<option value="${k}" ${x.id===id?'selected':proof.ids.includes(x.id)?'disabled':''}>${safeText(printedName(x))}</option>`).join('')
    return `<div class="lineup"><select aria-label="${i+1}번째 이름" data-slot="${i}">${options}</select>
      <span class="typeset">${[...'ABCDEF'].map(l=>`<b class="${letters.includes(l)?'ink':''}${letters.includes(l)&&pair.includes(l)?' picked':''}">${letters.includes(l)?l:'·'}</b>`).join('')}</span>
      <a target="_blank" rel="noopener noreferrer" href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(item.slug)}" aria-label="${safeText(printedName(item))} 원본">원본&nbsp;↗</a></div>`
  }).join('')
  return `<section class="proofsheet"><div class="proofhead"><h2>${pair?'추가 실험 · 세 이름을 함께 실을 수 있을까?':'세 이름, 두 장에 실릴까?'}</h2><span>${safeText(b.week)} · ${title}</span></div>
  ${pair!==confirmed?`<p class="paper-state">미리보기 ${pair} · 확정 ${confirmed}</p>`:''}
  <p>이름을 바꿔 보세요. ${pair?`글자는 이름이 나온 원고예요. 밑줄은 ${pair===confirmed?'확정한':'미리 보는'} 원고예요.`:'글자는 이름이 나온 원고입니다.'}</p>
  ${rows}
  <p class="finding" role="status"><b>${result?`원고 ${examples.length}쌍에서 가능`:pair?'이 세 이름에는 세 장이 필요해요':'원고 15쌍 모두 불가능'}</b> ${result?proof.distinct<3?`표기 두 개를 묶어 세 이름을 ${proof.distinct}개 항목으로 셉니다. ${result}에 모두 남습니다.`:`${result} 두 장이면 선택한 이름이 모두 남습니다.`:pair?'세 이름이 서로 다른 원고에만 나와요. 원고 15쌍을 모두 확인했어요.':'세 이름이 서로 다른 원고에만 나와 세 장이 필요합니다.'}</p>
  <p class="totalproof">이름 세 개를 고르는 ${proof.total}가지${proof.blocked?` 중 ${proof.blocked}가지가 두 장에 함께 실리지 않습니다.`:' 모두 두 장에 담을 수 있어요.'}${aliases.size?' 같은 표기로 묶은 항목은 한 번만 셉니다.':''}</p>
  </section>`
}

function latestWeek(boards) {
  return boards.reduce((week,b)=>b.week>week?b.week:week,'')
}
export function editionChange(board,before) {
  if(!before)return '이 질문의 첫 기록'
  const date=safeText(before.week)+' 대비'
  // 보관판과 API판은 내부 ID가 다르므로 주간 비교에는 원본 주소를 쓴다.
  const names=b=>new Set(b.pages.flatMap(p=>p.items.map(x=>x.slug)))
  const now=names(board), then=names(before)
  if([...now,...then].some(s=>!s))return date+' · 원본 주소 누락으로 비교 불가'
  const added=[...now].filter(s=>!then.has(s)).length
  const lost=then.size-now.size+added
  const byService=b=>new Map(b.pages.map(p=>[p.service,JSON.stringify([...new Set(p.items.map(x=>x.slug))].sort())]))
  const current=byService(board), old=byService(before)
  const comparable=current.size===board.pages.length&&old.size===before.pages.length&&current.size===old.size&&[...current.keys()].every(s=>s&&old.has(s))
  const changed=[...current].filter(([s,names])=>old.get(s)!==names).length
  const pages=!comparable?'AI 구성 변경':changed?`원고 ${changed}장 변경`:'원고별 이름 그대로'
  return `${date} · ${pages}`+(added||lost?` · 새 이름 ${added}개 · 빠진 이름 ${lost}개`:'')
}
function chapter(boards,index) {
  const current=currentIndices(boards), b=boards[index]
  const position=current.findIndex(i=>boards[i].slug===b.slug&&boards[i].week===b.week)
  const latest=current[position]===index&&b.week===latestWeek(boards)
  return {number:position+1, next:current[(position+1)%current.length], last:position===current.length-1, latest}
}
// 같은 두 장 안에서 표기 기준만 바꿔 실제로 판정이 뒤집히는 사례만 쓴다.
export function gradingExample(b,first,second){
  if(!b?.aliases)return null
  first??=openingTrio(b)
  if(!first)return null
  second??=flipTrio(b,first)
  const twist=second&&doubleAnswer(b,first,second)
  if(!twist)return null
  const {sources}=explain(b,'')
  const pair=[twist.firstPair,twist.secondPair].find(k=>
    !sources[twist.x].some(l=>k.includes(l))&&sources[twist.y].some(l=>k.includes(l)))
  if(!pair)return null
  const clip=[...pair].find(l=>sources[twist.y].includes(l))
  const items=b.pages.flatMap(p=>p.items)
  const text=id=>items.find(x=>x.id===id).slug.replaceAll('-',' ')
  const answer=text(twist.x),entry=text(twist.y)
  const trio=[first,second].find(ids=>!trios(b,new Map(),ids).pairs.length)
  const twin=twist.x
  if(!trio?.includes(twin)||!trio.every(id=>sources[id].length===1)||!entry.startsWith(answer+' '))return null
  const rest=trio.filter(id=>id!==twin).sort((x,y)=>Number(sources[x][0]===clip)-Number(sources[y][0]===clip))
  if(sources[rest[1]][0]!==clip)return null
  const names=[...rest.map(id=>items.find(x=>x.id===id).name),answer]
  return {pair,clip,answer,entry,twin,rest,id:twist.y,prompt:`${names.join(' · ')}. 이 세 사람을 두 장에 모두 실을 수 있을까요?`}
}
export function page(boards,index,state=initial(),merge=false,trial='',focus='',audio=false,status='',web=false,keep='',prediction='',chosen=[],editing=false,hint=false,practice=false,duty=false) {
  const {number,next,last,latest}=chapter(boards,index)
  const b=boards[index],data=b.pages.flatMap(p=>p.items)
  const {mode,title,aliases,labels}=grouping(b,merge)
  const picked=remaining(state), pair=trial||picked, tally=solve(b,aliases), result=explain(b,pair,aliases)
  const sealed=state.sealed, left=picked.length, win=result.kept.length===tally.best
  const ids=Object.keys(result.sources), gone=result.missing
  const display=id=>safeText(labels.get(id))
  const candidate=!sealed&&!keep&&(!editing||b.aliases||b.revision?.startsWith('api-'))&&spotlight(b)
  const subject=candidate&&display(candidate.id)
  // 같은 질문의 정확히 7일 전 기록에 원본 slug가 모두 있을 때만 '없던 이름'이라고 말한다.
  const slug=candidate&&data.find(x=>x.id===candidate.id)?.slug
  const lastWeek=slug&&boards[currentIndices(boards).find(i=>boards[i].slug===b.slug&&Date.parse(b.week)-Date.parse(boards[i].week)===7*864e5)]
  const fresh=lastWeek&&lastWeek.pages.flatMap(p=>p.items).every(x=>x.slug&&x.slug!==slug&&x.name!==candidate.name)
  const question=!editing&&candidate&&trios(b,aliases,chosen.length?chosen:openingTrio(b,candidate.id)??[],candidate.id)
  const lobby=question&&!practice&&!chosen.length
  const other=question&&!chosen.length&&flipTrio(b,question.ids)
  const swap=other?other.findIndex((id,i)=>id!==question.ids[i]):-1
  const shared=question&&question.ids.filter((_,i)=>i!==swap)
  const options=other?[question.ids[swap],other[swap]]:[]
  const choices=options.map((id,i)=>inkBtn('choose-'+i,display(id),'line'))
  if(number%3!==2)choices.reverse()
  const readName=display
  const example=other&&gradingExample(b,question.ids,other)
  const {clip,twin,rest}=example||{}
  const letter=id=>result.sources[id][0]
  const leaf=(id,names)=>`<div class="copyline${id===twin?' leaf':''}"><span>원고 ${letter(id)}</span>${names}
    ${inkBtn('fold-'+letter(id),letter(id)+' 빼기','line')}</div>`
  const source=(id,name)=>archiveLink(b,{...data.find(x=>x.id===id),name})
  const practiceShare=practice&&question?inkBtn('share',clip?'세 사람 연습 문제 복사':'이 연습 문제 복사','quiet practice-share'):''
  const flip=clip?`<section class="appeal" data-prompt="${safeText(example.prompt)}">
    <h2>연습 <span>세 사람을 모두 남기려면?</span></h2>
    <p>원고에서 이름을 일부만 골랐어요. ${clip}에는 <b>‘${safeText(example.entry)}’</b>, ${letter(twin)}에는 <b>‘${safeText(example.answer)}’</b>라고 적혀 있어요. <br>연습은 같은 사람으로 보고 <b>1명</b>, 본게임은 적힌 이름대로 <b>2개</b>로 세요.</p>
    <p>세 사람이 모두 남도록 <b>뺄 원고 한 장</b>을 누르세요.</p>
    <div class="fold">
    ${leaf(rest[0],`<b>${readName(rest[0])}</b>`)}
    ${leaf(rest[1],`<b>${readName(rest[1])}</b><b class="same">${safeText(example.answer)}<span class="cut">${safeText(example.entry.slice(example.answer.length))}</span></b>`)}
    ${leaf(twin,`<b>${safeText(example.answer)}</b>`)}
    </div>
    <div class="feedback" role="status"></div>
    <div class="outcome" role="status"><b>정답! ${letter(twin)}를 빼면 두 장에 모두 실려요.</b>
    <p>${letter(rest[0])}에 남은 사람　${readName(rest[0])}<br>${clip}에 남은 사람　${readName(rest[1])} · ${safeText(example.answer)}</p>
    <p>두 기록 확인　${source(twin,example.answer)} · ${source(example.id,example.entry)}</p></div>
  </section>`:''
  // 지난주 대비는 답을 고른 뒤에만 보여 준다.
  const answered=candidate&&editing&&chosen.length>0
  const solved=answered&&trios(b,aliases,chosen,candidate.id)
  const prior=solved&&lastWeek&&trios(lastWeek)
  const lead=question?`<div class="scoop"><strong class="trio-names">${shared.map(readName).join(' · ')}${other?' ＋':''}</strong>
    <div>${other?choices.join(''):inkBtn('three-yes','된다','line')}${other?'':inkBtn('three-no','안 된다','line')}</div></div>`:''
  const change=answered&&weeklyLead(b,lastWeek,candidate)||(prior&&solved.blocked?`두 장에 못 싣는 조합　지난주 ${prior.blocked}가지 → 이번 주 ${solved.blocked}가지`:'')
  const provenance=b.method==='공개 기록'?'보관판':'API '+safeText(b.method)+(b.serviceCount===8?' · 8곳 중 6곳':'')
  const promise=keep&&pledge(b,pair,keep,aliases)
  const missed=promise&&!promise.kept
  const bestKept=promise?.kept&&result.kept.length===promise.best
  const verdict=promise?(missed?'약속 실패':bestKept?'약속 달성':'약속 지킴'):(win?'최적 조합':'비교 결과')
  const firstLost=missed?(aliases.get(keep)??keep):gone[0]
  const stages=sealed&&promise?balanceStages(b,pair,keep):[]
  const swapStep=()=>`<div class="swapline">${inkBtn('pair-'+promise.example,`${pair} → ${promise.example}<span class="sr"> 바꿔 보기</span>`,missed?'accent':'line')}
    <p>＋ 얻음　${promise.gain.map(display).join(', ')||'없음'}<br><span class="loss">－ 잃음　${promise.loss.map(display).join(', ')||'없음'}</span></p></div>`
  const firstStep=missed?`약속한 이름 ‘${display(firstLost)}’ 누락 · 먼저 ${promise.example}로 바꿔 보세요.`:gone.length?`놓친 이름 ‘${display(firstLost)}’ · 어느 원고에서 빠졌는지 확인하세요.`:'모두 남겼어요. 한 장을 바꿔 어떤 이름이 빠지는지 확인하세요.'
  const mission=promise?`<div class="mission"><div class="proof-name"><b>${archiveLink(b,data.find(x=>x.id===keep))}</b><span class="${missed?'loss':''}">${missed?'빠짐':sealed?'지킴':'지키는 중'}</span></div>
    ${sealed?`${bestKept?'':swapStep()}
    <p class="guess">${prediction!==''?'내 예상 '+safeText(prediction)+'개 · ':''}두 장 원본에서 ${stages[1][1]-stages[1][2]}개 차이</p>
    ${inkBtn('balance',`<span>이 이름을 지킬 때 최고 기록과의 차이 ↗</span><span class="cost">${stages.map(([label,top,got])=>`<span>${label} <b>${top-got}개</b></span>`).join('')}</span>`,'ruling')}`:
    `<p>밑줄 친 이름을 직접 지켜 보세요. 해당 원고도 뺄 수 있습니다.</p>`}</div>`:''
  const playing=`<div class="row"><span id="turn">${state.duo?currentPlayer(state)+'번 차례':`<span class="wide-turn">남은 원고</span><span class="narrow-turn">${promise?'약속 도전':'목표 '+tally.best+'개 · '+state.removed.length+'/4장 뺌'}</span>`}</span><b>${left}장 <small>/ 목표 2장</small><span class="mobile-kept"> · 이름 ${result.kept.length}개</span></b></div>
    <div class="ticks">${[...'ABCDEF'].map(x=>`<i class="${picked.includes(x)?'in':''}">${x}</i>`).join('')}</div>
    <div class="controls">${inkBtn('undo',inkIcon('undo')+'취소','undo',left===6)}${inkBtn('seal',left===2?inkIcon('seal')+'이 두 장으로 확정':(left-2)+'장 더 빼세요','primary',left!==2)}</div>`
  let summary='',advice=''
  const mainName=sealed&&(keep||spotlight(b)?.id)
  const story=promise||(sealed&&mainName?pledge(b,pair,mainName,aliases):null)
  const check=sealed&&trios(b,aliases,chosen,mainName)
  const checkText=!check?'':check.blocked?`세 이름 조합 ${check.total}가지 중 ${check.blocked}가지는 두 장에 못 담아요.`:`세 이름 조합 ${check.total}가지 모두 두 장에 담을 수 있어요.`
  const keepPreview=trial&&!promise&&b.aliases&&!mode&&story?.kept&&!explain(b,picked).kept.includes(mainName)
  const mainItem=story&&data.find(x=>x.id===mainName)
  const finding=story?`<div class="missing-proof">${archiveLink(b,mainItem)}${story.cost?` · 이 이름까지 꼭 실으려면? 이때는 최대 ${story.best}개입니다.`:` · ${story.example}에서는 이 이름을 지키면서 최고점을 얻습니다.`}</div>`:''

  if(sealed){
    const swaps=Object.keys(tally.scores).filter(x=>[...x].filter(a=>pair.includes(a)).length===1).sort((a,b)=>tally.scores[b]-tally.scores[a])
    const changes=k=>{
      const changed=explain(b,k,aliases)
      return {plus:changed.kept.filter(x=>gone.includes(x)),minus:changed.missing.filter(x=>!gone.includes(x))}
    }
    if(!win&&!promise&&!keepPreview){
      const one=swaps[0],either=tally.scores[one]>result.kept.length
      const swap=either?one:tally.pairs[0],gain=tally.scores[swap]-result.kept.length
      const remove=[...pair].find(x=>!swap.includes(x)), add=[...swap].find(x=>!pair.includes(x))
      const {plus,minus}=changes(swap)
      const action=either?remove+' 대신 '+add+' 넣어 보기':'두 장 모두 바꿔 보기 · '+swap
      advice=`<div class="swap-impact"><b>${trial?'미리 본 조합에서 다시 교체　':''}${pair} → ${swap}</b><dl><dt>추가</dt><dd>${plus.map(display).join(', ')}</dd><dt>빠짐</dt><dd>${minus.map(display).join(', ')||'없음'}</dd></dl></div>
        ${inkBtn('pair-'+swap,action+' · '+gain+'개 더','accent write-note better-swap')}`
    }
    const differences=k=>{
      const {plus,minus}=changes(k)
      return inkBtn('pair-'+k,`<b>${k} · ${tally.scores[k]}개</b><span>${plus.length?'<em class="gain">＋ 얻음 '+plus.map(display).join(', ')+'</em>':''} ${minus.length?'<em class="loss">－ 잃음 '+minus.map(display).join(', ')+'</em>':''}${plus.length+minus.length?'':'변화 없음'}</span>`,'swap')
    }
    const experiment=`<div class="experiment"><h3>${b.aliases?'표기 묶기 실험과 한 줄 근거':'한 줄 근거 적기'}</h3>${b.aliases?`<p>${title} · 직함이 붙은 이름과 짧은 이름을 같은 사람으로 볼지 골라 보세요.</p>
    ${Object.entries(b.aliases).map(([x,y])=>`<div class="name-pair">${[y,x].map(id=>archiveLink(b,data.find(a=>a.id===id))).join(' + ')}</div>`).join('')}
    <details class="criteria"><summary>${pair} 두 장으로 네 가지 기준 비교</summary>
    <div class="group-options">
    <div class="group-key"><span>집계 기준</span><span>${pair}</span><span>최고 조합</span><span>세 이름을<br>못 담는 경우</span></div>
    ${[0,1,2,3].map(n=>{
      const option=grouping(b,n), t=solve(b,option.aliases), proof=trios(b,option.aliases)
      return `<button type="button" data-act="group-${n}" aria-pressed="${mode===n}" aria-label="${option.title}, ${pair} ${t.scores[pair]}/${t.total}, 최고 조합 ${t.pairs.join(', ')} ${t.best}/${t.total}${proof?`, 세 이름을 못 담는 경우 ${proof.total}가지 중 ${proof.blocked}가지`:''}"><b>${option.title}</b><span>${t.scores[pair]}/${t.total}</span><span>${t.pairs.join(', ')}<br>${t.best}/${t.total}</span><span>${proof?proof.total+'가지 중 '+proof.blocked+'가지':'해당 없음'}</span></button>`
    }).join('')}</div></details>`:''}
    <label for="reason-note"><span class="paper-state">${trial?'미리보기 '+pair+' · ':''}확정 ${picked} · ${title}</span>한 줄 근거 · ${b.aliases?'어떤 표기를 왜 묶거나 구분했나요?':'왜 이 두 기록을 남겼나요?'}</label>
    <textarea id="reason-note" rows="2" maxlength="300" required autocomplete="off" placeholder="원본을 읽고 판단 근거를 적으세요."></textarea>
    <p>개인정보는 적지 마세요. 글은 서버에 보내지 않아요. 다시 풀거나 판을 바꾸면 저장하지 않은 글은 사라져요.</p>
    <p class="record-target">저장·인쇄　${trial?'미리보기 '+pair+' 결과 · ':''}확정 ${picked} · ${title}</p>
    ${inkBtn('save-note','내 기록 저장','primary')}${inkBtn('print-card','판단 카드 인쇄','line')}</div>`
    summary=`<section class="analysis">
    ${proofSheet(b,check,aliases,title,pair,picked)}
    <details class="more-swaps"><summary>사라진 이름 확인하기 · 한 장만 바꾼다면?</summary>
    <p class="result-brief"><b>${pair} · ${result.kept.length}/${tally.total}개</b>　${gone.length?'사라진 이름과 등장 원고':'모든 이름을 남겼습니다.'}</p>
    ${gone.map(id=>`<span class="reason">${missed&&id===firstLost?'<b>약속한 이름 · </b>':''}${archiveLink(b,data.find(x=>x.id===id))} → ${result.sources[id].join('·')}</span>`).join('')}
    <p>다른 조합을 눌러도 처음 선택은 유지됩니다.</p>${!win&&tally.scores[swaps[0]]<=result.kept.length?'<p>한 장으로 늘릴 수 없어요. 두 장 모두 바꿔 보세요.</p>':''}
    ${swaps.map(differences).join('')}
    <h3>15가지 조합</h3><div class="pairs">${Object.entries(tally.scores).sort().map(([k,n])=>inkBtn('pair-'+k,k+' · '+n,k===pair?'primary':'line')).join('')}</div></details>${experiment}</section>`
  }
  const feed=status?`<p class="feed" role="status">${safeText(status)}</p>`:''
  const updated=!/실패|못|오류/.test(status)&&/추가했습니다|재검증/.test(status)
  const insight=sealed&&win&&!promise&&!mode&&!b.aliases&&!trial?discovery(boards,index,pair):null
  const contrast=!b.aliases&&(lobby||insight)&&frequencyContrast(b,tally.pairs)
  const originalTally=mode&&sealed?solve(b):null
  const rematch=sealed&&!promise?lengthChallenge(boards,index,picked):-1
  const extraTools=sealed&&b.aliases&&!mode&&!keepPreview&&(!win||promise)
  const nameRule=namePairs(b)
  const recent=!sealed&&state.removed?moveResult(b,state.removed.at(-1),picked,result):''
  const overlap=(sealed||lobby)&&needsOverlap(b)
  const follow=overlap&&sealed&&currentIndices(boards).find(i=>boards[i].slug===b.slug&&boards[i].week>b.week&&boards[i].aliases)
  const lostNow=recent&&b.pages.find(p=>p.letter===state.removed.at(-1)).items.filter(x=>gone.includes(x.id))
  const lossLine=recent&&gone.length?inkBtn('losses',`<span>${state.removed.at(-1)} 제외 · ${lostNow.length?lostNow.length+'개 더 빠짐':'이름 수 그대로'}</span>
    <b>빠진 이름 ${gone.length}개　${gone.map(display).join(' · ')}</b><em>명단 보기 〉</em>`,'move-result loss-list'):''
  const launch=lobby?`<section class="game-launch" aria-label="시작 메뉴">
    <div class="cover-story">
      <p class="lesson"><b>신문 편집 퍼즐</b><span>중·고교 국어·사회 수업 5분</span></p>
      <h1><em>두 장</em>에 서로 다른 <br>이름을 가장 많이 남기세요</h1>
      <div class="scene" aria-hidden="true"></div>
      <div class="rules">여러분은 <b>신문 편집자</b>예요. 같은 질문에 AI 여섯 곳이 원고를 한 장씩 보냈어요. <b>뺄 원고 네 장을 누르세요.</b></div>
    </div>
    <div class="play-menu">
      <p><b>이번 판</b>　${safeText(b.title??b.question)}</p>
      <strong>목표　${tally.total}개 중 ${tally.best}개 남기기</strong>
      <p>${b.aliases?`똑같이 적힌 이름은 한 번만 세요.<br>${nameRule[0]}는 따로 세요.<br><b class="hook">두 이름을 하나로 세면 정답도 바뀔까요?</b>`:'두 장에 똑같이 적힌 이름은 한 번만 세요.'}</p>
      ${overlap?'<b class="hook">내가 뺀 이름, 다음 주에 다시 나올까요?</b>':contrast?`<p class="riddle">‘${safeText(contrast.often)}’는 ${contrast.count}장, ‘${safeText(contrast.rare)}’는 한 장에 나와요. 최고점을 받으면 누구의 이름이 남을까요?</p>`:''}
      ${boards.some(x=>x.revision?.startsWith('api-'))?inkBtn('newsroom','주간 편집국 <span>창간호 만들기 →</span>','primary desk-start'):''}
      ${inkBtn('skip-quiz','<b>한 판 바로 하기</b><span>게임 시작 →</span>')}
      ${inkBtn('rules','<b>게임 설명</b><span>규칙과 점수 계산</span>')}
      ${inkBtn('tutorial','<b>튜토리얼</b><span>따라 하며 조작 익히기</span>')}
      ${inkBtn('practice','<b>연습 모드</b><span>힌트로 풀고 다시 도전</span>')}
    </div>
  </section>`:''
  const practiceTools=practice&&question?`<div class="practice-tools">
    ${inkBtn('practice-hint',hint?'힌트 닫기':'힌트 보기','line')}
    ${inkBtn('retry-practice',inkIcon('reset')+'다시 풀기','quiet')}
    ${inkBtn('home','시작 메뉴','quiet')}
  </div>${hint?`<p class="practice-tip" role="status">${clip?'직함을 가려 보세요. 두 번 나온 이름만 있는 원고를 빼도 그 이름이 한 번 남아요.':'아래 원고에서 밑줄 친 이름을 찾아보세요. 한 장에만 나오는 이름이 있다면 그 장부터 남겨 보세요.'}</p>`:''}`:''
  return `<header><div class="bar">
  <div class="brand">마지막 두 장<i aria-hidden="true">記</i></div>
  ${inkBtn('library',`<b>수업 보관소</b><time datetime="${safeText(b.week)}">${latest?'최신 ':''}${safeText(b.week)}</time><span>${safeText(b.title??b.question??b.categoryName)}</span>${inkIcon('down')}`,'select')}
  <nav aria-label="도구">
  ${inkBtn('duo',inkIcon('users')+(state.duo?'둘이 하는 중':'둘이 하기'),state.duo?'on':'',sealed)}
  ${inkBtn('class',inkIcon('book')+'활동지')}
  ${inkBtn('sound',inkIcon(audio?'sound':'mute')+`<span class="sr">${audio?'소리 끄기':'소리 켜기'}</span>`)}
  ${inkBtn('help',inkIcon('help')+'<span class="sr">도움말</span>')}</nav></div></header>
  <main class="${sealed?'closed':lobby?'open reading front':question?'open reading'+(clip?' turnover':''):'open'}">
  ${updated?'':feed}
  ${lobby?launch:`<div class="banner"><div class="intro">
  <p class="lesson"><b>${sealed?'교정 결과':practice&&question?'연습 모드':'중·고교 국어·사회 수업 5분'}</b> <span>${safeText(b.week)} 측정${question&&lastWeek?' · 주간 문제':''}</span></p>
  ${practiceTools||`<div class="mode-line">${sealed?'':inkBtn('home','← 시작 메뉴','quiet')}<ol class="lesson-steps" aria-label="수업 순서">${['연습','본게임 · 네 장 빼기','근거 쓰기'].map((text,i)=>`<li${i===(sealed?2:question?0:1)?' aria-current="step"':''}><span>${text}</span></li>`).join('')}</ol></div>`}
  <h1>${sealed?(trial?`교체 미리보기 · ${pair}`:missed?'약속한 이름이 빠졌습니다':bestKept?'약속을 지킨 최고 조합입니다':promise?'약속을 지켰어요. 더 남길 수 있어요':win?'최선의 두 장을 찾았습니다':'다른 조합이 있습니다'):keep?display(keep)+' 지키기':clip?'원고 <em>한 장</em>을 빼 보세요':question?'세 이름, <em>두 장</em>에 실릴까?':candidate?'<em>두 장</em>에 누구를 남길까?':'AI 답변 두 장 퍼즐'}</h1>
  <p${clip?' hidden':''}>${sealed?(trial?`${pair} · ${result.kept.length}/${tally.total}개 보존. 확정한 ${picked}는 그대로입니다. ${missed?firstStep:b.aliases?'표기를 묶어 보고 판단 근거를 한 줄로 적으세요.':'이 조합을 고른 근거를 한 줄로 적으세요.'}`:firstStep):(other?'아래 여섯 원고를 보고 두 이름과 함께 실을 한 명을 고르세요.':question?'아래 여섯 원고에서 두 장만 골라 세 이름을 모두 담을 수 있는지 맞혀 보세요.':'AI 원고 네 장을 빼고 이름을 가장 많이 남기세요.')}</p>
  ${flip}
  ${clip?`<div class="handoff"><span>본게임은 적힌 이름대로 <b>2개</b>로 세요. 같은 사람으로 보고 <b>1명</b>으로 셀 때와 결과를 비교해 보세요.</span>
    ${inkBtn('skip-quiz','본게임 시작 · 네 장 빼기 →','line')}</div>
    <details class="bonus"><summary>연습 한 문제 더 풀기</summary>
    <label class="tie"><input type="checkbox" id="tie-names" checked> 직함이 달라도 한 사람으로 세기</label>
    <p>이 기준으로 두 장에 함께 실을 한 명을 누르세요.</p>${lead}</details>
    `:lead}${practiceShare}
  ${!clip&&other?`<p class="twist">둘 중 하나만 함께 실립니다.</p>`:''}
  ${candidate&&!question?`<div class="invitation"><span${change?' class="week-change"':''}>${change||(result.sources[candidate.id].length===1?(fresh&&answered?subject+' · 지난주에는 없었고 이번 주에는 한 장에만 나와요.':subject+' · 여섯 장 중 한 장에만 나와요.'):subject+' · 이 이름을 남기면 무엇이 빠질까요?')}</span></div>`:''}
  </div><div class="scene" aria-hidden="true"></div></div>`}
  <div class="origin"><span>${archiveLink(b)}</span><span>출처: GenRank.com · ${safeText(b.week)}${b.method==='공개 기록'?' · 보관판':''}</span></div>
  ${lobby?'<details class="peek"><summary>원고 여섯 장 미리 보기</summary>':''}
  <div class="desk"><section class="papers"><div class="row"><h2>${question?`AI 답변 ${b.pages.length}개`:sealed?'여섯 원고':left===2?'남은 두 장을 확정하세요':'뺄 원고를 고르세요'}</h2>${!sealed&&!candidate?inkBtn('pick',keep?'약속 바꾸기':'지킬 이름 선택','line'):''}${lobby||sealed?'':question?inkBtn('clues',hint?'힌트 감추기':'힌트 보기','quiet'):inkBtn('reset',inkIcon('reset')+'처음부터','quiet')}</div>
  ${lobby?'':question?`<div class="read-guide">${clip?'연습에 쓴 이름을 원고에서 확인해 보세요.':inkBtn('skip-quiz','연습 건너뛰고 본게임 시작 →','line')}</div>`:!sealed?`<div class="edit-guide"><b>${duty?'1면 편집':'본게임'}</b>　네 장을 빼고, 남은 두 장에 서로 다른 이름을 가장 많이 담으세요. <span>잘못 뺐다면 ‘취소’를 누르세요.</span>${candidate&&result.sources[candidate.id].length===1?`<strong class="one-page">관찰　${subject} · 한 장에만 나와요.</strong>`:''}</div>`:''}
  <div class="cards">${b.pages.map(p=>puzzleCard(p,trial?{...state,removed:[...'ABCDEF'].filter(x=>!trial.includes(x)).join('')}:state,focus,aliases,labels,aliases.get(keep)??keep,question?(hint?[...shared,...options]:[]):null)).join('')}</div>
  <div class="source"><b>출처: GenRank.com</b>　${safeText(b.week)} 측정<br>${archiveLink(b)}
  <details class="mini"><summary>기록 갱신 안내</summary>${provenance}${updated&&status.includes('검산 시각')?' · <time>검산 '+safeText(status.split('검산 시각 ')[1])+'</time>':''}${updated?feed:''}</details>
  ${candidate?inkBtn('challenge',subject+' 지키기 →','line'):''}
  ${inkBtn('sources','항목별 근거 ↗','quiet')}${web?`<p><a href="/q/${b.slug}/">같은 질문의 기록</a>　<a href="/c/${b.category}/">분야별 기록</a>${sealed?`　<a href="/review/${b.week}/${b.slug}/${b.revision}/">원본 해설</a>`:''}</p>`:''}</div></section>
  <aside>${!sealed&&!question?`<div class="edit-dock">
    ${lossLine||`<p class="move-result">${recent?safeText(recent):b.aliases?nameRule[0]+'는 따로 세요.':'같은 이름은 두 장에 있어도 한 번만 세요.'}</p>`}
    ${playing}</div>`:''}<div class="row"><h2>${sealed?pair+' · '+verdict:'뺀 원고 '+state.removed.length+' / 4장'}</h2><span class="goal">${promise&&!sealed?'약속 도전':(sealed?'전체 최고 ':'두 장 목표 ')+tally.best+'개'}</span></div>
  ${sealed?`
  ${trial?`<p class="trial">확정 ${picked} ${tally.scores[picked]}개 → 미리보기 ${pair} ${result.kept.length}개</p>`:''}
  <div class="tally"><div id="score"><b>${result.kept.length}</b>/${tally.total}</div>
    <div><p class="score-meaning">${promise?(missed?'약속한 이름이 빠졌어요.':`약속을 지켰어요. 이 조건에서 최고 ${promise.best}개`):win?'목표 달성!':`목표까지 ${tally.best-result.kept.length}개 부족해요.`}</p>
    <p class="score-math">${[...pair].map(l=>l+' '+result.kept.filter(id=>result.sources[id].includes(l)).length+'개').join(' + ')}<br>− 겹친 이름 ${result.kept.filter(id=>[...pair].every(l=>result.sources[id].includes(l))).length}개</p></div>
  </div>
  <div class="count-rule"><b>${mode?'같은 사람으로 묶어 센 결과':'원고에 적힌 이름 그대로'}</b>
    ${b.aliases?`<p>${mode?nameRule.filter((_,i)=>aliases.has(Object.keys(b.aliases)[i])).join('<br>')+(`<strong class="recount">${pair}만 비교　묶기 전 ${originalTally.scores[pair]}/${originalTally.total} → 묶은 뒤 ${result.kept.length}/${tally.total}</strong>`):nameRule[0]+'는 따로 세요.'}</p>`:''}</div>`:`<div class="count"><span><span class="wide-turn">현재 ${left}장에 </span>남은 이름</span> <b>${result.kept.length}개</b></div>`}
  ${duty&&sealed?inkBtn('compose',pair+'로 제목 쓰고 발행하기 →','primary compose'):''}
  ${mission}${advice}
  ${insight?`<div class="insight"><b>이 판의 발견</b><p>${contrast?`‘${safeText(contrast.often)}’는 ${contrast.count}장에 나와도 ${pair}에는 없어요. ${contrast.letter}에만 나온 ‘${safeText(contrast.rare)}’는 남았어요.`:safeText(insight.text)}</p>
    ${inkBtn(insight.week?'weeks':'pair-'+insight.swap,insight.week?'주별 원고 비교하기':insight.swap+' 두 장으로 확인하기','accent')}</div>`:''}
  ${sealed&&trial?inkBtn('original',picked+' 복귀','quiet alternative write-note'):''}
  ${extraTools?`<details class="result-tools"><summary>같은 사람으로 묶어 보기</summary>`:''}
  ${sealed?`<div class="result-steps">${b.aliases?`<p>${mode?'재도전하면 원고에 적힌 이름을 다시 따로 세요.':`직함이 붙어도 같은 사람으로 본다면?<br>${nameRule.join('<br>')}`}</p>${inkBtn('merge',keepPreview?display(mainName)+' 지키고 같은 사람으로 다시 세기':merge?'적힌 대로 다시 세기':'같은 사람으로 보고 다시 세기',keepPreview?'accent':trial?'quiet alternative':win&&!promise?'accent':'line')}`:''}</div>`:''}
  ${extraTools?'</details>':''}
  ${sealed&&win&&!promise&&!trial&&!insight&&story?.cost?inkBtn('pair-'+story.example,display(mainName)+' 지키기 · '+story.example+'로 비교','quiet alternative'):''}
  ${sealed?`<div class="note-actions">
    <p>${checkText}</p>
    ${inkBtn('notes','세 이름 검증 ↓',trial&&!keepPreview?'primary':'line')}
    ${inkBtn('write','근거 한 줄 쓰기 ↓','line')}</div>`:''}
  ${sealed?`<div class="replay">${inkBtn('reset',inkIcon('reset')+'같은 판 재도전','line')}${inkBtn('home','시작 메뉴','quiet')}</div>`:''}
  ${!duty&&rematch>=0?`<div class="rematch"><b>이름이 가장 많은 두 장이 늘 이길까요?</b>
    <p>처음 고른 ${picked}는 적힌 대로 세면 최고점이에요. 같은 질문의 다른 주에도 해 보세요.</p>
    ${inkBtn('board-'+rematch,safeText(boards[rematch].week)+' 판 도전 →','line')}
    ${archiveLink({...boards[rematch],question:'GenRank 원본'})}</div>`:''}
  ${!duty&&Number.isInteger(follow)?`<div class="rematch continuation"><b>‘김구’와 ‘김구 독립운동가’는 한 명일까요?</b>
    <p>다음 판에서는 이름을 세는 기준도 정해 보세요.</p>
    ${inkBtn('board-'+follow,safeText(boards[follow].week)+' 판 도전 →','line')}
    ${archiveLink({...boards[follow],question:'GenRank 원본'})}</div>`:''}
  ${sealed?dataReference(b):''}
  ${sealed?`<details class="roster"><summary>전체 이름 ${ids.length}개 · 빠진 이름 ${gone.length}개</summary>`:''}
  <div class="ledger">${ids.map((x,i)=>inkBtn('name-'+i,display(x),`${gone.includes(x)?'lost ':''}${x===focus||x===(aliases.get(keep)??keep)?'chosen':''}`)).join('')}</div>
  <p class="hint">${focus&&result.sources[focus]?`${display(focus)} · 기록 ${result.sources[focus].join(', ')}에 등장<br>측정 주 ${safeText(b.week)} · 원본 ${[...new Map(data.filter(x=>(aliases.get(x.id)??x.id)===focus).map(x=>[x.slug??x.id,x])).values()].map(x=>archiveLink(b,x)).join(' · ')}`:gone.length?`사라진 이름 ${gone.length}개 · 눌러서 기록 찾기`:'이름을 누르면 해당 기록이 보입니다.'}</p>
  ${sealed?'</details>':''}
  ${sealed?`<div class="verdict">${promise?!story.kept?finding:'':win&&!insight&&story?.cost?finding:''}<b>${promise?'약속을 지킨 최고 조합　'+promise.pairs.join(', '):'최적 조합　'+tally.pairs.join(', ')}</b><p>${tally.best===tally.total?'두 장으로 모두 남길 수 있습니다.':'모두 남기려면 최소 '+tally.minPages+'장이 필요합니다.'}</p>
  ${!insight?.week&&boards.some(x=>x.slug===b.slug&&x.week!==b.week)?inkBtn('weeks','다른 주와 비교하기','line'):''}
  ${inkBtn('compare','다른 교체 방법 보기 ↓','line')}</div>
  ${!last&&boards[next]?.aliases?`<div class="mission"><p>일주일 뒤에는 정약용이 등장합니다. 한 사람을 꼭 지키면 몇 개를 놓칠까요?</p>${inkBtn('challenge','다음 도전 · 정약용 지키기 →',missed?'line':'accent')}</div>`:''}
  <div class="controls">${inkBtn('share',inkIcon('share')+'공유','undo')}${inkBtn('next',last?'첫 판으로':!last&&boards[next]?.aliases?'다음 판 자유롭게':'다음 판 →',missed||(!last&&boards[next]?.aliases)?'line':'primary')}</div>`:''}</aside>
  ${summary}${sealed?weekNotes(boards,index,picked,trial,web):''}</div>${lobby?'</details>':''}
  <footer><span>마지막 두 장　·　제 ${String(number).padStart(2,'0')}호</span>${inkBtn('share',inkIcon('share')+'이 판 공유','quiet')}</footer></main>`
}
