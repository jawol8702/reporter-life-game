import {currentIndices,explain,solve} from './round.mjs'
import {needsOverlap} from './discovery.mjs'

export function newsCycle(boards,records){
  const current=currentIndices(boards).filter(i=>boards[i].revision?.startsWith('api-'))
  const weeks=[...new Set(current.map(i=>boards[i].week))].sort()
  const issues=[]
  for(const item of Array.isArray(records)?records:[]){
    if(!item||typeof item.headline!=='string'||typeof item.note!=='string'||!item.headline.trim()||!item.note.trim()||
       typeof item.pair!=='string'||!Number.isInteger(item.mode)||item.mode<0||item.mode>3)continue
    const b=boards.find(x=>x.week===item.week&&x.slug===item.slug&&x.revision===item.revision)
    if(!b||!b.revision?.startsWith('api-')||!Object.hasOwn(solve(b).scores,item.pair)||issues.some(x=>x.week===b.week))continue
    issues.push(item)
  }
  issues.sort((a,b)=>a.week.localeCompare(b.week))
  const week=weeks.find(w=>!issues.some(x=>x.week===w))
  const pitches=current.filter(i=>boards[i].week===week)
    .sort((i,j)=>Number(needsOverlap(boards[j]))-Number(needsOverlap(boards[i])))
  return {issues,weeks,week,pitches}
}

// 과거 호의 글자가 아니라 실제 서비스와 원본 항목 주소로 비교한다.
export function followIssue(before,issue,after,actualPair){
  if(!after||before.slug!==after.slug||before.week>=after.week||before.revision!==issue.revision)return null
  const selected=before.pages.filter(p=>issue.pair.includes(p.letter)).map(p=>p.service)
  const pages=after.pages.filter(p=>actualPair!=null?actualPair.includes(p.letter):selected.includes(p.service))
  if(actualPair==null&&(pages.length!==2||new Set(pages.map(p=>p.service)).size!==2))return null
  const old=explain(before,issue.pair)
  const items=new Map(before.pages.flatMap(p=>p.items.map(x=>[x.id,x])))
  const all=new Set(after.pages.flatMap(p=>p.items.map(x=>x.slug)))
  const kept=new Set(pages.flatMap(p=>p.items.map(x=>x.slug)))
  const result={count:kept.size,total:all.size,best:solve(after).best,returned:[],missedAgain:[],absent:[]}
  for(const id of old.missing){
    const {slug,name}=items.get(id)
    const group=kept.has(slug)?result.returned:all.has(slug)?result.missedAgain:result.absent
    group.push(/[①②]/.test(name)?slug.replaceAll('-',' '):name)
  }
  return result
}
