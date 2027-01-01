// 내가 낸 1면을 1080×1350 그림으로 그린다. 글꼴은 화면에서 쓰는 것을 그대로 쓴다.
export function paperImage({date,headline,question,names=[],missing=[],rows,body='',note,serif='serif'}){
  const c=document.createElement('canvas');c.width=1080;c.height=1350
  const g=c.getContext('2d'),W=c.width,pad=70,sans='Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif'
  g.fillStyle='#e1dfd3';g.fillRect(0,0,W,c.height)
  const wrap=(text,font,x,y,width,line,split=' ')=>{g.font=font;let row=''
    for(const word of text.split(split)){if(row&&g.measureText(row+' '+word).width>width){g.fillText(row,x,y);y+=line;row=word}else row=row?row+' '+word:word}
    g.fillText(row,x,y);return y+line}
  g.fillStyle='#1e1d1b';g.font=`900 104px ${serif}`;g.fillText('한빛일보',pad-6,150)
  g.fillStyle='#9e2633';g.font=`800 34px ${sans}`;g.textAlign='right';g.fillText(date,W-pad,146);g.textAlign='left'
  g.fillStyle='#1e1d1b';g.fillRect(pad,184,W-2*pad,8);g.fillRect(pad,199,W-2*pad,2)
  let y=wrap(headline,`900 64px ${serif}`,pad,290,W-2*pad,80)
  g.fillStyle='#535047';y=wrap(question,`600 32px ${sans}`,pad,y,W-2*pad,44)+22
  // 이름 특보: 주마다 여섯 등불 가운데 몇 개가 켜졌는지
  if(rows){y+=20
    for(const {label,by} of rows){g.fillStyle='#1e1d1b';g.font=`800 42px ${sans}`;g.fillText(label,pad,y+44)
      for(let i=0;i<6;i++){g.beginPath();g.arc(pad+290+i*82,y+29,27,0,7);g.lineWidth=5;g.strokeStyle=i<by?'#24504a':'#989482';g.stroke();if(i<by){g.fillStyle='#24504a';g.fill()}}
      g.fillStyle=by?'#24504a':'#9e2633';g.font=`900 48px ${sans}`;g.fillText(by+'곳',pad+800,y+46);y+=138}
    g.fillStyle='#1e1d1b';wrap(body,`600 37px ${sans}`,pad,y+70,W-2*pad,58)
  }else{
  if(body){
    const [comparison,kept]=body.split('\n')
    g.fillStyle='#9e2633';g.fillRect(pad,y-38,W-2*pad,2)
    y=wrap(comparison,`800 35px "Gothic A1",${sans}`,pad,y+10,W-2*pad,55)
    g.fillStyle='#1e1d1b'
    if(kept)y=wrap(kept,'42px "Song Myung",Batang,serif',pad,y,W-2*pad,52,/(?<=,) /)
  }
  // 사람 그림: 실은 만큼 채운다. 이름이 적으면 활자를 키워 지면을 채운다.
  const all=names.length+missing.length,few=all<=(body?11:13),size=few?46:34,tall=few?78:58,step=Math.min(66,(W-2*pad)/all)
  for(let i=0;i<all;i++){const x=pad+i*step+step*.42,on=i<names.length;g.globalAlpha=on?1:.22;g.fillStyle='#24504a';g.beginPath();g.arc(x,y+14,step*.17,0,7);g.fill();g.beginPath();g.arc(x,y+58,step*.31,Math.PI,0);g.fill()}
  g.globalAlpha=1;y+=96
  const chips=(list,style)=>{let x=pad;g.font=`700 ${size}px ${sans}`
    for(const n of list){const w=g.measureText(n).width+40;if(x+w>W-pad){x=pad;y+=tall+15}
      if(y>1210-tall){g.fillStyle='#535047';g.fillText('…',x,y+tall*.65);break}
      g.setLineDash(style==='out'?[8,8]:[]);g.lineWidth=3;g.strokeStyle=style==='out'?'#7c796a':'#24504a';g.fillStyle=style==='out'?'#e1dfd3':'#f0efeb'
      g.fillRect(x,y,w,tall);g.strokeRect(x,y,w,tall);g.fillStyle=style==='out'?'#5f5d53':'#132827';g.fillText(n,x+20,y+tall*.7);x+=w+14}
    g.setLineDash([]);y+=tall+36}
  chips(names,'in')
  if(missing.length){g.fillStyle='#9e2633';g.font=`800 32px ${sans}`;g.fillText('빠진 이름 '+missing.length,pad,y+20);y+=44;chips(missing,'out')}
  }
  g.fillStyle='#132827';g.fillRect(0,1228,W,122);g.fillStyle='#f2c16e';g.font=`800 36px ${sans}`;g.fillText(note,pad,1282)
  g.fillStyle='#e8e6da';g.font=`600 28px ${sans}`;g.fillText('기자의 인생 · 출처: GenRank.com',pad,1324)
  return c
}

// 휴대폰에서는 공유 창을, 아니면 파일로 내려받는다.
export async function sharePaper(canvas,name){
  const blob=await new Promise(done=>canvas.toBlob(done,'image/png'))
  if(!blob)return '그림을 만들지 못했어요. 화면을 캡처해 주세요.'
  const file=new File([blob],name,{type:'image/png'})
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});return '보냈습니다'}catch(e){if(e.name==='AbortError')return ''}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),4000)
  return '그림을 저장했습니다'
}
