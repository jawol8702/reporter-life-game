import {printedName} from './page.mjs'
import {solve} from './round.mjs'

// 같은 질문을 주마다 다시 물었을 때, 여섯 곳 모두의 답에서 사라지거나 돌아온 이름을 센다.
// 서비스마다 한 주에 한 번 측정한 답이고 원본 주소가 같으면 같은 이름으로 본다. 까닭은 데이터로 알 수 없다.
export function weeksOf(boards,slug){
  const byWeek=new Map()
  for(const b of boards)if(b.slug===slug&&b.revision.startsWith('api-'))byWeek.set(b.week,b)
  return [...byWeek.values()].sort((a,b)=>a.week<b.week?-1:1)
}
const itemsIn=b=>new Map(b.pages.flatMap(p=>p.items).map(x=>[x.slug,x]))
const consecutive=(a,b)=>Date.parse(b.week)-Date.parse(a.week)===7*864e5

export function pastEditions(boards){
  const pairs=[]
  for(const slug of [...new Set(boards.map(b=>b.slug))].sort()){
    const weeks=weeksOf(boards,slug)
    for(let i=1;i<weeks.length;i++)if(consecutive(weeks[i-1],weeks[i]))pairs.push([weeks[i-1],weeks[i]])
  }
  return pairs.sort(([a],[b])=>b.week.localeCompare(a.week))
}

// by는 그 주에 이름을 말한 서비스 수. 한 곳만 부르던 이름이 빠진 것을 여섯 곳이 지운 것처럼 말하지 않기 위해 함께 보여 준다.
export function vanishing(boards,slug){
  const measured=weeksOf(boards,slug),start=measured.findIndex((b,i)=>i>0&&consecutive(measured[i-1],b))
  if(start<0)return null
  const weeks=measured.slice(start-1)
  const sets=weeks.map(itemsIn),first=[...sets[0].values()]
  const names=first.map(x=>({slug:x.slug,name:printedName(x),seen:sets.map(s=>s.has(x.slug)),by:weeks.map(b=>b.pages.filter(p=>p.items.some(y=>y.slug===x.slug)).length)}))
  const gone=names.filter(x=>!x.seen[1]),back=gone.filter(x=>x.seen.slice(2).some(Boolean))
  return {slug,question:weeks[0].question,weeks:weeks.map(b=>b.week),boards:weeks,names,gone,back,stayed:names.filter(x=>x.seen.every(Boolean))}
}

// 가장 많이 사라졌다 돌아온 질문을 대표로 삼는다. 새 주가 들어오면 다시 계산된다.
export function vanishStory(boards){
  const all=[...new Set(boards.map(b=>b.slug))].map(slug=>vanishing(boards,slug)).filter(x=>x?.gone.length)
  return all.sort((a,b)=>b.back.length-a.back.length||b.gone.length-a.gone.length)[0]??null
}

// ‘다섯 자리’처럼 물건을 셀 때 쓰는 수
export const inWords=n=>['','한','두','세','네','다섯','여섯','일곱','여덟','아홉','열'][n]??n

// 한 사람이 ‘김구’와 ‘김구 독립운동가’처럼 갈려 적힌 이름인지
export const sameFace=(a,b)=>a===b||a.startsWith(b+' ')||b.startsWith(a+' ')

export function extraMentions(next,tip){
  return next.pages.filter(p=>p.items.some(x=>x.slug===tip.slug||sameFace(printedName(x),tip.name))).map(p=>p.service)
}

// 다음 주 결과를 보지 않고 원고 순서대로 한 곳만 언급한 첫 이름을 고른다.
export function extraTip(before){
  for(const x of itemsIn(before).values()){
    const tip={slug:x.slug,name:printedName(x)},by=extraMentions(before,tip)
    if(by.length===1)return {...tip,service:by[0]}
  }
  return null
}

// null은 비교할 자료가 없는 경우, 빈 배열은 모두 남은 경우다.
export function goneBetween(before,now){
  if(!now||now.slug!==before.slug||!consecutive(before,now))return null
  const here=itemsIn(now),names=[...here.values()].map(printedName)
  return [...itemsIn(before).values()].filter(x=>!here.has(x.slug)&&!names.some(n=>sameFace(printedName(x),n)))
    .map(x=>({slug:x.slug,name:printedName(x),was:before.pages.filter(p=>p.items.some(y=>y.slug===x.slug)).map(p=>p.service)}))
}

export function tally(b,pair){
  const m=new Map()
  for(const p of b.pages)for(const x of p.items)if(!m.has(x.slug))m.set(x.slug,printedName(x))
  const on=new Set(b.pages.filter(p=>pair.includes(p.letter)).flatMap(p=>p.items.map(x=>x.slug)))
  return {kept:[...m].filter(([k])=>on.has(k)),missing:[...m].filter(([k])=>!on.has(k)),total:m.size}
}

export function compareEditions(b,next,pick,rival,firstPrint=false){
  const gone=goneBetween(b,next)
  function edition(choice){
    const pair=[...choice.toUpperCase()].sort().join(''),{kept}=tally(b,pair)
    const names=(gone??[]).filter(x=>kept.some(([slug])=>slug===x.slug)).map(x=>x.name)
    return {pair,total:kept.length,names}
  }
  const mine=edition(pick)
  let other=rival?edition(rival):null
  if(!rival&&gone?.length){
    let best=0
    for(const pair of Object.keys(solve(b).scores).sort()){
      const candidate=edition(pair)
      const tie=candidate.total===mine.total
      if(!tie&&!firstPrint)continue
      const diff=mine.names.filter(n=>!candidate.names.includes(n)).length+
        candidate.names.filter(n=>!mine.names.includes(n)).length
      // 같은 인원의 다른 명단이 한 장이라도 있으면 인원이 다른 신문보다 먼저 고른다.
      const score=diff+(tie?gone.length:0)
      if(diff&&score>best){other=candidate;best=score}
    }
  }
  return {mine,other,gone:gone?.length??null}
}

// 실제 원고에서 다음 주에 남긴 이름 수가 가장 크게 갈리는 동점 두 장을 찾는다.
export function leadPair(b,next){
  if(!b||!next)return null
  let best=null,gap=0
  for(const pick of Object.keys(solve(b).scores).sort()){
    const {mine,other}=compareEditions(b,next,pick)
    if(other&&mine.names.length-other.names.length>gap){
      best={mine,other}
      gap=mine.names.length-other.names.length
    }
  }
  return best
}

// 첫 화면의 신문. 가장 최근 주에 지난주 이름이 가장 많이 사라진 질문을 골라, 이번 주 이름은 찍고 사라진 이름에는 지난주에 말한 곳(was)을 남긴다.
// 사라진 이름이 없는 주는 건너뛰어 거슬러 올라간다. 새 주가 들어오면 다시 계산된다.
export function frontPage(boards){
  const pages=pastEditions(boards).flatMap(([before,now])=>{
    const gone=goneBetween(before,now)
    if(!gone.length)return []
    const here=[...itemsIn(now).values()].map(x=>({slug:x.slug,name:printedName(x)}))
    return [{slug:now.slug,question:now.question,from:before.week,to:now.week,board:before,gone:gone.length,names:[...here,...gone].sort((a,b)=>a.name.localeCompare(b.name,'ko'))}]
  })
  return pages.sort((a,b)=>a.to<b.to?1:a.to>b.to?-1:b.gone-a.gone)[0]??null
}

// 지금까지 잰 주마다 그 이름이 여섯 곳 가운데 한 곳에라도 있었는지
export const presence=(boards,slug,name)=>weeksOf(boards,slug).map(b=>itemsIn(b).has(name))

// 이번 주 호외: 가장 새 주에서, 두 장에 다 실을 수 없고 지난주와 가장 많이 달라진 질문.
// ‘김대중’과 ‘김대중 전 대통령’처럼 한 사람이 두 이름으로 나오는 판은 몇 명이라고 셀 수 없어 뒤로 미룬다.
const twice=b=>{const n=[...itemsIn(b).values()].map(printedName);return n.some(x=>n.some(y=>y!==x&&y.startsWith(x+' ')))}
export function extraBoard(boards){
  const api=boards.filter(b=>b.revision.startsWith('api-')),week=api.map(b=>b.week).sort().at(-1)
  const change=b=>{const w=weeksOf(boards,b.slug),i=w.findIndex(x=>x.week===b.week);if(i<1)return 0
    const a=itemsIn(w[i-1]),z=itemsIn(b);return [...a.keys()].filter(k=>!z.has(k)).length+[...z.keys()].filter(k=>!a.has(k)).length}
  const list=[...new Map(api.filter(b=>b.week===week).map(b=>[b.slug,b])).values()]
  return list.sort((a,b)=>{const full=x=>{const s=solve(x);return s.best===s.total?1:0};return twice(a)-twice(b)||full(a)-full(b)||change(b)-change(a)})[0]??null
}

// 넣은 이름이 질문마다, 주마다 여섯 곳 가운데 몇 곳에서 나왔는지. 띄어쓰기는 무시하고, 한 글자는 똑같을 때만 찾는다.
export function traces(boards,text){
  const flat=x=>x.normalize('NFC').replace(/\s/g,'').toLowerCase(),want=flat(text),out=[]
  if(!want)return out
  for(const slug of new Set(boards.map(b=>b.slug))){
    const weeks=weeksOf(boards,slug),names=new Map()
    // 같은 사람도 주마다 다르게 적힌다(‘박정희’, ‘박정희 전 대통령’). 어느 표기로 넣어도 찾고, 보여 줄 때는 가장 새 표기를 쓴다.
    for(const b of weeks)for(const [item,x] of itemsIn(b))names.set(item,[...names.get(item)??[],printedName(x)])
    for(const [item,spelled] of names){
      const name=spelled.at(-1),same=spelled.some(n=>flat(n)===want)
      if(same||want.length>1&&spelled.some(n=>flat(n).includes(want)))out.push({name,item,slug,same,question:weeks.at(-1).question,board:weeks.findLast(b=>itemsIn(b).has(item)),
        weeks:weeks.map(b=>({week:b.week,by:b.pages.filter(p=>p.items.some(y=>y.slug===item)).length}))})
    }
  }
  return out.sort((a,b)=>b.same-a.same||b.weeks.length-a.weeks.length)
}

// 한 주에 몇 곳이 말한 이름이 다음 주에 어느 곳에서도 나오지 않았는지: [사라진 횟수, 전체]. 잇달아 잰 두 주를 한 번으로 센다.
export function lastingOdds(boards){
  const odds={one:[0,0],many:[0,0]}
  for(const slug of new Set(boards.map(b=>b.slug))){
    const weeks=weeksOf(boards,slug)
    for(let i=0;i+1<weeks.length;i++){
      if(!consecutive(weeks[i],weeks[i+1]))continue
      const next=itemsIn(weeks[i+1])
      for(const item of itemsIn(weeks[i]).keys()){
        const by=weeks[i].pages.filter(p=>p.items.some(y=>y.slug===item)).length,row=by===1?odds.one:by>=4?odds.many:null
        if(row){row[1]++;if(!next.has(item))row[0]++}
      }
    }
  }
  return odds
}
// 같은 질문에서 마지막 주에 네 곳 이상이 말했고 한 주도 빠지지 않은 이름, 많이 말한 순
export function steadyNames(boards,slug){
  const weeks=weeksOf(boards,slug),last=weeks.at(-1),by=(b,k)=>b.pages.filter(p=>p.items.some(y=>y.slug===k)).length
  return weeks.length>1?[...itemsIn(last)].map(([k,x])=>({item:k,name:printedName(x),by:by(last,k)})).filter(x=>x.by>=4&&weeks.every(b=>by(b,x.item))).sort((a,b)=>b.by-a.by):[]
}

// 주마다 말한 곳의 수를 한 줄 기사 제목으로. 조사를 틀리지 않게 이름 뒤에서 끊는다.
export function headlineOf({name,weeks}){
  const by=weeks.map(w=>w.by),n=by.length,first=by[0],last=by.at(-1),since=by.findIndex(Boolean),gap=by.slice(since).some((x,i,a)=>!x&&a.slice(i).some(Boolean))
  const say=n<2?`첫 측정에서 여섯 곳 중 ${last}곳`:!last?`${n-1-by.findLastIndex(Boolean)}주째 어디에도 없다`:gap?'사라졌다 돌아왔다':since===n-1?'새로 이름을 올렸다':since?'뒤늦게 자리를 잡았다'
    :by.every(x=>x===6)?`${n}주 내내 여섯 곳 모두`:last-first>1?`${first}곳에서 ${last}곳으로 늘었다`:first-last>1?`${first}곳에서 ${last}곳으로 줄었다`:`${n}주째 자리를 지켰다`
  return `‘${name}’, ${say}`
}
