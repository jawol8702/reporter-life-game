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
  const people={press:'인쇄소',ads:'광고주',reporter:'취재팀',senior:'윤서',politics:'한 의원',junior:'지우'}
  const init={cash:60,trust:50,ties:{press:0,ads:0,reporter:0,senior:0,junior:0,politics:0}}
  const byId=b=>b.week+'/'+b.slug+'/'+b.revision
  const num=n=>(n>0?'+':'')+n
  const html=s=>safeText(String(s))
  const joinNames=a=>a.map(html).join(' · ')||'없음'
  const action=(key,label,cls='',disabled=false)=>`<button type="button" class="${cls}" data-job="${key}" ${disabled?'disabled':''}>${label}</button>`
  const art=k=>`<span class="prop">${deskArt(k)}</span>`
  const sourceFor=b=>`<div class="citeline">출처 GenRank.com API · ${b.week} 측정　${archiveLink({...b,question:'원본 보기'})}</div>`
  let run=recent,records=[],pageName='cover',resume='call',picked='',policy='honest',rescue='',temp=false
  let ad=false,contact='',dial='',memory=[],heart=-1,heard=false,busy=false,muted=false
  const book=()=>records.at(-1)||init
  const shift=()=>lifeBrief(run,records)
  const board=()=>run[records.length]
  const estimate=()=>lifeIssue(run,records,picked,policy,rescue,ad,contact)
  function saveLife(){
    try{
      if(!temp)localStorage.setItem(slot,JSON.stringify({keys:run.slice(0,9).map(byId),editions:records.map(x=>[x.pair,x.policy,x.saved,x.ad,x.contact]),heart}))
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
      if(records.length)resume=heart<0?'street':'end'
    }
  }catch{run=recent;records=[];temp=true}
  function foley(kind){
    if(muted||!window.AudioContext)return
    audioContext??=new AudioContext()
    const ctx=audioContext
    if(ctx.state==='suspended')ctx.resume()
    const bell=kind==='phone'
    const beats=bell?[0,.09,.18,.38,.47]:kind==='print'?[0,.07,.14,.24,.32,.43,.55,.7]:[0,.045]
    beats.forEach((delay,i)=>{
      const osc=ctx.createOscillator(),amp=ctx.createGain(),start=ctx.currentTime+delay
      osc.type=bell?'sine':kind==='paper'?'sawtooth':'triangle'
      const hz=bell?680+210*(i%2):kind==='paper'?440:kind==='rewind'?140:186+(i%2)*60
      osc.frequency.setValueAtTime(hz,start)
      osc.frequency.exponentialRampToValueAtTime(bell?hz*.98:kind==='rewind'?620:40,start+.11)
      amp.gain.setValueAtTime(bell?.038:kind==='paper'?.022:.12,start)
      amp.gain.exponentialRampToValueAtTime(.0001,start+(bell?.24:.12))
      osc.connect(amp).connect(ctx.destination);osc.start(start);osc.stop(start+.26)
    })
  }
  function cover(){
    const open=records.length||heard
    return `<div class="life-cover">
      <div class="title-copy"><div class="dateline">서울　 /　 밤 11시 40분　 /　 사회부</div>
      <h1>기자의 <em>인생</em></h1>
      <p class="lure">“첫 기사야. 누구를 남길래?”</p>
      <p>AI 원고 여섯 장, 내 지면은 두 칸.<br>오늘 지운 이름이 훗날 다시 돌아온다.</p>
      <div class="life-rule">24세 수습기자부터 65세 은퇴까지　·　18번의 마감</div>
      ${action('phone',open?(heart>=0?'은퇴한 내 기사 보기':'내 인생 이어하기')+'　→':'수화기 들기　→','gold take-call')}
      ${records.length?`<small>제${records.length}호까지 발행 · 잔액 ${book().cash}만 원 · 평판 ${book().trust}</small>`:''}
      </div>
      <button type="button" data-job="phone" class="phone-still" aria-label="수화기 들기">
        <span class="memo-slip">한빛일보　 취재수첩<br><i>${open?'마감 기록':'첫 출근'}　/　사회부</i></span>
        ${art('phone')}<span class="env">${art('pen')}</span>
      </button></div>
      <div class="mode-rail">${action('weekly','<b>주간 편집국</b><span>내 제목으로 신문 발행　↗</span>')}${action('classic','<b>마지막 두 장</b><span>한 판 퍼즐 · 튜토리얼　↗</span>')}</div>
      <div class="citeline">출처 GenRank.com API　${archiveLink({...run[0],question:"첫 원고 보기"})}　 인물 간 거래와 수입·평판·조회수는 게임 속 설정입니다.</div>`
  }
  function call(){
    const brief=shift(),n=records.length,b=board(),old=records[n-9]
    return `<div class="call-scene">
      <div class="ringing">${art('phone')}<span>통화 중　·　${html(brief.caller)}</span></div>
      <div class="call-paper"><div class="dateline">제${n+1}호　 /　 ${brief.age}세　 /　 ${html(brief.role)}</div>
      <h2>${html(brief.quote)}</h2>
      ${old?`<p>내가 썼던 제${n-8}호　<strong>${html(old.headline)}</strong><br>그때 빠진 이름　${joinNames(old.missing)}</p>`:''}
      <p>${html(b.question)}</p>
      <div class="goal-slip">${html(brief.goal)}　<b>${html(brief.prize)}</b></div>
      <p>${!n?'AI 여섯 곳의 원고 중 두 장을 고르세요. 다른 이름을 많이 실을수록 독자가 늘어요. 18번의 마감 동안 잔액과 평판을 함께 지켜 보세요.':'취재수첩에 남은 돈 '+book().cash+'만 원 · 평판 '+book().trust}</p>
      ${action('answer','원고 펼치기　→','gold')}${sourceFor(b)}</div></div>`
  }
  function forecast(r,old,label){
    const diff=d=>`<strong class="${d<0?'debit':'credit'}">${num(d)}</strong>`
    return `<div class="forecast" aria-live="polite"><div class="cash-row"><b>${label}</b>
      <span>순수입 ${diff(r.delta)}만</span><span>잔액 <b>${r.cash}만 원</b></span>
      <span>평판 <b>${r.trust}</b> (${diff(r.change)})</span></div>
      <div class="tie-row">${Object.entries(people).filter(([k])=>!['ads','politics','junior'].includes(k)||records.length+(label==='결산'?0:1)>={ads:4,politics:7,junior:10}[k]).map(([k,v])=>`<span>${v}　${num(old.ties[k])} → ${diff(r.ties[k])}</span>`).join('')}</div>
      ${r.perks.length?`<small>${r.perks.map(html).join(' · ')}</small>`:''}</div>`
  }
  const artPortrait=id=>`<span class="portrait">${portraitArt(id)}</span>`
  function trades(b,r){
    const swaps=[]
    for(const letter of picked)for(const {letter:alt} of b.pages){
      if(picked.includes(alt))continue
      const pair=picked.replace(letter,alt).split('').sort().join('')
      const choice=lifeIssue(run,records,pair,policy,'',ad,contact)
      const plus=choice?.kept.filter(x=>!r.kept.includes(x))
      const minus=choice&&r.kept.filter(x=>!choice.kept.includes(x))
      swaps.push(action('swap-'+pair,`<b>${letter} → ${alt}　${pair}</b>${choice?`순수입 ${num(choice.delta)}만 · 평판 ${num(choice.change)}<small>추가　${joinNames(plus)}<br>빠짐　${joinNames(minus)}</small>`:'현재 계약이나 기사 조건에 맞지 않아요'}`,'',!choice))
    }
    return `<details class="trade-list"><summary>한 장 바꾸면 누가 남을까?　8가지 비교</summary><p>누르면 해당 조합으로 바뀝니다. 탐사 대상은 첫 누락으로 다시 맞춥니다.</p>${swaps.join('')}</details>`
  }
  function desk(){
    const n=records.length,brief=shift(),b=board(),{ban,rare}=pressFacts(b),prev=book()
    const full=picked.length===2
    const check=full&&lifeIssue(run,records,picked,'honest')
    let r=full&&estimate()
    if(full&&!r){policy='honest';rescue='';r=check}
    const pages=b.pages.map(p=>{
      const letter=p.letter,chosen=picked.includes(letter)
      return `<button type="button" data-job="${letter}" draggable="true" aria-pressed="${chosen}" class="wire ${chosen?'placed':''}">
        <span class="wire-tag"><b>${letter}</b> ${html(p.service)}<i>${chosen?'조판 중':p.items.length+'개'}</i></span>
        <span>${p.items.map(x=>rare.includes(x.name)?`<u>${html(printedName(x))}</u>`:html(printedName(x))).join(' · ')}</span></button>`
    }).join('')
    const slots=[0,1].map(i=>action('slot'+i,picked[i]?`<b>${picked[i]}</b> 빼기 ×`:`${i+1}번 칸 ＋`,'typeslot')).join('')
    const policies=Object.entries(marks).map(([k,v],i)=>{
      const alt=full&&lifeIssue(run,records,picked,k,'',ad,contact)
      const help=['사실 위주','누락과 20만 필요','조회수 높이기'][i]
      return action(k,`${art(['pen','lens','type'][i])}<b>${v}</b><small>${alt?num(alt.delta)+'만 · 평판 '+num(alt.change):help}</small>`,'tool '+(policy===k?'chosen':''),!alt)
    }).join('')
    return `<div class="folio-top"><span>제${n+1}호　 ${brief.age}세 · ${html(brief.role)}</span><strong>${html(brief.goal)}　${html(brief.prize)}</strong></div>
    <div class="workspace"><section class="wires"><h2>${html(b.question)}</h2>
    <p>${full?'먼저 고른 원고부터 교체돼요. 밑줄은 이 장에만 있는 이름입니다.':'여섯 장 중 두 장을 누르거나 조판대에 끌어 놓으세요.'}</p>
    <div class="wire-stack">${pages}</div>${sourceFor(b)}
    <div class="address-list">${contactsFor(records).map(c=>action('call-'+c.id,artPortrait(c.id)+'<span>'+html(c.name)+'</span>',c.id===contact?'selected-friend':'')).join('')}</div>
    <small>${contact?'통화 약속 중 · '+html(contactsFor(records).find(c=>c.id===contact).effect):'취재 수첩　·　한 사람을 눌러 도움을 청할 수 있어요.'}</small></section>
    <section class="typesetter"><div class="chase">${slots}</div>
    <div class="galley">${full?`<h3>${html(r.headline)}</h3>
      <p>두 원고에서 ${b.pages.filter(p=>picked.includes(p.letter)).reduce((n,p)=>n+p.items.length,0)-check.kept.length}개 겹침 · ${r.kept.length}개 수록<br>빠짐　${joinNames(r.missing)}</p>
      ${r.echo.length?`<p>${n>=9?'되살린 이름':'다시 등장'}　${joinNames(r.echo)}</p>`:''}`:
      `<h3>${picked?'한 장 더 고르세요':'오늘의 1면'}</h3><p>같은 이름은 한 번만 인쇄됩니다. 방침을 고르기 전까지는 스트레이트로 계산합니다.</p>`}</div>
    <div class="toolshelf">${policies}</div>
    ${policy==='lens'?`<label>취재로 살릴 이름　<select id="rescue">${check.missing.map((s,i)=>`<option value="${i}" ${r.saved===s?'selected':''}>${html(s)}</option>`).join('')}</select></label>`:''}
    ${n>=3?`<div class="deal">${action('ad',art('bribe')+(ad?'계약 취소':'광고 받기'),'accept'+(ad?' chosen':''),picked.includes(ban))}
      <div><b>장 사장</b>　“${ban} 원고를 빼면 ${45+10*Math.sign(prev.ties.ads)}만 원 드리죠.”<br><span>${picked.includes(ban)?ban+' 선택 중 · 교체해야 수락 가능':ad?'광고 계약 중 · 평판 −16':'수락 시 평판 −16 · 거절 가능'}</span></div></div>`:''}
    <div class="rack">${full?forecast(r,prev,r.met?'목표 달성 예상':'예상 결산'):forecast({...prev,delta:0,change:0,perks:[]},prev,'현재 장부')}
    ${action('print',art('lever')+'<b>인쇄하기</b>','lever',!full)}</div>
    <small>${!full?'두 장을 골라 순수입과 인맥 변화를 비교하세요.':`예상 조회 ${r.views.toLocaleString('ko-KR')}회 · ${marks[policy]} · 손잡이를 당기면 확정`}</small>
    ${full?trades(b,r):''}
    <details><summary>수입과 인맥 계산법</summary><p>스트레이트는 사실 위주로, 탐사는 누락된 한 이름을 더 취재합니다. 자극적인 제목은 조회 3천 회를 더 얻습니다. 조회 100회당 1만 원, 기본 인쇄비 55만 원. 추가 취재에는 20만 원과 빠진 이름이 필요합니다. 큰 활자로 조회수를 늘리거나 봉투를 받으면 평판이 떨어질 수 있어요. 인맥은 −3부터 +3까지입니다. 다음 호에 인쇄비와 취재비는 최대 5만 원, 봉투는 10만 원까지 달라집니다. 적자여도 계속할 수 있습니다.</p></details></section></div>`
  }
  function edition(i){
    const r=records[i],b=run[i],bio=lifeBrief(run,records.slice(0,i))
    return `<article class="cutting">
      <div class="cut-date">한빛일보　 /　 제${i+1}호　　${bio.age}세 · ${bio.role}</div>
      <h2>${html(r.headline)}</h2><p>${html(b.question)}</p>
      <div class="cut-names">${joinNames(r.kept)}</div>
      <p><b>빠진 이름</b>　${joinNames(r.missing)}</p>
      <p><b>${r.pair} · ${marks[r.policy]}${r.ad?" · 광고 수락":""}</b>　조회 ${r.views.toLocaleString('ko-KR')}회</p>
      ${i>=9?`<p class="recovered">제${i-8}호에서 빠졌다가 되살린 이름　${r.echo.map(name=>{
        const from=b.pages.filter(p=>r.pair.includes(p.letter)&&p.items.some(x=>x.name===name)).map(p=>p.letter)
        return html(name)+' ('+(from.join('·')||'추가 취재')+')'
      }).join(' · ')||'없음'}</p>`:''}
      ${sourceFor(b)}</article>`
  }
  function street(){
    const i=records.length-1,r=book(),before=records[i-1]||init
    const voices={warm:'순자 씨가 웃으며 갓 들어온 신문을 흔든다. 가판대 앞에 줄이 늘어선다.',quiet:'단골이 걸음을 멈추고 내 기사를 한 줄씩 읽는다.',cold:'사람들은 제목만 보고 돌아섰다. 순자 씨가 남은 신문을 다시 묶는다.'}
    return `<div class="newsstand">
    <div class="street-art">${streetScene(r.mood,i+1)}<p>${voices[r.mood]}</p></div>
    <div class="street-bottom">${edition(i)}<section>
    <h2>${r.met?'이번 호 편집 목표 달성':'이번 호 편집 목표 미달'}</h2><p>${html(lifeBrief(run,records.slice(0,i)).goal)}</p>
    ${forecast(r,before,'결산')}
    ${action('next',i===17?'마지막 퇴근길　→':`${shift().age}세로　·　다음 전화 받기 →`,'gold')}</section></div></div>`
  }
  function rewind(){
    const i=memory.at(-1)
    const r=records[i],brief=r&&lifeBrief(run,records.slice(0,i))
    return `<div class="call-scene twilight"><section>${r?edition(i):art('press')}</section>
      <section><div class="dateline">65세　 /　 마지막 퇴근길</div>
      <h2>${r?html(brief.caller)+'의 목소리':'윤전기가 멈췄다.'}</h2>
      <p>${r?'“'+html(brief.quote)+'”':'42년 동안 찍어 낸 신문 사이로, 세 번의 밤이 스쳐 간다. 손잡이를 거꾸로 돌려 보자.'}</p>
      ${r?`<p>그날의 순수입 ${num(r.delta)}만 원 · 평판 ${num(r.change)}<br>${r.ad?'서랍 속에 남은 누런 봉투 하나.':r.saved?html(r.saved)+' 기사를 살린 밤.':r.met?'누군가와의 약속을 지켰다.':'그날은 약속보다 다른 일이 먼저였다.'}</p>`:''}
      ${memory.length<3?action('rewind',art('lever')+'손잡이 되감기　'+memory.length+' / 3','reverse'):`<h3>책상 위에 남길 신문 한 장은?</h3>${memory.map(k=>action('remember-'+k,`제${k+1}호　${html(records[k].headline)}`,'keep-cut')).join('')}`}
      </section></div>`
  }
  function farewell(){
    const r=book(),bribes=records.filter(x=>x.ad).length
    const friends=Object.keys(people).filter(k=>r.ties[k]>0).map(k=>({press:'오 반장',ads:'장 사장',reporter:'취재팀',senior:'윤서',junior:'지우',politics:'한 의원'}[k]))
    return `<div class="call-scene twilight">${edition(heart)}<section><div class="dateline">한빛일보　 /　 65세 은퇴</div>
      <h2>${r.trust>=70?r.cash>=0?'독자가 지켜 준 신문':'빚을 남기고 신뢰를 얻다':r.cash>100?'부유한 기자의 빈 책상':'잉크 냄새가 남은 밤'}</h2>
      <p>${friends.length?friends.join(' · ')+'의 편지가 책상에 남아 있다.':'불 꺼진 편집국에서 혼자 코트를 챙겼다.'}</p>
      <p>18번의 마감. ${records.filter(x=>x.met).length}번의 편집 목표를 이뤘고, ${bribes?'봉투를 '+bribes+'번 받았다.':'봉투는 한 번도 받지 않았다.'}<br>마지막 잔액 ${r.cash}만 원 · 평판 ${r.trust}</p>
      <h3>그날로 돌아가도 같은 기사를 쓰겠습니까?</h3>
      ${action('replay','같은 원고로 다시 살기','gold')}
      ${action('latest','최신 원고로 새 인생 시작','keep-cut')}
      <small>새 인생을 발행하면 이전 인생의 진행 기록이 바뀝니다.</small></section></div>`
  }
  const views={cover,call,desk,street,rewind,end:farewell}
  function render(name,focus){
    const same=name===pageName,y=scrollY
    pageName=name
    if(name!=='cover')resume=name
    stage.hidden=false;app.hidden=true
    document.title='기자의 인생 · 한빛일보'
    stage.innerHTML=`<div class="studio"><div class="ticker">
    ${name==='cover'?'<b>한빛일보　夜刊</b>':action('exit','‹　기자의 인생')}
    <span>${name==='cover'?'특집호　 ·　 01—18':`${Math.min(6,1+Math.floor((records.length-(name==='street'?1:0))/3))}장　/　6장`}</span>
    ${action('audio',muted?'소리 켜기':'소리 끄기')}</div>
    ${views[name]()}
    <div class="fineprint">${['rewind','end'].includes(name)?'출처 GenRank.com API　':''}${temp?'저장소를 사용할 수 없어 이 창을 닫으면 진행이 사라집니다.':'발행할 때 이 브라우저에만 저장합니다.'} ${name!=='cover'?'게임 속 나이·수익·관계는 가상입니다.':''} ${html(/실패|없습니다|오류|지연|유지/.test(FEED_STATUS)?FEED_STATUS:'')}</div></div>`
    if(focus)stage.querySelector(`[data-job="${focus}"]`)?.focus({preventScroll:true})
    scrollTo(0,same?y:0)
  }
  function leave(){
    stage.hidden=true;stage.replaceChildren();app.hidden=false
    document.title=BOARDS[boardIndex].title+' · 마지막 두 장'
    scrollTo(0,0)
  }
  function setPage(letter,slotIndex){
    if(picked.includes(letter))picked=picked.replace(letter,'')
    else if(picked.length===2)picked=slotIndex===0?letter+picked[1]:picked[1]+letter
    else picked+=letter
    if(ad&&picked.includes(pressFacts(board()).ban))ad=false
    rescue='';policy='honest'
    foley('paper')
    render('desk',letter)
    if(picked.length===2&&innerWidth<=700)stage.querySelector('.typesetter').scrollIntoView({block:'nearest'})
  }
  function printNow(){
    if(busy||pageName!=='desk'||picked.length!==2)return
    const result=estimate()
    if(!result)return
    busy=true;foley('print')
    stage.classList.add('printing')
    stage.insertAdjacentHTML('beforeend',`<div class="printing-now">${art('press')}<b>제${records.length+1}호 인쇄 중</b></div>`)
    const finish=()=>{
      records.push(result);saveLife()
      stage.classList.remove('printing')
      busy=false
      render('street')
    }
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish()
    else setTimeout(finish,920)
  }
  stage.addEventListener('click',e=>{
    const key=e.target.closest('[data-job]')?.dataset.job
    if(!key||busy)return
    if(key==='audio'){muted=!muted;e.target.textContent=muted?'소리 켜기':'소리 끄기';foley('paper');return}
    if(key==='classic'||key==='weekly'){leave();if(key==='weekly')newsroom();return}
    if(key==='exit')return render('cover')
    if(key==='phone'){heard=true;foley('phone');return render(resume)}
    if(key==='answer'){ad=false;contact='';picked='';rescue='';policy='honest';foley('paper');return render('desk')}
    if(/^[A-F]$/.test(key))return setPage(key)
    if(key.startsWith('slot')){
      const letter=picked[Number(key.at(-1))]
      if(letter)return setPage(letter)
      return stage.querySelector('.wire:not(.placed)').focus()
    }
    if(key.startsWith('swap-')){
      picked=key.slice(5);rescue='';foley('paper');render('desk')
      stage.querySelector('.galley').scrollIntoView({block:'center'})
      return
    }
    if(key==='ad'){ad=!ad;foley('paper');return render('desk','ad')}
    if(key.startsWith('call-')){
      dial=key.slice(5);foley('phone')
      const c=contactsFor(records).find(x=>x.id===dial)
      stage.insertAdjacentHTML('beforeend',`<dialog class="person-panel" aria-label="취재 수첩">${artPortrait(dial)}<h2>${html(c.name)}</h2>
      <p>“${html(c.line)}”</p><p>${html(c.effect)}</p>${action('promise',dial===contact?'약속 취소':contact?'기존 약속 대신 수락':'약속하기','gold')} ${action('hangup','끊기')}</dialog>`)
      const person=stage.querySelector('dialog')
      person.addEventListener('close',()=>person.remove())
      person.showModal()
      return
    }
    if(key==='promise'||key==='hangup'){
      stage.querySelector('dialog').close()
      if(key==='promise'){contact=contact===dial?'':dial;return render('desk','call-'+dial)}
      return
    }
    if(Object.hasOwn(marks,key)){policy=key;rescue='';foley('paper');return render('desk',key)}
    if(key==='print')return printNow()
    if(key==='next'){
      foley(records.length===18?'rewind':'phone')
      return render(records.length===18?'rewind':'call')
    }
    if(key==='rewind'){
      foley('rewind')
      const pivot=records.slice(1,17).reduce((best,r,i)=>Math.abs(r.change)>Math.abs(records[best].change)?i+1:best,9)
      memory.push([17,pivot,0][memory.length])
      return render('rewind')
    }
    if(key.startsWith('remember-')){heart=Number(key.split('-')[1]);saveLife();return render('end')}
    if(key==='replay'||key==='latest'){
      if(key==='latest')run=recent
      records=[];memory=[];heart=-1;return render('call')
    }
  })
  stage.addEventListener('change',e=>{
    if(e.target.id!=='rescue')return
    rescue=e.target.selectedOptions[0].textContent
    render('desk')
    stage.querySelector('#rescue').focus({preventScroll:true})
  })
  stage.addEventListener('dragstart',e=>{
    const el=e.target.closest('.wire')
    if(el)e.dataTransfer.setData('text/plain',el.dataset.job)
  })
  stage.addEventListener('dragover',e=>{if(e.target.closest('.typeslot'))e.preventDefault()})
  stage.addEventListener('drop',e=>{
    e.preventDefault()
    const dest=e.target.closest('.typeslot'),l=e.dataTransfer.getData('text/plain')
    if(dest&&/^[A-F]$/.test(l)&&!picked.includes(l))setPage(l,Number(dest.dataset.job.at(-1)))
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
  if(isRoot())render('cover')
  window.addEventListener('popstate',()=>{if(isRoot())render('cover');else if(!stage.hidden)leave()})
}
mountLife()
