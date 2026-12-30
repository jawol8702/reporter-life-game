// 배경음악은 녹음 파일 없이 그때그때 합성한다. 선율과 화음은 이 게임을 위해 새로 썼고 음높이는 MIDI 번호다.
// 편집국의 단조 선율이 은퇴 장면에서 장조 왈츠로 돌아온다.
const SCORES={
  desk:{bpm:76,beats:4,bass:[[36,43,39,41],[41,44,48,47],[46,50,53,52],[39,43,46,45],[44,48,51,50],[38,44,41,42],[43,47,50,41],[36,43,39,43]],
    chords:[[51,55,58,62],[56,60,63,67],[56,60,62,67],[55,58,62,65],[55,60,63,67],[53,56,60,62],[53,56,59,62],[51,55,57,62]],hits:[0,1.67],brush:true,
    tune:[[[0,67,1.4],[1.67,70,.3],[2,72,1.6]],[[.67,72,.3],[1,70,.6],[1.67,65,1.8]],[[2,70,.6],[2.67,67,1.2]],[[0,65,2.6]],
      [[1,63,.6],[1.67,67,.3],[2,72,1.6]],[[0,68,1.4],[1.67,65,1.8]],[[0,62,.9],[1,65,.6],[1.67,68,.3],[2,71,1.6]],[[0,72,3]]]},
  night:{bpm:58,beats:4,bass:[[44],[39],[41],[36],[44],[43],[36],[43]],
    chords:[[55,60,63,67],[55,58,62,65],[56,60,63,67],[51,55,58,62],[56,60,63,67],[53,56,59,62],[51,55,58,62],[53,59,62,65]],roll:true,
    tune:[[[2,75,1.6]],[],[[1,72,1],[2,65,1.6]],[],[[2,72,1.6]],[[2,71,1.6]],[[1,67,2.5]],[]]},
  end:{bpm:84,beats:3,bass:[[39],[36],[41],[46],[43],[36],[41],[39]],
    chords:[[55,58,62],[55,58,63],[56,60,63],[56,62,65],[58,62,65],[55,58,63],[56,62,65],[55,58,63]],hits:[1,2],
    tune:[[[0,67,.9],[1,70,.4],[1.5,72,1.4]],[[0,72,.4],[.5,70,.4],[1,67,1.8]],[[1,68,.9],[2,67,.9]],[[0,65,2.6]],
      [[0,62,.9],[1,67,.4],[1.5,70,1.4]],[[0,67,.9],[1,63,1.8]],[[0,65,.9],[1,68,.4],[1.5,74,1.4]],[[0,75,2.8]]]}
}
export const moodFor=page=>({negotiation:'night',night:'night',rewind:'end',end:'end'})[page]??'desk'

// 한 마디의 음표. at과 len은 박자 단위다. 편집국 선율은 여덟 마디 걸러 쉬어 오래 들어도 덜 물린다.
export function musicBar(mood,n){
  const s=SCORES[mood],i=n%8,round=Math.floor(n/8),notes=[]
  s.bass[i].forEach((key,k)=>notes.push({voice:'bass',key,at:k,len:s.bass[i].length>1?.9:s.beats-.2,vol:.2}))
  if(s.roll)[0,1,2,3,2,1].forEach((c,k)=>notes.push({voice:'keys',key:s.chords[i][c],at:k*.66,len:1.6,vol:.05}))
  else s.hits.forEach((at,k)=>s.chords[i].forEach(key=>notes.push({voice:'keys',key,at,len:k?.5:1.5,vol:k?.028:.042})))
  if(s.brush)[0,1,1.67,2,3,3.67].forEach(at=>notes.push({voice:'brush',key:0,at,len:at%2===1?.3:.12,vol:at%2===1?.035:.014}))
  if(mood!=='desk'||round%2===0)s.tune[i].forEach(([at,key,len])=>notes.push({voice:'bell',key:key+(round%4===2?-12:0),at,len,vol:.07}))
  return {notes,beat:60/s.bpm,beats:s.beats}
}

let hiss
export function hissFor(ctx){
  if(hiss?.sampleRate!==ctx.sampleRate){
    hiss=ctx.createBuffer(1,ctx.sampleRate/2,ctx.sampleRate)
    const data=hiss.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  return hiss
}
function playNote(ctx,out,{voice,key,vol},start,length){
  const amp=ctx.createGain(),end=start+length
  amp.gain.setValueAtTime(.0001,start)
  amp.gain.exponentialRampToValueAtTime(vol,start+(voice==='keys'?.02:.008))
  amp.gain.exponentialRampToValueAtTime(.0001,end+.12)
  amp.connect(out)
  if(voice==='brush'){
    const noise=ctx.createBufferSource(),band=ctx.createBiquadFilter()
    noise.buffer=hissFor(ctx);band.type='bandpass';band.frequency.value=5200;band.Q.value=.6
    noise.connect(band).connect(amp);noise.start(start);noise.stop(end+.15)
    return
  }
  const hz=440*2**((key-69)/12)
  // 배음 하나를 옅게 더해 콘트라베이스, 전기 피아노, 비브라폰을 구별한다.
  for(const [ratio,share] of {bass:[[1,.8],[2,.25]],keys:[[1,.8],[2,.2]],bell:[[1,.85],[4,.1]]}[voice]){
    const osc=ctx.createOscillator(),part=ctx.createGain()
    osc.type=voice==='bass'&&ratio===1?'triangle':'sine'
    osc.frequency.value=hz*ratio;part.gain.value=share
    osc.connect(part).connect(amp);osc.start(start);osc.stop(end+.15)
  }
}

// 한 마디를 예약하고 그 길이를 초로 돌려준다.
export function playBar(ctx,out,mood,n,start){
  const {notes,beat,beats}=musicBar(mood,n)
  for(const note of notes)playNote(ctx,out,note,start+note.at*beat,note.len*beat)
  return beats*beat
}
