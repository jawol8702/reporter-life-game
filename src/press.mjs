const editionKey='last-two-pages:editions:1'
let issues=[],temporary=false,onDuty=false
function readIssues(){
  if(!temporary)try{
    const raw=JSON.parse(localStorage.getItem(editionKey)||'[]')
    if(!Array.isArray(raw))throw Error()
    issues=raw
  }catch{temporary=true}
  return newsCycle(BOARDS,issues)
}
function deskDialog(title,html){
  showPanel(title,`<div class="news-desk">${html}</div>`)
  pop.scrollTop=0
}
const issueBoard=x=>BOARDS.find(b=>b.week===x.week&&b.slug===x.slug&&b.revision===x.revision)
const storeNotice=()=>temporary?'저장을 사용할 수 없어 이 창을 닫거나 새로고침하면 이번 발행 기록이 사라져요.':'이 브라우저에만 저장돼요. 외부에 공개되지 않아요.'
function nextReport(issue,week){
  if(!issue||!week)return ''
  const board=issueBoard(issue)
  const next=BOARDS.findLast(b=>b.week===week&&b.slug===issue.slug&&b.revision.startsWith('api-'))
  const result=followIssue(board,issue,next)
  if(!result)return `<p class="followup">${safeText(week)}에는 비교할 수 있는 같은 질문이나 두 AI의 기록이 없어요.</p>`
  const groups=[['다시 실림',result.returned],['또 빠짐',result.missedAgain],['여섯 원고에 없음',result.absent]]
  const source=board.pages.filter(p=>issue.pair.includes(p.letter)).map(p=>safeText(p.service)).join(' · ')
  const count=result.returned.length+result.missedAgain.length
  const lead=groups.some(([,names])=>names.length)?count?`빠뜨린 이름 중 ${count}개가 다시 나왔어요`:'빠뜨린 이름이 이번엔 원고에 없어요':'지난 호에는 모든 이름을 실었어요'
  return `<section class="followup"><small>후속 취재　${safeText(week)} · ${archiveLink({...next,question:'GenRank 원본'})}</small>
    <h3>${lead}</h3>
    <p>지난 호와 같은 두 AI(${source})를 고르면 ${result.total}개 중 <b>${result.count}개</b>가 남아요. 최고는 ${result.best}개예요.</p>
    ${groups.map(([label,names])=>names.length?`<p><b>${label}</b>　${names.map(safeText).join(' · ')}</p>`:'').join('')}
    ${count?'<p>같은 질문에서 이 이름을 직접 살리면 <b>복귀 특종</b> 인장을 받아요.</p>':''}
    <small>직함을 합치기 전 원본 주소로 비교했어요.</small></section>`
}
const seals=['창간','최고 기록','복귀 특종','3호 발행']
function honors(past,i){
  const issue=past[i],last=past[i-1],board=issueBoard(issue)
  const recovered=last&&followIssue(issueBoard(last),last,board,issue.pair)?.returned||[]
  const best=solve(board,grouping(board,issue.mode).aliases).pairs.includes(issue.pair)
  const earned=seals.filter((_,k)=>[i===0,best,recovered.length>0,i===2][k])
  return {earned,recovered}
}
function collection(past){
  const got=new Set(past.flatMap((_,i)=>honors(past,i).earned))
  const goals=['첫 신문을 발행하면 창간 인장이 찍혀요.','가장 많은 이름을 남겨 최고 기록에 도전하세요.','복귀 특종은 지난 호에서 빠진 이름을 다음 호에 실으면 받습니다.','세 번째 신문을 발행해 보세요.']
  const goal=goals[seals.findIndex(s=>!got.has(s))]
  return `<div class="collection"><b>편집장 인장 ${got.size}/4</b>　${[...got].join(' · ')}<small>${goal||'네 인장을 모두 모았어요. 내 신문에서 다시 읽어 보세요.'}</small></div>`
}
function newsroom(){
  const {issues:past,weeks,week,pitches}=readIssues()
  const last=past.at(-1)
  const items=pitches.map(i=>{
    const board=BOARDS[i], {best,total}=solve(board)
    return inkBtn('pitch-'+i,`<span>${safeText(board.categoryName)}　·　${total}개 중 ${best}개 남기기</span><strong>${safeText(board.question)}</strong><i>→</i>`,'pitch')+archiveLink({...board,question:'GenRank 원본'})
  }).join('')
  deskDialog('주간 편집국',`<div class="press-date">${weeks.length}주치 원고 · ${past.length}호 발행<span>GenRank.com</span></div>
    ${collection(past)}
    ${last?`<p class="last-title">지난 호　${safeText(last.headline)}</p>${nextReport(last,week)}`:''}
    ${week?`<h3>${safeText(week)}　${past.length?'제 '+(past.length+1)+'호':'창간호'}</h3>
    <p>이번 주 1면에 실을 질문을 고르세요. 원고 두 장을 남기고 제목을 붙이면 다음 호에서 빠진 이름을 다시 추적해요.</p>${items}`:
    `<h3>다음 호를 기다리고 있어요</h3><p>새 측정이 반영된 판을 열면 이어서 편집할 수 있어요. 그동안 지난 지면을 다시 읽거나 한 판을 연습해 보세요.</p>`}
    <small>${storeNotice()}</small>
    ${past.length?`<h3>내가 만든 신문</h3>${past.map((x,i)=>inkBtn('edition-'+i,`<span>제 ${i+1}호 · ${safeText(x.week)}</span><b>${safeText(x.headline)}</b>`,'back-issue')).reverse().join('')}`:''}`)
}
function openIssue(index,fresh=false){
  const {issues:past,weeks}=readIssues(), issue=past[index]
  if(!issue)return newsroom()
  const board=issueBoard(issue), group=grouping(board,issue.mode)
  const result=explain(board,issue.pair,group.aliases)
  const names=ids=>ids.map(x=>safeText(group.labels.get(x))).join(' · ')
  const next=weeks.find(w=>w>issue.week)
  const {earned,recovered}=honors(past,index)
  deskDialog(fresh?'발행 완료':'지난 지면',`<article class="frontpage">
    <div class="press-date">제 ${index+1}호<span>${safeText(issue.week)} 측정</span></div>
    <div class="mast"><strong>마지막 두 장</strong><div class="scene" aria-hidden="true"></div></div>
    <h3>${safeText(issue.headline)}</h3>
    <div class="byline">${archiveLink(board)}</div>
    <p>${safeText(issue.note)}</p>
    ${earned.length?`<div class="stamps">${earned.map(s=>`<b>${s}</b>`).join('')}</div>`:''}
    ${recovered.length?`<p class="recovered">지난 호에서 놓쳤던 ${recovered.map(safeText).join(' · ')}<br>이번엔 직접 지면에 실었어요.</p>`:''}
    <div class="press-date">${issue.pair} · ${group.title}<span>지면에 실린 이름 ${result.kept.length}개</span></div>
    <div class="by-names">${names(result.kept)}</div>
    <p><b>빠진 이름</b>　${names(result.missing)||'없음'}</p>
    ${dataReference(board)}</article><small>${storeNotice()}</small>
    ${inkBtn('newsroom',fresh&&next?'다음 호 편집하기 →':'편집국으로 돌아가기','primary')}
    ${nextReport(issue,next)}`)
}
function comeback(board,pair){
  const last=readIssues().issues.at(-1)
  if(!last)return ''
  const result=followIssue(issueBoard(last),last,board,pair)
  if(!result)return ''
  const {returned,missedAgain}=result,total=returned.length+missedAgain.length
  if(!total)return ''
  const names=[...returned,...missedAgain].map(safeText).join(' · ')
  return `<strong class="comeback">복귀 특종 · ${returned.length}/${total}명 남음</strong>${names} 중 한 명 이상을 실어 보세요.`
}
function composeIssue(board){
  if(!gameState.sealed||!onDuty)return
  const {issues:past,week}=readIssues()
  if(week!==board.week)return newsroom()
  const pair=comparison||remaining(gameState)
  const last=past.at(-1)
  const recovered=last&&followIssue(issueBoard(last),last,board,pair)?.returned
  const group=grouping(board,merged), result=explain(board,pair,group.aliases)
  deskDialog('1면 마감',`<div class="press-date">제 ${past.length+1}호 · ${safeText(week)}<span>${pair} · ${group.title}</span></div>
    <p>${comparison?'미리 본 '+pair+' 두 장으로 발행합니다. ':''}지면에 실릴 이름 ${result.kept.length}개 · 빠진 이름 ${result.missing.length}개</p>
    <p>${result.missing.length?'빠짐　'+result.missing.map(id=>safeText(group.labels.get(id))).join(' · '):'모든 이름을 지켰어요.'}</p>
    ${recovered?.length?`<p class="recovered">복귀 특종 예정　${recovered.map(safeText).join(' · ')}</p>`:''}
    <label for="headline">1면 제목</label>
    <input id="headline" maxlength="48" required placeholder="이번 호에서 가장 중요한 이야기는?">
    <label for="editor-note">편집장의 한마디</label>
    <textarea id="editor-note" required rows="3" maxlength="300" placeholder="이 두 장을 고른 이유를 한 줄로 적으세요."></textarea>
    <small>한 주에 한 호만 발행합니다. 개인정보는 적지 마세요. ${storeNotice()}</small>
    ${inkBtn('issue','이 기기에 발행','primary')}${dataReference(board)}`)
  pop.querySelector('#editor-note').value=reasonNote
  pop.querySelector('#headline').focus()
}
function finishIssue(board){
  if(!onDuty||!gameState.sealed)return
  const title=pop.querySelector('#headline'),editor=pop.querySelector('#editor-note')
  for(const el of [title,editor]){
    el.value=el.value.trim()
    if(!el.reportValidity())return
  }
  const {week,issues:past}=readIssues()
  if(week!==board.week){pop.close();return newsroom()}
  const note=editor.value
  const record={week,slug:board.slug,revision:board.revision,pair:comparison||remaining(gameState),mode:grouping(board,merged).mode,headline:title.value,note}
  issues=[...past,record]
  try{if(!temporary)localStorage.setItem(editionKey,JSON.stringify(issues))}catch{temporary=true}
  pop.close()
  reasonNote=note
  savedNote=noteKey()
  onDuty=false
  draw()
  openIssue(past.length,true)
}
