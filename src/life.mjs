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
  const next={1:[0,0],2:[0,0],3:[0,0],4:[0,0]},cases=[]
  for(const now of papers){
    const then=after(now,1)
    if(!then)continue
    for(const [item,[name,mask]] of Object.entries(now.names)){
      const by=voicesIn(mask),row=next[Math.min(by.length,4)],gone=!then.names[item]
      row[1]++
      if(gone)row[0]++
      // 사라진 다음 주까지 재었을 때만 돌아왔는지 말할 수 있다
      if(by.length===1){const later=after(now,2);cases.push({item,name,slug:now.slug,question:now.question,by:by[0],week:now.week,to:then.week,gone,back:gone&&later?!!later.names[item]:null})}
    }
  }
  return {papers:papers.length,answers:papers.length*6,questions:new Set(papers.map(x=>x.slug)).size,weeks:new Set(papers.map(x=>x.week)).size,first:papers[0]?.week,last:papers.at(-1)?.week,next,cases}
}
