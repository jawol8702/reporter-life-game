import {printedName} from './page.mjs'

// 이름의 수명: 한 주에 몇 곳이 말했느냐에 따라 그 이름이 다음 주에도 남는지 센다.
// 한 판을 이름과, 그 이름을 말한 서비스(여섯 자리 이진수)로 줄인다. 답변 글은 담지 않는다.
const lifeVoices=['ChatGPT','네이버 AI 브리핑','Claude','Gemini','구글 AI 개요','네이버 AI탭']
export function leafOf({slug,question,category,week,pages}){
  const names={}
  for(const p of pages)for(const x of p.items)(names[x.slug]??=[printedName(x),0])[1]|=1<<lifeVoices.indexOf(p.service)
  return {slug,question,category,week,names}
}
const voicesIn=mask=>lifeVoices.filter((_,i)=>mask>>i&1)

export function lifeOf(leaves){
  const papers=[...new Map(leaves.map(x=>[x.week+' '+x.slug,x])).values()].sort((a,b)=>a.week<b.week?-1:1)
  const at=new Map(papers.map(x=>[x.slug+' '+x.week,x])),after=(x,n)=>at.get(x.slug+' '+new Date(Date.parse(x.week)+n*7*864e5).toISOString().slice(0,10))
  const next={1:[0,0],2:[0,0],3:[0,0],4:[0,0]},cases=[],steps=new Map()
  const unique=new Set(),compared=new Map()
  let pairs=0
  // 이름 수, 한 곳만 말한 수, 여섯 곳이 모두 말한 수. AI마다 [혼자 말한 수, 말한 수]
  const spread={names:0,one:0,all:0},alone=Object.fromEntries(lifeVoices.map(v=>[v,[0,0]]))
  for(const now of papers){
    for(const [item,[,mask]] of Object.entries(now.names)){
      const by=voicesIn(mask)
      unique.add(item)
      spread.names++
      if(by.length===1){spread.one++;alone[by[0]][0]++}
      if(by.length===lifeVoices.length)spread.all++
      for(const v of by)alone[v][1]++
    }
    const then=after(now,1)
    if(!then)continue
    compared.set(now.slug,now.question)
    pairs++
    const step=steps.get(now.week)??{week:now.week,to:then.week,one:[0,0],many:[0,0]}
    steps.set(now.week,step)
    for(const [item,[name,mask]] of Object.entries(now.names)){
      const by=voicesIn(mask),gone=!then.names[item]
      for(const row of [next[Math.min(by.length,4)],by.length===1?step.one:by.length>3?step.many:[0,0]]){row[1]++;if(gone)row[0]++}
      // 사라진 다음 주까지 재었을 때만 돌아왔는지 말할 수 있다
      if(by.length===1){const later=after(now,2);cases.push({item,name,slug:now.slug,question:now.question,by:by[0],week:now.week,to:then.week,gone,back:gone&&later?!!later.names[item]:null})}
    }
  }
  spread.unique=unique.size
  const comparison={questions:compared.size,pairs,observations:Object.values(next).reduce((sum,[,n])=>sum+n,0),uniqueOne:new Set(cases.map(x=>x.item)).size}
  return {papers:papers.length,answers:papers.length*6,questions:new Set(papers.map(x=>x.slug)).size,weeks:new Set(papers.map(x=>x.week)).size,first:papers[0]?.week,last:papers.at(-1)?.week,next,cases,sources:[...compared],steps:[...steps.values()],spread,alone,comparison}
}
