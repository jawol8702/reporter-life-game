// 한 인생은 시작할 때의 원고 버전을 유지한다. 저장한 선택만 재생해 장부를 재계산한다.
function mountLife(){
  document.querySelector('#opening-note')?.remove()
  const recent=careerRun(BOARDS)
  if(!recent.length)return
  const stage=document.createElement('div')
  stage.id='career'
  stage.hidden=true
  app.before(stage)
  const slot='press:reporter:1'
  const marks={honest:'스트레이트',lens:'탐사 기사',type:'자극적 제목'}
  const styles={honest:'사실만 씁니다. 무난해요.',lens:'빠진 이름 하나를 20만에 더 실어요.',type:'많이 팔리고, 신뢰와 정기구독을 잃어요.'}
  const people={press:'인쇄소',ads:'광고주',reporter:'취재팀',senior:'윤서',politics:'한 의원',junior:'지우'}
  const init={cash:60,trust:50,ties:{press:0,ads:0,reporter:0,senior:0,junior:0,politics:0}}
  const byId=b=>b.week+'/'+b.slug+'/'+b.revision
  const num=n=>(n>0?'+':'')+n
  const html=s=>safeText(String(s))
  const headline=s=>html(s).replace(/\S+·\S+/gu,'<span class="by-name">$&</span>')
  const joinNames=a=>a.map(html).join(', ')||'없음'
  const action=(key,label,cls='',disabled=false)=>`<button type="button" class="${cls}" data-job="${key}" ${disabled?'disabled':''}>${label}</button>`
  const ic=(k,label='')=>`<i class="ic ic-${k}" ${label?`role="img" aria-label="${label}"`:'aria-hidden="true"'}>${glyph(k)}</i>`
  // 돈 +15만, 신뢰 −6 같은 결과는 기호와 숫자로 적는다.
  const units={coin:'돈',heart:'신뢰',horn:'영향력'}
  const gain=(k,n)=>`<span class="gain ${n<0?'minus':'plus'}">${ic(k,units[k])}${n<0?'−':'+'}${Math.abs(n)}${k==='coin'?'만':''}</span>`
  const prizeTag=prize=>{const [,n]=prize.match(/\+(\d+)/);return gain(prize.includes('운영비')?'coin':'heart',+n)}
  const tile=(name,cls='')=>`<span class="tile ${cls}">${html(name)}</span>`
  // 실은 이름과 빠진 이름은 GenRank.com의 그 이름 기록으로 이어진다.
  const itemNamed=(b,name)=>b.pages.flatMap(p=>p.items).find(x=>printedName(x)===name)
  const linked=(b,name,cls='',extra='')=>{const x=itemNamed(b,name);return x?`<a class="tile ${cls}" href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(x.slug)}" rel="noopener noreferrer" target="_blank">${html(name)}${extra}</a>`:tile(name,cls)}
  const day=week=>`${+week.slice(5,7)}월 ${+week.slice(8)}일`
  const story=vanishStory(BOARDS)
  const latest=BOARDS.filter(b=>b.revision.startsWith('api-')).map(b=>b.week).sort().at(-1)
  const nextWeek=new Date(Date.parse(latest)+7*864e5).toISOString().slice(0,10)
  const expected=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})<=nextWeek
  const edge=expected?'이번 주 호외':day(latest)+' 측정 호외'
  let notice=expected?'':`마지막 측정은 ${latest}입니다. GenRank.com에 더 새로운 주가 있을 수 있어요.`
  // 발표나 수업 전날, 자료에 옮길 이름을 넣어 보는 칸
  let asked='',found=[]
  const allNames=[...new Set(BOARDS.filter(b=>b.revision.startsWith('api-')).flatMap(b=>b.pages.flatMap(p=>p.items.map(printedName))))].sort((a,b)=>a.localeCompare(b,'ko'))
  function comparisonSource(){
    const range=globalThis.LIFE?.comparison
    if(!range)return ''
    const {from,to,sources}=range
    return `<div class="comparison-source"><span>전체 집계 ${html(from)} ~ ${html(to)}</span>
      <details><summary>GenRank.com 질문 원문 ${sources.length}개</summary>
      ${sources.map(([slug,q])=>`<a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}" target="_blank" rel="noopener noreferrer">${html(q)} ↗</a>`).join('')}</details>
      ${online?`<a href="${rootPath}/life/#comparison">질문별 건수 보기</a>`:''}</div>`
  }
  function verdict(x,showSource=false){
    const n=x.weeks.length,last=x.weeks.at(-1).by
    if(n<2)return `여섯 곳 중 ${last}곳이 말했어요. 한 주만 잰 질문이라 변화는 아직 몰라요.`
    if(!last){
      const i=x.weeks.findLastIndex(w=>w.by),group=Math.min(4,x.weeks[i].by)
      const row=globalThis.LIFE?.next[group],label=['','한 곳만','두 곳이','세 곳이','네 곳 이상이'][group]
      return '마지막 주에는 어느 AI도 말하지 않았어요.'+(row?.[1]&&consecutive(x.weeks[i],x.weeks[i+1])?` 전체 기록에서 ${label} 말한 이름은 ${row[1].toLocaleString('ko-KR')}번 중 ${row[0].toLocaleString('ko-KR')}번 다음 주에 사라졌어요.${showSource?comparisonSource():''}`:'')
    }
    return x.weeks.some(w=>!w.by)?`빠진 주가 있어요. 마지막 주에는 여섯 곳 중 ${last}곳. 쓰기 전에 원문을 확인하세요.`:`${n}주 내내 나왔어요. 마지막 주에는 여섯 곳 중 ${last}곳.`
  }
  // 취재수첩: 담아 둔 이름은 새 측정 주가 들어오면 달라진 수를 보여 준다. 이 브라우저에만 남는다.
  let watched=[]
  try{watched=JSON.parse(localStorage.getItem('press:watch')||'[]').filter(x=>x&&typeof x.name==='string'&&typeof x.item==='string'&&typeof x.slug==='string'&&typeof x.week==='string'&&Number.isInteger(x.by)&&x.by>=0&&x.by<=6).slice(0,12)}catch{}
  const keepWatch=()=>{try{localStorage.setItem('press:watch',JSON.stringify(watched))}catch{temp=true}}
  // 센 수는 빌드가 더 받아 둔 지난 주까지 합쳐 넣어 준다
  const odds=globalThis.LIFE?{one:LIFE.next[1],many:LIFE.next[4]}:lastingOdds(BOARDS),share=([gone,all])=>all?Math.round(gone/all*100):0
  const lampRow=n=>`<i class="lamps" aria-hidden="true">${Array.from({length:6},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</i>`
  const questionLink=(slug,label)=>`<a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}" target="_blank" rel="noopener noreferrer">${html(label)} ↗</a>`
  const now=x=>traces(BOARDS,x.name).find(y=>y.item===x.item&&y.slug===x.slug)?.weeks.at(-1)
  function notebook(){
    if(!watched.length)return ''
    return `<section class="notebook"><h3>내 취재수첩</h3><ul>${watched.map((x,i)=>{const n=now(x),fresh=n&&n.week>x.week
      return `<li>${action('try-'+html(x.name),html(x.name),'plain')}<span>${fresh?`<b class="turn">${x.by}곳에서 ${n.by}곳으로${!x.by&&n.by?', 돌아왔다':x.by&&!n.by?', 사라졌다':''}</b>`:`${lampRow(x.by)} ${x.by}곳`}</span>${action('unwatch-'+i,'빼기','plain')}<small>${html(x.week)}${fresh?' → '+html(n.week):''} 측정 · ${questionLink(x.slug,'GenRank.com 원문')}</small></li>`}).join('')}</ul>
      <p>${watched.some(x=>now(x)?.week>x.week)?`${day(latest)}까지의 측정과 비교했어요.`:`${expected?'다음 측정은 '+day(nextWeek)+'. ':'새 측정을 기다리고 있어요. '}새 측정이 들어오면 몇 곳으로 바뀌었는지 여기에 떠요.`}</p></section>`
  }
  function sentence(x){
    const w=x.weeks
    return `AI 서비스 여섯 곳에 “${x.question}”라고 물었을 때 ‘${x.name}’ 이름이 나온 곳은 ${w.map(y=>`${day(y.week)} ${y.by}곳`).join(', ')}이다. (출처: GenRank.com, ${w[0].week}${w.length>1?'~'+w.at(-1).week:''} 측정)\nhttps://www.genrank.com/ko-kr/q/${encodeURIComponent(x.slug)}`
  }
  function askName(){
    const card=(x,i)=>{
      const last=x.weeks.at(-1).by,first=x.weeks.length===1,calm4=!first&&last>=4&&x.weeks.every(w=>w.by),swap=calm4||first?[]:steadyNames(BOARDS,x.slug).filter(y=>y.item!==x.item).slice(0,3),on=watched.some(y=>y.item===x.item&&y.slug===x.slug)
      return `<article><div class="special"><div class="front-name">한빛일보<span>이름 특보, ${day(x.weeks.at(-1).week)}</span></div>
        <h3>${html(headlineOf(x)).replace(/^‘([^’]+)’/, '<span class="person-name">‘$1’</span>')}</h3><p class="ask">“${html(x.question)}”</p>
        <ol>${x.weeks.map(w=>`<li><span>${day(w.week)}</span>${lampRow(w.by)}<b>${w.by}곳</b></li>`).join('')}</ol>
        <div class="verdict"><b class="stamp ${calm4?'ok':'no'}">${first?'첫 측정':calm4?'꾸준한 이름':last>1?'지켜볼 이름':'흔들리는 이름'}</b> ${verdict(x,true)}</div>
        <div class="citeline">원본 ${linked(x.board,x.name)}　출처: GenRank.com</div></div>
        <div class="next-acts">${action('play-'+i,ic('target')+'<b>이 이름이 걸린 마감 하기</b>','gold')}${action('line-'+i,ic('pen')+'<b>출처 달린 문장 복사</b>')}${action('sheet-'+i,ic('paper')+'<b>1면 저장</b>')}${on?`<b class="kept">취재수첩에 담았어요</b>`:action('watch-'+i,ic('lens')+'<b>취재수첩에 담기</b>')}</div>
        ${online?`<p class="own"><a href="${rootPath}/e/${encodeURIComponent(x.item)}/">이 기사의 주소</a></p>`:''}
        ${swap.length?`<div class="steadier"><p>같은 질문에서 꾸준한 이름</p><small>${html(x.weeks.at(-1).week)} 측정 · ${questionLink(x.slug,'GenRank.com 원문')}</small>${swap.map(y=>`<button type="button" data-job="try-${html(y.name)}">${html(y.name)} ${lampRow(y.by)} ${y.by}곳</button>`).join('')}</div>`:''}</article>`}
    const result=!asked?'':found.length?(new Set(found.filter(x=>x.slug===found[0].slug).map(x=>x.item)).size>1?'<p class="empty">비슷한 표기를 모두 보여 드려요. 같은 사람이 다른 표기로 따로 기록됐을 수 있어요.</p>':'')+found.slice(0,3).map(card).join('')+(found.length>3?`<p>${found.length-3}개 더 있어요. 이름을 더 적어 보세요.</p>`:'')
      :`<p class="empty"><b>“${html(asked)}”</b>　저장해 둔 질문 ${new Set(BOARDS.map(b=>b.slug)).size}개의 답에는 없는 이름이에요. 다른 표기로 넣거나 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">GenRank.com에서 찾아보세요</a>.</p>`
    return `<form class="ask-name"><label for="ask-name">이름을 주면 1면으로 찍어 드려요</label><p class="when">내일 발표에 쓸 이름이라면, 오늘 밤 먼저 취재하세요.</p>
      <div class="ask-row"><input id="ask-name" name="name" list="ask-names" maxlength="40" autocomplete="off" enterkeyhint="search" placeholder="예: 정주영" value="${html(asked)}"><button type="submit">인쇄</button></div>
      <datalist id="ask-names">${allNames.map(n=>`<option value="${html(n)}">`).join('')}</datalist>
      <p class="try">${['정주영','세종대왕','김대중'].filter(n=>allNames.includes(n)).map(n=>action('try-'+n,n,'plain')).join('')}</p>
      <div class="found" role="status">${result}</div>${asked&&found.length?'<p class="said" role="status"></p>':''}<div class="citeline">출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">GenRank.com</a>, ${day([...BOARDS].filter(b=>b.revision.startsWith('api-')).map(b=>b.week).sort()[0])}~${day(latest)} 측정. 서비스마다 한 주에 한 번</div></form>`
  }
  // 이름, 질문, 분야마다 따로 열리는 쪽
  function shelves(){
    if(!online)return ''
    const api=BOARDS.filter(b=>b.revision.startsWith('api-')),once=(f)=>[...new Map(api.map(f))]
    const last=new Map(api.toSorted((a,b)=>a.week<b.week?-1:1).flatMap(b=>b.pages.flatMap(p=>p.items.map(x=>[x.slug,printedName(x)]))))
    return `<section class="shelves" aria-label="이름과 질문별 기록"><h3>질문별 기록</h3><p>${once(b=>[b.slug,b.question]).map(([k,q])=>`<a href="${rootPath}/q/${k}/">${html(q)}</a>`).join('')}</p>
      <h3>분야별 기록</h3><p>${once(b=>[b.category,b.categoryName]).map(([k,q])=>`<a href="${rootPath}/c/${k}/">${html(q)}</a>`).join('')}</p>
      <details class="more"><summary>이름별 기록 ${last.size}개</summary><p class="names">${[...last].sort((a,b)=>a[1].localeCompare(b[1],'ko')).map(([k,n])=>`<a href="${rootPath}/e/${encodeURIComponent(k)}/">${html(n)}</a>`).join('')}</p></details></section>`
  }
  function lookUp(text,quiet){
    asked=text.trim().slice(0,40);found=traces(BOARDS,asked)
    if(online)history.replaceState(null,'',rootPath+'/'+(asked?'?name='+encodeURIComponent(asked):''))
    const show=()=>{busy=false;render('cover');stage.querySelector('#ask-name').focus({preventScroll:true});(stage.querySelector('.special')??stage.querySelector('.ask-name')).scrollIntoView({block:'start'})}
    if(quiet||!found.length||calm()){if(!quiet)foley('paper');return show()}
    busy=true;runPress(stage,{label:'이름 특보',front:`<div class="front-name">한빛일보<span>이름 특보</span></div><h2>${html(headlineOf(found[0]))}</h2><p>${found[0].weeks.map(w=>`${day(w.week)} ${w.by}곳`).join(', ')}</p>`,seconds:1,sound:foley,done:show})
  }
  // 첫 화면: 실제로 사라지고 돌아온 이름을 주마다 넘겨 본다.
  // ---- 첫 화면의 신문. 이번 주 이름은 찍혀 있고, 지난주에만 있던 이름은 문질러야 나온다
  const frontPaper=frontPage(BOARDS),missing=frontPaper?.names.filter(x=>x.was)??[],rubbed=new Set()
  let caught='',stopRub=null
  // 같은 달이면 두 번째 날짜에서 달을 뺀다: 12월 20일, 27일
  const toDay=frontPaper&&(frontPaper.from.slice(0,7)===frontPaper.to.slice(0,7)?day(frontPaper.to).split(' ')[1]:day(frontPaper.to))
  const tellGone=x=>`${day(frontPaper.from)} ${x.was.join(', ')} ${x.was.length}곳, ${toDay} 0곳`
  function rubPaper(){
    if(!frontPaper)return ''
    return `<section class="rub-paper" aria-label="${day(frontPaper.to)} 신문"><div class="front-name">한빛일보<span>${day(frontPaper.to)}, AI 여섯 곳의 답</span></div>
      <h2>${inWords(missing.length)} 이름이 사라졌다</h2>
      <p class="ask">“${html(frontPaper.question)}”</p>
      <p class="rub-hint"><i class="rub-dots" role="img">${'<i></i>'.repeat(missing.length)}</i><b></b></p>
      <ul class="rub-names">${frontPaper.names.map(x=>`<li>${x.was?'<button type="button" class="rub-gap"><canvas aria-hidden="true"></canvas></button>':`<a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(x.slug)}" target="_blank" rel="noopener noreferrer">${html(x.name)}</a>`}</li>`).join('')}</ul>
      <div class="citeline">출처: <a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(frontPaper.slug)}" target="_blank" rel="noopener noreferrer">GenRank.com</a>, <span class="by-name">${day(frontPaper.from)}과 ${toDay} 측정.</span>${expected?` <span class="by-name">다음 신문은 ${day(nextWeek)} 측정으로 나옵니다.</span>`:''}</div>
      <div class="rub-pencil" aria-hidden="true"><svg viewBox="0 0 84 90"><g transform="translate(6 84) rotate(-49)" stroke="#171715" stroke-width="2" stroke-linejoin="round"><path d="M0 0 17-7V7Z" fill="#d2cfbe"/><path d="M0 0 7-3V3Z" fill="#23282b"/><path d="M17-7H78V7H17Z" fill="#d24e56"/><path d="M17-2.4H78M17 2.4H78" stroke="#9a3139" stroke-width="1.6"/><path d="M78-7H86V7H78Z" fill="#c9c5af"/><path d="M86-7H93Q97 0 93 7H86Z" fill="#c43a46"/></g></svg></div></section>`
  }
  // 작은 화면에서 전화 안내가 키보드로 고른 이름을 가리지 않게 한다.
  function showPaperFocus(){
    const target=document.activeElement
    if(!target?.matches('.rub-paper :focus-visible'))return
    const call=stage.querySelector('.cover-call:has(.rub-call)')
    if(!call||getComputedStyle(call).position!=='sticky')return
    const covered=target.getBoundingClientRect().bottom+6-call.getBoundingClientRect().top
    if(covered>0)scrollBy(0,covered)
  }
  stage.addEventListener('focusin',showPaperFocus)
  // 찾은 이름에 맞춰 신문의 안내와 전화 칸만 고쳐 쓴다. 문지른 자국은 그대로 둔다.
  function markFront(ring){
    const n=rubbed.size,left=missing.length-n,open=records.length||heard,x=missing.find(y=>y.slug===caught),paper=stage.querySelector('.rub-paper')
    if(paper){
      const dots=paper.querySelector('.rub-dots')
      paper.querySelector('.rub-hint b').textContent=!n?'빈자리를 문질러 보세요':left?`${inWords(left)} 자리 남았다`:`${inWords(n)} 자리를 모두 찾았다`
      dots.setAttribute('aria-label',`빈자리 ${missing.length}곳 가운데 ${n}곳 찾음`);[...dots.children].forEach((d,i)=>d.classList.toggle('on',i<n))
      paper.querySelectorAll('.rub-gap').forEach((b,i)=>{
        const y=missing[i],on=rubbed.has(y.slug)
        b.classList.toggle('found',on);b.setAttribute('aria-label',on?`${y.name}. ${tellGone(y)}`:`빈자리 ${i+1}. 문질러서 ${day(frontPaper.from)} 이름 보기`)
        if(on)b.setAttribute('aria-pressed',y.slug===caught)
      })
    }
    const summary=!left&&odds.one[1]>0,life=heart>=0?'은퇴한 내 기사 보기':'내 인생 이어하기'
    const fact=summary?`<small>전체 기록에서 한 곳만 말한 이름은 ${odds.one[1].toLocaleString('ko-KR')}번 중 ${odds.one[0].toLocaleString('ko-KR')}번 사라졌다.</small>${comparisonSource()}`:''
    stage.querySelector('.cover-call').innerHTML=x?`<div class="rub-call${ring?' ring':''}">${summary?`<b class="rub-share">${share(odds.one)}%</b>`:art('phone')}<div>${summary?'':'<q>일주일 전엔 있던 이름이야.</q>'}<small>${html(tellGone(x))}</small>${fact}</div>${action('hunt-'+html(x.slug),html(x.name)+' 다시 싣기','gold')}<div class="rub-acts">${watched.some(w=>w.item===x.slug&&w.slug===frontPaper.slug)?'<b class="kept">취재수첩에 담았어요</b>':action('keep-gone','돌아오는지 지켜보기')}${action('cite-gone','발표 문장 복사')}${open?action('phone',life):''}</div><p class="said" role="status"></p></div>`
      :open?`${action('phone',life+'','gold')}${records.length?`<small>제${records.length}호까지 발행, 잔액 ${book().cash}만 원, 신뢰 ${book().trust}</small>`:''}`
      :frontPaper?`<div class="rub-idle">${art('phone')}</div>${action('phone','문지르지 않고 시작하기','plain')}`:action('phone','수화기 들기','gold')
  }
  function catchName(x){
    const fresh=!rubbed.has(x.slug)
    rubbed.add(x.slug);caught=x.slug
    if(fresh){navigator.vibrate?.(12);foley(rubbed.size===1?'phone':'drop')}
    markFront(fresh&&rubbed.size===1)
    showPaperFocus()
  }

  // ---- 호외: 원고 여섯 장 가운데 두 장, 한 판으로 끝난다
  let extra=null
  const boardKey=b=>b.week+'~'+b.slug
  const past=pastEditions(BOARDS)
  const leadBoard=frontPaper?.board
  const lead=leadPair(leadBoard,past.find(([b])=>b===leadBoard)?.[1])
  const weekly=createForecast(BOARDS)
  const questionSources=[...new Map(BOARDS.filter(b=>b.revision.startsWith('api-')).map(b=>[b.slug,b.question]))]
  function evidence(){
    const c=globalThis.LIFE?.coverage
    if(!c)return ''
    return `<aside class="press-fact">
      <small>${html(c.first)} ~ ${html(c.last)} · ${c.boards}판 · ${c.boards*15}가지 선택</small>
      <h3>같은 두 장을 고집하면?</h3>
      <p>이름 ${c.total}건 중 늘 같은 두 곳을 골랐을 때 가장 많이 담은 조합은 ${html(c.services)}로 <b>${c.fixed}건</b>입니다. 판마다 가장 많은 이름을 담았다면 <b>${c.best}건</b>입니다.</p>
      <p>${c.wins===0?'그런데 이 두 곳은 어느 한 판에서도 1위를 하지 못했습니다. ':''}한 이름도 여러 판에 나오면 판마다 셉니다.</p>
      ${online?`<a href="${rootPath}/life/#coverage">판별 계산과 ${c.boards*15}개 조합 검산 보기 ↗</a>`:''}
      <div class="query-sources">GenRank.com 원문 ${questionSources.map(([slug,q])=>questionLink(slug,q)).join('')}</div>
    </aside>`
  }
  function pastShelf(){
    if(!past.length)return ''
    return `<details class="past-editions"><summary>지난 호 다시 펴기 <small>${past.length}판</small></summary>
      <p>원고 두 장을 골라 보세요. 일주일 뒤 AI 답에서 어떤 이름이 빠질까요?</p>
      ${past.map(([b])=>action('past-'+html(boardKey(b)),`<time datetime="${b.week}">${day(b.week)}</time><span>${html(b.question)}</span>`)).join('')}</details>`
  }
  function openExtra(b,rival=null,hunt='',guided=false){
    const next=past.find(([before])=>before===b)?.[1]
    extra={b,next,rival,hunt,guided,tip:next&&!hunt&&!guided?extraTip(b):null,guess:'',pick:'',note:''}
    render('extra');scrollTo(0,0)
    stage.querySelector('.extra h2').focus({preventScroll:true})
  }
  const trail=(b,slug)=>presence(BOARDS,b.slug,slug)
  function extraReport({mine,gone,nextDay}){
    if(gone===null)return ''
    if(!gone)return `${nextDay} AI 답에서 사라진 이름은 없습니다.`
    return `${nextDay} AI 답에서 빠진 ${gone}명 중 내 호외에 남은 ${mine.names.length}명`+(mine.names.length?'\n'+mine.names.join(', '):'')
  }
  function printExtra(){
    const {b,next,pick,rival,tip,guess}=extra
    if(pick.length!==2||extra.edition)return
    const edition=compareEditions(b,next,pick,rival,extra.guided||!!extra.hunt)
    edition.nextDay=next?day(next.week):''
    edition.otherLabel=rival?'친구':'다른 선택'
    extra.edition=edition
    extra.report=extraReport(edition)
    if(guess){
      const services=extraMentions(next,tip)
      extra.prediction={...tip,guess,services,correct:(guess==='나온다')===!!services.length}
    }
    const done=()=>{
      busy=false;render('extra');scrollTo(0,0)
      stage.querySelector('.extra h2').focus({preventScroll:true})
    }
    if(calm()){foley('print',.6);return done()}
    const {kept,missing}=tally(b,pick)
    const front=`<div class="front-name">한빛일보<span>${day(b.week)} 호외</span></div><h2>${kept.length}명을 실은 호외</h2><p>${missing.length?'지면에 못 실은 이름 '+missing.length+'명':'모든 이름을 실었다'}</p><div class="ghosts">${missing.map(([,name])=>tile(name)).join('')}</div>`
    busy=true;runPress(stage,{label:'호외',front,seconds:.7,sound:foley,done})
  }
  function guessBox({tip,guess,next}){
    if(!tip)return ''
    const option=(id,text)=>`<button type="button" data-job="guess-${id}" aria-pressed="${guess===text}">${text}</button>`
    return `<div class="tip" role="group" aria-labelledby="guess-question">
      <div><small>${html(tip.service)} 한 곳만 언급한 이름</small><p id="guess-question"><b>${html(tip.name)}</b>, ${day(next.week)}에도 여섯 곳 중 한 곳이라도 언급할까?</p></div>
      <div>${option('yes','나온다')}${option('no','빠진다')}<small>예상은 선택 사항</small></div></div>`
  }
  function extraFindings(){
    const {b,edition:{mine,other,otherLabel,gone,nextDay},report,prediction:p}=extra
    const tallyLine=other?`나 ${mine.pair} ${mine.total}명　·　${otherLabel} ${other.pair} ${other.total}명`:''
    const versus=other&&gone?`${otherLabel} ${other.pair}에 남은 ${other.names.length}명`:''
    const guess=p?`${p.name} · 내 예상 ‘${p.guess}’`:''
    const actual=p?[`${day(b.week)} ${p.service}`,`→ ${nextDay} ${p.services.join(', ')||'0곳'}`]:[]
    const verdict=p?(p.correct?'맞혔다':'빗나갔다'):''
    return {tallyLine,versus,guess,actual,verdict,text:[tallyLine,report,versus,other?.names.join(', '),guess,actual.join(' '),verdict].filter(Boolean).join('\n')}
  }
  const dots=t=>t.length>1?`<i class="trail" role="img" aria-label="${t.map(x=>x?'있음':'없음').join(', ')}">${t.map(x=>x?'●':'○').join('')}</i>`:''
  function extraLink(){
    const q='extra='+encodeURIComponent(boardKey(extra.b))+'&p='+[...extra.pick].sort().join('')
    return online?location.origin+rootPath+'/?'+q:''
  }
  function extraScene(){
    const {b,pick,edition,rival,hunt}=extra,hunted=hunt&&printedName(b.pages.flatMap(p=>p.items).find(x=>x.slug===hunt)),first=pick&&b.pages.find(p=>p.letter===pick[0]),has=(p,x)=>p.items.some(y=>y.slug===x.slug)
    const now=pick.length===2?tally(b,pick):null,weeks=weeksOf(BOARDS,b.slug).map(x=>x.week)
    const people=(k,n)=>`<div class="folk" role="img" aria-label="${n}명 가운데 ${k}명 실림">${Array.from({length:n},(_,i)=>`<i class="${i<k?'in':''}">${glyph('person')}</i>`).join('')}<b>${k}<small>/${n}</small></b></div>`
    if(edition){
      const steady=now.kept.filter(([k])=>trail(b,k).every(Boolean)),shaky=now.kept.filter(([k])=>!trail(b,k).every(Boolean))
      const chip=([k,n])=>linked(b,n,'',dots(trail(b,k)))
      const {mine,other}=edition,{tallyLine,versus,guess,actual,verdict}=extraFindings()
      const [summary,names]=extra.report.split('\n')
      const remaining=list=>list.map(n=>linked(b,n,'kept-name')).join(', ')
      return `<section class="extra done"><div class="dateline">한빛일보 호외　${archiveLink({...b,question:'GenRank.com '+day(b.week)+' 측정'})}</div>
        <h2 tabindex="-1">${mine.total}명을 실은 호외</h2>${hunted?`<p class="duel"><b class="stamp ${now.kept.some(([k])=>k===hunt)?'ok':'no'}">${now.kept.some(([k])=>k===hunt)?'실었다':'놓쳤다'}</b> ${html(hunted)}</p>`:''}${people(mine.total,now.total)}
        ${rival?`<p class="duel"><b class="stamp ${mine.total>=other.total?'ok':'no'}">${mine.total>other.total?'내가 이겼다':mine.total===other.total?'비겼다':'친구가 이겼다'}</b> ${tallyLine}</p>`:other?`<p class="same-total">${tallyLine}</p>`:''}
        ${summary?`<div class="edition-report"><p class="byline">${html(summary).replace(/(\d+명)$/, '<b>$1</b>')}${names?`<strong>${remaining(mine.names)}</strong>`:''}</p>
          ${versus?`<p class="other-edition">${versus.replace(/(\d+명)$/, '<b>$1</b>')}${other.names.length?`<strong>${remaining(other.names)}</strong>`:''}</p>`:''}</div>`:''}
        ${guess?`<div class="prediction"><b class="stamp ${extra.prediction.correct?'ok':'no'}">${verdict}</b><p>${html(guess)}<br>${actual.map(line=>`<span>${html(line)}</span>`).join(' ')}</p></div>`:''}
        <div class="then">${action('phone',heart>=0?'은퇴한 내 기사 보기':records.length||heard?'내 인생 이어하기':'기자의 인생 시작하기','gold')}${action('extra-again','다시 고르기','plain')}</div>
        <div class="next-acts edition-tools">${action('extra-save',ic('paper')+'<b>그림으로 저장</b>')}${action('extra-dare',ic('crowd')+'<b>친구에게 도전</b>')}${action('extra-cite',ic('pen')+'<b>출처와 함께 복사</b>')}</div>
        <p class="said" role="status">${html(extra.note)}</p>
        ${weekly.view()}
        <div class="call-paper"><p class="issue-question">“${html(b.question)}”</p>
        ${weeks.length>1?`<p><b>${weeks.length}주 내내 나온 이름 ${steady.length}</b></p><div class="tiles">${steady.map(chip).join('')}</div>
        ${shaky.length?`<p><b>빠진 주가 있는 이름 ${shaky.length}</b>　발표에 쓰기 전에 눌러서 확인하세요</p><div class="tiles">${shaky.map(chip).join('')}</div>`:''}`:`<div class="tiles">${now.kept.map(chip).join('')}</div>`}
        <p><b>내가 뺀 이름 ${now.missing.length}</b></p><div class="tiles ghosts">${now.missing.map(chip).join('')}</div>${sourceFor(b)}</div>
${evidence()}</section>`}
    return `<section class="extra editor"><div class="choice-scroll"><div class="dateline">한빛일보, ${b.week===latest?edge:day(b.week)+' 호외'}</div>
      <h2 tabindex="-1">${rival?`친구는 ${tally(b,rival).kept.length}명을 실었다. 나는?`:hunted?`‘${html(hunted)}’, 두 장 안에 실을 수 있을까?`:'원고 두 장으로 몇 명을 살릴까?'}</h2><p class="ask">“${html(b.question)}”</p>
      ${extra.guided?`<p class="lead-guide">${lead.mine.total}명씩 실은 두 신문, 누가 다를까요?<br><b>${lead.mine.pair.split('').join(' + ')}</b>를 인쇄하면 <b>${lead.other.pair.split('').join(' + ')}</b>와 비교합니다.</p>`:''}
      ${guessBox(extra)}
      <div class="wire-stack">${b.pages.map(p=>{const on=pick.includes(p.letter),shade=first&&p!==first&&(on||pick.length===1),fresh=shade?p.items.filter(x=>!has(first,x)).length:0
        return `<button type="button" class="wire ${on?'placed':''}" data-job="x-${p.letter}" aria-pressed="${on}"><span class="wire-tag"><b>${p.letter}</b><span class="by">${html(p.service)}</span>${shade?`<strong class="fresh">+${fresh}명</strong>`:`<i>${ic('person','실은 사람')}${p.items.length}</i>`}</span><span class="tiles">${p.items.map(x=>tile(printedName(x),(shade&&has(first,x)?'dim ':'')+(x.slug===hunt?'want':now&&!on&&now.missing.some(([k])=>k===x.slug)?'omitted':''))).join('')}</span></button>`}).join('')}</div>
      ${sourceFor(b)}</div><div class="rack ready"><div class="forecast" role="status">${pick?`<span class="picked-pair">${pick.split('').join(' + ')}</span>`:''}${now?people(now.kept.length,now.total):`<b>${pick?'한 장 더!':'두 장을 골라요'}</b>`}</div>${action('extra-print',art('lever')+'<b>인쇄하기</b>','lever',!now)}</div></section>`
  }
  function extraPaper(){
    const t=tally(extra.b,extra.pick)
    return paperImage({date:'호외, '+extra.b.week+' 측정',headline:`${t.total}명 가운데 ${t.kept.length}명을 실은 호외`,question:extra.b.question,names:t.kept.map(x=>x[1]),missing:t.missing.map(x=>x[1]),body:extra.report,edition:extra.edition,prediction:extra.prediction,note:'여섯 장 중 두 장, 당신의 신문에는 몇 명이 남을까?',serif:getComputedStyle(stage).getPropertyValue('--title')||'serif'})
  }
  const people1={press:'오 반장',ads:'장 사장',senior:'윤서',politics:'한 의원',junior:'지우'}
  const whys={coin:'신문을 만드는 돈. 조회 100회에 1만 원을 벌고, 이름 하나에 2만 원을 써요.',heart:'독자의 믿음. 금빛 선(80)을 지키면 정기구독이 쌓이고, 빗금만큼은 호마다 식어요.',horn:'업계의 힘. 금빛 선(60)을 넘으면 탐사 지원금 12만 원을 받아요.'}
  // 돈, 신뢰, 영향력. 누르면 한 줄로 뜻을 알려 준다.
  function vitals(r,small=false){
    const reach=r.influence??35,fade=fading(r)
    const one=(k,value,bar='')=>`<button type="button" class="vital" data-job="why-${k}" aria-expanded="${why===k}">${ic(k,units[k])}<b>${value}</b>${bar}</button>`
    return `<div class="vitals ${small?'small':''}">${one('coin',r.cash+'만')}${one('heart',r.trust,`<i class="bar" style="--v:${r.trust}%;--f:${fade}%;--m:80%"></i>`)}${one('horn',reach,`<i class="bar" style="--v:${reach}%;--f:0%;--m:60%"></i>`)}</div>${why?`<p class="why" role="status">${whys[why]}</p>`:''}`
  }
  const art=k=>`<span class="prop">${deskArt(k)}</span>`
  const sourceFor=b=>`<div class="citeline">출처 ${archiveLink({...b,question:'GenRank.com API, '+b.week+' 측정'})}</div>`
  let run=recent,records=[],pageName='cover',resume='call',picked='',policy='honest',rescue='',temp=false
  // 이번 호에 펼쳐 본 조합. 처음 한 번과 교체 두 번까지다. 새로고침하거나 표지에 다녀와도 마감 시각이 되돌아가지 않게 저장한다.
  let seen=[]
  const sorted=s=>[...s].sort().join(''),reachable=letter=>seen.length<3||picked.length<2&&seen.some(s=>[...picked,letter].every(l=>s.includes(l)))
  let ad=false,contact='',dial='',memory=[],heart=-1,heard=false,busy=false,muted=false,band=null
  try{muted=localStorage.getItem('press:muted')==='1'}catch{}
  let choices=[],offer='base',evening='',follow=false
  let look=null,glance=null,ledgerOpen=false,helpOpen=false,why=''
  const decision=()=>({evening,follow,rules:12})
  const pay=()=>payReview(records,choices)
  const money=n=>n.toLocaleString('ko-KR')+'만 원'
  const book=()=>records.at(-1)||init
  const shift=()=>lifeBrief(run,records)
  const board=()=>run[records.length]
  const estimate=()=>lifeIssue(run,records,picked,policy,rescue,ad,contact,decision())
  function saveLife(){
    try{
      if(!temp)localStorage.setItem(slot,JSON.stringify({keys:run.slice(0,9).map(byId),editions:records.map(x=>[x.pair,x.policy,x.saved,x.ad,x.contact,x.decision??null]),heart,choices,evening,seen}))
    }catch{temp=true}
  }
  try{
    const data=JSON.parse(localStorage.getItem(slot))
    if(data){
      const series=data.keys.map(k=>BOARDS.find(b=>byId(b)===k&&b.revision.startsWith('api-')))
      if(series.length!==9||series.includes(undefined)||!Array.isArray(data.editions)||data.editions.length>18)throw Error()
      run=series.concat(series)
      for(const choice of data.editions){
        const r=lifeIssue(run,records,...choice)
        if(!r)throw Error()
        records.push(r)
      }
      if(records.length===18&&Number.isInteger(data.heart)&&records[data.heart])heart=data.heart
      const count=Math.floor(records.length/3)
      choices=data.choices??Array(count).fill('base')
      if(!Array.isArray(choices)||choices.length>count||choices.some((key,i)=>!payReview(records.slice(0,(i+1)*3),choices.slice(0,i)).review.offers.some(o=>o.available&&o.key===key)))throw Error()
      const pending=pay().review
      if(choices.length!==count-Number(!!pending)||pending&&(records.length%3||heart>=0))throw Error()
      if(data.evening!==undefined){
        if(!['','home','work','pending'].includes(data.evening)||data.evening&&(pending||!records.length||records.length%3||records.length===18))throw Error()
        evening=data.evening
      }
      const letters=board()?.pages.map(p=>p.letter)??[],pairs=Array.isArray(data.seen)?data.seen:[]
      if(pairs.length<=3&&new Set(pairs).size===pairs.length&&pairs.every(s=>typeof s==='string'&&s.length===2&&s[0]<s[1]&&[...s].every(l=>letters.includes(l))))seen=pairs
      if(records.length)resume=evening==='pending'?'night':heart>=0?'end':pending?'negotiation':records.length===18?'rewind':records.length%3?'street':'call'
    }
  }catch{run=recent;records=[];choices=[];evening='';heart=-1;temp=true}
  // 첫 조작 뒤에 시작하고, 장면이 바뀌면 다음 마디부터 그 장면의 곡으로 넘어간다.
  function strikeUp(ctx){
    if(band)return
    const out=ctx.createGain();out.gain.value=.9;out.connect(ctx.destination)
    let bar=0,next=ctx.currentTime+.6,mood=moodFor(pageName)
    const arrange=()=>{
      while(next<ctx.currentTime+1.5){
        if(moodFor(pageName)!==mood){mood=moodFor(pageName);bar=0}
        next=Math.max(next,ctx.currentTime+.05)
        next+=playBar(ctx,out,mood,bar++,next)
      }
    }
    arrange();band={ctx,out,timer:setInterval(arrange,400)}
  }
  function hush(){
    if(!band)return
    const {ctx,out,timer}=band
    clearInterval(timer);band=null
    out.gain.setTargetAtTime(0,ctx.currentTime,.12)
    setTimeout(()=>out.disconnect(),900)
  }
  document.addEventListener('visibilitychange',()=>{if(band)document.hidden?band.ctx.suspend():band.ctx.resume()})
  function foley(kind,seconds){
    if(stage.hidden||muted||!window.AudioContext)return
    audioContext??=new AudioContext()
    const ctx=audioContext
    if(ctx.state==='suspended')ctx.resume()
    // 연필 소리만 날 때는 음악을 시작하지 않는다
    if(kind!=='rub')strikeUp(ctx)
    playSound(ctx,ctx.destination,kind,seconds)
    if(kind==='print'){
      // 윤전기가 도는 동안 음악을 줄여 기계 소리를 앞세운다.
      const level=band.out.gain,now=ctx.currentTime
      level.setTargetAtTime(.25,now,.1);level.setTargetAtTime(.9,now+seconds+.9,.5)
    }
  }
  function cover(){
    const forecast=weekly.view()
    return `<div class="life-cover"><header><h1>기자의 <em>인생</em></h1><p class="lure">${frontPaper?'AI 답에서 사라진 이름을 찾는 신문 게임':'AI 여섯 곳의 실제 답으로 신문을 만드는 게임'}</p>
      <nav class="shortcuts" aria-label="취재 시작">${action('lookup','발표 준비')}${lead?action('lead','두 신문 비교'):''}${forecast?action('weekly',weekly.label()):''}</nav></header>
      ${rubPaper()}<div class="cover-call" aria-live="polite"></div></div>${notebook()}
      ${notice?`<p class="notice" role="status">${html(notice)}${!expected&&online?`<br>갱신에 실패하면 마지막 검산본을 보여 드려요. <a href="https://github.com/jawol8702/reporter-life-game/actions/workflows/weekly.yml" target="_blank" rel="noopener noreferrer">갱신 기록 보기</a> <img class="weekly-status" alt="주간 갱신 상태" referrerpolicy="no-referrer" src="https://github.com/jawol8702/reporter-life-game/actions/workflows/weekly.yml/badge.svg?branch=main">`:''}</p>`:''}
      ${frontPaper?`<details class="more counted"><summary>어떻게 셌나요?</summary><p>AI 서비스 여섯 곳에 주마다 한 번씩 같은 질문을 한 측정값입니다. ${day(frontPaper.from)}에는 한 곳에라도 나왔지만 ${toDay}에는 여섯 곳 어디에도 나오지 않은 이름을 비워 두었습니다. GenRank.com 원본 주소가 같으면 같은 이름으로 셌고, 표기만 달라진 이름은 비워 두지 않았습니다. 왜 사라졌는지는 이 자료로 알 수 없습니다.</p></details>`:''}
      ${forecast}${askName()}${pastShelf()}<p class="to-extra">${action('extra',edge+' 만들기','plain')}</p>
      ${evidence()}
      <div class="citeline">출처 GenRank.com API　${archiveLink({...run[0],question:"첫 원고 보기"})}　 인물 간 거래와 수입·신뢰·조회수는 게임 속 설정입니다.</div>${shelves()}`
  }
  function weekChange(from,to){
    const names=b=>new Map(b.pages.flatMap(p=>p.items).map(x=>[x.slug,printedName(x)]))
    const a=names(from),z=names(to)
    const list=(label,now,then)=>{
      const only=[...now].filter(([slug])=>!then.has(slug)).map(([,name])=>name)
      return only.length?label+'　'+joinNames(only.slice(0,3))+(only.length>3?' 외 '+(only.length-3)+'개':'')+'<br>':''
    }
    const noun=to.aliases?'표기':'이름'
    return list('새로 나온 '+noun,z,a)+list('이번 주엔 없는 '+noun,a,z)
  }
  // 새로 열리는 것만 그 호의 전화에서 한 번 그림으로 짚는다.
  const firsts={1:()=>[ic('mail'),'독자 편지가 와요',''],3:()=>[artPortrait('ads'),'광고 제안이 와요','<span class="gain plus">'+ic('coin','돈')+'↑↑</span><span class="gain minus">'+ic('heart','신뢰')+'↓↓</span>'],6:()=>[artPortrait('politics'),'가상 정치인 한 의원',''],9:()=>[artPortrait('junior'),'후배 지우 합류','']}
  // 긴 말은 첫 문장과 마지막 문장만 들려준다.
  const brisk=quote=>{const a=quote.match(/[^.?!]+[.?!]+(?:\s|$)/g)??[quote];return a.length>2?a[0].trim()+' '+a.at(-1).trim():quote}
  function call(){
    const brief=shift(),n=records.length,b=board(),old=records[n-9]
    const contract=pay(),letter=readerLetter(records)
    const priorWeek=n<9?run.slice(0,n).findLastIndex(x=>x.slug===b.slug):-1
    const person=brief.caller.includes('윤서')?'senior':brief.caller.includes('반장')?'press':brief.caller.includes('장 사장')?'ads':''
    const notes=[
      firsts[n]&&['처음',...firsts[n]()],
      deserted(book())&&['위기',ic('person'),'단골이 떠났어요. 찾는 이름을 정직하게 실으면 돌아와요',gain('heart',10)],
      old&&['다시',ic('back'),`제${n-8}호를 다시 만들어요`,''],
      old&&story?.back.length&&story.slug===b.slug&&n===9&&['실제',ic('crowd'),`${story.back.slice(0,3).map(x=>html(x.name.replace(/ 전 대통령$/,''))).join('·')}, AI 여섯 곳의 답에서도 사라졌다 돌아왔어요`,''],
      letter&&['편지',ic('mail'),`「${html(letter)}」 찾는 독자`,''],
      evening&&['어제',ic(evening==='home'?'home':'crowd'),evening==='home'?'집에서 편지를 읽었어요':'모임에 다녀왔어요',evening==='home'?gain('heart',5):gain('horn',8)],
      plateCost(n)>plateCost(n-1)&&n&&['오름',ic('paper'),`종잇값 ${plateCost(n)}만`,gain('coin',-3)],
      contract.pledge&&['약정',ic('pen'),html(contract.pledge.split(' · ')[0]),'']
    ].filter(Boolean)
    return `<div class="call-scene">
      <div class="ringing">${art('phone')}<span class="speaker">${person?artPortrait(person):''}<span>${html(brief.caller)}</span></span></div>
      <div class="call-paper"><div class="dateline">제${n+1}호, ${brief.age}세, ${html(contract.role)}</div>
      <h2 class="bubble">${html(brisk(brief.quote))}</h2>
      <div class="orders"><div class="goal-slip">${ic('target','목표')}<span>${html(brief.goal)}</span><b>${prizeTag(brief.prize)}</b></div>
      <div class="goal-slip wanted">${ic('lens','찾는 이름')}<span>${html(soughtName(run,records))}</span><b>${gain('coin',6)}</b></div></div>
      ${n?'':`<ol class="steps"><li>${ic('two')}<b>두 장 고르기</b></li><li>${ic('overlap')}<b>겹치면 손해</b></li><li>${art('lever')}<b>인쇄!</b></li></ol>`}
      ${notes.length?`<ul class="notes">${notes.map(([tag,pic,text,effect])=>`<li><em>${tag}</em>${pic}<span>${text}</span>${effect}</li>`).join('')}</ul>`:''}
      ${vitals(book())}
      ${action('answer','원고 펼치기','gold')}
      <details class="more"><summary>자세히</summary>
      <p>“${html(brief.quote)}”</p>
      ${old?`<p>제${n-8}호　<strong>${html(old.headline)}</strong><br>${old.missing.length?'그때 빠진 이름　'+joinNames(old.missing):'그때는 모두 실었어요. 오늘은 '+old.pair+' 대신 새 조합으로 「'+html(secondLead(b,records))+'」 지키기.'}<br>제${n-8}호와 같은 ${b.week} 측정 원고입니다.</p>`:''}
      ${priorWeek>=0?`<p>제${priorWeek+1}호와 같은 질문, 새 측정 주입니다. ${run[priorWeek].week} → ${b.week}<br>${weekChange(run[priorWeek],b)}그때 빠진 이름　${joinNames(records[priorWeek].missing)}</p>`:''}
      ${letter?`<p>「${html(letter)}」　${archiveLink({...run[n-1],question:run[n-1].week+' 측정 원고'})}</p>`:''}
      ${subscription(records)?`<p>정기구독료 +${subscription(records)}만 원</p>`:''}
      <div class="payline">내 연봉 ${money(contract.salary)}, 누적 성과급 ${money(contract.bonus)}
      <br>${html(contract.pledge||(n%3===0&&contract.last)||'제'+(Math.floor(n/3)*3+3)+'호 발행 후 인사평가')}</div></details>${sourceFor(b)}</div></div>`
  }
  const diff=d=>`<strong class="${d<0?'debit':'credit'}">${num(d)}</strong>`
  function forecast(r,old){
    const one=(k,name,value,d,unit='',bar='')=>`<span class="res">${ic(k,name)}<b>${value}${unit}</b><strong class="${d<0?'debit':d?'credit':''}">${num(d)}${unit}</strong>${bar}</span>`
    const bar=(from,to,mark)=>`<i class="bar grow" style="--from:${from}%;--v:${to}%;--f:0%;--m:${mark}%"></i>`,reach=r.influence??35
    return `<div class="forecast" aria-live="polite"><div class="cash-row">
      ${one('coin','돈',r.cash,r.delta,'만')}${one('heart','신뢰',r.trust,r.change,'',bar(old.trust,r.trust,80))}${one('horn','영향력',reach,r.influenceChange??0,'',bar(old.influence??35,reach,60))}</div>
      ${r.contact||r.perks.some(x=>x.startsWith('정기구독 끊김'))?`<div class="badges">${r.contact?`<span class="${r.promiseKept?'credit':'debit'}">${ic('pen')}${people1[r.contact]} 약속 ${r.promiseKept?'지킴':'어김'}</span>`:''}${r.perks.some(x=>x.startsWith('정기구독 끊김'))?`<span class="debit">${ic('paper')}구독 끊김</span>`:''}</div>`:''}</div>`
  }
  function reasons(r){
    const sum=(pattern,skip)=>r.perks.filter(x=>pattern.test(x)&&!skip?.test(x)).reduce((n,x)=>n+Number(x.match(pattern)[1].replace('−','-')),0)
    const won=/([+−-]\d+)만 원/,faith=/신뢰 ([+−-]\d+)/,ads=/광고/
    const money=[['crowd','읽은 사람',Math.round(r.views/100)],['paper','인쇄와 원고',-(r.fee?(r.plate??PLATE)+r.fee:55)],['lens','찾던 이름',r.found?6:0],['pen','취재비',(r.saved?-20:0)+sum(/취재 지원 ([+−-]\d+)만/)],['pen','약속',sum(/약속 (?:이행|불이행) 현금 ([+−-]\d+)만/)],['paper','인쇄소 정산',sum(/인쇄소 정산 ([+−-]\d+)만/)],['mail','후속 기사',r.decision?.follow?-12:0],
      ['mail','광고',r.ad?45+r.perks.filter(x=>ads.test(x)&&won.test(x)).reduce((n,x)=>n+Number(x.match(won)[1].replace('−','-')),0):0],['paper','정기구독',sum(/정기구독료 ([+−-]\d+)만/)],['target','목표',sum(/목표 달성 운영비 ([+−-]\d+)만/)]]
    const cooled=r.faded??0,trust=[['clock','식음',-cooled],['target','목표',sum(/목표 달성 신뢰 ([+−-]\d+)/)],['pen','약속',sum(/약속 (?:이행|불이행|파기)[^신]*신뢰 ([+−-]\d+)/)],['lens','찾던 이름 빠짐',sum(/찾던 이름 .*빠짐 신뢰 ([+−-]\d+)/)],['mail','독자 편지',sum(/(?:독자 편지 보류|후속란 [^신]*) ?신뢰 ([+−-]\d+)/)],['back','옛 이름',sum(/(?:옛 지면에서 .*빠짐|누락 복원) 신뢰 ([+−-]\d+)/)],['mail','광고 실망',sum(/믿던 독자의 실망 신뢰 ([+−-]\d+)/)],['crowd','돌아온 단골',sum(/돌아온 단골 신뢰 ([+−-]\d+)/)],['home','저녁',sum(/저녁에 읽은 독자 편지 신뢰 ([+−-]\d+)/)]]
    const line=(k,name,total,parts,rest,unit)=>{
      const left=total-parts.reduce((n,x)=>n+x[2],0),all=[...parts,[rest[0],rest[1],left]].filter(x=>x[2])
      return `<p class="because">${ic(k,name)}${all.sort((a,b)=>Math.abs(b[2])-Math.abs(a[2])).map(([p,t,n])=>`<span class="bit ${n<0?'minus':'plus'}">${ic(p)}${t} <b>${n<0?'−':'+'}${Math.abs(n)}</b></span>`).join('')}</p>`}
    return line('coin','돈이 변한 까닭',r.delta,money,['pen','그 밖'])+line('heart','신뢰가 변한 까닭',r.change,trust,['paper','오늘 지면'])
  }
  function ledgerMore(r,old,label){
    return `<details class="ledger-more" ${ledgerOpen?'open':''}><summary>${label==='결산'?'내역 보기':label}</summary>
      <div class="tie-row">${Object.entries(people).filter(([k])=>!['ads','politics','junior'].includes(k)||records.length+(label==='결산'?0:1)>={ads:4,politics:7,junior:10}[k]).map(([k,v])=>`<span>${v}　${label==='결산'?num(old.ties[k])+' → ':''}${diff(r.ties[k])}</span>`).join('')}</div>
      ${r.views?`<div class="cost-line">조회 수익 +${Math.round(r.views/100)}만　인쇄 −${r.fee?(r.plate??PLATE)+'만　원고료 −'+r.fee:55}만${r.found?'　찾던 이름 +6만':''}${r.ad?'　광고 +45만':''}${r.saved?'　취재 −20만':''}</div>`:''}
      ${r.perks.length?`<small>${r.perks.map(html).join(', ')}</small>`:''}</details>`
  }
  const artPortrait=id=>`<span class="portrait">${portraitArt(id)}</span>`
  // 인쇄 전에는 방향만 보여 준다. 숫자를 다 보여 주면 전부 눌러 보고 큰 값을 고르게 된다.
  const drift=(d,big)=>`<b role="img" class="${d<0?'debit':d?'credit':''}" aria-label="${!d?'그대로':(Math.abs(d)>=big?'크게 ':'조금 ')+(d<0?'내림':'오름')}">${!d?'→':(d<0?'↓':'↑').repeat(Math.abs(d)>=big?2:1)}</b>`
  const unsure=goal=>/조회|현금/.test(goal)
  // 인쇄소 약속은 발행해야 알 수 있으므로, 화살표는 그 약속을 뺀 계산(hint)으로 그린다.
  function outlook(r,brief,hint){
    const goal=unsure(brief.goal)?['목표는 인쇄해 봐야','wait']:r.met?['목표 달성','ok']:['목표 미달','no']
    const mark=(k,name,yes,good,bad)=>`<span class="${yes?'credit':'debit'}">${ic(k,name)}${yes?good:bad}</span>`
    return `<div class="forecast" aria-live="polite"><div class="cash-row"><b class="stamp ${goal[1]}">${goal[0]}</b>
      <span>${ic('coin','돈')}${drift(hint.delta,20)}</span><span>${ic('heart','신뢰')}${drift(hint.change,10)}</span><span>${ic('horn','영향력')}${drift(hint.influenceChange??0,8)}</span>
      ${mark('lens','찾는 이름',r.found,'실림','빠짐')}${r.contact?(r.contact==='press'?`<span>${people1.press} 약속 <b>인쇄 뒤 확인</b></span>`:mark('pen','약속',r.promiseKept,people1[r.contact]+' 약속 지킴',people1[r.contact]+' 약속 어김')):''}${r.perks.some(x=>x.startsWith('정기구독 끊김'))?`<span class="debit">${ic('paper','구독')}끊김</span>`:''}</div>`
  }
  function desk(){
    const n=records.length,brief=shift(),b=board(),{ban}=pressFacts(b),prev=book()
    const full=picked.length===2,secret=contact==='press'?'':contact
    const letter=readerLetter(records),clash=rivalCalls(n+1),lead=secondLead(b,records)
    const old=records[n-9]
    const sought=soughtName(run,records)
    const singled=new Set(b.pages.flatMap(p=>p.items.filter(x=>!b.pages.some(q=>q!==p&&q.items.some(y=>y.slug===x.slug))).map(x=>x.slug)))
    const check=full&&lifeIssue(run,records,picked,'honest')
    let r=full&&estimate()
    if(full&&!r){policy='honest';rescue='';r=estimate()}
    const key=full&&[r.pair,policy,r.saved,ad,contact,follow].join('/')
    if(full&&look?.key!==key){glance=look;look={key,r}}
    const since=full&&glance?.r
    const overlap=full&&b.pages.filter(p=>picked.includes(p.letter)).reduce((n,p)=>n+p.items.length,0)-check.kept.length
    const chosenPages=full?b.pages.filter(p=>picked.includes(p.letter)):[]
    const twice=full?chosenPages[0].items.filter(x=>chosenPages[1].items.some(y=>y.slug===x.slug)).map(printedName):[]
    const gained=since?r.kept.filter(x=>!since.kept.includes(x)):[],lost=since?since.kept.filter(x=>!r.kept.includes(x)):[]
    // 여섯 원고에 다 있는 이름은 무엇을 골라도 실린다. 한데 모아 고를 때 볼 이름만 남긴다.
    const common=new Set(b.pages[0].items.map(x=>x.slug).filter(k=>b.pages.every(p=>p.items.some(x=>x.slug===k))))
    const kin=slug=>b.pages.flatMap(p=>p.items).find(x=>x.slug===slug)
    const has=(p,x)=>p.items.some(y=>y.slug===x.slug)
    // 한 장을 고르면 그 장과 겹치는 이름은 흐려지고, 새로 실리는 사람 수가 뜬다.
    const base=picked&&b.pages.find(p=>p.letter===picked[0])
    const pages=b.pages.map(p=>{
      const letter=p.letter,chosen=picked.includes(letter),shade=base&&p!==base&&(chosen||picked.length===1)
      const fresh=shade?p.items.filter(x=>!has(base,x)).length:0
      // 두 장을 고른 뒤 남은 원고에는 바꾸면 새로 얻을 이름만 둔다.
      const spare=full&&!chosen,shownItems=p.items.filter(x=>!common.has(x.slug)&&!(spare&&check.kept.includes(printedName(x))))
      const names=shownItems.map(x=>{const name=printedName(x)
        return tile(name,[singled.has(x.slug)?'solo':'',name===sought?'want':'',old?.missing.includes(name)?'again':'',shade&&has(base,x)?'dim':''].join(' '))}).join('')
      return `<button type="button" data-job="${letter}" aria-pressed="${chosen}" ${chosen||reachable(letter)?'':'disabled'} class="wire ${chosen?'placed':''}">
        <span class="wire-tag"><b>${letter}</b><span class="by">${html(p.service)}</span>${shade?`<strong class="fresh">+${fresh}명</strong>`:`<i>${ic('person','실은 사람')}${p.items.length}　${ic('coin','원고료')}${FEE*p.items.length}</i>`}</span>
        <span class="tiles">${names}${spare?names?'':'<span class="same">새 이름 없음</span>':common.size?`<span class="same">공통 ${common.size}</span>`:''}</span>${n>=3&&letter===ban?'<em class="banned">장 사장이 빼래요</em>':''}</button>`
    }).join('')
    const slots=[0,1].map(i=>`<button type="button" class="typeslot" data-job="slot${i}" aria-label="${picked[i]?picked[i]+' 원고 빼기':i+1+'번 칸, 비어 있음'}">${picked[i]?`<b>${picked[i]}</b> ×`:'＋'}</button>`).join('')
    const policies=Object.entries(marks).map(([k,v],i)=>{
      const alt=full&&lifeIssue(run,records,picked,k,'',ad,secret,decision())
      const help=['사실만',full?(prev.cash<20?'20만 필요':'빠진 이름 없음'):'한 명 더','큰 제목'][i]
      return action(k,`${art(['pen','lens','type'][i])}<b>${v}</b><small>${alt?ic('coin','돈')+drift(alt.delta,20)+' '+ic('heart','신뢰')+drift(alt.change,10):help}</small>`,'tool '+(policy===k?'chosen':''),!alt)
    }).join('')
    const pact=full&&pay().pledge&&payReview([...records,r],choices)
    const ahead=(pact?`<div class="pact">약정　${html((pact.pledge||pact.review.settled).split(' · ')[0])}</div>`:'')
    // 휴대폰에서는 두 장을 고르면 취재 수첩을 접어 결과가 원고 바로 아래에 오게 한다.
    const fold=full&&matchMedia('(max-width:700px)').matches
    const offer=adOffer(records),hurt=16+adHurt(prev),out=full?r.missing.filter(x=>!r.displaced.includes(x)):[]
    const total=full?r.kept.length+r.missing.length:0
    const ghosts=full?check.missing:[]
    const row=(k,a,cls,more='')=>a.length?`<p class="${cls}"><b>${k}</b>${a.map(x=>tile(x)).join('')}${more}</p>`:''
    return `<div class="folio-top">${vitals(prev,true)}<strong class="mission"><span class="folio-no">제${n+1}호</span>${ic('target','목표')}<span class="goal-name">${html(brief.goal)}</span>${prizeTag(brief.prize)}</strong>
    ${full?`<nav class="desk-jump" aria-label="편집대 이동">${action('to-copy','↑ 원고')}<small>실림 ${r.kept.length}, 빠짐 ${r.missing.length}</small>${action('to-print','↓ 인쇄대')}</nav>`:''}</div>
    ${pay().pledge&&!fold?`<div class="promise-line">${ic('pen','약정')}${html(pay().pledge.split(' · ')[0])}</div>`:''}
    <div class="workspace"><section class="wires"><h2>${html(b.question)}</h2>
    ${n?'':'<p>덜 겹치는 두 장을 골라요.</p>'}${b.aliases?'<p class="variant-note">직함이 붙은 이름은 따로 세요.</p>':''}
    ${old?`<p class="old-copy">${ic('back','다시 만들기')}${lead?`${old.pair} 말고 다른 조합으로 <b>${html(lead)}</b> 지키기`:`되살릴 이름 ${old.missing.slice(0,4).map(x=>tile(x,'again')).join('')}${old.missing.length>4?` 외 ${old.missing.length-4}`:''}`}</p>`:''}
    <p class="sought">${ic('lens','찾는 이름')}<b>${html(sought)}</b>${gain('coin',6)}${gain('heart',-6)}</p>
    <div class="wire-stack">${pages}</div>
    ${common.size&&!fold?`<details class="common"><summary>공통 이름 ${common.size}</summary>${[...common].map(k=>tile(printedName(kin(k)))).join('')}</details>`:''}${sourceFor(b)}
    <details class="helpers" ${!fold||helpOpen?'open':''}><summary ${fold?'':'hidden'}>${ic('pen')}${contact?people1[contact]+' 약속 중':clash?`${people1[clash[0]]} ↔ ${people1[clash[1]]}`:'도움 청하기'}</summary>
    ${clash?`<div class="rivalry"><b>오늘은 한 사람만</b> ${people1[clash[0]]} ↔ ${people1[clash[1]]}</div>`:''}
    <div class="address-list">${contactsFor(records).map(c=>action('call-'+c.id,artPortrait(c.id)+'<span>'+html(people1[c.id])+'</span>'+gain(c.unit==='현금'?'coin':'heart',c.reward),(c.id===contact?'selected-friend ':'')+(clash?.slice(0,2).includes(c.id)?'opposing':''))).join('')}</div></details></section>
    <section class="typesetter"><div class="chase">${slots}</div>
    ${seen.length?`<p class="seen"><span class="deadline h${4-seen.length}"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13.5"/><path class="hour" d="M16 16V9"/><path class="minute" d="M16 16V5.5"/></svg><b>마감 ${4-seen.length}시간 전</b></span>${seen.length>2?'교체 끝':''}${seen.length>1?seen.map(s=>action('swap-'+s,s,s===sorted(picked)?'on':'')).join(''):''}</p>`:''}
    <div class="galley">${full?`<h3>${headline(r.headline)}</h3>
      <div class="folk" role="img" aria-label="${total}명 가운데 ${r.kept.length}명 실림">${Array.from({length:total},(_,i)=>`<i class="${i<r.kept.length?'in':''}">${glyph('person')}</i>`).join('')}<b>${r.kept.length}<small>/${total}</small></b></div>
      <p class="sum">${overlap?`${ic('overlap')}겹친 ${overlap}`:''} ${gain('coin',-r.fee)}</p>
      ${gained.length||lost.length?`<div class="since-names">${row('얻음',gained,'got')}${row('잃음',lost,'gone')}</div>`:''}
      ${old&&(gained.length||lost.length)?`<p class="sum old-count">${ic('back')}되살림 ${r.echo.length}　밀어냄 ${r.displaced.length}${r.displaced.length?gain('heart',-Math.min(18,6*r.displaced.length)):''}</p>`:
      row('되살림',old?r.echo:[],'got')+row('밀어냄',r.displaced,'gone',gain('heart',-Math.min(18,6*r.displaced.length)))}
      ${policy==='lens'?`<div class="pick-ghost" role="group" aria-label="취재로 살릴 이름"><b>${ic('lens')}살릴 한 명</b>${ghosts.map((x,i)=>action('rescue-'+i,html(x),'tile '+(r.saved===x?'on':''))).join('')}</div>`:gained.length||lost.length?'':row('빠짐',out,'ghosts')}`:
      `<h3>${picked?'한 장 더!':'오늘의 1면'}</h3><p class="hint">${ic('overlap')}겹친 이름은 한 번만 실려요</p>`}</div>
    <div class="toolshelf">${policies}</div>
    ${n<3||policy==='lens'?`<p class="style-note" aria-live="polite">${styles[policy]}</p>`:''}
    ${n>=3?`<div class="deal">${action('ad',art('bribe')+`<b>${offer}만</b><small>${ad?'계약 취소':'광고 받기'}</small>`,'accept'+(ad?' chosen':''),picked.includes(ban))}
      <div>${adCut(prev)?`<q>${['읽는 사람이 줄었잖습니까.','지난번 광고엔 전화 한 통 없었습니다.','제 이름 거는 것도 민망해집니다.','종이가 아까울 지경입니다.'][adWorn(records)/8]}</q>`:adHurt(prev)>=10?'<q>믿는 독자가 많으니 더 드리죠.</q>':''}<span>${gain('heart',-hurt)}${subscription(records)?`<span class="gain minus">${ic('paper','구독')}끊김</span>`:''}</span><small>${picked.includes(ban)?ban+'를 빼면 받을 수 있어요':ad?'광고 계약 중':contact==='ads'?'눌러야 약속을 지켜요':''}</small></div></div>`:''}
    ${letter?`<div class="letter-row">${action('follow',`${ic('mail','독자 편지')}<span>「${html(letter)}」<br><b>${follow?'✓ 후속 기사 싣기':'후속 기사 싣기'}</b></span><span>${gain('coin',-12)}${gain('heart',6)}${gain('horn',-3)}</span>`,follow?'on':'')}${follow?'':`<small>미루면 ${gain('heart',-6)}${gain('horn',2)}</small>`}</div>`:''}
    <div class="rack ${full?'ready':''}">${full?outlook(r,brief,secret===contact?r:lifeIssue(run,records,picked,policy,rescue,ad,secret,decision()))+ahead+'</div>':'<div class="forecast"><div class="cash-row"><b>두 장을 골라요</b></div></div>'}
    ${action('print',art('lever')+'<b>인쇄하기</b>','lever',!full)}</div>
    ${n>2?'':`<small>${!full?'새 조합을 펼칠 때마다 마감이 한 시간씩 다가와요.':'정확한 숫자는 인쇄하면 나와요.'}</small>`}
    ${ledgerMore({...prev,contact:'',views:0,perks:[]},prev,'인맥')}
    <details><summary>계산법</summary><dl class="how">
      <dt>돈</dt><dd>조회 100회당 1만 원을 법니다. 인쇄비는 25만 원이고 10·13·16호에 3만 원씩 오릅니다. 원고료는 두 장에 적힌 이름 하나당 2만 원이고 겹친 이름에도 나갑니다. 찾는 이름을 실으면 6만 원을 더 법니다. 적자여도 계속할 수 있습니다.</dd>
      <dt>신뢰</dt><dd>판매와 승진에 쓰입니다. 60을 넘는 신뢰는 호마다 넘는 몫의 절반씩 식습니다. 찾는 이름이 빠지면 −6, 옛 지면에서 밀어낸 이름마다 −6(최대 −18)입니다. 신뢰가 20 아래일 때 광고와 자극적 제목 없이 찾는 이름을 실으면 단골이 돌아와 +10입니다.</dd>
      <dt>정기구독</dt><dd>신뢰 80 이상에 광고와 자극적 제목 없이 낸 호가 이어지면 다음 호부터 3만 원씩, 최대 15만 원까지 붙습니다. 끊기면 처음부터 다시 쌓습니다.</dd>
      <dt>기사 방식</dt><dd>탐사는 20만 원으로 빠진 이름 하나를 더 싣습니다. 자극적 제목은 조회 3천 회를 더 얻고 신뢰를 크게 잃습니다. 최근 세 호에 쓴 횟수마다 신뢰 −5와 조회 −900회가 더 붙습니다. 신뢰가 20 아래면 조회가 1,500회씩 빠집니다.</dd>
      <dt>광고</dt><dd>신뢰가 50을 넘으면 넘는 몫의 절반을 더 잃고, 그 1점마다 1만 원을 더 받습니다. 신뢰가 20 아래면 30만 원이 깎이고, 최근 세 호에 받은 광고마다 8만 원씩 더 깎입니다.</dd>
      <dt>영향력</dt><dd>광고 +7, 자극적 제목 +8, 탐사 +4, 약속 이행 +4, 파기 −6이고 10호부터 호마다 −6입니다. 앞 호에 60 이상이면 10을 쓰고 탐사 지원금 12만 원을 받습니다.</dd>
      <dt>사람</dt><dd>최근 세 호에 부탁한 횟수마다 보상이 4씩 줄고, 세 호를 쉬면 돌아옵니다. 인맥은 −3부터 +3까지이며 다음 호 인쇄비와 취재비를 최대 5만 원, 광고비를 최대 10만 원 바꿉니다. 약속으로 얻은 신뢰가 100을 넘으면 1점에 1만 원씩 신문이 더 팔립니다.</dd></dl></details></section></div>`
  }
  function edition(i){
    const r=records[i],b=run[i],bio=lifeBrief(run,records.slice(0,i))
    return `<article class="cutting">
      <div class="cut-date">한빛일보　 /　 제${i+1}호　　${bio.age}세, ${payReview(records.slice(0,i),choices).role}</div>
      <h2>${headline(r.headline)}</h2><p>${html(b.question)}</p>
      <div class="cut-names">${r.kept.map(x=>linked(b,x,r.echo.includes(x)&&i>=9?'again':x===r.saved?'want':'')).join('')}</div>
      <p class="ghosts"><b>빠진 이름</b>${r.missing.length?r.missing.map(x=>linked(b,x,r.displaced.includes(x)?'gone':'')).join(''):'　없음'}</p>
      <p><b>${r.pair}, ${marks[r.policy]}${r.ad?", 광고 수락":""}</b>　조회 ${r.views.toLocaleString('ko-KR')}회</p>
      ${i>=9&&r.echo.length?`<p class="recovered">${ic('back')}제${i-8}호에서 되살림　${r.echo.map(name=>{
        const from=b.pages.filter(p=>r.pair.includes(p.letter)&&p.items.some(x=>printedName(x)===name)).map(p=>p.letter)
        return html(name)+' ('+(from.join('·')||'추가 취재')+')'
      }).join(', ')}</p>`:''}
      ${r.letter?`<div class="follow-cut"><b>독자 편지 ${r.decision.follow?'답함':'미룸'}</b>　${html(r.letter)}, ${archiveLink({...run[i-1],question:run[i-1].week+' 측정 원고'})}</div>`:''}
      ${sourceFor(b)}</article>`
  }
  function readerLine(i,r){
    // 되살린 이름을 알아보는 장면은 한 호 걸러 먼저 나온다. 10호는 늘 그 장면이다.
    const homecoming=i>=9&&i%2&&r.echo.length
    if(!homecoming&&r.sought&&!r.found)return ['“${who} 기사는 없어요?” 손님이 끝장까지 넘겨 보고 돌아선다.','“${who} 나온다더니.” 단골이 신문을 도로 접는다.','순자 씨가 고개를 젓는다. “${who} 찾는 손님이 셋이나 그냥 갔어.”','학생이 이름을 손가락으로 짚어 내려가다 멈춘다. “${who}… 없어요.”'][i%4].replaceAll('${who}','「'+html(r.sought)+'」')
    // 편지에 답하지 않아 신뢰가 내려갔으면 다른 칭찬보다 그 이유를 먼저 말한다.
    const unanswered=r.letter&&!r.decision.follow&&(r.mood==='cold'||r.change<0)
    if(r.regained)return [`“한빛일보, 오랜만에 한 부 줘요.” 손님이 「${html(r.sought)}」 기사를 먼저 편다.`,`발길을 끊었던 단골이 멈춰 선다. “「${html(r.sought)}」, 이제 제대로 쓰네.”`][i%2]
    if(!homecoming&&r.sought&&r.found&&i%2&&r.mood!=='cold'&&!unanswered)return ['“「${who}」 여기 있다!” 손님이 두 부를 집는다.','「${who}」 기사를 오려 가려고 단골이 가위를 빌린다.','순자 씨가 접어 둔 면을 편다. “「${who}」 찾던 손님 거야.”','“「${who}」 읽으려고 한 정거장 먼저 내렸어요.”'][(i>>1)%4].replaceAll('${who}',html(r.sought))
    if(!homecoming&&r.decision?.rules>=3&&subscription(records.slice(0,i))&&!subscription(records.slice(0,i+1)))return '순자 씨가 구독 장부에 줄을 긋는다. '+(r.ad?'“광고 싣는 신문은 안 받겠대.”':r.policy==='type'?'“제목 장사할 줄은 몰랐다며 끊는대.”':'“예전만 못하다고, 당분간 쉬겠대.”')
    const name=html(r.echo[0]||r.saved||r.missing[0]||r.kept[0])
    const {ban}=pressFacts(run[i]),views=r.views.toLocaleString('ko-KR')
    // 같은 원고를 다시 만나는 9호 뒤에도 다른 대사가 나오도록 한 칸 민다.
    const turn=lines=>lines[(i+Math.floor(i/9))%lines.length]
    if(i>=9&&r.echo.length)return turn([`“${name}… 제${i-8}호엔 없었죠. 이번엔 오려 둘게요.”`,`학생이 제${i-8}호를 꺼내 나란히 편다. “${name}, 이제야 실렸네요.”`,`“${name} 기사 기다렸어요.” 단골이 제${i-8}호 옆에 오늘 신문을 끼운다.`])
    if(r.rewrite!==undefined){
      const lead=html(secondLead(run[i],records.slice(0,i)))
      if(r.rewrite)return turn([`“두 장을 바꿔도 「${lead}」 이야기는 지켰네요.”`,`“제${i-8}호랑 다른 원고인데 「${lead}」 이야기가 또 있어요.” 학생이 두 신문을 겹쳐 본다.`])
      return r.pair===records[i-9].pair?turn([`“제${i-8}호의 ${r.pair} 원고 그대로군요. 달라진 이야기도 듣고 싶어요.”`,`“이 신문, 집에 있는 것 같은데.” 단골이 제${i-8}호 날짜를 떠올린다.`,`순자 씨가 제${i-8}호를 옆에 놓는다. “원고 두 장이 똑같네?”`]):
        turn([`“새 지면을 보니 「${lead}」 이야기가 빠졌네요.”`,`“제${i-8}호에선 「${lead}」 기사부터 읽었는데.” 단골이 끝장까지 넘긴다.`])
    }
    if(r.decision?.follow)return turn([`“${html(r.letter)}, 어제 못 읽었던 이야기예요.” 독자가 후속란에 밑줄을 긋는다.`,`“편지 보낸 게 저예요.” 학생이 후속란의 「${html(r.letter)}」 기사를 가리킨다.`,`순자 씨가 후속란을 접어 건넨다. “「${html(r.letter)}」 찾던 손님 몫이야.”`])
    if(r.ad&&r.trust<20)return turn(['가판대 앞이 한산하다. 바람이 광고 면만 넘긴다.','“광고 전단인 줄 알았어요.” 행인이 신문을 도로 내려놓는다.','순자 씨가 묶음을 풀지 않는다. “어제 것도 그대로 남았어.”',`“여기 ${ban} 원고도 있었다면서요?” 묻던 학생이 다른 신문을 집는다.`])
    if(r.ad)return turn([`“${ban} 원고는 왜 빠졌어요?” 단골이 광고 면을 접는다.`,'순자 씨가 광고 면을 빼고 건넨다. “다들 이것부터 버리더라고.”',`“광고 다음 장에 ${ban} 원고가 있을 줄 알았는데.” 학생이 끝장까지 넘긴다.`])
    if(r.policy==='type'){
      const loud=records.slice(Math.max(0,i-3),i).filter(x=>x.policy==='type').length
      return loud>1?turn([`조회 ${views}회. “또 이런 제목이네.” 손님 절반이 그냥 지나친다.`,`조회 ${views}회. “지난번에도 속았는데요.” 단골이 제목만 읽고 돌아선다.`,`조회 ${views}회. 순자 씨가 고개를 젓는다. “글자만 커지고 손님은 줄어.”`]):
        turn([`조회 ${views}회. “제목 보고 왔는데, 다음 호까지 살지는 모르겠어요.”`,`조회 ${views}회. 가판대 앞에 사람이 몰렸다가 금세 흩어진다.`,`조회 ${views}회. “제목만큼 놀랄 일은 아니던데요?” 학생이 웃는다.`])
    }
    if(r.saved)return turn([`“${html(r.saved)} 부분도 나왔네요. 취재해 준 기자님께 전해 주세요.”`,`“다른 신문엔 「${html(r.saved)}」 기사가 없던데요.” 단골이 두 부를 산다.`,`학생이 「${html(r.saved)}」 기사를 수첩에 옮겨 적는다.`])
    if(r.echo.length)return r.kept.includes(r.echo[0])?`“지난번에 찾던 ${name}, 여기 있네요.”`:`“${name}… 이번에도 없군요.” 단골이 두 번 더 지면을 훑는다.`
    if(i>=9&&r.displaced.length)return turn([`“${html(r.displaced[0])}, 예전엔 이 지면에서 봤는데….” 순자 씨가 옛 신문을 꺼낸다.`,`“제${i-8}호에 있던 ${html(r.displaced[0])} 이야기는 어디 갔어요?”`])
    if(i===8)return '“이제 이 동네에선 기자님 이름도 다 알아요.” 순자 씨가 내 이름을 짚는다.'
    if(i===11)return '학생 둘이 신문을 나눠 든다. “읽고 나면 나도 빌려 줘.”'
    if(unanswered)return turn([`“편지에 「${html(r.letter)}」 이야기를 부탁했는데, 답이 없네요.” 손님이 신문을 도로 놓는다.`,`순자 씨가 편지 한 통을 내민다. “「${html(r.letter)}」 기다리던 손님이 그냥 갔어.”`])
    if(r.mood==='cold')return turn(['단골이 신문을 제자리에 놓는다. “기다린 기사는 이게 아닌데…”',r.missing.length?`“${name} 이야기는 다음에 나오나요?” 손님이 빈손으로 돌아선다.`:'손님이 1면을 훑고는 말없이 돌아선다.','순자 씨가 남은 부수를 센다. “오늘은 좀 남네.”'])
    if(r.mood==='quiet')return turn([`“${name} 이야기를 찾고 있는데요.” 단골이 신문을 펼친다.`,'출근길 손님이 말없이 동전을 놓고 한 부를 집어 간다.','“늘 보던 걸로 한 부요.” 단골이 지갑을 꺼낸다.'])
    return turn(['순자 씨가 신문 두 부를 꺼낸다. “한 부는 저 학생 몫이야.”','“오늘은 한 부 더 주세요. 집에서도 같이 읽게요.”','“방금 마지막 한 부 나갔어.” 순자 씨가 빈 매대를 두드린다.'])
  }
  function street(){
    const i=records.length-1,r=book(),before=records[i-1]||init
    const voice=readerLine(i,r)
    return `<div class="newsstand">
    <div class="street-art">${streetScene(r.mood,i+1)}<p>${voice}</p></div>
    <div class="street-bottom"><section>
    <h2 class="stamp ${r.met?'ok':'no'}">${r.met?'목표 달성':'목표 미달'}</h2>
    <p class="made">${ic('target')}${html(lifeBrief(run,records.slice(0,i),r.decision?.rules??1).goal)}</p>
    ${r.sought?`<p class="made ${r.found?'credit':'debit'}">${ic('lens')}${html(r.sought)} ${r.found?'실음':'놓침'}</p>`:''}
    <p class="made">${ic('person')}실은 이름 ${r.kept.length}/${r.kept.length+r.missing.length}${r.saved?' (탐사 1명 포함)':''}</p>
    ${forecast(r,before)}${reasons(r)}
    ${action('next',pay().review?(i===17?'은퇴 성과급 받기':'연봉 협상'):`다음 전화 받기 (${shift().age}세)`,'gold')}${ledgerMore(r,before,'결산')}</section>
    <details class="unfold" ${matchMedia('(max-width:700px)').matches?'':'open'}><summary>${ic('paper')}오늘 신문 펼치기</summary>${edition(i)}<div class="next-acts">${action('page-save',ic('paper')+'<b>1면 저장</b>')}${action('page-dare',ic('crowd')+'<b>같은 원고로 도전</b>')}</div><p class="said" role="status"></p></details></div></div>`
  }
  function night(){
    const {salary,last}=pay(),n=records.length
    const tier=salary>=3800?2:salary>=3450?1:0
    const room=['옥탑방','골목 안 작은 집','강이 보이는 집'][tier]
    const line=['이삿짐도 못 풀었는데 현관에 독자 편지가 쌓였다.','전화기 옆, 식탁에 국 두 그릇이 식는다.','닫힌 문 아래로 아이가 그린 내 얼굴이 보인다.','책장 한 칸이 독자들의 편지로 가득하다.','내일이면 마지막 세 호가 시작된다. 집으로 가는 버스가 온다.'][n/3-1]
    const flat=Array.from({length:10},(_,i)=>`<path fill="${i%3?'#152d34':'#294047'}" d="M${i*60} 280v-${60+(i*43)%134}h61V280Z"/><path stroke="#e6b969" stroke-width="9" stroke-dasharray="8 10" d="M${i*60+8} ${234-(i*43)%134}h44"/>`).join('')
    return `<div class="call-scene after-hours"><div>
      <svg viewBox="0 0 600 414" role="img" aria-label="${room}에서 바라본 밤 풍경과 식탁">
      <rect width="600" height="414" fill="#132323"/><rect x="21" y="18" width="558" height="307" fill="${['#636053','#596173','#455777'][tier]}"/>
      <path stroke="#d0cdb8" d="M74 72h2m148-32h2m89 35h2m102-24h2m89 19h2" stroke-width="4"/>
      ${flat}<path fill="#112427" d="M0 0h22v315H0zM578 0h22v315h-22zM289 0h18v300h-18zM0 270h600v60H0z"/>
      ${tier===2?'<path fill="#53706f" d="M22 252h556v35H22z"/><path stroke="#ddd9c0" stroke-width="3" stroke-dasharray="12 17 2" d="M100 269h395m-427 8h335"/>':''}
      <path fill="#5c584b" d="M0 318h600v96H0z"/><path fill="#d39d62" d="M0 313h600v8H0z"/>
      <g transform="rotate(-7 248 361)"><path fill="#dcdac7" d="M140 322h202v76H140z"/><path fill="none" stroke="#9e9982" stroke-width="3" d="M140 322l101 44 101-44"/><path fill="#a1484b" d="M302 329h27v21h-27z"/></g>
      <path fill="#c8c5b5" d="M382 288h77v67q-38 19-77 0z"/><path fill="none" stroke="#c8c5b5" stroke-width="10" d="M458 302q58 4 0 40"/>
      <ellipse fill="#33312a" cx="421" cy="289" rx="38" ry="9"/><path class="steam" d="M413 265q-17-18 0-34t0-34m19 66q-12-12 0-24" stroke="#e8e6d8" stroke-width="5" fill="none"/>
      <path fill="#e1ae65" d="M62 20h6v126H62zM18 140h93l35 51H0z"/><path fill="#eae8d6" d="M40 191h63q-30 35-63 0"/></svg>
      <div class="dateline">${room}, 연봉 ${money(salary)}</div></div>
      <section><div class="dateline">제${n}호 퇴근길, ${html(last.split(' · ')[0].replace(/^\d+호 /,''))}</div>
      <h2>오늘은 어디로 갈까?</h2><p>${line}</p>
      <div class="ways">${action('night-home',ic('home')+'<b>집에서 편지 읽기</b>'+gain('heart',5),'night-option')}
      ${action('night-work',ic('crowd')+'<b>취재처 모임</b>'+gain('horn',8),'night-option')}</div>${vitals(book())}</section></div>`
  }
  function negotiation(){
    const n=records.length,final=n===18,{salary,review}=pay()
    // 마지막에는 뒤에 걸 호가 없어 고를 이유가 없다. 이뤄 온 실적으로 받을 수 있는 가장 큰 금액을 준다.
    const offers=final?[review.offers.filter(o=>o.available).reduce((a,b)=>b.amount>a.amount?b:a)]:review.offers
    if(final)offer=offers[0].key
    const selected=offers.find(x=>x.key===offer)
    const heading=final?'은퇴 성과급':'연봉'
    return `<section class="negotiation">
      <div class="contract-sheet"><div class="dateline">한빛일보, 인사부 제${n}호</div>
      <h2>${heading}${final?'':' 협상'} <span>${review.promoted?'승진':'승진 보류'}, ${review.role}</span></h2>
      ${review.settled?`<p class="settled ${review.settled.includes('미달')?'debit':'credit'}">${ic('pen')}지난 계약　${html(review.settled)}</p>`:''}
      <ul class="tests" aria-label="승진 심사">${[[ic('heart','신뢰'),review.facts.trust,review.facts.threshold],[ic('target','목표'),review.facts.goals,2],[ic('lens','약속과 탐사'),review.facts.extra,1]].map(([pic,have,need])=>`<li class="${have>=need||need===1&&review.facts.goals===3?'ok':'no'}">${pic}<b>${have}</b><small>/${need}</small></li>`).join('')}</ul>
      <div class="goal-slip pay"><span>연봉 ${money(salary)}</span><b>성과급 +${money(review.bonus)}</b></div>
      ${final?'<p>이뤄 온 실적 가운데 가장 큰 금액이에요.</p>':'<p>지금 받을까, 걸어 볼까?</p>'}
      <div class="offers">${offers.map(o=>`<button type="button" class="offer" data-job="offer-${o.key}" aria-pressed="${offer===o.key}" ${o.available?'':'disabled'}>
      ${ic({base:'pen',story:final?'lens':'coin',sales:final?'coin':'lens'}[o.key])}<b>${final||o.key==='base'?o.commitment:o.commitment.replace(' 약정','')}${!o.available?'　조건 미달':offer===o.key?'　✓':''}</b><strong>+${money(o.amount)}</strong><span>${final||o.key==='base'?'바로 확정':'세 호 안에 두 번, 못 하면 0'+(o.key==='sales'?', 후속란 제외':'')}</span></button>`).join('')}</div>
      <details class="why-offer"><summary>심사와 계산 자세히</summary><p class="review-reason">${html(review.reason)}</p><p>한 호마다 목표 달성과 탐사·누락 복원은 10만 원, 흑자와 약속 이행은 5만 원입니다. 최고 조회수는 1천 회당 5만 원입니다. 탐사 약정에 후속란은 들어가지 않습니다(후속란 제외).</p>${offers.map(o=>`<p><b>${final?o.commitment:o.title}</b>　${html(o.evidence)}</p>`).join('')}</details>
      <div class="sign-row" aria-live="polite"><b>${final?'은퇴 성과급 +'+money(selected.amount):'연봉 '+money(salary+selected.amount)+(offer==='base'?' 확정':' 도전')}</b>
      ${action('sign',final?'성과급 받고 은퇴하기':selected.commitment+' 서명','gold')}</div></div>
      <div class="citeline">출처 GenRank.com API　${run.slice(n-3,n).map((b,i)=>archiveLink({...b,question:(n-2+i)+'호, '+b.week+' 측정'})).join('　')}　개인 보상은 신문사 운영비와 별개입니다.</div></section>`
  }
  const memoir=i=>{
    const r=records[i]
    return i>=9&&r.echo.length?'제'+(i-8)+'호에서 빠졌던 「'+joinNames(r.echo)+'」 복원에 성공한 밤.':r.ad?'서랍 속에 남은 누런 봉투 하나.':r.saved?'「'+html(r.saved)+'」 기사를 살린 밤.':r.contact?html(people[r.contact])+(r.promiseKept?' 약속을 지킨 밤.':' 약속을 어긴 밤.'):r.met?'마감 전에 편집 목표를 이뤘다.':'다른 기사를 택했다.'
  }
  // 되돌아볼 세 밤: 마지막 호, 첫 광고를 받았거나 창간호를 되살린 밤, 창간호.
  function turningPoints(){
    const firstDeal=records.slice(0,17).findIndex(x=>x.ad)
    const pivot=firstDeal>0?firstDeal:records[9].echo.length?9:records.slice(1,17).reduce((best,r,i)=>Math.abs(r.change)>Math.abs(records[best].change)?i+1:best,9)
    return [17,pivot,0]
  }
  function rewind(){
    const i=memory.at(-1)
    const r=records[i],brief=r&&lifeBrief(run,records.slice(0,i))
    return `<div class="call-scene twilight"><section>${r?edition(i):art('press')}</section>
      <section><div class="dateline">65세, 마지막 퇴근길</div>
      <h2>${r?html(brief.caller)+'의 목소리':'윤전기가 멈췄다.'}</h2>
      <p>${r?'“'+html(brief.quote)+'”':'스물넷부터 예순다섯까지 찍어 낸 신문이 주마등처럼 스쳐 간다. 손잡이를 거꾸로 돌려 보자.'}</p>
      ${r?`<p>그날의 순수입 ${num(r.delta)}만 원, 신뢰 ${num(r.change)}<br>${memoir(i)}</p>`:''}
      ${!r?`<p>${html(pay().last)}</p>`:''}
      ${memory.length<3?action('rewind',art('lever')+'손잡이 되감기'+(memory.length?'　'+memory.length+' / 3':''),'reverse'):`<h3>책상 위에 남길 신문 한 장은?</h3>${memory.map(k=>action('remember-'+k,`제${k+1}호　${html(records[k].headline)}`,'keep-cut')).join('')}`}
      </section></div>`
  }
  // AI의 답에서 사라진 이름과 내가 실은 이름을 나란히 놓는다.
  function wiped(){
    if(!story)return ''
    const mine=new Set(records.flatMap((r,i)=>run[i].slug===story.slug?r.kept.map(x=>itemNamed(run[i],x)?.slug):[])),kept=story.gone.filter(x=>mine.has(x.slug))
    return `<section class="wiped"><h3>AI의 답에서 사라진 ${story.gone.length}명, 내가 실은 ${kept.length}명</h3><div class="roll">${story.gone.map(x=>linked(story.boards[0],x.name,mine.has(x.slug)?'came':'lost')).join('')}</div>
      <p class="citeline">“${html(story.question)}”　${day(story.weeks[0])}에 나왔다가 ${day(story.weeks[1])}에는 어느 곳에서도 나오지 않은 이름　출처: ${archiveLink({...story.boards[1],question:'GenRank.com, '+story.weeks[1]+' 측정'})}</p></section>`
  }
  function pagePaper(i){
    const r=records[i],b=run[i]
    return paperImage({date:`제${i+1}호, ${b.week} 측정`,headline:r.headline,question:b.question,names:r.kept,missing:r.missing,note:`${r.kept.length+r.missing.length}명 가운데 ${r.kept.length}명을 실었다`,serif:getComputedStyle(stage).getPropertyValue('--title')||'serif'})
  }
  function farewell(){
    const returned=records.slice(9).reduce((sum,x)=>sum+x.echo.length,0)
    const first=records[9]
    const homes=records.filter(x=>x.decision?.evening==='home').length
    const letters=records.filter(x=>x.decision?.follow)
    const r=book(),bribes=records.filter(x=>x.ad).length
    // 독자를 잃은 채 떠나면 학생의 편지도 달라진다. 무너졌다가 되찾았으면 그 일을 적는다.
    const lost=r.trust<20,back=r.trust>=70&&records.some(deserted)
    const found=joinNames(first.echo),missed=html(records[0].missing[0]??'')
    const letter=first.echo.length?`“제1호에서 찾던 ${found}, 제10호에서 만났어요. ${lost?(bribes>2?'그 뒤로는 광고가 기사보다 많아서':'그 뒤로는 제목만 커져서')+' 한빛일보를 끊었어요.':back?'한동안 끊었다가 다시 보기 시작했어요. 돌아와 줘서 고마워요.':'두 신문을 아직도 갖고 있어요.'}”`:
      missed?`“첫 신문에서 찾던 ${missed} 이야기${lost?'는 끝내 못 봤어요. 이제는 다른 신문을 봐요.':'를 언젠가 써 줄래요?'}”`:`“첫 호엔 하나도 빠짐없이 다 실렸죠. ${lost?'그 신문이 그리워요.':'그 신문을 보고 기자가 되고 싶었어요.'}”`
    const friends=Object.keys(people1).filter(k=>r.ties[k]>0)
    const x=i=>14+i*(332/17),y=v=>104-v*.9
    const medal=(k,name,value)=>`<li>${ic(k,name)}<b>${value}</b><small>${name}</small></li>`
    return `<div class="call-scene twilight farewell"><section><div class="dateline">한빛일보, 65세 은퇴</div>
      <h2>${back&&r.cash>=0?'독자가 다시 찾은 신문':r.trust>=70?r.cash>=0?'독자가 지켜 준 신문':'빚을 남기고 신뢰를 얻다':r.cash>100?'부유한 기자의 빈 책상':'잉크 냄새가 남은 밤'}</h2>
      <figure class="lifeline"><svg viewBox="0 0 360 122" role="img" aria-label="열여덟 호의 신뢰. ${records.map((q,i)=>`${i+1}호 ${q.trust}${q.ad?' 광고':''}`).join(', ')}">
        <path class="mark" d="M14 ${y(80)}H346"/><path class="area" d="M14 ${y(0)}L${records.map((q,i)=>x(i).toFixed(1)+' '+y(q.trust).toFixed(1)).join('L')}L346 ${y(0)}Z"/>
        <path class="line" d="M${records.map((q,i)=>x(i).toFixed(1)+' '+y(q.trust).toFixed(1)).join('L')}"/>
        ${records.map((q,i)=>`<circle class="${q.ad?'sold':q.policy==='type'?'loud':'kept'}" cx="${x(i).toFixed(1)}" cy="${y(q.trust).toFixed(1)}" r="${q.ad||q.policy==='type'?5.5:4}"/>`).join('')}
        <text x="14" y="120">24세</text><text x="346" y="120" text-anchor="end">65세</text></svg>
        <figcaption>${ic('heart')}내 신문을 믿은 독자${bribes?'<i class="dot sold"></i>광고':''}${records.some(q=>q.policy==='type')?'<i class="dot loud"></i>자극':''}</figcaption></figure>
      <div class="farewell-note">${letter}<br><b>가판대 앞의 학생, 지우 드림</b></div>
      <div class="faces">${friends.length?friends.map(k=>`<span>${artPortrait(k)}<small>${people1[k]}</small></span>`).join(''):'<p>불 꺼진 편집국에서 혼자 코트를 챙겼다.</p>'}</div>
      <div class="promise-line">${pay().role} 은퇴　·　연봉 ${money(pay().salary)}</div>
      <ul class="medals">${medal('target','목표',records.filter(q=>q.met).length+'/18')}${medal('back','되살린 이름',returned)}${medal('pen','지킨 약속',records.filter(q=>q.promiseKept).length+'/'+records.filter(q=>q.contact).length)}${medal('mail','광고',bribes)}${medal('home','집에서 저녁',homes)}${medal('paper','독자에게 답장',letters.length)}</ul>
      ${vitals(r)}
      <p class="last-scene">${homes>=3?'식탁에 따뜻한 국과 내 신문 한 부가 놓여 있다.':'꺼진 사무실을 나오자 마지막 취재처에서 전화가 울린다.'}${letters.length?' 서랍에는 「'+html(letters[0].letter)+'」 기사를 오려 보낸 감사 편지가 있다.':''}</p>
      <details class="unfold"><summary>${ic('paper')}책상에 남긴 신문</summary>${edition(heart)}<div class="next-acts">${action('page-save',ic('paper')+'<b>1면 저장</b>')}</div><p class="said" role="status"></p></details>
      ${wiped()}
      <h3>그날로 돌아가도 같은 기사를 쓰겠습니까?</h3>
      ${action('replay','같은 원고로 다시 살기','gold')}
      ${action('latest','최신 원고로 새 인생 시작','keep-cut')}
      <small>새 인생을 발행하면 이전 인생의 진행 기록이 바뀝니다.</small></section></div>`
  }
  const views={cover,extra:extraScene,call,desk,street,negotiation,night,rewind,end:farewell}
  function render(name,focus){
    const same=name===pageName,y=scrollY
    const offset=focus&&name==='extra'?stage.querySelector('.choice-scroll')?.scrollTop:0
    pageName=name
    if(!['cover','extra'].includes(name))resume=name
    stage.hidden=false;app.hidden=true
    document.title='기자의 인생 | 한빛일보'
    stage.innerHTML=`<div class="studio"><div class="ticker">
    ${name==='cover'?'<b>한빛일보　夜刊</b>':action('exit','‹　기자의 인생')}
    ${name==='cover'?'':`<span>${name==='extra'?'호외':`${Math.min(6,1+Math.floor((records.length-(['street','negotiation'].includes(name)?1:0))/3))}장　/　6장`}</span>`}
    ${action('audio',muted?'소리 켜기':'소리 끄기')}</div>
    ${globalThis.FEED_WARNING?`<p class="notice" role="alert">${html(FEED_STATUS)} <a href="">다시 불러오기</a></p>`:''}
    ${views[name]()}
    <div class="fineprint">${['rewind','end'].includes(name)?'출처 GenRank.com API　':''}${temp?'저장소를 사용할 수 없어 이 창을 닫으면 진행이 사라집니다.':'이 브라우저에만 저장돼요.'} ${name!=='cover'?'돈과 관계는 지어낸 이야기예요.':''} ${name==='cover'&&!globalThis.FEED_WARNING?html(FEED_STATUS):''}</div></div>`
    stopRub?.();stopRub=null
    if(name==='cover'){if(frontPaper)stopRub=mountRub(stage.querySelector('.rub-paper'),{names:missing,found:rubbed,sound:foley,find:catchName});markFront()}
    if(offset)stage.querySelector('.choice-scroll').scrollTop=offset
    const focused=focus&&stage.querySelector(`[data-job="${focus}"]`)
    if(focused)focused.focus({preventScroll:true})
    scrollTo(0,same?y:0)
    if(focused&&name==='extra'&&matchMedia('(max-width:700px)').matches)focused.scrollIntoView({block:'nearest'})
  }
  async function copyText(text){
    try{await navigator.clipboard.writeText(text)}catch{const a=document.createElement('textarea');a.value=text;stage.append(a);a.select();const ok=document.execCommand('copy');a.remove();if(!ok)return '복사가 막혀 있어요. 이 글을 직접 옮겨 주세요. '+text}
    return '복사했습니다. 붙여 넣어 보내세요.'
  }
  function said(text){if(extra&&pageName==='extra')extra.note=text;const p=stage.querySelector('.said');if(p)p.textContent=text}
  function leave(){
    hush()
    stage.hidden=true;stage.replaceChildren();app.hidden=false;app.classList.remove('later')
    document.title=BOARDS[boardIndex].title+', 마지막 두 장'
    scrollTo(0,0)
  }
  // 고정된 머리줄이 도착한 칸을 덮지 않게 그 아래에 맞춘다.
  function below(target){
    scrollBy(0,stage.querySelector(target).getBoundingClientRect().top-stage.querySelector('.folio-top').offsetHeight-8)
  }
  // 새 조합을 펼치면 시곗바늘이 한 시간을 돈다.
  function passHour(){
    setTimeout(()=>foley('hour'),300)
    if(calm())return
    const timing={duration:750,delay:300,easing:'cubic-bezier(.5,0,.2,1)',fill:'backwards'}
    stage.querySelector('.deadline .minute').animate([{rotate:'-360deg'},{rotate:'0deg'}],timing)
    stage.querySelector('.deadline .hour').animate([{rotate:(60+seen.length*30-30)+'deg'},{rotate:(60+seen.length*30)+'deg'}],timing)
    stage.querySelector('.deadline b').animate([{opacity:0,scale:1.5},{opacity:1,scale:1}],{duration:220,delay:900,easing:'ease-out',fill:'backwards'})
  }
  // 두 장이 바뀌면 광고 조건과 탐사할 이름도 새 조합에 맞춘다.
  function choose(next){
    picked=next
    if(ad&&picked.includes(pressFacts(board()).ban))ad=false
    if(picked.length===2&&policy==='lens'&&!estimate())rescue=''
  }
  function setPage(letter,slotIndex,held){
    const wire=stage.querySelector(`.wire[data-job="${letter}"]`),adding=!picked.includes(letter)
    const copy=adding&&!calm()&&(held?.copy??ghost(wire,wire.getBoundingClientRect()))
    let hour=false
    const next=picked.includes(letter)?picked.replace(letter,''):picked.length<2?picked+letter:slotIndex===0?letter+picked[1]:slotIndex===1?picked[0]+letter:picked[1]+letter
    if(next.length===2&&!seen.includes(sorted(next))){
      if(seen.length===3)return false
      seen.push(sorted(next));hour=true;saveLife()
    }
    choose(next)
    if(!held)foley(adding?'lift':'paper')
    render('desk',letter)
    if(picked.length===2&&innerWidth<=700)below('.typesetter')
    if(copy)flyPaper(stage,copy,stage.querySelector(`[data-job="slot${picked.indexOf(letter)}"]`),held?.at,()=>foley('drop'))
    if(hour)passHour()
    if(copy&&picked.length===2)for(const [i,line] of [...stage.querySelectorAll('.galley h3,.galley p')].entries())
      line.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 -2% 0 0)'}],{duration:260,delay:300+i*70,easing:'steps(9)',fill:'backwards'})
    return true
  }
  function printNow(){
    if(busy||pageName!=='desk'||picked.length!==2)return
    const result=estimate()
    if(!result)return
    const number=records.length+1,front=`<div class="front-name">한빛일보<span>제${number}호</span></div><h2>${headline(result.headline)}</h2><p>${result.kept.slice(0,9).map(html).join(', ')}</p>`
    busy=true
    // 연출 중에 창을 닫아도 발행한 호가 남도록 먼저 저장한다.
    records.push(result);evening='';follow=false;seen=[];saveLife()
    const done=()=>{
      busy=false;render('street')
      countUp(stage.querySelector('.newsstand .forecast'),()=>foley('tick'))
    }
    if(calm()){foley('print',.5);done()}
    else runPress(stage,{number,front,seconds:[1,10,18].includes(number)?2.4:1.5,sound:foley,done})
  }
  stage.addEventListener('submit',e=>{e.preventDefault();if(!busy)lookUp(new FormData(e.target).get('name')??'')})
  // 그리다 멈추면 빈 화면으로 두지 않는다. 낸 신문은 이미 저장돼 있다.
  window.addEventListener('error',e=>{
    if(!e.error||stage.hidden||stage.querySelector('.crash'))return
    busy=false;stage.insertAdjacentHTML('afterbegin','<p class="notice crash" role="alert">화면을 그리다 멈췄어요. 지금까지 낸 신문은 남아 있어요. <a href="">다시 열기</a></p>');scrollTo(0,0)
  })
  stage.addEventListener('click',e=>{
    const key=e.target.closest('[data-job]')?.dataset.job
    if(!key||busy)return
    if(key==='audio'){muted=!muted;e.target.textContent=muted?'소리 켜기':'소리 끄기';try{localStorage.setItem('press:muted',muted?'1':'0')}catch{}if(muted)hush();foley('paper');return}
    if(key==='exit')return render('cover')
    if(key==='lead'&&lead)return openExtra(leadBoard,null,'',true)
    if(key==='lookup'||key==='weekly'){
      const target=stage.querySelector(key==='lookup'?'#ask-name':'.week-pick')
      target.focus({preventScroll:true});target.scrollIntoView({block:'center'});return
    }
    if(key.startsWith('forecast-')&&weekly.act(key)){
      stage.querySelector('.week-pick').outerHTML=weekly.view()
      stage.querySelector('.week-pick')?.focus({preventScroll:true})
      const shortcut=stage.querySelector('[data-job="weekly"]')
      if(shortcut)shortcut.textContent=weekly.label()
      return
    }
    if(key==='page-save'){const i=pageName==='end'?heart:records.length-1;sharePaper(pagePaper(i),`한빛일보-제${i+1}호.png`).then(said);return}
    if(key==='page-dare'){const b=run[records.length-1],p=book().pair,t=tally(b,p),q='extra='+encodeURIComponent(boardKey(b))+'&p='+p
      copyText(`나는 AI 원고 두 장으로 ${t.total}명 가운데 ${t.kept.length}명을 실었다. 너는? ${online?location.origin+rootPath+'/?'+q:'기자의 인생, '+b.week+', '+b.question}`).then(said);return}
    if(key.startsWith('try-'))return lookUp(key.slice(4))
    if(/^(play|hunt)-/.test(key)){const x=key[0]==='p'?found[+key.slice(5)]:{board:frontPaper.board,item:key.slice(5)};return openExtra(x.board,null,x.item)}
    if(key.startsWith('sheet-')){const x=found[+key.slice(6)];sharePaper(paperImage({date:'이름 특보, '+x.weeks.at(-1).week+' 측정',headline:headlineOf(x),question:x.question,rows:x.weeks.map(w=>({label:day(w.week),by:w.by})),body:verdict(x),note:'AI 서비스 여섯 곳 가운데 이 이름을 말한 곳',serif:getComputedStyle(stage).getPropertyValue('--title')||'serif'}),`한빛일보-${x.name}.png`).then(said);return}
    if(key.startsWith('line-')){copyText(sentence(found[+key.slice(5)])).then(said);return}
    if(key==='cite-gone'){const x=traces(BOARDS,missing.find(y=>y.slug===caught).name).find(y=>y.item===caught&&y.slug===frontPaper.slug);copyText(sentence(x)).then(said);return}
    if(key==='keep-gone'){const x=missing.find(y=>y.slug===caught);watched=[{item:x.slug,slug:frontPaper.slug,name:x.name,week:frontPaper.to,by:0},...watched].slice(0,12);keepWatch();foley('drop');return render('cover')}
    if(key.startsWith('watch-')){const x=found[+key.slice(6)],w=x.weeks.at(-1);watched=[{item:x.item,slug:x.slug,name:x.name,week:w.week,by:w.by},...watched].slice(0,12);keepWatch();foley('drop');render('cover');stage.querySelector('.kept').scrollIntoView({block:'nearest'});return}
    if(key.startsWith('unwatch-')){watched.splice(+key.slice(8),1);keepWatch();foley('paper');return render('cover')}
    if(key==='extra')return openExtra(extraBoard(BOARDS))
    if(key.startsWith('past-')){
      const issue=past.find(([b])=>boardKey(b)===key.slice(5))
      if(issue)openExtra(issue[0])
      return
    }
    if(key==='guess-yes'||key==='guess-no'){
      const answer=key==='guess-yes'?'나온다':'빠진다'
      extra.guess=extra.guess===answer?'':answer
      return render('extra',key)
    }
    if(key.startsWith('x-')){
      const l=key.slice(2),removing=extra.pick.includes(l)
      extra.pick=removing?extra.pick.replace(l,''):(extra.pick+l).slice(-2)
      foley(removing?'paper':'drop');render('extra',key)
      stage.querySelector(`[data-job="${key}"]`).classList.add('moved')
      return
    }
    if(key==='extra-print')return printExtra()
    if(key==='extra-again')return openExtra(extra.b,extra.rival,extra.hunt,extra.guided)
    if(key==='extra-save'){sharePaper(extraPaper(),`한빛일보-호외-${extra.b.week}.png`).then(said);return}
    if(key==='extra-dare'||key==='extra-cite'){const t=tally(extra.b,extra.pick),link=extraLink()
      copyText(key==='extra-dare'?`나는 AI 원고 두 장으로 ${t.total}명 가운데 ${t.kept.length}명을 실었다. 너는? ${link||'기자의 인생 호외, '+extra.b.week+', '+extra.b.question}`:
        `“${extra.b.question}”\n${extra.b.week}에 AI 서비스 여섯 곳에 물은 답 가운데 두 곳(${extra.b.pages.filter(p=>extra.pick.includes(p.letter)).map(p=>p.service).join(', ')})의 이름: ${t.kept.map(x=>x[1]).join(', ')}\n빠진 이름: ${t.missing.map(x=>x[1]).join(', ')||'없음'}\n${[extraFindings().text,'출처: GenRank.com https://www.genrank.com/ko-kr/q/'+extra.b.slug].filter(Boolean).join('\n')}`).then(said);return}
    if(key==='phone'){heard=true;foley('phone');return render(resume)}
    if(key==='answer'){look=glance=null;helpOpen=false;why='';ad=false;contact='';picked='';rescue='';policy='honest';foley('paper');return render('desk')}
    if(/^[A-F]$/.test(key))return setPage(key)
    if(key.startsWith('slot')){
      const letter=picked[Number(key.at(-1))]
      if(letter)return setPage(letter)
      return stage.querySelector('.wire:not(.placed):enabled').focus()
    }
    if(key.startsWith('swap-')){
      rescue='';choose(key.slice(5));foley('paper');render('desk')
      stage.querySelector('.galley').scrollIntoView({block:'center'})
      return
    }
    if(key==='to-copy'||key==='to-print'){
      const spot=key==='to-copy'?'.wires':'.typesetter',target=stage.querySelector(spot)
      target.tabIndex=-1
      target.focus({preventScroll:true})
      return below(spot)
    }
    if(key.startsWith('why-')){why=why===key.slice(4)?'':key.slice(4);return render(pageName,key)}
    if(key.startsWith('rescue-')){rescue=lifeIssue(run,records,picked,'honest').missing[+key.slice(7)];foley('paper');return render('desk',key)}
    if(key==='follow'){follow=!follow;foley('paper');return render('desk','follow')}
    if(key==='ad'){ad=!ad;foley('drop');return render('desk','ad')}
    if(key.startsWith('call-')){
      dial=key.slice(5);foley('phone')
      const c=contactsFor(records).find(x=>x.id===dial)
      const pair=rivalCalls(records.length+1)
      const other=pair?.slice(0,2).includes(dial)?pair[dial===pair[0]?1:0]:''
      stage.insertAdjacentHTML('beforeend',`<dialog class="person-panel" aria-label="취재 수첩">${artPortrait(dial)}<h2>${html(c.name)}</h2>
      <p>“${html(c.line)}”</p><p class="terms"><b>${html(c.condition)}</b> ${gain(c.unit==='현금'?'coin':'heart',c.reward)}<br>어기면 ${gain(c.unit==='현금'?'coin':'heart',-c.loss)}</p>${dial==='ads'?'<p>‘광고 받기’도 눌러야 해요.</p>':''}${other?`<p>${people1[other]} 쪽과는 멀어져요.${other==='ads'?' 광고도 받을 수 없어요.':''}</p>`:''}${action('promise',dial===contact?'약속 취소':contact?'기존 약속 대신 수락':'약속하기','gold')} ${action('hangup','끊기')}</dialog>`)
      const person=stage.querySelector('dialog')
      person.addEventListener('close',()=>person.remove())
      person.showModal()
      return
    }
    if(key==='promise'||key==='hangup'){
      stage.querySelector('dialog').close()
      if(key==='promise'){
        contact=contact===dial?'':dial
        render('desk','call-'+dial)
        if(contact==='ads'&&!ad)stage.querySelector('.deal')?.scrollIntoView({block:'center'})
        return
      }
      return
    }
    if(Object.hasOwn(marks,key)){policy=key;rescue='';foley('drop');return render('desk',key)}
    if(key==='print')return printNow()
    if(key.startsWith('offer-')){
      offer=key.slice(6)
      foley('paper')
      return render('negotiation',key)
    }
    if(key==='sign'&&pageName==='negotiation'){
      choices.push(offer);offer='base'
      if(records.length<18)evening='pending'
      saveLife()
      if(evening)return render('night')
    }
    if(pageName==='night'&&(key==='night-home'||key==='night-work')){
      evening=key.slice(6);saveLife();foley('paper');return render('call')
    }
    if(key==='next'||key==='sign'){
      if(pay().review){foley('paper');return render('negotiation')}
      foley(records.length===18?'rewind':'phone')
      return render(records.length===18?'rewind':'call')
    }
    if(key==='rewind'){
      const stops=turningPoints()
      if(calm()){foley('rewind');memory.push(stops[memory.length]);return render('rewind')}
      busy=true
      const sheets=records.map((r,i)=>{
        const {age,caller,quote}=lifeBrief(run,records.slice(0,i))
        return {age,kind:r.ad?'sold':r.saved?'dug':'',front:`<small>한빛일보　제${i+1}호</small><b>${html(r.headline)}</b>`,
          voice:`<b>${html(caller)}</b>“${html(quote)}”<small>${memoir(i)}</small>`}
      })
      return runLantern(stage,{sheets,stops,sound:foley,done:()=>{busy=false;memory=stops;render('rewind')}})
    }
    if(key.startsWith('remember-')){heart=Number(key.split('-')[1]);saveLife();return render('end')}
    if(key==='replay'||key==='latest'){
      if(key==='latest')run=recent
      records=[];memory=[];choices=[];seen=[];offer='base';heart=-1;evening='';follow=false;return render('call')
    }
  })
  stage.addEventListener('toggle',e=>{if(e.target.matches('.ledger-more'))ledgerOpen=e.target.open;if(e.target.matches('.helpers:has(>summary:not([hidden]))'))helpOpen=e.target.open},true)
  // 손가락으로는 화면을 넘겨야 하므로 끌기는 마우스와 펜에서만 받는다. 손가락은 눌러서 고른다.
  stage.addEventListener('pointerdown',e=>{
    const wire=e.target.closest('.wire:enabled')
    if(pageName!=='desk'||!wire||busy||e.button||e.pointerType==='touch')return
    const letter=wire.dataset.job,desk=node=>node?.closest('.typesetter')
    carryPaper(stage,wire,e,{lift:()=>foley('lift'),
      over:node=>stage.querySelector('.chase')?.classList.toggle('waiting',!!desk(node)),
      drop:(node,copy,at)=>{
        if(!desk(node)||picked.includes(letter))return false
        const slot=node.closest('.typeslot')
        return setPage(letter,slot?Number(slot.dataset.job.at(-1)):undefined,{copy,at})
      }})
  })
  let grab
  stage.addEventListener('pointerdown',e=>{
    const lever=e.target.closest('.lever:enabled,.reverse')
    if(!lever)return
    grab={y:e.clientY,el:lever,sign:lever.matches('.reverse')?-1:1}
    lever.setPointerCapture(e.pointerId)
  })
  stage.addEventListener('pointermove',e=>{
    if(grab)grab.el.style.setProperty('--pull',Math.max(0,Math.min(68,grab.sign*(e.clientY-grab.y)))+'deg')
  })
  for(const ev of ['pointercancel','pointerup','lostpointercapture'])stage.addEventListener(ev,()=>{
    if(grab)grab.el.style.removeProperty('--pull')
    grab=null
  })
  const isRoot=()=>online?location.pathname===rootPath+'/':!location.hash
  function lobby(){
    const brand=app.querySelector('.brand')
    if(brand&&!brand.querySelector('button'))brand.innerHTML=action('back','‹ 기자의 인생','life-back')
  }
  app.addEventListener('click',e=>{
    if(e.target.closest('.life-back')&&canLeave())render('cover')
  })
  new MutationObserver(lobby).observe(app,{childList:true})
  lobby()
  // 도전장 주소로 들어오면 같은 원고의 호외를 바로 연다. 모르는 판이면 표지를 보여 준다.
  function invited(){
    const q=new URLSearchParams(online?location.search:''),b=BOARDS.findLast(x=>x.revision.startsWith('api-')&&boardKey(x)===q.get('extra')),p=q.get('p')??''
    if(!b){if(q.get('name')){lookUp(q.get('name'),true);return true}if(q.get('extra'))notice='받은 도전장의 원고를 찾지 못했어요. 아래에서 '+edge+'로 겨뤄 보세요.';return false}
    openExtra(b,/^[A-F]{2}$/.test(p)&&p[0]!==p[1]&&[...p].every(l=>b.pages.some(x=>x.letter===l))?[...p].sort().join(''):null);return true
  }
  if(isRoot()&&!invited())render('cover')
  window.addEventListener('popstate',()=>{if(isRoot())render('cover');else if(!stage.hidden)leave()})
}
mountLife()
