import {explain,solve,weeklyPairs,currentIndices} from './round.mjs'

function longest(board){
  const sizes=Object.fromEntries(board.pages.map(p=>[p.letter,new Set(p.items.map(x=>x.id)).size]))
  const [first,second]=Object.values(sizes).sort((a,b)=>b-a)
  return ([a,b])=>sizes[a]+sizes[b]===first+second
}
// 동률을 포함해 최장 두 장으로는 최고점이 나오지 않는 판.
export function needsOverlap(board){
  return !solve(board).pairs.some(longest(board))
}
export function lengthChallenge(boards,index,pair){
  const board=boards[index]
  if(!longest(board)(pair)||!solve(board).pairs.includes(pair))return -1
  return currentIndices(boards).find(i=>{
    const other=boards[i]
    return other.slug===board.slug&&other.week!==board.week&&needsOverlap(other)
  })??-1
}

// 최고 조합이 하나이고 자주 나온 이름과 한 번 나온 이름의 결과가 엇갈릴 때만 묻는다.
export function frequencyContrast(board,pairs){
  if(pairs.length!==1)return null
  const {kept,missing,sources}=explain(board,pairs[0])
  const common=missing.sort((a,b)=>sources[b].length-sources[a].length)[0]
  const unique=kept.findLast(id=>sources[id].length===1)
  if(common==null||unique==null||sources[common].length<3)return null
  const items=board.pages.flatMap(p=>p.items)
  const name=id=>items.find(x=>x.id===id).name
  return {often:name(common),rare:name(unique),count:sources[common].length,letter:sources[unique][0]}
}

export function discovery(boards,index,pair){
  const board=boards[index]
  const {scores,best}=solve(board)
  const count=scores[pair]
  if(count==null)return null
  if(count===best){
    const weeks=weeklyPairs(boards,index,pair)?.weeks??[]
    // 같은 두 서비스가 연속 최고였는데도 모든 이름을 싣지 못하게 된 경우.
    for(let i=1;i<weeks.length;i++){
      const before=weeks[i-1],after=weeks[i]
      if(index!==before.index&&index!==after.index)continue
      if(before.mine!==before.total||after.mine!==after.best||after.mine===after.total||before.mine===after.mine)continue
      const services=board.pages.filter(p=>pair.includes(p.letter)).map(p=>p.service)
      const pages=boards[after.index].pages
      const kept=new Set(pages.filter(p=>services.includes(p.service)).flatMap(p=>p.items.map(x=>x.slug??x.id)))
      const lost=pages.flatMap(p=>p.items).find(x=>!kept.has(x.slug??x.id))
      if(lost)return {week:true,text:`${pair}의 두 AI는 ${before.week}에 ${before.mine}개를 모두 실었지만 ${after.week}에는 ${after.mine}개를 남겼어요. 빠진 이름 중 하나는 ‘${lost.name}’입니다.`}
    }
  }

  const {kept,missing}=explain(board,pair)
  const names=new Map(board.pages.flatMap(p=>p.items.map(x=>[x.id,x.name])))
  const list=ids=>ids.slice(0,3).map(id=>names.get(id)).join('·')+(ids.length>3?' 등':'')
  let choice
  for(const [swap,score] of Object.entries(scores)){
    if([...swap].filter(l=>pair.includes(l)).length!==1)continue
    const next=explain(board,swap)
    const gain=missing.filter(id=>next.kept.includes(id))
    const loss=kept.filter(id=>next.missing.includes(id))
    if(!gain.length&&!loss.length)continue
    const rank=count===best?gain.length:score
    if(!choice||rank>choice.rank||rank===choice.rank&&score>choice.score)choice={swap,score,gain,loss,rank}
  }
  if(!choice)return null
  const {swap,score,gain,loss}=choice
  const out=[...pair].find(l=>!swap.includes(l)),into=[...swap].find(l=>!pair.includes(l))
  const change=gain.length?`새로 실리는 이름은 ${list(gain)}${loss.length?`, 빠지는 이름은 ${loss.length}개`:''}`:`빠지는 이름은 ${list(loss)}`
  return {swap,text:`${pair}에서 ${out} 대신 ${into}를 고르면 ${change}입니다(${count}개 → ${score}개).`}
}
