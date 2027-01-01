import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {paperImage} from '../src/paper.mjs'

test('호외 그림에 다음 주 비교와 이름을 온전히 싣고 출처 위에서 끝낸다',t=>{
  const printed=[],g={
    fillRect(){},strokeRect(){},beginPath(){},arc(){},fill(){},setLineDash(){},
    measureText(text){return {width:[...text].reduce((n,c)=>n+(c>'~'?1:.55),0)*parseInt(this.font.match(/\d+px/)[0])}},
    fillText(text,x,y){if(y<1228)printed.push(text)}
  }
  globalThis.document={createElement:()=>({getContext:()=>g})}
  t.after(()=>delete globalThis.document)
  const b=JSON.parse(readFileSync('data/snapshot.json','utf8')).find(b=>b.week==='2026-12-20'&&b.slug==='influential-figures-human-history-ko')
  const all=[...new Set(b.pages.flatMap(p=>p.items.map(x=>x.name)))]
  for(const pick of ['CD','AC','AB']){
    const on=new Set(b.pages.filter(p=>pick.includes(p.letter)).flatMap(p=>p.items.map(x=>x.name)))
    const kept=['에이브러햄 링컨','찰스 다윈','카를 마르크스','줄리어스 시저','나폴레옹'].filter(n=>on.has(n))
    const title=`12월 27일 AI 답에서 빠진 5명 중 내 호외에 남은 ${kept.length}명`
    printed.length=0
    const c=paperImage({date:b.week,headline:`17명 가운데 ${on.size}명을 실은 호외`,question:b.question,
      names:all.filter(n=>on.has(n)),missing:all.filter(n=>!on.has(n)),body:[title,kept.join(', ')].join('\n').trim(),note:'호외'})
    assert.deepEqual([c.width,c.height],[1080,1350])
    assert.ok(printed.includes(title),pick)
    const lines=printed.slice(printed.indexOf(title)+1,printed.indexOf(all[0]))
    assert.equal(lines.join(' '),kept.join(', '))
    for(const n of kept)assert.ok(lines.some(line=>line.includes(n)),n)
    for(const n of all)assert.ok(printed.includes(n),n)
  }
})
