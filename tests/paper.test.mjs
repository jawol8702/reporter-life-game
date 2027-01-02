import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {paperImage} from '../src/paper.mjs'
import {compareEditions} from '../src/vanish.mjs'
import {solve} from '../src/round.mjs'

function capture(t){
  let footer=false
  const printed=[],g={
    fillRect(x,y){if(!x)footer=y===1228},strokeRect(x,y,w,h){assert.ok(y+h<=1210&&x+w<=1010)},beginPath(){},arc(){},fill(){},stroke(){},setLineDash(){},
    measureText(text){return {width:[...text].reduce((n,c)=>n+(c>'~'?1:.55),0)*parseInt(this.font.match(/\d+px/)[0])}},
    fillText(text,x,y,maxWidth=Infinity){
      assert.ok(y<(footer?1350:1210)&&(this.textAlign==='right'?x:x+Math.min(maxWidth,this.measureText(text).width))<=1010,text)
      assert.notEqual(text,'…')
      printed.push(text)
    }
  }
  globalThis.document={createElement:()=>({getContext:()=>g})}
  t.after(()=>delete globalThis.document)
  return printed
}
const boards=JSON.parse(readFileSync('data/snapshot.json','utf8'))
const b=boards.find(b=>b.week==='2026-12-20'&&b.slug==='influential-figures-human-history-ko')
const all=[...new Set(b.pages.flatMap(p=>p.items.map(x=>x.name)))]
function issueFor(pair){
  const on=new Set(b.pages.filter(p=>pair.includes(p.letter)).flatMap(p=>p.items.map(x=>x.name)))
  return {date:b.week,headline:`17명 가운데 ${on.size}명을 실은 호외`,question:b.question,
    names:all.filter(n=>on.has(n)),missing:all.filter(n=>!on.has(n)),note:'호외'}
}

test('특보 제목과 설명에서 인명과 측정 주를 온전히 두고 행 길이를 맞춘다',t=>{
  const printed=capture(t)
  const question='지난 세 번의 측정 주 가운데 이 사람의 이름을 가장 많이 말한 주는 언제인가요?'
  paperImage({date:'이름 특보',headline:'‘에이브러햄 링컨’, 4곳에서 1곳으로 줄었다',question,
    rows:[{label:'12월 27일',by:1}],body:'마지막 주에는 한 곳이 말했어요.',note:'이름 특보'})
  assert.deepEqual(printed.slice(2,4),['‘에이브러햄 링컨’,','4곳에서 1곳으로 줄었다'])
  const lines=printed.slice(4,printed.indexOf('12월 27일'))
  assert.equal(lines.join(' '),question)
  assert.ok(lines.some(line=>line.includes('측정 주')))
  assert.ok(Math.abs(lines[0].length-lines[1].length)<6)
})

test('표지에서 고른 15가지 호외의 비교 명단과 전체 이름을 빠짐없이 인쇄한다',t=>{
  const printed=capture(t),next=boards.find(x=>x.slug===b.slug&&x.week==='2026-12-27')
  const picks=Object.keys(solve(b).scores)
  assert.equal(picks.length,15)
  for(const pick of picks){
    printed.length=0
    const edition={...compareEditions(b,next,pick,null,true),otherLabel:'다른 선택',nextDay:'12월 27일'}
    const {mine,other}=edition
    const title=`12월 27일 AI 답에서 빠진 5명 중 내 호외에 남은 ${mine.names.length}명`
    const c=paperImage({...issueFor(pick),edition,body:[title,mine.names.join(', ')].join('\n')})
    assert.deepEqual([c.width,c.height],[1080,1350])
    const lines=printed.slice(0,printed.indexOf(all[0]))
    for(const group of [mine,other]){
      assert.ok(lines.join(' ').includes(group.pair+' '+group.total+'명'),pick)
      assert.ok(lines.join(' ').includes(group.names.join(', ')),pick)
      for(const n of group.names)assert.ok(lines.some(line=>line.includes(n)),n)
    }
    for(const n of all)assert.ok(printed.includes(n),pick+' '+n)
  }
})

test('다섯 주의 이름 특보도 설명을 출처 띠 위에 싣는다',t=>{
  const printed=capture(t)
  const body='마지막 주에는 어느 AI도 말하지 않았어요. 전체 기록에서 한 곳만 말한 이름은 100번 중 47번 다음 주에 사라졌어요.'
  const rows=Array.from({length:5},(_,i)=>({label:'제'+(i+1)+'주',by:4-i}))
  paperImage({date:'특보',headline:'‘에이브러햄 링컨’, 1주째 어디에도 없다',question:b.question,rows,body,note:'특보'})
  assert.equal(printed.slice(printed.indexOf('0곳')+1,-2).join(' '),body)
})

test('긴 설명과 인명이 겹쳐도 빠진 이름을 줄임표로 생략하지 않는다',t=>{
  const printed=capture(t),issue=issueFor('AC')
  issue.question+=' '+issue.question
  issue.names=issue.names.map(n=>n+' 대학원 선임 연구위원')
  paperImage(issue)
  for(const n of [...issue.names,...issue.missing])assert.ok(printed.includes(n),n)
})

test('호외 그림에 다음 주 비교와 이름을 온전히 싣고 출처 위에서 끝낸다',t=>{
  const printed=capture(t)
  for(const pick of ['CD','AC','AB']){
    const issue=issueFor(pick)
    const kept=['에이브러햄 링컨','찰스 다윈','카를 마르크스','줄리어스 시저','나폴레옹'].filter(n=>issue.names.includes(n))
    const title=`12월 27일 AI 답에서 빠진 5명 중 내 호외에 남은 ${kept.length}명`
    printed.length=0
    const c=paperImage({...issue,body:[title,kept.join(', ')].join('\n').trim()})
    assert.deepEqual([c.width,c.height],[1080,1350])
    assert.ok(printed.includes(title),pick)
    const lines=printed.slice(printed.indexOf(title)+1,printed.indexOf(all[0]))
    assert.equal(lines.join(' '),kept.join(', '))
    for(const n of kept)assert.ok(lines.some(line=>line.includes(n)),n)
    for(const n of all)assert.ok(printed.includes(n),n)
  }
})

test('동점인 두 신문과 긴 명단을 빠뜨리지 않고 예상을 실제 답과 대조한다',t=>{
  const printed=capture(t)
  const kept=['찰스 다윈','카를 마르크스','에이브러햄 링컨']
  const mine={pair:'BC',total:12,names:kept}
  const prediction={name:'찰스 다윈',service:'Claude',guess:'나온다',services:[],correct:false}
  for(const other of [{pair:'BF',total:12,names:[]},{pair:'CD',total:17,names:[...kept,'줄리어스 시저','나폴레옹']}]){
    printed.length=0
    paperImage({...issueFor(mine.pair),
      body:'12월 27일 AI 답에서 빠진 5명 중 내 호외에 남은 3명\n'+kept.join(', '),
      edition:{mine,other,otherLabel:'친구',gone:5,nextDay:'12월 27일'},prediction})
    const result=printed.slice(0,printed.indexOf('예수')).join(' ')
    assert.match(result,/BC 12명/)
    assert.ok(result.includes('친구 '+other.pair+' '+other.total+'명'))
    assert.ok(result.includes('남은 3명 '+kept.join(', ')))
    assert.ok(result.includes('친구 '+other.pair+'에 남은 '+other.names.length+'명'+(other.names.length?' '+other.names.join(', '):'')))
    for(const n of all)assert.ok(printed.includes(n),n)
    assert.ok(printed.includes('내가 뺀 이름 5'))
    assert.match(printed.join(' '),/찰스 다윈.*Claude.*나온다.*12월 27일.*0곳.*빗나갔다.*GenRank.com/)
  }
})

test('혼자 고른 호외에서는 친구와 예측을 지어내지 않는다',t=>{
  const printed=capture(t)
  const mine={pair:'BF',total:12,names:[]}
  const other={pair:'BC',total:12,names:['찰스 다윈','카를 마르크스','에이브러햄 링컨']}
  paperImage({...issueFor(mine.pair),
    edition:{mine,other,otherLabel:'다른 선택',gone:5,nextDay:'12월 27일'},
    body:'12월 27일 AI 답에서 빠진 5명 중 내 호외에 남은 0명'})
  const text=printed.join(' ')
  assert.match(text,/BF 12명.*다른 선택 BC 12명.*내 호외에 남은 0명.*다른 선택 BC에 남은 3명 찰스 다윈, 카를 마르크스, 에이브러햄 링컨/)
  assert.doesNotMatch(text,/친구|내 예상|맞혔다|빗나갔다/)
})

test('다음 주가 없거나 전원이 남으면 빈 명단 대결을 만들지 않는다',t=>{
  const printed=capture(t)
  const issue={date:'2026-12-13',headline:'우리 신문',question:'누구인가?',names:['이상엽'],note:'호외'}
  const mine={pair:'AD',total:1,names:[]},other={pair:'BE',total:1,names:[]}
  paperImage({...issue,edition:{mine,other,otherLabel:'친구',gone:null,nextDay:''}})
  assert.match(printed.join(' '),/AD 1명.*친구 BE 1명/)
  assert.doesNotMatch(printed.join(' '),/0명|예상|다음 주|남은/)
  printed.length=0
  paperImage({...issue,body:'12월 20일 AI 답에서 사라진 이름은 없습니다.',
    edition:{mine,other:null,gone:0,nextDay:'12월 20일'},
    prediction:{name:'이상엽',service:'Gemini',guess:'나온다',services:['네이버 AI 브리핑','Gemini'],correct:true}})
  assert.match(printed.join(' '),/사라진 이름은 없습니다.*이상엽.*Gemini.*나온다.*12월 20일.*네이버 AI 브리핑, Gemini.*맞혔다.*GenRank.com/)
  assert.doesNotMatch(printed.join(' '),/0명|친구|다른 선택/)
})
