import {calm} from './motion.mjs'

// 첫 화면의 빈자리를 연필로 문지르면 지난주 이름이 떠오른다. 앞 장에 눌려 찍힌 글자에는 심이 닿지 않아 희게 남는다.
const rubSize=13,rubCell=10,rubEnough=.52

// 연필심이 한 번 닿은 자국. 알갱이가 보이는 둥근 얼룩이다.
function leadDab(){
  const c=document.createElement('canvas'),n=c.width=c.height=rubSize*4,x=c.getContext('2d'),d=x.createImageData(n,n)
  for(let i=0;i<n*n;i++){
    const far=Math.hypot(i%n-n/2,Math.floor(i/n)-n/2)/(n/2)
    d.data.set([52,58,64,far<1&&Math.random()<.6?Math.random()*62*(1-far*far):0],i*4)
  }
  x.putImageData(d,0,0)
  return c
}

function gapOn(button,name,dab,hold){
  const canvas=button.firstElementChild,list=button.closest('ul'),font=getComputedStyle(list),ratio=Math.min(2,devicePixelRatio||1),pen=canvas.getContext('2d')
  let size=parseFloat(font.fontSize)+2
  const face=()=>`${font.fontWeight} ${size}px ${font.fontFamily}`
  pen.font=face()
  const wide=pen.measureText(name).width,room=list.clientWidth-22
  if(wide>room)size*=room/wide
  button.style.width=Math.max(64,Math.ceil(Math.min(wide,room))+22)+'px'
  const W=button.clientWidth,H=button.clientHeight
  const layer=()=>{const c=document.createElement('canvas');c.width=W*ratio;c.height=H*ratio;const x=c.getContext('2d');x.scale(ratio,ratio);return x}
  const word=color=>{const x=layer();x.font=face();x.textAlign='center';x.textBaseline='middle';x.fillStyle=color;if('letterSpacing' in x)x.letterSpacing=font.letterSpacing;x.fillText(name,W/2,H/2+1);return x.canvas}
  canvas.width=W*ratio;canvas.height=H*ratio
  const lead=layer(),letters=word('#000'),pressed=word('#7d6a45'),grain=layer(),dust=grain.createImageData(canvas.width,canvas.height)
  // 종이 결에는 심이 덜 묻는다
  for(let i=3;i<dust.data.length;i+=4)dust.data[i]=Math.random()<.36?30+Math.random()*110:0
  grain.putImageData(dust,0,0)
  const cols=Math.ceil(W/rubCell),rows=Math.ceil(H/rubCell),touched=new Set()
  let waiting=false
  const gap={button,done:false}
  const paint=()=>{
    waiting=false
    pen.globalCompositeOperation='source-over';pen.globalAlpha=1;pen.clearRect(0,0,canvas.width,canvas.height);pen.drawImage(lead.canvas,0,0)
    pen.globalCompositeOperation='destination-out';pen.drawImage(grain.canvas,0,0);pen.globalAlpha=.95;pen.drawImage(letters,0,0)
    pen.globalCompositeOperation='destination-over';pen.globalAlpha=gap.done?0:.04;pen.drawImage(pressed,ratio,ratio);pen.globalAlpha=1;pen.fillStyle='#fffdf5';pen.fillRect(0,0,canvas.width,canvas.height)
  }
  const stamp=(x,y)=>{
    lead.save();lead.translate(x,y);lead.rotate(Math.random()*6.3);lead.drawImage(dab,-rubSize,-rubSize,rubSize*2,rubSize*2);lead.restore()
    for(let c=0;c<cols;c++)for(let r=0;r<rows;r++)if(Math.hypot((c+.5)*rubCell-x,(r+.5)*rubCell-y)<rubSize)touched.add(c+r*cols)
    if(!waiting){waiting=true;requestAnimationFrame(paint)}
  }
  gap.share=()=>touched.size/(cols*rows)
  gap.line=(x0,y0,x1,y1)=>{const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/4));for(let i=1;i<=n;i++)stamp(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n)}
  // 드러난 이름은 어떻게 문질렀든 같은 짙기로 남는다
  gap.finish=()=>{gap.done=true;lead.fillStyle='rgba(44,50,56,.8)';lead.fillRect(0,0,W,H);for(let x=0;x<W;x+=7)for(let y=0;y<=H;y+=8)stamp(x+Math.random()*5,y+Math.random()*4);paint()}
  // 연필이 혼자 갈지자로 문지른다. upto가 1이면 끝까지 간다.
  gap.auto=(upto,then)=>{
    const at=t=>[W*(.04+.92*t),H*(.5+.4*Math.sin(t*Math.PI*W/17))]
    let last=at(0),reached=0
    const reach=t=>{for(;reached<t;reached+=.006){const next=at(reached);gap.line(...last,...next);last=next}}
    if(calm()){reach(upto);paint();then?.();return}
    const began=performance.now(),length=upto*W*7.5
    requestAnimationFrame(function step(now){
      const t=Math.max(0,Math.min(1,(now-began)/length))*upto
      reach(t);hold(gap,...last)
      if(t<upto)requestAnimationFrame(step);else then?.()
    })
  }
  paint()
  return gap
}

// names는 빈자리 순서대로의 이름, found는 이미 찾은 이름의 주소. 찾으면 find(이름)을 부른다. 돌려준 함수를 부르면 손짓을 그만 듣는다.
export function mountRub(paper,{names,found,sound,find}){
  const stop=new AbortController(),on=(target,kind,act)=>target.addEventListener(kind,act,{signal:stop.signal}),dab=leadDab(),pencil=paper.querySelector('.rub-pencil')
  let gaps=[],stroke=null,liftedAt=-999,heardAt=0,wide=innerWidth
  // 연필심 끝을 닿은 자리에 맞춘다. 손이 문지르는 동안에는 시범을 보이던 연필이 끼어들지 않는다.
  const place=(gap,x,y)=>{const p=paper.getBoundingClientRect(),b=gap.button.getBoundingClientRect();pencil.style.opacity=1;pencil.style.transform=`translate(${b.left-p.left+x-5.5}px,${b.top-p.top+y-76.5}px)`}
  const setup=()=>{
    gaps=[...paper.querySelectorAll('.rub-gap')].map((b,i)=>gapOn(b,names[i].name,dab,(...spot)=>{if(!stroke)place(...spot)}))
    names.forEach((x,i)=>{if(found.has(x.slug))gaps[i].finish()})
  }
  const reveal=gap=>{gap.finish();pencil.style.opacity=0;find(names[gaps.indexOf(gap)])}
  const under=e=>gaps.find(g=>{const b=g.button.getBoundingClientRect();return e.clientX>b.left-6&&e.clientX<b.right+6&&e.clientY>b.top-6&&e.clientY<b.bottom+6})
  // 빈자리에서 시작한 손짓만 따라간다. 떼지 않고 지나가면 여러 빈자리를 함께 문지른다.
  on(paper,'pointerdown',e=>{
    if(!e.isPrimary||e.button||!e.target.closest('.rub-gap'))return
    stroke={x:e.clientX,y:e.clientY,far:0,gap:under(e)}
    if(e.pointerType==='mouse')e.preventDefault()
  })
  on(window,'pointermove',e=>{
    if(!stroke||!e.isPrimary)return
    const gap=under(e)
    stroke.far+=Math.hypot(e.clientX-stroke.x,e.clientY-stroke.y)
    if(gap&&!gap.done){
      const b=gap.button.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top
      gap.line(stroke.x-b.left,stroke.y-b.top,x,y);place(gap,x,y)
      if(e.timeStamp-heardAt>70){heardAt=e.timeStamp;sound('rub')}
      if(gap.share()>rubEnough)reveal(gap)
    }
    stroke.x=e.clientX;stroke.y=e.clientY
  })
  // 톡 누르거나 Enter를 누르면 연필이 대신 문지른다. 찾은 이름을 누르면 그 이름을 다시 고른다.
  const press=gap=>{
    if(!gap||gap.busy)return
    if(gap.done)return find(names[gaps.indexOf(gap)])
    gap.busy=true
    const i=gaps.indexOf(gap),scratch=calm()?0:setInterval(()=>sound('rub'),80)
    gap.auto(1,()=>{clearInterval(scratch);gap.busy=false;if(!stop.signal.aborted&&!gaps[i].done)reveal(gaps[i])})
  }
  // 빠르게 문지른 직후에는 브라우저가 클릭을 빠뜨리기도 해서, 손가락과 마우스는 떼는 순간을 본다. 클릭은 키보드와 보조 기기의 것만 받는다.
  const lift=e=>{
    if(!stroke||!e.isPrimary)return
    const {far,gap}=stroke
    stroke=null;liftedAt=performance.now()
    if(e.type==='pointerup'&&far<=8)press(gap)
  }
  on(window,'pointerup',lift);on(window,'pointercancel',lift)
  on(paper,'click',e=>{if(!e.detail||performance.now()-liftedAt>600)press(gaps.find(g=>g.button===e.target.closest('.rub-gap')))})
  on(window,'resize',()=>{if(innerWidth!==wide){wide=innerWidth;setup()}})
  setup()
  // 아무것도 누르기 전에 첫 빈자리가 반쯤 드러나 있다
  let shown=false
  const show=()=>{shown=true;if(!stop.signal.aborted&&!found.size&&gaps[0]&&!gaps[0].done)gaps[0].auto(.42,()=>setTimeout(()=>{if(!stroke)pencil.style.opacity=0},900))}
  if(calm())show();else setTimeout(show,650)
  // 글꼴이 늦게 오면 이름의 너비가 달라진다. 도착하면 빈자리를 다시 재고 시범도 다시 그린다.
  const list=getComputedStyle(paper.querySelector('ul')),face=`${list.fontSize} ${list.fontFamily}`,letters=names.map(x=>x.name).join('')
  if(!document.fonts.check(face,letters))document.fonts.load(face,letters).then(()=>{if(!stop.signal.aborted){setup();if(shown)show()}})
  return ()=>stop.abort()
}
