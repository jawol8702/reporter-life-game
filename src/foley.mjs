import {hissFor} from './music.mjs'

// 효과음도 녹음 없이 합성한다. 울림이 있는 소리는 ring, 종이와 바람은 잡음을 걸러 만든 brush다.
// 각 항목은 [시작 초, 길이, 시작 주파수, 끝 주파수, 크기, 파형 또는 'brush'].
export function soundOf(kind,seconds=2){
  const clunk=at=>[[at,.09,150,52,.16,'triangle'],[at,.03,2600,1500,.05,'brush']]
  if(kind==='phone')return Array.from({length:12},(_,i)=>[Math.floor(i/6)*.42+i%6*.05,.07,i%2?1310:1040,i%2?1290:1025,.03,'sine']).concat(clunk(.8))
  if(kind==='lift')return [[0,.13,2300,5200,.06,'brush']]
  if(kind==='drop')return [[0,.08,4200,1800,.07,'brush'],[.01,.1,170,62,.15,'triangle']]
  if(kind==='rub')return [[0,.12,2300+Math.random()*900,3700,.045,'brush']]
  if(kind==='whoosh')return [[0,.55,380,2600,.12,'brush']]
  if(kind==='slam')return [[0,.34,125,36,.34,'triangle'],[0,.13,1100,420,.16,'brush'],[.09,.2,3600,1900,.03,'brush']]
  if(kind==='tick')return [[0,.03,1750,1400,.022,'sine']]
  if(kind==='hour')return [[0,.03,1900,1500,.03,'sine'],[.16,.03,1500,1200,.03,'sine'],[.62,.7,660,652,.07,'sine'],[.62,.35,1652,1640,.02,'sine']]
  if(kind==='rewind')return [[0,.5,900,3600,.05,'brush']].concat(Array.from({length:6},(_,i)=>[i*.08,.08,140+i*70,320+i*70,.06,'triangle']))
  if(kind==='print'){
    // 손잡이가 걸리고, 점점 빨라진 윤전기가 쿵, 착 소리를 번갈아 낸다.
    const notes=clunk(0).concat([[.1,seconds,190,240,.05,'brush']])
    let at=.22,gap=.24
    for(let i=0;at<seconds;i++){
      notes.push(i%2?[at,.04,3100,2100,.055,'brush']:[at,.09,98,46,.15,'triangle'])
      if(i%4===3)notes.push([at,.1,1800,4600,.03,'brush'])
      at+=gap;gap=Math.max(.095,gap*.86)
    }
    return notes
  }
  return [[0,.09,3900,2300,.05,'brush']]
}

export function playSound(ctx,out,kind,seconds){
  for(const [delay,length,from,to,vol,type] of soundOf(kind,seconds)){
    const amp=ctx.createGain(),start=ctx.currentTime+delay,end=start+length
    const source=type==='brush'?ctx.createBufferSource():ctx.createOscillator()
    let pitch=source.frequency,tail=source
    if(type==='brush'){
      tail=ctx.createBiquadFilter();tail.type='bandpass';tail.Q.value=.8;pitch=tail.frequency
      source.buffer=hissFor(ctx);source.loop=true;source.connect(tail)
    }else source.type=type
    pitch.setValueAtTime(from,start);pitch.exponentialRampToValueAtTime(to,end)
    amp.gain.setValueAtTime(.0001,start)
    amp.gain.exponentialRampToValueAtTime(vol,start+Math.min(.012,length/3))
    // 긴 소리는 끝까지 버티다 사라지고, 짧은 소리는 치자마자 잦아든다.
    if(length>.4)amp.gain.setValueAtTime(vol,start+length*.7)
    amp.gain.exponentialRampToValueAtTime(.0001,end)
    tail.connect(amp).connect(out);source.start(start);source.stop(end+.02)
  }
}
