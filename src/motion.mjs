// 화면의 움직임. 움직임 줄이기를 켠 사람에게는 모두 건너뛰고 결과만 보여 준다.
export const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches

export function ghost(el,box){
  const copy=el.cloneNode(true)
  copy.removeAttribute('data-job');copy.setAttribute('aria-hidden','true');copy.tabIndex=-1
  copy.classList.add('flying-paper')
  Object.assign(copy.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'})
  return copy
}
// 원고를 집어 들어 빈칸에 내려놓는다. from을 주면 끌고 온 자리에서 이어진다.
export function flyPaper(stage,copy,target,from='none',landed=()=>{}){
  stage.append(copy)
  const a=copy.getBoundingClientRect(),b=target.getBoundingClientRect(),base=copy.style
  const dx=b.left+b.width/2-parseFloat(base.left)-parseFloat(base.width)/2,dy=b.top+b.height/2-parseFloat(base.top)-parseFloat(base.height)/2
  const shrink=Math.min(1,b.width/a.width)*.8,lean=dx>0?5:-5
  const steps=[{transform:from,opacity:1},{transform:`translate(${dx*.45}px,${dy*.45-46}px) rotate(${lean}deg) scale(1.05)`,opacity:1,offset:.45},
    {transform:`translate(${dx}px,${dy}px) rotate(${-lean/3}deg) scale(${shrink})`,opacity:.9,offset:.9},{transform:`translate(${dx}px,${dy}px) scale(${shrink*.92})`,opacity:0}]
  copy.animate(steps,{duration:360,easing:'cubic-bezier(.3,.1,.25,1)'}).finished.catch(()=>{}).then(()=>{copy.remove();landed()})
  target.animate([{transform:'none',offset:.8},{transform:'scale(1.06,.9)',offset:.88},{transform:'none'}],{duration:480})
}

// 종이는 손끝을 조금 늦게 따라오고, 움직이는 쪽으로 기운다.
export function carryPaper(stage,el,e,{lift,over,drop}){
  const box=el.getBoundingClientRect(),x0=e.clientX,y0=e.clientY
  let copy=null,x=0,y=0,tx=0,ty=0,tilt=0,frame=0
  const pose=()=>`translate(${x}px,${y}px) rotate(${tilt}deg) scale(1.04)`
  const follow=()=>{
    const vx=tx-x
    x+=vx*.32;y+=(ty-y)*.32;tilt+=(Math.max(-14,Math.min(14,vx*.22))-tilt)*.25
    copy.style.transform=pose();frame=requestAnimationFrame(follow)
  }
  const move=ev=>{
    tx=ev.clientX-x0;ty=ev.clientY-y0
    if(!copy){
      if(Math.hypot(tx,ty)<7)return
      copy=ghost(el,box);stage.append(copy);el.classList.add('lifted');lift();follow()
    }
    over(document.elementFromPoint(ev.clientX,ev.clientY))
  }
  const end=ev=>{
    removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end)
    if(!copy)return
    cancelAnimationFrame(frame);el.classList.remove('lifted');over(null)
    // 끌기가 끝난 자리의 click이 한 번 더 원고를 고르지 않게 막는다.
    const block=c=>{c.stopPropagation();c.preventDefault()}
    addEventListener('click',block,{capture:true,once:true});setTimeout(()=>removeEventListener('click',block,true),60)
    const at=pose()
    if(ev.type==='pointerup'&&drop(document.elementFromPoint(ev.clientX,ev.clientY),copy,at))return
    copy.animate([{transform:at},{transform:'none'}],{duration:260,easing:'cubic-bezier(.2,1.4,.4,1)'}).finished.catch(()=>{}).then(()=>copy.remove())
  }
  addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end)
}

// 결산 숫자를 차례로 올린다. 화면 읽기 도구는 끝난 값만 읽는다.
export function countUp(root,tick){
  if(calm())return
  const list=[...root.querySelectorAll('.cash-row strong,.cash-row span>b')].filter(el=>/\d/.test(el.textContent))
  root.setAttribute('aria-live','off')
  list.forEach((el,i)=>{
    const text=el.textContent,goal=+text.match(/\d+/)[0],from=performance.now()+260+i*170
    el.style.opacity=.25
    let last=-1
    const step=now=>{
      if(!el.isConnected)return
      const t=Math.max(0,Math.min(1,(now-from)/520)),value=Math.round(goal*(1-(1-t)**3))
      if(now>=from){
        el.style.opacity=1;el.textContent=text.replace(/\d+/,value)
        if(value!==last&&Math.floor(t*6)!==Math.floor((now-16-from)/520*6))tick()
        last=value
      }
      if(t<1)requestAnimationFrame(step)
      else el.textContent=text
    }
    requestAnimationFrame(step)
  })
}

// 윤전기 장면. 캔버스에 기계와 쏟아지는 신문을 그리고, 끝에 내 1면이 돌며 날아와 꽂힌다.
export function runPress(stage,{number,label=`제${number}호`,front,seconds,sound,done}){
  const box=document.createElement('div')
  box.className='printing-now';box.setAttribute('role','status')
  box.innerHTML=`<canvas aria-hidden="true"></canvas><b>${label} 인쇄 중</b><small>누르면 건너뜁니다</small><div class="front-sheet" aria-hidden="true">${front}</div>`
  stage.append(box)
  const canvas=box.querySelector('canvas'),g=canvas.getContext('2d'),sheet=box.querySelector('.front-sheet')
  const ink='#0d1b1b',teal='#39726b',mint='#759e8d',gold='#eacb91',brass='#b68045',paper='#fff0bc',red='#c66239'
  const noise=n=>{const v=Math.sin(n*127.1)*43758.5;return v-Math.floor(v)}
  let W,H,k,frame,begin=performance.now(),over=false
  const fit=()=>{const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;canvas.width=W*d;canvas.height=H*d;g.setTransform(d,0,0,d,0,0);k=Math.min(W/760,H/560)*(W<600?1.28:1)}
  fit();addEventListener('resize',fit)
  const shape=(fill,draw,width=5)=>{g.beginPath();draw();if(fill){g.fillStyle=fill;g.fill()}if(width){g.lineWidth=width;g.strokeStyle=ink;g.stroke()}}
  const wheel=(x,y,r,turn,rim,face)=>{
    g.save();g.translate(x,y)
    shape(rim,()=>g.arc(0,0,r,0,7));shape(face,()=>g.arc(0,0,r*.76,0,7),3)
    g.rotate(turn)
    for(let i=0;i<6;i++){g.rotate(Math.PI/3);shape(rim,()=>g.roundRect(-r*.07,r*.14,r*.14,r*.6,3),2.5)}
    shape(gold,()=>g.arc(0,0,r*.2,0,7),3);g.restore()
    g.beginPath();g.lineWidth=4;g.strokeStyle='#fff0bc88';g.arc(x,y,r*.88,3.6,4.7);g.stroke()
  }
  const news=(size,alpha=1)=>{
    g.globalAlpha=alpha;g.scale(size,size)
    shape(paper,()=>g.rect(-46,-60,92,120),3)
    g.fillStyle=ink;g.fillRect(-37,-51,74,7);g.fillRect(-37,-37,74,13);g.fillRect(-37,-20,52,6)
    g.fillStyle=mint;g.fillRect(-37,-7,34,28)
    g.fillStyle='#6d6248';for(let i=0;i<9;i++)g.fillRect(3,-7+i*7,i%4===3?22:34,2.4)
    for(let i=0;i<4;i++)g.fillRect(-37,28+i*7,i===3?20:34,2.4)
    g.globalAlpha=1
  }
  const draw=now=>{
    const t=(now-begin)/1000,power=Math.min(1,t/.7)**2,turn=t<.7?t**3*8:(t-.7)*16+2.7,shake=power*1.6
    g.clearRect(0,0,W,H);g.save()
    const glow=g.createRadialGradient(W/2,H*.42,10,W/2,H*.42,Math.max(W,H)*.6)
    glow.addColorStop(0,`rgba(255,213,138,${.1+.2*power})`);glow.addColorStop(1,'rgba(10,22,21,0)');g.fillStyle=glow;g.fillRect(0,0,W,H)
    g.translate(W/2+Math.sin(t*70)*shake,H*.47+Math.cos(t*83)*shake);g.scale(k,k);g.translate(-380,-250);g.lineJoin='round'
    g.fillStyle='#0004';g.beginPath();g.ellipse(380,424,370,24,0,0,7);g.fill()
    shape(teal,()=>g.roundRect(150,70,440,330,14));shape('#1f4642',()=>g.roundRect(174,96,392,280,8),4)
    shape(mint,()=>{g.moveTo(140,74);g.lineTo(178,36);g.lineTo(562,36);g.lineTo(600,74);g.closePath()})
    for(let i=0;i<9;i++)shape(gold,()=>g.arc(190+i*45,386,4,0,7),2)
    shape(power>.95&&Math.sin(t*14)>0?'#ff8a5c':red,()=>g.arc(370,22,13,Math.PI,0),4)
    // 두루마리에서 풀린 종이가 원통 사이를 지나며 활자가 찍힌다.
    const web=()=>{g.beginPath();g.moveTo(66,214);g.bezierCurveTo(150,150,210,120,262,128);g.bezierCurveTo(340,140,310,350,410,350);g.bezierCurveTo(500,350,470,160,560,190);g.lineTo(676,262)}
    g.lineCap='butt';web();g.lineWidth=40;g.strokeStyle=ink;g.stroke();web();g.lineWidth=33;g.strokeStyle=paper;g.stroke()
    web();g.lineWidth=22;g.strokeStyle='#4b4533';g.setLineDash([5,7,3,6,14,24]);g.lineDashOffset=-turn*52;g.stroke();g.setLineDash([])
    wheel(72,292,82,turn*.55,paper,'#dcc894')
    wheel(262,190,56,turn,brass,gold);wheel(262,318,50,-turn*1.1,teal,mint)
    wheel(410,286,56,-turn,brass,gold);wheel(410,160,50,turn*1.1,teal,mint);wheel(548,258,54,turn,brass,gold)
    shape(teal,()=>{g.moveTo(0,424);g.lineTo(30,396);g.lineTo(700,396);g.lineTo(730,424);g.closePath()})
    // 압력계 바늘이 속도와 함께 오른다.
    shape(paper,()=>g.arc(480,118,25,0,7),4);g.save();g.translate(480,118);g.rotate(-2.2+power*3.4+Math.sin(t*40)*.06*power);g.fillStyle=red;g.fillRect(-2,-19,4,21);g.restore()
    g.restore()
    // 갓 나온 신문이 포물선을 그리며 화면 쪽으로 날아온다.
    const ox=W/2+(676-380)*k,oy=H*.47+(262-250)*k,each=.085
    for(let i=0;i<(seconds-.5)/each;i++){
      const age=t-.55-i*each
      if(age<0||age>1.5)continue
      const a=noise(i+1),b=noise(i+50),c=noise(i+99)
      g.save();g.translate(ox+(-W*(.25+.85*a)+W*.12)*age,oy-H*(.55+.35*b)*age+H*.95*age*age)
      g.rotate((a-.5)*2+age*(4*b-2)*2.4);g.transform(1,0,Math.sin(age*7+i)*.35,.35+.65*Math.abs(Math.cos(age*5+c*3)),0,0)
      news(k*(.42+age*(.5+c*1.1)),Math.min(1,(1.5-age)*4));g.restore()
    }
    if(!over)frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
  sound('print',seconds)
  const timers=[setTimeout(()=>{
    sound('whoosh');box.classList.add('landing')
    sheet.animate([{transform:'rotate(-760deg) scale(.04)',opacity:1},{transform:'rotate(8deg) scale(1.12)',opacity:1,offset:.86},{transform:'rotate(-2deg) scale(1)',opacity:1}],{duration:620,easing:'cubic-bezier(.25,.5,.35,1)',fill:'forwards'})
  },seconds*1000),setTimeout(()=>{
    sound('slam')
    box.animate([{translate:'0 0'},{translate:'-7px 9px'},{translate:'6px -6px'},{translate:'-3px 3px'},{translate:'0 0'}],{duration:260})
  },seconds*1000+530),setTimeout(()=>close(),seconds*1000+1500)]
  function close(){
    if(over)return
    over=true;timers.forEach(clearTimeout);cancelAnimationFrame(frame);removeEventListener('resize',fit);removeEventListener('keydown',skip,true)
    box.remove();done()
  }
  function skip(e){if(['Enter',' ','Escape'].includes(e.key)&&!e.repeat){e.preventDefault();e.stopPropagation();close()}}
  // 손잡이를 놓는 순간의 입력으로 바로 닫히지 않게 조금 기다린다.
  timers.push(setTimeout(()=>{if(over)return;box.addEventListener('click',close);addEventListener('keydown',skip,true)},350))
}

// 은퇴 주마등. 평생 만든 신문이 등불 둘레를 돌고, 기억에 남은 밤마다 멈춰 앞으로 나온다.
// 기자의 그림자는 65세의 지팡이 걸음에서 24세의 달리기로 되돌아간다.
export function runLantern(stage,{sheets,stops,sound,done}){
  const box=document.createElement('div'),step=360/sheets.length
  box.className='lantern'
  box.innerHTML=`<div class="lamp-glow"></div><div class="lamp-stage"><div class="lamp-ring">${sheets.map((s,i)=>`<article class="lamp-sheet ${s.kind}" style="--turn:${i*step}deg"><div>${s.front}</div></article>`).join('')}</div></div>
    <canvas aria-hidden="true"></canvas><div class="lamp-age" aria-hidden="true"></div><div class="lamp-voice" role="status"></div><button type="button" class="lamp-skip">건너뛰기</button>`
  stage.append(box)
  const ring=box.querySelector('.lamp-ring'),cards=[...box.querySelectorAll('.lamp-sheet')],age=box.querySelector('.lamp-age'),voice=box.querySelector('.lamp-voice')
  const canvas=box.querySelector('canvas'),g=canvas.getContext('2d')
  // 처음엔 두 바퀴를 빠르게 돌아 마지막 호에 선다. 그 뒤로는 기억에서 기억으로 거슬러 간다.
  const plan=[{from:stops[0]+2*sheets.length,to:stops[0],go:3200,hold:3400}].concat(stops.slice(1).map((to,k)=>({from:stops[k],to,go:Math.min(3400,1100+240*Math.abs(stops[k]-to)),hold:3400})))
  let at=900
  for(const p of plan){p.start=at;p.stop=at+p.go;p.end=p.stop+p.hold;at=p.end}
  const total=at+1500,begin=performance.now()
  let frame,over=false,passed=null,spoken=-1,stride=0,last=begin
  let W,H,radius
  const fit=()=>{const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;canvas.width=W*d;canvas.height=170*d;g.setTransform(d,0,0,d,0,0);radius=cards[0].offsetWidth/2/Math.tan(Math.PI/sheets.length)*1.12}
  fit();addEventListener('resize',fit)
  const walker=(years,pace)=>{
    // 나이가 들수록 허리가 굽고 보폭이 준다. 멈추면 신문을 들고 선다.
    const old=Math.max(0,Math.min(1,(years-24)/41)),x=W/2,floor=150,lean=.12*pace*(1-old)+old*.2,reach=(17-9*old)*pace,hip=floor-40
    const ink='#060d0d',line=(w,...pts)=>{g.beginPath();g.lineWidth=w;g.moveTo(...pts[0]);pts.slice(1).forEach(p=>g.lineTo(...p));g.stroke()}
    g.clearRect(0,0,W,170)
    // 등불 빛이 바닥과 벽에 번져 그림자가 또렷해진다.
    const warm=g.createRadialGradient(x,90,6,x,90,80);warm.addColorStop(0,'#ffcf82c0');warm.addColorStop(.5,'#c9743f55');warm.addColorStop(1,'#c9743f00')
    g.fillStyle=warm;g.fillRect(x-80,10,160,160)
    g.save();g.lineCap=g.lineJoin='round';g.strokeStyle=g.fillStyle=ink
    g.globalAlpha=.55;g.beginPath();g.ellipse(x,floor+4,46,6,0,0,7);g.fill();g.globalAlpha=1
    // 거슬러 가는 시간이라 왼쪽을 보고 걷는다.
    g.translate(x,0);g.scale(-1,1)
    const bob=Math.abs(Math.sin(stride))*4*pace*(1-old*.6)
    for(const side of [0,Math.PI]){const s=Math.sin(stride+side),lift=Math.max(0,Math.cos(stride+side))*(15-9*old)*pace
      line(9,[0,hip-bob],[s*reach*.55+4*pace,hip+20-lift*.5],[s*reach-(lift>3?6:0),floor-lift],[s*reach+8,floor-lift])}
    g.translate(0,hip-bob);g.rotate(lean)
    g.beginPath();g.moveTo(-11,8);g.lineTo(-9,-38);g.quadraticCurveTo(0,-47,10,-38);g.lineTo(13,10);g.quadraticCurveTo(0,16,-11,8);g.fill()
    const arm=Math.sin(stride+Math.PI)*.7*pace
    line(7,[1,-34],[10+arm*10,-18],[21+arm*9,-22+old*5])
    g.save();g.translate(23+arm*9,-25+old*5);g.rotate(.25);g.fillStyle='#f2c16e';g.fillRect(-3,-11,15,19);g.restore()
    g.beginPath();g.arc(4,-55,10,0,7);g.fill();g.fillRect(-9,-64,28,4);g.fillRect(-4,-73,17,10)
    if(years>=55)line(4,[12,-22],[24,30+bob])
    g.restore()
  }
  const draw=now=>{
    const t=now-begin,p=plan.findLast(x=>t>=x.start)??plan[0],k=Math.max(0,Math.min(1,(t-p.start)/p.go)),ease=k<.5?4*k**3:1-(-2*k+2)**3/2
    const place=p.from+(p.to-p.from)*ease,speed=t<p.start||k>=1?0:Math.min(1,12*Math.min(k,1-k)*.9)
    const held=k>=1?Math.min(1,(t-p.stop)/420)*Math.min(1,Math.max(0,(p.end-t)/380)):0,spin=place*step
    ring.style.transform=`translateZ(${-radius}px) rotateX(${-2-3*speed}deg) rotateY(${-spin}deg)`
    const front=((Math.round(place)%sheets.length)+sheets.length)%sheets.length
    cards.forEach((card,i)=>{
      const gap=Math.abs(((i*step-spin)%360+540)%360-180),pop=i===front?held:0
      card.style.opacity=Math.min(1,Math.max(0,(t-150-i*35)/500))*(gap>100?.16:1-gap/125)*(held&&i!==front?1-.55*held:1)
      card.style.transform=`rotateY(${i*step}deg) translateZ(${radius+70*pop}px) scale(${1+.16*pop})`
    })
    if(front!==passed){
      if(passed!==null&&t>p.start)sound('paper')
      passed=front;age.textContent=p===plan[0]&&k<.8?'':sheets[front].age+'세'
    }
    const index=plan.indexOf(p)
    if(k>=1&&spoken!==index&&t<p.end){spoken=index;sound('drop');voice.innerHTML=sheets[p.to].voice;voice.classList.add('on')}
    if(k<1||t>p.end-300)voice.classList.remove('on')
    stride+=(now-last)/1000*(5+9*speed)*(speed?1:0);last=now
    walker(sheets[front].age,speed)
    if(!over)frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
  sound('rewind')
  const timers=[setTimeout(()=>{box.classList.add('dawn');sound('whoosh')},at),setTimeout(()=>close(),total)]
  function close(){
    if(over)return
    over=true;timers.forEach(clearTimeout);cancelAnimationFrame(frame);removeEventListener('resize',fit);removeEventListener('keydown',skip,true)
    box.remove();done()
  }
  function skip(e){if(e.key==='Escape'){e.preventDefault();close()}}
  addEventListener('keydown',skip,true)
  box.querySelector('.lamp-skip').addEventListener('click',e=>{e.stopPropagation();close()})
  box.querySelector('.lamp-skip').focus({preventScroll:true})
}
