const app=document.querySelector('#app')
const pop=document.createElement('dialog'),speech=document.createElement('div'),sheet=document.createElement('article')
speech.className='sr'
speech.setAttribute('role','status')
pop.setAttribute('aria-labelledby','dialog-title')
sheet.id='worksheet'
document.body.append(pop,speech,sheet)
let boardIndex=START_INDEX, gameState=initial(), comparison='', merged=false, highlight='', soundOn=false, audioContext
let selectedTrio=[],editing=false,hint=false,practice=false
let reasonNote='',protectedId='',prediction='',savedNote=''
const noteValue=()=>reasonNote.trim().replace(/\s+/g,' ')
// 글자가 같아도 저장 파일의 쌍·표기 가정·예상·세 원본이 달라지면 다른 기록이다
const noteKey=()=>{
  const picked=remaining(gameState)
  return JSON.stringify([noteValue(),boardIndex,protectedId,picked,comparison,grouping(BOARDS[boardIndex],merged).title,prediction,
    selectedTrio])
}
const dirty=()=>!!noteValue()&&noteKey()!==savedNote
const warnLeave=e=>{
  if(!dirty())return
  e.preventDefault()
  e.returnValue=true
}
function syncLeaveGuard(){
  if(dirty())window.addEventListener('beforeunload',warnLeave)
  else window.removeEventListener('beforeunload',warnLeave)
}
const canLeave=()=>!dirty()||window.confirm('저장하지 않은 탐구 기록이 사라집니다.\n계속하려면 확인, 이 판에 남으려면 취소를 누르세요.')
const challengeItems=b=>[...new Map(b.pages.flatMap(p=>p.items.map(x=>[x.id,x]))).values()]
const keepIndex=b=>challengeItems(b).findIndex(x=>x.id===protectedId)
app.addEventListener('input',e=>{
  if(e.target.id==='reason-note'){
    reasonNote=e.target.value
    syncLeaveGuard()
    e.target.setCustomValidity('')
  }
})
app.addEventListener('change',e=>{
  const slot=e.target.dataset.slot
  if(slot==null||!gameState.sealed)return
  const b=BOARDS[boardIndex],id=challengeItems(b)[Number(e.target.value)]?.id
  if(!id||selectedTrio.includes(id))return
  selectedTrio[Number(slot)]=id
  draw()
  app.querySelector(`[data-slot="${slot}"]`).focus({preventScroll:true})
  speech.textContent=app.querySelector('.finding').textContent
})
const boardPath=b=>`${b.week}/${b.slug}/${b.revision}/`
const online=location.protocol.startsWith('http')
const rootPath=online?globalThis.SITE_BASE||'':''
function printSheet(b){
  const t=solve(b)
  const first=openingTrio(b), other=flipTrio(b,first)
  const {aliases}=grouping(b,false), {sources}=explain(b,'')
  const names=new Map(challengeItems(b).map(x=>[x.id,printedName(x)]))
  const name=id=>safeText(names.get(id))
  let question='',answer=''
  if(first){
    const swap=other?first.findIndex((id,i)=>id!==other[i]):-1
    const common=first.filter((_,i)=>i!==swap)
    const choices=other?[first[swap],other[swap]]:[]
    if(chapter(BOARDS,BOARDS.indexOf(b)).number%3!==2)choices.reverse()
    const pairs=trios(b,aliases,first).pairs
    const winning=pairs.length?first:other
    const valid=pairs.length?pairs:other?trios(b,aliases,other).pairs:[]
    const evidence=[...common,...choices].map(id=>name(id)+'('+sources[id].join('·')+')').join('　')
    question=`<p><b>이번 주 문제</b>　${common.map(name).join(' · ')}<br>${other?
      '두 장에 함께 남길 수 있는 세 번째 이름은?　'+choices.map(id=>'□ '+name(id)).join('　'):
      '세 이름을 두 장에 남길 수 있나요?　□ 된다　□ 안 된다'}<br>근거가 되는 원고 기호를 쓰세요.　________________________</p>`
    answer=`<p><b>이번 주 정답　${other?name(winning[swap]):winning?'된다':'안 된다'}</b>　${winning?'가능한 두 장 '+valid.join(', '):'서로 겹치는 원고가 없습니다.'}<br>${evidence}
      ${other?'<br>다른 이름을 고르면 세 이름이 서로 다른 원고에만 나와 세 장이 필요합니다.':''}</p>`
    if(other&&b.aliases){
      const both=doubleAnswer(b,first,other)
      if(both&&both.firstPair===both.secondPair){
        answer+=`<p>두 이름(‘${name(both.y)}’, ‘${name(both.x)}’)이 같은 사람이라면 둘 다 ${both.firstPair}로 가능합니다. 두 원본의 직함과 활동 시기를 대조하세요.</p>`
      }
    }
  }
  return `<h1>마지막 두 장　·　${safeText(b.title??b.categoryName)}</h1>
  <p>${archiveLink(b)}　|　출처: GenRank.com · ${safeText(b.week)} · ${safeText(b.method)}</p>
  <p>네 장을 지우고 두 장을 남기세요. 서로 다른 이름이 가장 많이 남는 조합을 찾으세요. 똑같이 적힌 이름은 한 번만 셉니다.</p>
  <table>${b.pages.map(p=>`<tr><th>${p.letter}</th><td>${p.items.map(x=>safeText(printedName(x))).join(' · ')}</td></tr>`).join('')}</table>
  <section class="student">${question}<h2>내가 남길 두 장　(　　　) + (　　　)</h2>
  <p>남은 이름을 한 번씩만 써 보세요.</p><div class="lines"></div><p>빠진 이름은 어느 장에 있었나요? 한 장을 바꾸면 어떻게 달라지나요?</p><div class="lines"></div></section>
  <section class="teacher">${answer}<h2>교사용 해설 · ${t.pairs.join(', ')}　${t.best}/${t.total}개</h2>
  <p>${b.pages.map(p=>p.letter+' '+safeText(p.service)).join(' · ')}</p>
  <p>${Object.entries(t.scores).sort().map(([k,v])=>k+' '+v).join('　')}</p>
  <p>모두 남기려면 최소 ${t.minPages}장이 필요합니다. 같은 원본 항목은 몇 번 나와도 한 번만 셉니다.</p>
  ${b.aliases?'<p>CE에 빠진 정약용은 D에 있습니다. 김구와 김대중의 이름을 직함에 관계없이 각각 한 번만 세면 CE가 11/12, CD가 12/12입니다. 같은 사람이라고 판단할 근거는 무엇일까요?</p>':''}
  <p>토론 · 더 자주 등장한 이름이 더 중요한 인물일까요? 어떤 질문을 추가하면 다른 이름을 만날 수 있을까요?</p></section>
  <p>https://www.genrank.com/ko-kr/q/${safeText(b.slug)} · AI가 언급한 항목이며 사실이나 공식 후보 명단을 뜻하지 않습니다.</p>`
}
function showPanel(title,body){
  pop.innerHTML=`<div class="row"><h2 id="dialog-title">${title}</h2>${inkBtn('close',inkIcon('close')+'닫기')}</div>${body}`
  pop.showModal()
}
function showDesk(){
  if(innerWidth>720&&app.querySelector('.edit-dock').getBoundingClientRect().bottom+scrollY<=innerHeight)scrollTo(0,0)
  else app.querySelector('.origin').scrollIntoView({block:'start'})
}
function draw(focusAction='',announce='',scope=''){
  const y=scrollY
  const wasOpen=app.querySelector('.analysis>details')?.open
  const rosterOpen=app.querySelector('.roster')?.open
  const criteriaOpen=app.querySelector('.criteria')?.open
  const weeksOpen=app.querySelector('.weeks')?.open
  const retry=!editing&&practice&&focusAction!=='retry-practice'&&app.querySelector('.appeal.tried + .handoff + .bonus')
  app.innerHTML=page(BOARDS,boardIndex,gameState,merged,comparison,highlight,soundOn,FEED_STATUS,online,protectedId,prediction,selectedTrio,editing,hint,practice,onDuty)
  if(onDuty&&!gameState.sealed){
    const mission=comeback(BOARDS[boardIndex],remaining(gameState))
    if(mission)app.querySelector('.edit-guide').innerHTML=`<b>1면 편집</b>　네 장을 빼고 이름을 최대한 많이 남기세요.${mission}`
  }
  const deskStart=app.querySelector('.desk-start span')
  if(deskStart){
    const {issues:past,week}=readIssues()
    if(past.length)deskStart.textContent=week?`제${past.length+1}호 이어하기 →`:'내 신문 보기 →'
  }
  if(rootPath)for(const a of app.querySelectorAll('a[href^="/"]'))a.setAttribute('href',rootPath+a.getAttribute('href'))
  const note=app.querySelector('#reason-note')
  if(note)note.value=reasonNote
  syncLeaveGuard()
  const details=app.querySelector('.analysis>details')
  if(details&&wasOpen)details.open=true
  const roster=app.querySelector('.roster')
  if(roster&&rosterOpen)roster.open=true
  const weeks=app.querySelector('.weeks')
  if(weeks&&weeksOpen)weeks.open=true
  const criteria=app.querySelector('.criteria')
  if(criteria&&criteriaOpen)criteria.open=true
  if(retry&&app.querySelector('.appeal')){
    app.querySelector('.appeal').classList.add('tried')
    app.querySelector('.bonus').open=retry.open
    app.querySelector('#tie-names').checked=retry.querySelector('input').checked
  }
  const el=app.querySelector(`${scope} [data-act="${CSS.escape(focusAction)}"]:not(:disabled)`)
  if(el)el.focus({preventScroll:true})
  speech.textContent=announce
  scrollTo(0,y)
}
function showDouble(b){
  const first=openingTrio(b,spotlight(b).id), second=flipTrio(b,first)
  const {x,y,firstPair,secondPair}=doubleAnswer(b,first,second)
  const items=new Map(challengeItems(b).map(item=>[item.id,{...item,name:item.slug.replaceAll('-',' ')}]))
  const sources=explain(b,'').sources
  const line=id=>`<div class="entry-source">${archiveLink(b,items.get(id))}<strong>${sources[id].join(' · ')}</strong></div>`
  const {labels}=grouping(b,false)
  const name=id=>safeText(labels.get(id))
  const combined=explain(b,'',new Map([[x,y]])).sources
  const row=(ids,pair)=>`<p class="read-pair">${ids.map(id=>`<span>${name(id)} <b>${[...pair].find(l=>combined[id===x?y:id].includes(l))}</b></span>`).join('')}</p>`
  const add=sources[y].filter(l=>!sources[x].includes(l))
  showPanel('직함이 달라도 같은 사람이라면?',`<section class="double-answer">
  <h3>둘 다 정답이 됩니다.</h3>
  <p>‘${name(x)}’가 ${sources[x].join('·')}뿐 아니라 ${add.join('·')}에도 실린 셈입니다.</p>
  ${line(x)}${line(y)}
  <p>두 답에서 각 이름이 실린 원고를 확인하세요.</p>${row(first,firstPair)}${row(second,secondPair)}
  <p>직함만 보고 두 이름이 같은 사람인지 알 수 있을까요? 위 이름을 눌러 두 기록을 읽어 보세요.</p>
  ${practice?inkBtn('retry-practice','연습 다시 풀기','line'):''}
  ${inkBtn('back-proof','따로 세어 보기','line')}${inkBtn('edit-now','본게임 시작 · 적힌 대로 세기 →','primary')}
  <p class="trio-source">${archiveLink({...b,question:'출처: GenRank.com'})} · ${safeText(b.week)}</p></section>`)
}
function revealThree(b,title,previous,firstPick=false){
  const aliases=new Map(), proof=trios(b,aliases,selectedTrio)
  const before=previous&&trios(b,aliases,previous)
  const next=flipTrio(b,selectedTrio), {labels}=grouping(b,false)
  const name=id=>safeText(labels.get(id))
  const count=proof.pairs.length
  const pairs=Object.keys(solve(b).scores).sort()
  const rows=[]
  for(let j=0;j<pairs.length;j+=5){
    const cells=pairs.slice(j,j+5).map(pair=>{
      const fits=proof.pairs.includes(pair)
      const lost=!fits&&before?.pairs.includes(pair)
      return `<td class="${fits?'possible':lost?'erased':''}"><span>${safeText(pair)}</span><span class="sr"> ${fits?'가능':'불가능'}</span></td>`
    }).join('')
    rows.push(`<tr>${cells}</tr>`)
  }
  const changed=previous?.findIndex((id,k)=>id!==selectedTrio[k])
  const shift=firstPick?`<div class="trio-shift"><strong>내 선택 ${name(selectedTrio[changed])} · ${count}쌍</strong><span>${name(previous[changed])} · ${before.pairs.length}쌍</span></div>`:before?`<div class="trio-shift" role="status"><span>${name(previous[changed])} → ${name(selectedTrio[changed])}</span><strong>가능 ${before.pairs.length}쌍 → ${count}쌍</strong></div>`:''
  const i=next?.findIndex((id,k)=>id!==selectedTrio[k])
  const twist=firstPick&&doubleAnswer(b,selectedTrio,previous)
  const switchName=next?`<div class="trio-switch"><span id="trio-replacement">${name(selectedTrio[i])} → ${name(next[i])}</span>${inkBtn('three-flip','한 명 바꾸기',twist?'quiet':'accent')}</div>`:''
  showPanel(title,`<div class="trio-result">
    ${proofSheet(b,proof,aliases,'원본 기준','')}
    ${shift}
    <details class="trio-detail"><summary>원고 조합 ${pairs.length}쌍 모두 보기 · 가능 ${count}쌍</summary>
    <table class="trio-pairs" aria-label="세 이름을 모두 실을 수 있는 원고 조합"><caption>원고 두 장 · ${pairs.length}쌍 <span><u>가능</u>　<s>불가능</s></span></caption><tbody>${rows.join('')}</tbody></table></details>
    ${app.querySelector('.week-change')?`<details class="trio-detail"><summary>지난주와 비교하기</summary>${app.querySelector('.week-change').outerHTML}</details>`:''}
    ${twist?`<div class="reversal">${inkBtn('double-answer','직함을 빼고 같은 사람으로 보면? →','accent')}</div>`:''}
    ${switchName}
    <div class="quiz-actions">${practice?inkBtn('retry-practice','연습 다시 풀기','line'):''}${inkBtn('edit-now','본게임 시작 →','quiet')}</div>
    <details class="quiz-more"><summary>이름 지키기와 문제 공유</summary>
      ${inkBtn('three-keep',safeText(spotlight(b).name)+' 지키기','line')}${inkBtn('three-share','문제 공유','quiet')}</details>
    <div class="trio-source">${archiveLink({...b,question:'출처: GenRank.com'})}</div>
  </div>`)
  const flip=pop.querySelector('[data-act="double-answer"]')||pop.querySelector('[data-act="three-flip"]')
  if(flip){
    flip.setAttribute('aria-describedby','trio-replacement')
    flip.focus({preventScroll:true})
  }
  pop.scrollTop=0
}
pop.addEventListener('change',e=>{
  const slot=e.target.dataset.slot
  if(slot==null)return
  const b=BOARDS[boardIndex],id=challengeItems(b)[Number(e.target.value)]?.id
  if(!id||selectedTrio.includes(id))return
  const previous=selectedTrio.slice()
  selectedTrio[Number(slot)]=id
  draw()
  revealThree(b,'한 이름만 바꾼 결과',previous)
  pop.querySelector(`[data-slot="${slot}"]`).focus({preventScroll:true})
})
function enterPractice(retry){
  practice=true
  selectedTrio=[]
  editing=hint=false
  draw(retry?'retry-practice':'practice-hint','연습 모드입니다. 몇 번이든 다시 풀 수 있습니다.')
  scrollTo(0,0)
}
pop.addEventListener('cancel',()=>{
  if(practice&&editing)enterPractice(true)
})
pop.addEventListener('close',()=>{
  if(!pop.open&&pop.querySelector('.proofsheet'))pop.replaceChildren()
})
// 판을 다시 열면 선택을 초기화하므로 이전 결과 화면의 스크롤도 복원하지 않는다.
history.scrollRestoration='manual'
let position=history.state?.puzzlePosition??0
let activeUrl=location.href
history.replaceState({...history.state,puzzlePosition:position},'')
function startBoard(i,update=true,keep='',three=[],assignment=false){
  if(update&&!canLeave())return false
  reasonNote=savedNote=''
  syncLeaveGuard()
  selectedTrio=three
  onDuty=assignment
  editing=assignment
  hint=practice=false
  prediction=''
  protectedId=keep
  boardIndex=i
  gameState=initial(gameState.duo)
  comparison=highlight=''
  merged=false
  const b=BOARDS[i]
  sheet.innerHTML=printSheet(b)
  document.body.dataset.print='student'
  if(update){
    const key=boardPath(b)
    const goal=keep?'?keep='+keepIndex(b):''
    history.pushState({puzzlePosition:position+1},'',(online?rootPath+'/play/'+key:'#'+key)+goal)
    position++
  }
  document.title=(b.title??b.question)+' · '+b.week+' | 마지막 두 장'
  activeUrl=location.href
  draw(update?'library':'',b.title??b.question)
  scrollTo(0,0)
  return true
}
function routeBoard(){
  if(pop.open)pop.close()
  const [path,params]=online?[location.pathname.slice(rootPath.length+6),location.search]:location.hash.slice(1).split('?')
  const i=path?BOARDS.findIndex(b=>boardPath(b)===path):START_INDEX
  const query=new URLSearchParams(params),n=query.get('keep'),values=query.getAll('three')
  const items=i<0?[]:challengeItems(BOARDS[i])
  const item=/^\d+$/.test(n)?items[Number(n)]:null
  const three=!item&&values.length===1&&/^\d{1,2},\d{1,2},\d{1,2}$/.test(values[0])?
    values[0].split(',').map(k=>items[Number(k)]?.id):[]
  startBoard(i<0?0:i,false,item?.id,three.every(Boolean)&&new Set(three).size===3?three:[])
  if(i>=0&&query.has('practice')&&!query.has('three')&&!query.has('keep')){
    const mode=app.querySelector('.game-launch')&&gradingExample(BOARDS[i])?'fold-person':'trio-written'
    if(query.getAll('practice').length===1&&query.get('practice')===mode&&app.querySelector('.game-launch'))enterPractice(false)
    else showPanel('연습 링크를 확인하세요','<p>이 판과 맞지 않는 연습 문제예요. 닫고 연습 모드를 선택하면 이 판의 문제를 풀 수 있어요.</p>')
  }
  if(i<0)showPanel('이 판을 찾지 못했습니다','<p>보관 중인 첫 판을 열었습니다. 상단 제목을 눌러 다른 판을 고를 수 있어요.</p>')
}
window.addEventListener('popstate',e=>{
  const next=e.state?.puzzlePosition
  if(next===position&&location.href===activeUrl)return
  if(!canLeave()){
    if(Number.isInteger(next)&&position!==next)history.go(position-next)
    else history.pushState({puzzlePosition:position},'',activeUrl)
    return
  }
  position=next??0
  routeBoard()
})
function chime(seal){
  if(!soundOn||!window.AudioContext)return
  audioContext??=new AudioContext()
  const osc=audioContext.createOscillator(),gain=audioContext.createGain(),t=audioContext.currentTime
  osc.frequency.value=seal?392:620
  osc.frequency.exponentialRampToValueAtTime(seal?196:240,t+.09)
  gain.gain.value=.09
  gain.gain.exponentialRampToValueAtTime(.0001,t+(seal?.7:.18))
  osc.connect(gain).connect(audioContext.destination)
  osc.start();osc.stop(t+.8)
}
function libraryPanel(){
  const indices=currentIndices(BOARDS), issues=indices.map(i=>BOARDS[i]), latest=latestWeek(issues)
  const previous=new Map(), last=new Map()
  for(const x of [...issues].sort((a,b)=>a.week.localeCompare(b.week))){
    previous.set(x,last.get(x.slug))
    last.set(x.slug,x)
  }
  const rows=[...indices].sort((a,b)=>BOARDS[b].week.localeCompare(BOARDS[a].week)).map(i=>{
    const x=BOARDS[i], n=indices.indexOf(i), person=spotlight(x), before=previous.get(x)
    const figure=person&&challengeItems(x).find(item=>item.id===person.id)
    const label=[x.title!==x.question&&x.title,x.revision.startsWith('api-')?'API '+x.method:'보관판'].filter(Boolean).map(safeText).join(' · ')
    return `<div class="archive-row">${inkBtn('board-'+i,`<span class="archive-date"><time>${safeText(x.week)}</time><small>제 ${String(n+1).padStart(2,'0')}호</small>
      ${x.week===latest?'<b>최신 주</b>':''}${i===boardIndex?'<strong>현재 판</strong>':''}</span>
      <span class="archive-copy"><small>${label}</small><strong>${safeText(x.question??x.title)}</strong>
      <span>${person?'주목할 인물 <b>'+safeText(person.name)+'</b> · ':''}이름 ${challengeItems(x).length}개</span>
      <small>${editionChange(x,before)}</small></span>`,'archive-entry')}
      <div class="archive-links">${archiveLink({...x,question:'GenRank 질문'})}
      ${figure?archiveLink(x,{...figure,name:figure.name+' 원본'}):''}
      ${before?inkBtn('prior-'+BOARDS.indexOf(before),safeText(before.week)+' 판 열기 →'):''}</div></div>`
  }).join('')
  return `<div class="archive"><p><b>최신 ${safeText(latest)} · ${issues.filter(x=>x.week===latest).length}판</b>판을 고르면 처음부터 시작합니다.</p>
    ${rows}<p>같은 질문의 직전 측정과 비교했습니다. 원본 주소가 같으면 한 이름으로 셉니다. GenRank 질문 원본은 최신 측정을 보여 주므로, 이전 측정은 이 게임의 보관판으로 연결합니다.</p></div>`
}
function menu(action,b){
  if(action==='help')showPanel('게임 설명',`<div class="how-to">
  <p><b>목표</b>　AI 여섯 곳의 원고 중 두 장에 서로 다른 이름을 가장 많이 실어 보세요. 이 판의 기본 목표는 <b>${solve(b).best}개</b>입니다.</p>
  <p><b>네 장 빼기</b>　뺄 원고를 누르거나 왼쪽으로 미세요. ‘취소’로 직전 원고를 되살릴 수 있어요. 둘이 할 때는 번갈아 한 장씩 뺍니다.</p>
  <p><b>두 장 확정</b>　두 장에 똑같이 적힌 이름은 한 번만 세요. 한 장에 이름이 2개, 다른 장에 3개 있고 1개가 겹치면 총 4개예요. 두 장이 남으면 ‘이 두 장으로 확정’을 누르세요.</p>
  <p><b>결과 비교</b>　최고점과 비교하고 한 장을 바꿔 누가 빠지는지 보세요. ${b.aliases?`${namePairs(b)[0]}는 다르게 적혀 있어 2개로 세요. 결과에서 같은 사람으로 보면 1명이 돼요.`:'재도전으로 같은 원고를 다시 골라 볼 수 있어요.'}</p>
  <p>등장 횟수는 인물의 가치나 사실 여부를 뜻하지 않습니다. 과학자 기록은 공식 후보 명단이 아닙니다.</p>${archiveLink(b)}</div>`)
  if(action==='library'){
    showPanel('수업 보관소',libraryPanel())
    pop.scrollTop=0
  }
  if(action==='sources')showPanel('이름의 근거',`<p>${archiveLink(b)}</p><p>GenRank.com · ${b.week} 측정 · ${safeText(b.method)}. 질문 페이지는 최신 측정 결과로 바뀔 수 있습니다. 이름을 누르면 어떤 기록에서 왔는지 볼 수 있어요.</p>
    ${b.pages.map(p=>`<p><b>${p.letter} ${gameState.sealed?safeText(p.service):''}</b>　${p.items.map(x=>archiveLink(b,x)).join('　')}</p>`).join('')}`)
  if(action==='class')showPanel('교실 활동지',`<p>현재 판을 A4 한 장에 맞춰 인쇄합니다. 인쇄 창에서 PDF로 저장할 수도 있어요.</p>${inkBtn('student','학생용 문제 인쇄','swap')}${inkBtn('teacher','교사용 해설 인쇄 · 정답 포함','swap')}`)
  if(action==='share'||action==='three-share'){
    const idx=keepIndex(b),items=challengeItems(b)
    const trio=action==='three-share'?selectedTrio.map(id=>items.findIndex(x=>x.id===id)):[]
    const exercise=practice&&!editing&&!trio.length
    const fold=exercise&&app.querySelector('.appeal')
    const link=exercise?'?practice='+(fold?'fold-person':'trio-written'):trio.length?'?three='+trio.join(','):idx<0?'':'?keep='+idx
    const intro=fold?'연습 모드 · 직함이 달라도 같은 사람으로 보세요. '+fold.dataset.prompt:
      exercise?'연습 모드 · 이름은 적힌 대로 세세요. 두 장에 함께 실릴 이름을 찾아보세요.':
      trio.length?trio.map(k=>printedName(items[k])).join(' · ')+' 세 이름, 두 장에 실릴까?':
      idx<0?'여섯 AI의 기록에서 두 장만 남겨 보세요.':printedName(items[idx])+' 지키기 · 최대 몇 개가 남을까요?'
    const value=online?location.origin+rootPath+'/play/'+boardPath(b)+link:`마지막 두 장 · ${b.title} · ${b.week} · ${b.revision} | ${intro}`
    showPanel('같은 판에 도전하기',`<p>${safeText(intro)}</p><p>${online?'기록 선택과 정답, 작성한 근거는 공유하지 않습니다.':'오프라인판입니다. 이 HTML 파일과 아래 도전 문구를 함께 전달하세요.'}</p><textarea readonly aria-label="공유 내용">${safeText(value)}</textarea>${inkBtn('copy','복사','primary')}`)
  }
}
document.addEventListener('click',async e=>{
  const button=e.target.closest('button[data-act]')
  if(!button||button.disabled)return
  const a=button.dataset.act==='three-keep'?'challenge':button.dataset.act,b=BOARDS[boardIndex]
  if(a==='issue')return finishIssue(b)
  if(a==='copy'){
    const area=pop.querySelector('textarea')
    area.select()
    try{await navigator.clipboard.writeText(area.value);button.textContent='복사했습니다'}catch{button.textContent='선택한 내용을 직접 복사하세요'}
    return
  }
  if(a==='tutorial'||a.startsWith('tutor-'))return tutorialAction(a,b)
  const guess=pop.querySelector('#prediction')?.value??''
  if(pop.open)pop.close()
  if(a==='close')return practice&&editing?enterPractice(true):undefined
  if(a==='newsroom')return newsroom()
  if(a==='compose')return composeIssue(b)
  if(a.startsWith('edition-'))return openIssue(Number(a.slice(8)))
  if(a.startsWith('pitch-')){
    const i=Number(a.slice(6))
    if(startBoard(i,true,'',[],true)){
      app.querySelector('.sheet:enabled').focus({preventScroll:true})
      showDesk()
    }
    return
  }
  if(a==='losses'){
    const {missing,sources}=explain(b,remaining(gameState))
    const names=new Map(challengeItems(b).map(x=>[x.id,x]))
    return showPanel('지금까지 빠진 이름 '+missing.length+'개',`<p>빠진 이름 옆에 원래 실렸던 원고를 표시했어요. 닫고 ‘취소’를 누르면 마지막 원고가 돌아와요.</p>
      ${missing.map(id=>`<div class="entry-source">${archiveLink(b,names.get(id))}<strong>${sources[id].join(' · ')}</strong></div>`).join('')}
      ${dataReference(b)}`)
  }
  if(a==='rules')return menu('help',b)
  if(a==='home'){
    if(!canLeave())return
    startBoard(boardIndex,!!protectedId||/[?&](?:three|practice)=/.test(activeUrl))
    app.querySelector('[data-act="skip-quiz"]')?.focus({preventScroll:true})
    return
  }
  if(a==='practice'||a==='retry-practice')return enterPractice(a==='retry-practice')
  if(a.startsWith('fold-')){
    const exercise=button.closest('.appeal'), page=button.closest('.copyline')
    const message=exercise.querySelector('.feedback')
    if(!page.classList.contains('leaf')){
      const missing=page.querySelector('b').textContent
      message.textContent=`${a.slice(5)}를 빼면 빠지는 이름은 ‘${missing}’입니다. 다른 한 장을 빼 보세요.`
      return
    }
    message.textContent=''
    exercise.classList.add('tried')
    app.querySelector('[data-act="skip-quiz"]').focus({preventScroll:true})
    app.querySelector('.handoff').scrollIntoView({block:'nearest'})
    return
  }
  if(a==='clues'||a==='practice-hint'){
    hint=!hint
    return draw(a,hint?'힌트를 열었습니다.':'힌트를 감췄습니다.')
  }
  if(a==='choose-0'||a==='choose-1'){
    const tied=app.querySelector('#tie-names')?.checked
    const first=openingTrio(b,spotlight(b)?.id), second=flipTrio(b,first)
    selectedTrio=a==='choose-0'?first:second
    const other=selectedTrio===first?second:first
    editing=true
    draw()
    if(tied)return showDouble(b)
    const right=trios(b,new Map(),selectedTrio).pairs.length>0
    return revealThree(b,right?'맞혔어요! 두 장이면 돼요':'세 장이 필요해요',other,true)
  }
  if(a==='edit-now'||a==='skip-quiz'){
    if(practice)selectedTrio=[]
    practice=hint=false
    editing=true
    draw()
    app.querySelector('.sheet:not(:disabled)')?.focus({preventScroll:true})
    return showDesk()
  }
  if(a==='double-answer')return showDouble(b)
  if(a==='back-proof')return revealThree(b,'두 표기를 따로 세면')
  if(a==='three-flip'){
    const next=flipTrio(b,selectedTrio)
    if(!next)return
    const previous=selectedTrio
    selectedTrio=next
    draw()
    return revealThree(b,'한 이름만 바꾼 결과',previous)
  }
  if(a==='three-yes'||a==='three-no'){
    const focus=spotlight(b)?.id
    const proof=trios(b,new Map(),selectedTrio.length?selectedTrio:openingTrio(b,focus)??[],focus)
    selectedTrio=proof.ids
    editing=true
    draw()
    const correct=(a==='three-yes')===(proof.pairs.length>0)
    return revealThree(b,(correct?'맞혔어요! ':'다시 보세요. ')+(proof.pairs.length?'두 장이면 돼요':'세 장이 필요해요'))
  }
  if(a==='pick'){
    const items=challengeItems(b)
    return showPanel('누구를 꼭 남길까요?',`<p>하나를 고른 뒤, 그 이름을 지키면 몇 개를 놓칠지 예상해 보세요. 새 도전을 시작하면 원고는 처음부터 다시 고릅니다.</p>
      <div class="ledger">${items.map((v,k)=>inkBtn('promise-'+boardIndex+'-'+k,safeText(printedName(v)))).join('')}</div>`)
  }
  if(a==='challenge'||a.startsWith('promise-')){
    const i=a==='challenge'?(gameState.sealed?chapter(BOARDS,boardIndex).next:boardIndex):Number(a.split('-')[1])
    if(i<0)return menu('library',b)
    const target=BOARDS[i],items=challengeItems(target)
    const id=a==='challenge'?spotlight(target).id:null
    const x=a==='challenge'?items.find(item=>item.id===id):items[Number(a.split('-')[2])]
    const one=singlePage(target,x.id)
    return showPanel('한 사람과의 약속',`<p>${archiveLink(target)}<br>GenRank.com · ${target.week} 측정</p>
    ${i===boardIndex&&selectedTrio.length===3?`<p class="keep-trio">앞서 고른 세 이름도 함께 검증합니다.<br><b>${selectedTrio.map(id=>safeText(printedName(items.find(item=>item.id===id)))).join(' · ')}</b></p>`:''}
    <h3>한 장만 남긴다면?</h3>
    <div class="bars"><p>가장 많이 남긴 기록 <b>${one.best}개</b></p><i style="width:100%"></i>
    <p>${safeText(printedName(x))} 포함 시 최대 <b>${one.protectedBest}개</b></p><i style="width:${one.protectedBest/one.best*100}%"></i></div>
    <p>한 장일 때 차이는 ${one.cost}개입니다. 두 장이면 이 차이가 사라질까요?</p>
    <label>두 장일 때 차이 예상 <select id="prediction"><option value="">예상 건너뛰기</option>${Array.from({length:one.best+1},(_,n)=>`<option value="${n}">${n}개</option>`).join('')}</select></label>
    ${inkBtn('accept-'+i+'-'+items.indexOf(x),safeText(printedName(x))+' 지키러 가기 →','primary')}
    <details><summary>다른 이름과 약속하기</summary><div class="ledger">${items.map((v,k)=>inkBtn('promise-'+i+'-'+k,safeText(printedName(v)))).join('')}</div></details>`)
  }
  if(a.startsWith('accept-')){
    const [,i,n]=a.split('-')
    const trio=Number(i)===boardIndex?selectedTrio.slice():[]
    if(startBoard(Number(i),true,challengeItems(BOARDS[Number(i)])[Number(n)].id,trio))prediction=guess
    return
  }
  if(a==='balance'&&protectedId){
    const stages=balanceStages(b,remaining(gameState),protectedId)
    return showPanel('약속을 지키면?',`<p>${archiveLink(b,challengeItems(b)[keepIndex(b)])} 지키기 · ${b.week}<br>${prediction!==''?'두 장 원본 · 내 예상 '+prediction+'개 / 실제 '+(stages[1][1]-stages[1][2])+'개 차이':'약속이 없을 때와 남는 이름의 수를 비교해 보세요.'}</p>
    <div class="bars">${stages.map(([label,top,got])=>`<p>${label}　<b>${top-got}개 차이</b><br>약속을 지킬 때 / 전체 최고　<strong>${got}/${top}</strong></p><i style="width:${got/top*100}%"></i>`).join('')}</div>
    <p>${b.aliases?'표기를 합치면 세는 대상 자체가 달라집니다. 같은 인물이라고 판단할 근거는 무엇일까요?':'선택한 이름이 빠진다면 어느 기록을 다시 읽어야 할까요?'}</p>
    ${inkBtn('notes','내 근거 남기기','accent')}${inkBtn('share','친구에게 도전장 보내기','line')}`)
  }
  if(a==='compare'){
    app.querySelector('.more-swaps').open=true
    app.querySelector('.analysis .swap').focus({preventScroll:true})
    app.querySelector('.analysis .swap').scrollIntoView({block:'center'})
    return
  }
  if(a==='write'){
    const note=app.querySelector('#reason-note')
    note.focus({preventScroll:true})
    note.scrollIntoView({block:'center'})
    return
  }
  if(a==='weeks'||a==='notes'){
    const area=app.querySelector(a==='weeks'?'.weeks':'.analysis')
    if(a==='weeks')area.open=true
    else if(area.querySelector('.criteria'))area.querySelector('.criteria').open=true
    const first=area.querySelector(a==='notes'?'select':'button')||area.querySelector('#reason-note')
    first.focus({preventScroll:true})
    area.scrollIntoView({block:'start'})
    return
  }
  if(['help','library','sources','class','share','three-share'].includes(a))return menu(a,b)
  if(['student','teacher'].includes(a)){
    document.body.dataset.print=a
    window.print()
    document.body.dataset.print='student'
    return
  }
  if(a==='next'||a.startsWith('board-')||a.startsWith('prior-'))return startBoard(a==='next'?chapter(BOARDS,boardIndex).next:Number(a.slice(6)))
  const aliases=()=>grouping(b,merged).aliases
  if((a==='save-note'||a==='print-card')&&gameState.sealed){
    const note=app.querySelector('#reason-note')
    const reason=noteValue()
    if(!reason){
      note.setCustomValidity('판단한 근거를 한 줄 적어 주세요.')
      note.reportValidity()
      return
    }
    const picked=remaining(gameState), pair=comparison||picked
    const g=grouping(b,merged), t=solve(b,g.aliases), r=explain(b,pair,g.aliases)
    const items=new Map(b.pages.flatMap(p=>p.items.map(x=>[x.id,x])))
    const proof=trios(b,g.aliases,selectedTrio)
    const lines=[
      '마지막 두 장 · 탐구 기록',b.question??b.title,
      `측정 ${b.week} · ${b.method} · 판본 ${b.revision}`,
      `확정 ${picked} · 선택 ${pair}${comparison?' (교체 미리보기)':''}`,
      `표기 기준 ${g.title}`,
      ...(protectedId?['약속한 이름 '+g.labels.get(protectedId)+' · https://www.genrank.com/ko-kr/e/'+items.get(protectedId).slug,
        (prediction!==''?'내 예상 '+prediction+'개 · ':'')+'두 장 원본에서 실제 '+pledge(b,pair,protectedId).cost+'개 차이']:[]),
      `보존 ${r.kept.length}/${t.total}개 · 최적 ${t.pairs.join(', ')} ${t.best}/${t.total}개`,
      `누락 ${r.missing.map(id=>`${g.labels.get(id)} (${r.sources[id].join('·')})`).join(', ')||'없음'}`,
      ...(proof?[`세 이름 · ${proof.ids.map(id=>printedName(items.get(id))).join(' / ')}`,
        `선택한 세 이름을 ${proof.distinct}개 항목으로 계산`,
        `15쌍 중 ${proof.pairs.length}쌍 가능 · ${proof.pairs.join(' ')||'세 장 필요'} · 불가능한 조합 ${proof.blocked}/${proof.total}`]:[]),
      `나의 근거 ${reason}`,'','같은 두 장의 기준별 결과',
      ...(b.aliases?[0,1,2,3]:[0]).map(n=>{
        const option=grouping(b,n), s=solve(b,option.aliases)
        return `${option.title} · ${pair} ${s.scores[pair]}/${s.total} · 최적 ${s.pairs.join(', ')} ${s.best}/${s.total}`
      }),'','출처 GenRank.com',
      `https://www.genrank.com/ko-kr/q/${b.slug}`,
      ...b.pages.map(p=>`${p.letter} · ${p.service}`),
      ...Object.entries(b.aliases??{}).flatMap(([x,y])=>[y,x].map(id=>{
        const item=items.get(id)
        return `${printedName(item)} · https://www.genrank.com/ko-kr/e/${item.slug}`
      }))
    ]
    if(a==='print-card'){
      const card=document.createElement('pre')
      card.id='judgment'
      card.textContent=lines.join('\n')
      document.body.append(card)
      document.body.dataset.print='card'
      try{window.print()}finally{document.body.dataset.print='student';card.remove()}
      return
    }
    const url=URL.createObjectURL(new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/plain;charset=utf-8'}))
    const link=document.createElement('a')
    link.href=url
    link.download=`마지막두장-${b.week}-${pair}.txt`
    document.body.append(link)
    link.click()
    savedNote=noteKey()
    syncLeaveGuard()
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),10000)
    speech.textContent='탐구 기록 파일 다운로드를 요청했습니다.'
    return
  }
  if(a==='reset'&&!canLeave())return
  const before=explain(b,comparison||remaining(gameState),aliases())
  if(a==='duo')gameState={...gameState,duo:!gameState.duo}
  else if(a==='sound')soundOn=!soundOn
  else if(a.startsWith('name-')){
    const id=Object.keys(before.sources)[Number(a.slice(5))]
    highlight=highlight===id?'':id
  }else{
    highlight=''
    if(a==='merge')merged=!merged
    else if(/^group-[0-3]$/.test(a)&&gameState.sealed&&b.aliases)merged=Number(a.slice(6))
    else if(a==='original')comparison=''
    else if(a.startsWith('pair-'))comparison=a.slice(5)===remaining(gameState)?'':a.slice(5)
    else {
      gameState=step(gameState,a)
      if(a==='reset'){selectedTrio=[];editing=true;hint=practice=false;merged=false;comparison='';reasonNote=savedNote='';prediction='';syncLeaveGuard()}
    }
  }
  const pair=comparison||remaining(gameState),after=explain(b,pair,aliases())
  const names=grouping(b,merged).labels
  let target=a
  if(/^[A-F]$/.test(a))target=pair.length===2?'seal':[...pair].find(x=>x>a)||pair[0]
  if(a==='seal'){
    selectedTrio=trios(b,new Map(),selectedTrio,protectedId||spotlight(b)?.id)?.ids??[]
    const promised=aliases().get(protectedId)??protectedId
    target=after.missing.includes(promised)?'pair-'+pledge(b,pair,protectedId,aliases()).example:
      'notes'
  }
  if(a==='undo')target=pair[0]
  if(a==='reset')target='A'
  const inPairs=!!button.closest('.pairs')
  // 목록 밖에서 고른 조합의 버튼은 접힌 목록 안에만 남으므로 복귀 버튼으로 포커스를 옮긴다
  if(a.startsWith('pair-')&&!button.closest('details'))target=comparison?'original':'notes'
  const msg=/^[A-F]$/.test(a)?moveResult(b,a,pair,after):a==='undo'?'직전 선택을 취소했습니다. '+after.kept.length+'개가 남았습니다.':
    `${after.kept.length}개 보존. 빠진 이름 ${after.missing.map(x=>names.get(x)).join(', ')||'없음'}.`
  draw(target,highlight?`${names.get(highlight)} 기록 ${after.sources[highlight].join(', ')}`:msg,inPairs?'.pairs':'')
  if(a==='seal'||a==='original'||a==='merge'||(a.startsWith('pair-')&&!inPairs))document.querySelector('aside').scrollIntoView({block:'start'})
  if(a==='reset')showDesk()
  if(e.detail===0&&(/^[A-F]$/.test(a)||a==='undo')){
    document.activeElement.scrollIntoView({block:'nearest'})
  }
  chime(a==='seal')
})
let touchOrigin
app.addEventListener('touchstart',e=>{
  touchOrigin={el:e.target.closest('.sheet'),x:e.touches[0].clientX,y:e.touches[0].clientY}
},{passive:true})
app.addEventListener('touchend',e=>{
  if(touchOrigin?.el&&touchOrigin.x-e.changedTouches[0].clientX>55&&Math.abs(touchOrigin.y-e.changedTouches[0].clientY)<32){
    if(e.cancelable)e.preventDefault()
    touchOrigin.el.click()
  }
  touchOrigin=null
},{passive:false})
routeBoard()
app.inert=false
document.getElementById('loading')?.remove()
