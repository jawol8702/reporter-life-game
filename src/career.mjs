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
  const styles={honest:'사실만 간결하게 씁니다. 추가 비용이 없고 독자에게 무난합니다.',lens:'빠진 이름 하나를 더 취재해 싣습니다. 취재비 20만 원이 들고 신뢰가 가장 많이 오릅니다.',
    type:'제목으로 눈길을 끌어 조회가 3천 회 늘지만 신뢰가 크게 떨어집니다. 거듭 쓰면 조회도 줄고 정기구독이 끊깁니다.'}
  const people={press:'인쇄소',ads:'광고주',reporter:'취재팀',senior:'윤서',politics:'한 의원',junior:'지우'}
  const init={cash:60,trust:50,ties:{press:0,ads:0,reporter:0,senior:0,junior:0,politics:0}}
  const byId=b=>b.week+'/'+b.slug+'/'+b.revision
  const num=n=>(n>0?'+':'')+n
  const html=s=>safeText(String(s))
  const headline=s=>html(s).replace(/\S+·\S+/gu,'<span class="by-name">$&</span>')
  const joinNames=a=>a.map(html).join(' · ')||'없음'
  const action=(key,label,cls='',disabled=false)=>`<button type="button" class="${cls}" data-job="${key}" ${disabled?'disabled':''}>${label}</button>`
  const art=k=>`<span class="prop">${deskArt(k)}</span>`
  const sourceFor=b=>`<div class="citeline">출처 GenRank.com API · ${b.week} 측정　${archiveLink({...b,question:'원본 보기'})}</div>`
  let run=recent,records=[],pageName='cover',resume='call',picked='',policy='honest',rescue='',temp=false
  // 이번 호에 펼쳐 본 조합. 처음 한 번과 교체 두 번까지다. 새로고침하거나 표지에 다녀와도 마감 시각이 되돌아가지 않게 저장한다.
  let seen=[]
  const sorted=s=>[...s].sort().join(''),reachable=letter=>seen.length<3||picked.length<2&&seen.some(s=>[...picked,letter].every(l=>s.includes(l)))
  let ad=false,contact='',dial='',memory=[],heart=-1,heard=false,busy=false,muted=false,band=null
  try{muted=localStorage.getItem('press:muted')==='1'}catch{}
  let choices=[],offer='base',evening='',follow=false
  let look=null,glance=null,ledgerOpen=false,helpOpen=false
  const decision=()=>({evening,follow,rules:11})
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
    if(muted||!window.AudioContext)return
    audioContext??=new AudioContext()
    const ctx=audioContext
    if(ctx.state==='suspended')ctx.resume()
    strikeUp(ctx)
    playSound(ctx,ctx.destination,kind,seconds)
    if(kind==='print'){
      // 윤전기가 도는 동안 음악을 줄여 기계 소리를 앞세운다.
      const level=band.out.gain,now=ctx.currentTime
      level.setTargetAtTime(.25,now,.1);level.setTargetAtTime(.9,now+seconds+.9,.5)
    }
  }
  function cover(){
    const open=records.length||heard
    return `<div class="life-cover">
      <div class="title-copy"><div class="dateline">서울　 /　 밤 11시 40분　 /　 사회부</div>
      <h1>기자의 <em>인생</em></h1>
      <p class="lure">“첫 기사야. 누구를 남길래?”</p>
      <p>AI 원고 여섯 장, 내 지면은 두 칸.<br>오늘 지운 이름이 훗날 다시 돌아온다.</p>
      <div class="life-rule">24세 수습기자부터 65세 은퇴까지　·　18번의 마감<br>초봉 3,200만 원　·　세 호마다 내 연봉을 건 협상</div>
      ${action('phone',open?(heart>=0?'은퇴한 내 기사 보기':'내 인생 이어하기')+'　→':'수화기 들기　→','gold take-call')}
      ${records.length?`<small>제${records.length}호까지 발행 · 잔액 ${book().cash}만 원 · 신뢰 ${book().trust}</small>`:''}
      </div>
      <button type="button" data-job="phone" class="phone-still" aria-label="수화기 들기">
        <span class="memo-slip">한빛일보　 취재수첩<br><i>${open?'마감 기록':'첫 출근'}　/　사회부</i></span>
        ${art('phone')}<span class="env">${art('pen')}</span>
      </button></div>
      <div class="citeline">출처 GenRank.com API　${archiveLink({...run[0],question:"첫 원고 보기"})}　 인물 간 거래와 수입·신뢰·조회수는 게임 속 설정입니다.</div>`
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
  // 새로 열리는 것만 그 호의 전화에서 한 번 짚는다.
  const firsts={1:'빠진 이름을 찾는 독자 편지가 옵니다. 답해도 되고 미뤄도 됩니다.',3:'장 사장이 광고를 제안합니다. 돈을 크게 벌고 신뢰를 크게 잃습니다. 받지 않아도 됩니다.',6:'가상 정치인 한 의원에게 전화할 수 있습니다. 광고 없는 지면을 좋아합니다.',9:'예전에 낸 지면을 다시 만듭니다. 그때 빠뜨린 이름을 되살리면 신뢰가 오르고, 그때 실은 이름을 밀어내면 내립니다. 후배 지우도 돕습니다.'}
  function call(){
    const brief=shift(),n=records.length,b=board(),old=records[n-9]
    const contract=pay(),letter=readerLetter(records)
    const priorWeek=n<9?run.slice(0,n).findLastIndex(x=>x.slug===b.slug):-1
    const person=brief.caller.includes('윤서')?'senior':brief.caller.includes('반장')?'press':brief.caller.includes('장 사장')?'ads':''
    return `<div class="call-scene">
      <div class="ringing">${art('phone')}<span class="speaker">${person?artPortrait(person):''}<span>통화 중　·　${html(brief.caller)}</span></span></div>
      <div class="call-paper"><div class="dateline">제${n+1}호　 /　 ${brief.age}세　 /　 ${html(contract.role)}</div>
      <h2>${html(brief.quote)}</h2>
      ${old?`<p>내가 썼던 제${n-8}호　<strong>${html(old.headline)}</strong><br>${old.missing.length?'그때 빠진 이름　'+joinNames(old.missing):'그때는 모두 실었어요. 오늘은 '+old.pair+' 대신 새 조합으로 「'+html(secondLead(b,records))+'」 지키기.'}</p>`:''}
      ${old?`<p class="mail-line">제${n-8}호와 같은 ${b.week} 측정 원고입니다. 새 자료가 아니라 그때 내 편집을 다시 합니다.</p>`:''}
      <p>${html(b.question)}</p>
      ${priorWeek>=0?`<p class="mail-line">제${priorWeek+1}호와 같은 질문, 새 측정 주입니다. ${run[priorWeek].week} → ${b.week}<br>${weekChange(run[priorWeek],b)}그때 빠진 이름　${joinNames(records[priorWeek].missing)}</p>`:''}
      <div class="goal-slip">${html(brief.goal)}　<b>${html(brief.prize)}</b></div>
      ${deserted(book())?`<p class="mail-line"><b>가판대에서 한빛일보를 찾는 사람이 거의 없다.</b> 광고와 자극적 제목 없이 찾는 이름을 실으면 단골이 돌아와 신뢰 +10.</p>`:''}
      ${firsts[n]?`<p class="first-time"><b>이번 호에 처음</b>　${firsts[n]}</p>`:''}
      <p>${!n?'AI 여섯 곳의 원고 중 두 장을 고르세요. 서로 다른 이름을 많이 실을수록 독자가 늘어요. 두 장에 겹친 이름은 한 번만 실리니 손해예요. 운영비는 60만 원. 인쇄비 25만 원에 원고료가 이름 하나당 2만 원이고, 겹친 이름에도 나가요. 조회 100회당 1만 원을 벌어요.':'신문사 운영비 '+book().cash+'만 원 · 독자 신뢰 '+book().trust+(fading(book())?'(이번 호에 '+fading(book())+' 식음)':'')+' · 업계 영향력 '+(book().influence??35)+(subscription(records)?' · 정기구독료 +'+subscription(records)+'만 원':'')+(plateCost(n)>plateCost(n-1)?'<br>종잇값이 올라 이번 호부터 인쇄비가 <b>'+plateCost(n)+'만 원</b>입니다.':'')}</p>
      <p class="mail-line">가판대에서 찾는 이름　<b>${html(soughtName(run,records))}</b>　실으면 +6만 원, 빠지면 신뢰 −6</p>
      ${letter?`<p class="mail-line">“제${n}호에 ${html(letter)} 이야기가 없더군요. 오늘 후속란에 실어 주시겠어요?”　${archiveLink({...run[n-1],question:run[n-1].week+' 측정 원고'})}</p>`:''}
      ${evening?`<p>${evening==='home'?'집에서 독자 편지를 읽었다. 이번 호 독자 신뢰 +5.':'저녁 모임에서 취재처를 만났다. 이번 호 업계 영향력 +8.'}</p>`:''}
      <div class="payline">내 연봉 ${money(contract.salary)} · 누적 성과급 ${money(contract.bonus)}
      <br>${html(contract.pledge||(n%3===0&&contract.last)||'제'+(Math.floor(n/3)*3+3)+'호 발행 후 인사평가')}</div>
      ${action('answer','원고 펼치기　→','gold')}${sourceFor(b)}</div></div>`
  }
  const diff=d=>`<strong class="${d<0?'debit':'credit'}">${num(d)}</strong>`
  function forecast(r,old,label,extra=''){
    return `<div class="forecast" aria-live="polite"><div class="cash-row"><b>${label}</b>
      <span>순수입 ${diff(r.delta)}만</span><span>운영비 <b>${r.cash}만 원</b></span>
      <span>독자 신뢰 <b>${r.trust}</b> (${diff(r.change)})</span>
      <span>업계 영향력 <b>${r.influence??35}</b> (${diff(r.influenceChange??0)})</span>
      ${r.contact?`<span>${html(people[r.contact])} 약속 <b class="${r.promiseKept?'credit':'debit'}">${r.promiseKept?'지킴':'어김'}</b></span>`:''}${r.perks.some(x=>x.startsWith('정기구독 끊김'))?'<span>구독 <b class="debit">끊김</b></span>':''}</div>${extra}</div>`
  }
  function ledgerMore(r,old,label){
    return `<details class="ledger-more" ${ledgerOpen?'open':''}><summary>${label==='결산'?'인맥 변화와 비용 내역':label}</summary>
      <div class="tie-row">${Object.entries(people).filter(([k])=>!['ads','politics','junior'].includes(k)||records.length+(label==='결산'?0:1)>={ads:4,politics:7,junior:10}[k]).map(([k,v])=>`<span>${v}　${label==='결산'?num(old.ties[k])+' → ':''}${diff(r.ties[k])}</span>`).join('')}</div>
      ${r.views?`<div class="cost-line">조회 수익 +${Math.round(r.views/100)}만　인쇄 −${r.fee?(r.plate??PLATE)+'만　원고료 −'+r.fee:55}만${r.found?'　찾던 이름 +6만':''}${r.ad?'　광고 +45만':''}${r.saved?'　취재 −20만':''}</div>`:''}
      ${r.perks.length?`<small>${r.perks.map(html).join(' · ')}</small>`:''}</details>`
  }
  const artPortrait=id=>`<span class="portrait">${portraitArt(id)}</span>`
  // 인쇄 전에는 방향만 보여 준다. 숫자를 다 보여 주면 전부 눌러 보고 큰 값을 고르게 된다.
  const drift=(d,big)=>`<b role="img" class="${d<0?'debit':d?'credit':''}" aria-label="${!d?'그대로':(Math.abs(d)>=big?'크게 ':'조금 ')+(d<0?'내림':'오름')}">${!d?'→':(d<0?'↓':'↑').repeat(Math.abs(d)>=big?2:1)}</b>`
  const unsure=goal=>/조회|현금/.test(goal)
  // 인쇄소 약속은 발행해야 알 수 있으므로, 화살표는 그 약속을 뺀 계산(hint)으로 그린다.
  function outlook(r,brief,hint){
    return `<div class="forecast" aria-live="polite"><div class="cash-row"><b>${unsure(brief.goal)?'목표는 발행해 봐야 압니다':r.met?'목표 달성':'목표 미달'}</b>
      <span>돈 ${drift(hint.delta,20)}</span><span>신뢰 ${drift(hint.change,10)}</span><span>영향력 ${drift(hint.influenceChange??0,8)}</span>
      ${r.contact?`<span>${html(people[r.contact])} 약속 ${r.contact==='press'?'<b>발행 후 확인</b>':`<b class="${r.promiseKept?'credit':'debit'}">${r.promiseKept?'지킴':'어김'}</b>`}</span>`:''}<span>찾는 이름 <b class="${r.found?'credit':'debit'}">${r.found?'실림':'빠짐'}</b></span>${r.perks.some(x=>x.startsWith('정기구독 끊김'))?'<span>구독 <b class="debit">끊김</b></span>':''}</div>`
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
    const pages=b.pages.map(p=>{
      const letter=p.letter,chosen=picked.includes(letter)
      return `<button type="button" data-job="${letter}" aria-pressed="${chosen}" ${chosen||reachable(letter)?'':'disabled'} class="wire ${chosen?'placed':''}">
        <span class="wire-tag"><b>${letter}</b> ${html(p.service)}<i>${p.items.length}개 · ${FEE*p.items.length}만</i></span>
        <span>${p.items.map(x=>singled.has(x.slug)?`<u>${html(printedName(x))}</u>`:html(printedName(x))).join(' · ')}</span></button>`
    }).join('')
    const slots=[0,1].map(i=>action('slot'+i,picked[i]?`<b>${picked[i]}</b> ${full&&!i&&seen.length<3?'먼저 빠짐':'빼기'} ×`:`${i+1}번 칸 ＋`,'typeslot')).join('')
    const policies=Object.entries(marks).map(([k,v],i)=>{
      const alt=full&&lifeIssue(run,records,picked,k,'',ad,secret,decision())
      const help=['사실 위주',full?(prev.cash<20?'운영비 20만 필요':'누락 없음'):'한 이름 더 취재','조회수 높이기'][i]
      return action(k,`${art(['pen','lens','type'][i])}<b>${v}</b><small>${alt?'돈 '+drift(alt.delta,20)+' 신뢰 '+drift(alt.change,10):help}</small>`,'tool '+(policy===k?'chosen':''),!alt)
    }).join('')
    const shown={...prev,contact:'',views:0,delta:0,change:0,influenceChange:0,perks:[]}
    const pact=full&&pay().pledge&&payReview([...records,r],choices)
    const ahead=(pact?`<div class="pact">약정　${html((pact.pledge||pact.review.settled).split(' · ')[0])}</div>`:'')
    // 휴대폰에서는 두 장을 고르면 취재 수첩을 접어 결과가 원고 바로 아래에 오게 한다.
    const fold=full&&matchMedia('(max-width:700px)').matches
    return `<div class="folio-top"><span>제${n+1}호　 ${brief.age}세 · ${html(pay().role)}　<b>운영비 ${prev.cash}만</b></span><strong>${html(brief.goal)}　${html(brief.prize)}</strong>
    ${full?`<nav class="desk-jump" aria-label="편집대 이동">${action('to-copy','↑ 원고')}<small>수록 ${r.kept.length} · 누락 ${r.missing.length}</small>${action('to-print','↓ 인쇄대')}</nav>`:''}</div>
    ${pay().pledge&&!fold?`<div class="promise-line">연봉 협상　${html(pay().pledge)}</div>`:''}
    <div class="workspace"><section class="wires"><h2>${html(b.question)}</h2>
    <p>${n>2?'':full?'새로 고르면 먼저 고른 장을 교체해요. ':'이름이 덜 겹치는 두 장을 누르거나 끌어 놓으세요. '}밑줄은 한 장에만 있는 이름이에요.</p>
    ${b.aliases?'<p class="variant-note">김구·김대중은 직함에 따라 원본 주소가 둘씩 있어요. 여기선 사람 수가 아닌 원문 표기 수를 셉니다.</p>':''}
    ${old?`<p class="old-copy">${lead?`제${n-8}호는 전원 수록. 이번엔 ${old.pair}와 다른 조합으로 <b>${html(lead)}</b> 지키기 · 영향력 성공 +6 / 실패 −4`:`제${n-8}호 ${old.pair}에서 빠진 이름　<b>${joinNames(old.missing)}</b>`}</p>`:''}
    <p class="sought">오늘 찾는 이름　<b>${html(sought)}</b><small>실으면 +6만 · 빠지면 신뢰 −6</small></p>
    <div class="wire-stack">${pages}</div>${sourceFor(b)}
    <details class="helpers" ${!fold||helpOpen?'open':''}><summary ${fold?'':'hidden'}>취재 수첩　·　${contact?html(people[contact])+' 약속 중':clash?`${people[clash[0]]} ↔ ${people[clash[1]]}, 누구 편에 설까?`:'도움 청하기'}</summary>
    ${clash?`<div class="rivalry"><b>오늘은 누구 편에 설까?</b> ${clash[2]}<br>한쪽과 약속하면 다른 쪽 인맥 −1.${n<4?' 둘 다 거절할 수도 있어요.':''}</div>`:''}
    <div class="address-list">${contactsFor(records).map(c=>action('call-'+c.id,artPortrait(c.id)+'<span>'+html(c.name)+'</span>',(c.id===contact?'selected-friend ':'')+(clash?.slice(0,2).includes(c.id)?'opposing':''))).join('')}</div>
    <small>${contact?'통화 약속 중 · '+html(contactsFor(records).find(c=>c.id===contact).effect):'취재 수첩　·　한 사람을 눌러 도움을 청할 수 있어요.'}</small></details></section>
    <section class="typesetter"><div class="chase">${slots}</div>
    ${seen.length?`<p class="seen"><span class="deadline h${4-seen.length}"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13.5"/><path class="hour" d="M16 16V9"/><path class="minute" d="M16 16V5.5"/></svg><b>마감 ${4-seen.length}시간 전</b></span>${seen.length>2?'교체 끝':n<4?`새 조합 ${3-seen.length}번 더`:''}${seen.length>1?seen.map(s=>action('swap-'+s,s,s===sorted(picked)?'on':'')).join(''):''}</p>`:''}
    <div class="galley">${full?`<h3>${headline(r.headline)}</h3>
      ${gained.length||lost.length?`<p class="since-names">${[['얻음',gained],['잃음',lost]].filter(([,a])=>a.length).map(([k,a])=>`<b>${k}</b>　${joinNames(a)}`).join('<br>')}</p>`:''}
      ${old?`<p>제${n-8}호와 ${old.pair===r.pair?'같은 조합':'다른 조합'} · 수록 ${r.kept.length}개(${num(r.kept.length-old.kept.length)}) · 겹침 ${overlap}개 · 원고료 ${r.fee}만${lead?(r.rewrite?' · 이름 지킴':' · 재편집 미달'):''}</p>
      ${[['되살림',r.echo],['밀어냄',r.displaced,` · 신뢰 −${Math.min(18,6*r.displaced.length)}`],['계속 빠짐',r.missing.filter(x=>!r.displaced.includes(x))]].filter(([,a])=>a.length).map(([k,a,cost=''])=>`<p>${k}　${joinNames(a)}${cost}</p>`).join('')}`:
      `<p class="sum">${b.pages.filter(p=>picked.includes(p.letter)).map(p=>p.letter+' '+p.items.length+'개').join(' + ')}, 겹친 ${overlap}개는 한 번만 → <b>${check.kept.length}개 수록</b>${r.saved?' + 취재 1개':''} · 원고료 ${r.fee}만${n<3&&twice.length&&!gained.length&&!lost.length?'<br>겹침　'+joinNames(twice.slice(0,3))+(twice.length>3?' 외 '+(twice.length-3):''):''}<br>빠짐　${joinNames(r.missing)}</p>
      ${r.echo.length?`<p>다시 등장　${joinNames(r.echo)}</p>`:''}`}`:
      `<h3>${picked?'한 장 더 고르세요':'오늘의 1면'}</h3><p>같은 이름은 한 번만 실려요. 두 장에 겹치는 이름이 적을수록 더 많은 사람을 싣습니다.</p>`}</div>
    <div class="toolshelf">${policies}</div>
    <p class="style-note" aria-live="polite"><b>${marks[policy]}</b>　${styles[policy]}</p>
    ${full&&policy==='lens'?`<label>취재로 살릴 이름　<select id="rescue">${check.missing.map((s,i)=>`<option value="${i}" ${r.saved===s?'selected':''}>${html(s)}</option>`).join('')}</select></label>`:''}
    ${n>=3?`<div class="deal">${action('ad',art('bribe')+(ad?'계약 취소':'광고 받기'),'accept'+(ad?' chosen':''),picked.includes(ban))}
      <div><b>장 사장</b>　“${ban} 원고를 빼면 ${adOffer(records)}만 원 드리죠.${adCut(prev)?['읽는 사람이 줄었잖습니까.','지난번 광고엔 전화 한 통 없었습니다.','제 이름 거는 것도 민망해집니다.','종이가 아까울 지경입니다.'][adWorn(records)/8].replace(/^/,' '):adHurt(prev)>=10?' 믿는 독자가 많으니 값을 더 쳤습니다.':''}”<br><span>${picked.includes(ban)?ban+' 선택 중 · 교체해야 수락 가능':ad?'광고 계약 중 · 신뢰 −'+(16+adHurt(prev)):contact==='ads'?'아직 미계약 · ‘광고 받기’를 눌러야 약속 이행':'수락 시 신뢰 −'+(16+adHurt(prev))+(subscription(records)?' · 정기구독 끊김':'')+(n<4?' · 버튼을 눌러 계약':'')}</span></div></div>`:''}
    ${letter?`<div class="letter-row">${action('follow',`<b>제${n}호 독자 편지　·　${html(letter)}</b><br>${follow?'✓ 후속란에 싣기 취소':'별도 후속란에 싣기'}`,follow?'on':'')}
      <small>게재　운영비 −12만 · 신뢰 +6 · 영향력 −3<br>보류　신뢰 −6 · 영향력 +2${pay().pledge?'<br>후속란은 연봉 약정의 누락 복원에서 제외':''}</small></div>`:''}
    <div class="rack ${full?'ready':''}">${full?outlook(r,brief,secret===contact?r:lifeIssue(run,records,picked,policy,rescue,ad,secret,decision()))+ahead+'</div>':forecast(shown,prev,'현재 장부')}
    ${action('print',art('lever')+'<b>인쇄하기</b>','lever',!full)}</div>
    ${n>2?'':`<small>${!full?'새 조합을 펼칠 때마다 마감이 한 시간씩 다가와요. 세 번까지예요.':'정확한 숫자는 발행한 뒤 가판대에서 공개됩니다. 손잡이를 당기면 확정.'}</small>`}
    ${ledgerMore(shown,prev,'지금 인맥')}
    <details><summary>수입과 인맥 계산법</summary><dl class="how">
      <dt>돈</dt><dd>조회 100회당 1만 원을 법니다. 인쇄비는 25만 원이고 10·13·16호에 3만 원씩 오릅니다. 원고료는 두 장에 적힌 이름 하나당 2만 원이고 겹친 이름에도 나갑니다. 찾는 이름을 실으면 6만 원을 더 법니다. 적자여도 계속할 수 있습니다.</dd>
      <dt>신뢰</dt><dd>판매와 승진에 쓰입니다. 60을 넘는 신뢰는 호마다 넘는 몫의 절반씩 식습니다. 찾는 이름이 빠지면 −6, 옛 지면에서 밀어낸 이름마다 −6(최대 −18)입니다. 신뢰가 20 아래일 때 광고와 자극적 제목 없이 찾는 이름을 실으면 단골이 돌아와 +10입니다.</dd>
      <dt>정기구독</dt><dd>신뢰 80 이상에 광고와 자극적 제목 없이 낸 호가 이어지면 다음 호부터 3만 원씩, 최대 15만 원까지 붙습니다. 끊기면 처음부터 다시 쌓습니다.</dd>
      <dt>기사 방식</dt><dd>탐사는 20만 원으로 빠진 이름 하나를 더 싣습니다. 자극적 제목은 조회 3천 회를 더 얻고 신뢰를 크게 잃습니다. 최근 세 호에 쓴 횟수마다 신뢰 −5와 조회 −900회가 더 붙습니다.</dd>
      <dt>광고</dt><dd>신뢰가 50을 넘으면 넘는 몫의 절반을 더 잃고, 그 1점마다 1만 원을 더 받습니다. 신뢰가 20 아래면 30만 원이 깎이고, 최근 세 호에 받은 광고마다 8만 원씩 더 깎입니다.</dd>
      <dt>영향력</dt><dd>광고 +7, 자극적 제목 +8, 탐사 +4, 약속 이행 +4, 파기 −6이고 10호부터 호마다 −6입니다. 앞 호에 60 이상이면 10을 쓰고 탐사 지원금 12만 원을 받습니다.</dd>
      <dt>사람</dt><dd>최근 세 호에 부탁한 횟수마다 보상이 4씩 줄고, 세 호를 쉬면 돌아옵니다. 인맥은 −3부터 +3까지이며 다음 호 인쇄비와 취재비를 최대 5만 원, 광고비를 최대 10만 원 바꿉니다. 약속으로 얻은 신뢰가 100을 넘으면 1점에 1만 원씩 신문이 더 팔립니다.</dd></dl></details></section></div>`
  }
  function edition(i){
    const r=records[i],b=run[i],bio=lifeBrief(run,records.slice(0,i))
    return `<article class="cutting">
      <div class="cut-date">한빛일보　 /　 제${i+1}호　　${bio.age}세 · ${payReview(records.slice(0,i),choices).role}</div>
      <h2>${headline(r.headline)}</h2><p>${html(b.question)}</p>
      <div class="cut-names">${joinNames(r.kept)}</div>
      <p><b>빠진 이름</b>　${joinNames(r.missing)}</p>
      ${b.aliases?'<p>직함이 다른 표기는 원본 주소별로 따로 셌습니다.</p>':''}
      <p><b>${r.pair} · ${marks[r.policy]}${r.ad?" · 광고 수락":""}</b>　조회 ${r.views.toLocaleString('ko-KR')}회</p>
      ${i>=9&&records[i-9].missing.length?`<p class="recovered">제${i-8}호에서 빠졌다가 되살린 이름　${r.echo.map(name=>{
        const from=b.pages.filter(p=>r.pair.includes(p.letter)&&p.items.some(x=>printedName(x)===name)).map(p=>p.letter)
        return html(name)+' ('+(from.join('·')||'추가 취재')+')'
      }).join(' · ')||'없음'}</p>`:''}
      ${r.displaced.length?`<p class="recovered">제${i-8}호엔 실었지만 이번에 밀어낸 이름　${joinNames(r.displaced)}</p>`:''}
      ${r.letter?`<div class="follow-cut"><b>제${i}호 후속란 ${r.decision.follow?'게재':'보류'}</b>　${html(r.letter)} · ${archiveLink({...run[i-1],question:run[i-1].week+' 측정 원고'})}</div>`:''}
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
    const voice=readerLine(i,r),{best}=solve(run[i]),found=r.kept.length-(r.saved?1:0)
    return `<div class="newsstand">
    <div class="street-art">${streetScene(r.mood,i+1)}<p>${voice}</p></div>
    <div class="street-bottom">${edition(i)}<section>
    <h2>${r.met?'이번 호 편집 목표 달성':'이번 호 편집 목표 미달'}</h2><p>${html(lifeBrief(run,records.slice(0,i),r.decision?.rules??1).goal)}<br>${r.sought?`이름 ${found}개(최대 ${best}개) · 원고료 ${r.fee}만 원<br>찾던 이름 「${html(r.sought)}」 ${r.found?'실음':'놓침'}`:found<best?`두 장에 이름 ${found}개. 이 판에서는 최대 ${best}개까지 실을 수 있었어요.`:`이 판에서 실을 수 있는 최대 ${best}개를 찾아냈어요.`}</p>
    ${forecast(r,before,'결산')}${ledgerMore(r,before,'결산')}
    ${action('next',pay().review?(i===17?'은퇴 성과급 받기 →':'인사평가 · 연봉 협상 →'):`${shift().age}세로　·　다음 전화 받기 →`,'gold')}</section></div></div>`
  }
  function night(){
    const {salary,last}=pay(),n=records.length
    const tier=salary>=3800?2:salary>=3450?1:0
    const room=['옥탑방','골목 안 작은 집','강이 보이는 집'][tier]
    const line=['이삿짐도 못 풀었는데 현관에 독자 편지가 쌓였다.','전화기 옆, 식탁에 국 두 그릇이 식는다.','닫힌 문 아래로 아이가 그린 내 얼굴이 보인다.','책장 한 칸이 독자들의 편지로 가득하다.','내일이면 마지막 세 호가 시작된다. 집으로 가는 버스가 온다.'][n/3-1]
    const flat=Array.from({length:10},(_,i)=>`<path fill="${i%3?'#152d34':'#294047'}" d="M${i*60} 280v-${60+(i*43)%134}h61V280Z"/><path stroke="#e6b969" stroke-width="9" stroke-dasharray="8 10" d="M${i*60+8} ${234-(i*43)%134}h44"/>`).join('')
    return `<div class="call-scene after-hours"><div>
      <svg viewBox="0 0 600 414" role="img" aria-label="${room}에서 바라본 밤 풍경과 식탁">
      <rect width="600" height="414" fill="#132323"/><rect x="21" y="18" width="558" height="307" fill="${['#81594a','#596173','#455777'][tier]}"/>
      <path stroke="#f1d197" d="M74 72h2m148-32h2m89 35h2m102-24h2m89 19h2" stroke-width="4"/>
      ${flat}<path fill="#112427" d="M0 0h22v315H0zM578 0h22v315h-22zM289 0h18v300h-18zM0 270h600v60H0z"/>
      ${tier===2?'<path fill="#53706f" d="M22 252h556v35H22z"/><path stroke="#ffdf95" stroke-width="3" stroke-dasharray="12 17 2" d="M100 269h395m-427 8h335"/>':''}
      <path fill="#77533b" d="M0 318h600v96H0z"/><path fill="#d39d62" d="M0 313h600v8H0z"/>
      <g transform="rotate(-7 248 361)"><path fill="#f9e1ac" d="M140 322h202v76H140z"/><path fill="none" stroke="#b89764" stroke-width="3" d="M140 322l101 44 101-44"/><path fill="#975335" d="M302 329h27v21h-27z"/></g>
      <path fill="#d6c9a5" d="M382 288h77v67q-38 19-77 0z"/><path fill="none" stroke="#d6c9a5" stroke-width="10" d="M458 302q58 4 0 40"/>
      <ellipse fill="#432e24" cx="421" cy="289" rx="38" ry="9"/><path class="steam" d="M413 265q-17-18 0-34t0-34m19 66q-12-12 0-24" stroke="#ffefc7" stroke-width="5" fill="none"/>
      <path fill="#e1ae65" d="M62 20h6v126H62zM18 140h93l35 51H0z"/><path fill="#fff3bd" d="M40 191h63q-30 35-63 0"/></svg>
      <div class="dateline">${room}　 /　 연봉 ${money(salary)}</div></div>
      <section><div class="dateline">제${n}호 퇴근길　 /　 ${html(last)}</div>
      <h2>오늘은 어디로 갈까?</h2><p>${line}</p>
      ${action('night-home','집에 가서 편지를 읽는다 <small>다음 호 독자 신뢰 +5</small>','night-option')}
      ${action('night-work','취재처 모임으로 간다 <small>다음 호 업계 영향력 +8</small>','night-option')}
      <p>신뢰는 승진에 반영됩니다. 60을 넘는 신뢰는 호마다 넘는 몫의 절반씩 식습니다. 영향력 60부터 그다음 호 탐사에 영향력 10을 쓰고 12만 원을 지원받습니다.</p></section></div>`
  }
  function negotiation(){
    const n=records.length,final=n===18,{salary,review}=pay()
    // 마지막에는 뒤에 걸 호가 없어 고를 이유가 없다. 이뤄 온 실적으로 받을 수 있는 가장 큰 금액을 준다.
    const offers=final?[review.offers.filter(o=>o.available).reduce((a,b)=>b.amount>a.amount?b:a)]:review.offers
    if(final)offer=offers[0].key
    const selected=offers.find(x=>x.key===offer)
    const heading=final?'은퇴 성과급':'연봉'
    return `<section class="negotiation">
      <div class="contract-sheet"><div class="dateline">한빛일보　 /　 인사부　·　제${n}호</div>
      <h2>${heading}${final?'':' 협상'} <span>${review.promoted?'승진':'승진 보류'} · ${review.role}</span></h2>
      ${review.settled?`<strong>지난 계약　${html(review.settled)}</strong>`:''}
      <p class="review-reason">${html(review.reason)}</p>
      <div class="goal-slip">현재 연봉 ${money(salary)}　<b>이번 성과급 +${money(review.bonus)}</b></div>
      <details><summary>성과급 계산법</summary><p>세 호 동안 목표 달성과 탐사·누락 복원은 각각 한 호에 10만 원, 흑자와 약속 이행은 각각 5만 원입니다. 최고 조회수는 1천 회당 5만 원을 더합니다.</p></details>
      <p>${final?'이뤄 온 실적 가운데 가장 좋은 조건으로 정했습니다. 연봉은 그대로입니다.':'바로 인상받거나, 다음 세 호에 걸고 더 요구하세요.'}</p>
      <div class="offers">${offers.map(o=>`<button type="button" class="offer" data-job="offer-${o.key}" aria-pressed="${offer===o.key}" ${o.available?'':'disabled'}>
      <b>${o.commitment}　${!o.available?'조건 미달':offer===o.key?'✓':''}</b><strong>${final?'은퇴 성과급 +'+money(o.amount):o.key==='base'?'지금 연봉 +'+money(o.amount):'달성 시 +'+money(o.amount)+' · 미달 시 동결'}</strong>${!final&&o.key==='sales'?'<span>탐사는 운영비 20만 원과 누락 필요 · 후속란 제외</span>':''}</button>`).join('')}</div>
      <details class="why-offer"><summary>${final?'어떤 실적으로 받나요?':'어떤 실적으로 협상할 수 있나요?'}</summary>${offers.map(o=>`<p><b>${final?o.commitment:o.title}</b>　${html(o.evidence)}</p>`).join('')}</details>
      <div class="sign-row" aria-live="polite"><b>${final?'은퇴 성과급 +'+money(selected.amount):offer==='base'?'확정 연봉 '+money(salary+selected.amount):'약속을 지키면 연봉 '+money(salary+selected.amount)}</b>
      ${action('sign',final?'성과급 받고 은퇴하기　→':selected.commitment+'에 서명하기　→','gold')}</div></div>
      <div class="citeline">출처 GenRank.com API　${run.slice(n-3,n).map((b,i)=>archiveLink({...b,question:(n-2+i)+'호 · '+b.week+' 측정'})).join('　')}　개인 보상은 신문사 운영비와 별개입니다.</div></section>`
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
      <section><div class="dateline">65세　 /　 마지막 퇴근길</div>
      <h2>${r?html(brief.caller)+'의 목소리':'윤전기가 멈췄다.'}</h2>
      <p>${r?'“'+html(brief.quote)+'”':'스물넷부터 예순다섯까지 찍어 낸 신문이 주마등처럼 스쳐 간다. 손잡이를 거꾸로 돌려 보자.'}</p>
      ${r?`<p>그날의 순수입 ${num(r.delta)}만 원 · 신뢰 ${num(r.change)}<br>${memoir(i)}</p>`:''}
      ${!r?`<p>${html(pay().last)}</p>`:''}
      ${memory.length<3?action('rewind',art('lever')+'손잡이 되감기'+(memory.length?'　'+memory.length+' / 3':''),'reverse'):`<h3>책상 위에 남길 신문 한 장은?</h3>${memory.map(k=>action('remember-'+k,`제${k+1}호　${html(records[k].headline)}`,'keep-cut')).join('')}`}
      </section></div>`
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
    const friends=Object.keys(people).filter(k=>r.ties[k]>0).map(k=>({press:'오 반장',ads:'장 사장',reporter:'취재팀',senior:'윤서',junior:'지우',politics:'한 의원'}[k]))
    return `<div class="call-scene twilight">${edition(heart)}<section><div class="dateline">한빛일보　 /　 65세 은퇴</div>
      <h2>${back&&r.cash>=0?'독자가 다시 찾은 신문':r.trust>=70?r.cash>=0?'독자가 지켜 준 신문':'빚을 남기고 신뢰를 얻다':r.cash>100?'부유한 기자의 빈 책상':'잉크 냄새가 남은 밤'}</h2>
      <p>${friends.length?friends.join(' · ')+'의 편지가 책상에 남아 있다.':'불 꺼진 편집국에서 혼자 코트를 챙겼다.'}</p>
      <div class="farewell-note">${letter}<br><b>가판대 앞의 학생, 지우 드림</b></div>
      <p>옛 기사에서 되살린 이름 누적 ${returned}개 · 약속 이행 ${records.filter(x=>x.promiseKept).length}/${records.filter(x=>x.contact).length}<br>18번의 마감. ${records.filter(x=>x.met).length}번의 편집 목표를 이뤘고, ${bribes?'봉투를 '+bribes+'번 받았다.':'봉투는 한 번도 받지 않았다.'}<br>신문사 잔액 ${r.cash}만 원 · 신뢰 ${r.trust}</p>
      <div class="promise-line">${pay().role} 은퇴　·　최종 연봉 ${money(pay().salary)}<br>누적 개인 성과급 ${money(pay().bonus)} (은퇴 성과급 포함)</div>
      <p>큰 제목 ${records.filter(x=>x.policy==='type').length}회 · 업계 영향력 ${r.influence??35} · 집에서 보낸 저녁 ${homes}번 · 후속 보도 ${letters.length}회<br>${homes>=3?'식탁에 따뜻한 국과 내 신문 한 부가 놓여 있다.':'꺼진 사무실을 나오자 마지막 취재처에서 전화가 울린다.'}${letters.length?' 서랍에는 「'+html(letters[0].letter)+'」 기사를 오려 보낸 감사 편지가 있다.':''}</p>
      <h3>그날로 돌아가도 같은 기사를 쓰겠습니까?</h3>
      ${action('replay','같은 원고로 다시 살기','gold')}
      ${action('latest','최신 원고로 새 인생 시작','keep-cut')}
      <small>새 인생을 발행하면 이전 인생의 진행 기록이 바뀝니다.</small></section></div>`
  }
  const views={cover,call,desk,street,negotiation,night,rewind,end:farewell}
  function render(name,focus){
    const same=name===pageName,y=scrollY
    pageName=name
    if(name!=='cover')resume=name
    stage.hidden=false;app.hidden=true
    document.title='기자의 인생 · 한빛일보'
    stage.innerHTML=`<div class="studio"><div class="ticker">
    ${name==='cover'?'<b>한빛일보　夜刊</b>':action('exit','‹　기자의 인생')}
    <span>${name==='cover'?'특집호　 ·　 01—18':`${Math.min(6,1+Math.floor((records.length-(['street','negotiation'].includes(name)?1:0))/3))}장　/　6장`}</span>
    ${action('audio',muted?'소리 켜기':'소리 끄기')}</div>
    ${views[name]()}
    <div class="fineprint">${['rewind','end'].includes(name)?'출처 GenRank.com API　':''}${temp?'저장소를 사용할 수 없어 이 창을 닫으면 진행이 사라집니다.':'발행·서명할 때 이 브라우저에만 저장합니다.'} ${name!=='cover'?'게임 속 나이·수익·관계는 가상입니다.':''} ${html(/실패|없습니다|오류|지연|유지/.test(FEED_STATUS)?FEED_STATUS:'')}</div></div>`
    if(focus)stage.querySelector(`[data-job="${focus}"]`)?.focus({preventScroll:true})
    scrollTo(0,same?y:0)
  }
  function leave(){
    hush()
    stage.hidden=true;stage.replaceChildren();app.hidden=false
    document.title=BOARDS[boardIndex].title+' · 마지막 두 장'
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
    const number=records.length+1,front=`<div class="front-name">한빛일보<span>제${number}호</span></div><h2>${headline(result.headline)}</h2><p>${result.kept.slice(0,9).map(html).join(' · ')}</p>`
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
  stage.addEventListener('click',e=>{
    const key=e.target.closest('[data-job]')?.dataset.job
    if(!key||busy)return
    if(key==='audio'){muted=!muted;e.target.textContent=muted?'소리 켜기':'소리 끄기';try{localStorage.setItem('press:muted',muted?'1':'0')}catch{}if(muted)hush();foley('paper');return}
    if(key==='exit')return render('cover')
    if(key==='phone'){heard=true;foley('phone');return render(resume)}
    if(key==='answer'){look=glance=null;helpOpen=false;ad=false;contact='';picked='';rescue='';policy='honest';foley('paper');return render('desk')}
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
    if(key==='follow'){follow=!follow;foley('paper');return render('desk','follow')}
    if(key==='ad'){ad=!ad;foley('drop');return render('desk','ad')}
    if(key.startsWith('call-')){
      dial=key.slice(5);foley('phone')
      const c=contactsFor(records).find(x=>x.id===dial)
      const pair=rivalCalls(records.length+1)
      const other=pair?.slice(0,2).includes(dial)?pair[dial===pair[0]?1:0]:''
      stage.insertAdjacentHTML('beforeend',`<dialog class="person-panel" aria-label="취재 수첩">${artPortrait(dial)}<h2>${html(c.name)}</h2>
      <p>“${html(c.line)}”</p><p>${html(c.effect)}</p>${other?`<p>${other==='ads'?'광고를 거절해야 약속을 지킵니다. ':''}${people[other]}의 제안을 거절합니다. 인맥 −1.</p>`:''}${action('promise',dial===contact?'약속 취소':contact?'기존 약속 대신 수락':'약속하기','gold')} ${action('hangup','끊기')}</dialog>`)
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
  stage.addEventListener('change',e=>{
    if(e.target.id!=='rescue')return
    rescue=e.target.selectedOptions[0].textContent
    render('desk')
    stage.querySelector('#rescue').focus({preventScroll:true})
  })
  stage.addEventListener('toggle',e=>{if(e.target.matches('.ledger-more'))ledgerOpen=e.target.open;if(e.target.matches('.helpers:has(>summary:not([hidden]))'))helpOpen=e.target.open},true)
  // 손가락으로는 화면을 넘겨야 하므로 끌기는 마우스와 펜에서만 받는다. 손가락은 눌러서 고른다.
  stage.addEventListener('pointerdown',e=>{
    const wire=e.target.closest('.wire:enabled')
    if(!wire||busy||e.button||e.pointerType==='touch')return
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
  if(isRoot())render('cover')
  window.addEventListener('popstate',()=>{if(isRoot())render('cover');else if(!stage.hidden)leave()})
}
mountLife()
