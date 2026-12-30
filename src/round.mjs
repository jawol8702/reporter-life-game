// The API and the archive use different IDs. Match sources by their stable page URLs.
export function sameSources(board, archive) {
  if (!archive?.pages || archive.week !== board.week || archive.slug !== board.slug) return false
  const signature = page => JSON.stringify([page.service, page.items.map(item => item.slug).sort()])
  const saved = new Map(archive.pages.map(page => [page.letter, signature(page)]))
  return saved.size === board.pages.length && board.pages.every(page => saved.get(page.letter) === signature(page))
}

export function currentIndices(boards) {
  const latest = new Map()
  boards.forEach((b, i) => latest.set(b.week + '/' + b.slug, i))
  return [...latest.values()]
}

export function explain(round, pair, aliases = new Map()) {
  const sources = new Map()
  for (const { letter, items } of round.pages) {
    for (const { id } of items) {
      const key = aliases.get(id) ?? id
      if (!sources.has(key)) sources.set(key, [])
      const letters = sources.get(key)
      if (!letters.includes(letter)) letters.push(letter)
    }
  }
  const kept = [], missing = []
  for (const [id, letters] of sources) {
    letters.sort()
    if (letters.some(letter => pair.includes(letter))) kept.push(id)
    else missing.push(id)
  }
  return { kept, missing, sources: Object.fromEntries(sources) }
}

export function solve(round, aliases = new Map()) {
  const letters = round.pages.map(page => page.letter).sort()
  const sources = Object.values(explain(round, '', aliases).sources)
  const total = sources.length
  let minPages = letters.length
  const scores = {}
  // Six pages give 63 nonempty subsets, including all 15 pairs.
  for (let mask = 1; mask < 2 ** letters.length; mask++) {
    const selected = letters.filter((_, i) => mask & (1 << i))
    const score = sources.filter(group => group.some(letter => selected.includes(letter))).length
    if (score === total) minPages = Math.min(minPages, selected.length)
    if (selected.length === 2) scores[selected.join('')] = score
  }
  const best = Math.max(...Object.values(scores))
  const pairs = Object.keys(scores).filter(pair => scores[pair] === best).sort()
  return { total, best, pairs, scores, minPages }
}

export function weeklyPairs(boards,index,picked) {
  const b=boards[index]
  const indices=currentIndices(boards).filter(i=>boards[i].slug===b.slug)
    .sort((i,j)=>boards[i].week.localeCompare(boards[j].week))
  if(indices.length<2)return null
  const services=new Map(b.pages.map(p=>[p.letter,p.service]))
  if(services.size!==6||new Set(services.values()).size!==6)return null
  const weeks=[]
  for(const i of indices){
    const board=boards[i]
    const letters=new Map(board.pages.map(p=>[p.service,p.letter]))
    if(board.pages.length!==6||new Set(letters.values()).size!==6||[...services.values()].some(s=>!letters.has(s)))return null
    const raw={...board,pages:board.pages.map(p=>({...p,items:p.items.map(a=>({...a,id:a.slug??a.id}))}))}
    const {scores,best,total}=solve(raw)
    const local=pair=>[...pair].map(l=>letters.get(services.get(l))).sort().join('')
    weeks.push({index:i,week:board.week,best,total,mine:scores[local(picked)],score:pair=>scores[local(pair)]})
  }
  const letters=[...services.keys()].sort()
  const choices=letters.flatMap((a,i)=>letters.slice(i+1).map(b=>{
    const pair=a+b
    const scores=weeks.map(w=>w.score(pair))
    const loss=Math.max(...weeks.map((w,j)=>w.best-scores[j]))
    return {pair,services:[services.get(a),services.get(b)],scores,loss}
  }))
  const loss=Math.min(...choices.map(c=>c.loss))
  return {loss,pairs:choices.filter(c=>c.loss===loss),weeks:weeks.map(({score,...w})=>w)}
}

function trioEntries(round){
  const entries=new Map()
  round.pages.forEach(({items},i)=>{
    for(const {id,name} of items){
      if(!entries.has(id))entries.set(id,{id,name:String(name??id).replace(/[①②]/g,'').trim(),key:round.aliases?.[id]??id,marked:/[①②]/.test(name??id),mask:0})
      entries.get(id).mask|=1<<i
    }
  })
  return [...entries.values()]
}

function trioFits(a,b,c){
  return !!((a.mask&b.mask)|(a.mask&c.mask)|(b.mask&c.mask))
}

function trioClarity(group){
  return new Set(group.map(x=>x.name)).size+new Set(group.map(x=>x.key)).size-group.filter(x=>x.marked).length*3
}

export function openingTrio(round,focus=''){
  const entries=trioEntries(round)
  if(entries.length<3)return null
  if(!focus)focus=spotlight(round)?.id??''
  // Each bit identifies an entry sharing at least one page with this entry.
  const all=(1<<entries.length)-1
  for(const x of entries){
    x.neighbors=entries.reduce((bits,y,i)=>x.mask&y.mask?bits|(1<<i):bits,0)
  }
  let best=null,priority=-Infinity
  for(let i=0;i<entries.length-2;i++)for(let j=i+1;j<entries.length-1;j++)for(let k=j+1;k<entries.length;k++){
    const a=entries[i],b=entries[j],c=entries[k],group=[a,b,c]
    const fits=trioFits(a,b,c)
    const unused=all&~((1<<i)|(1<<j)|(1<<k))
    const flip=fits?
      (!(a.mask&b.mask)&&(unused&~(a.neighbors|b.neighbors)))||
      (!(a.mask&c.mask)&&(unused&~(a.neighbors|c.neighbors)))||
      (!(b.mask&c.mask)&&(unused&~(b.neighbors|c.neighbors))):
      unused&(a.neighbors|b.neighbors|c.neighbors)
    const pages=a.mask|b.mask|c.mask,rest=pages&(pages-1)
    const easy=fits&&rest&&!(rest&(rest-1))&&!(a.mask&b.mask&c.mask)
    const score=trioClarity(group)*128+Number(group.some(x=>x.id===focus))*64+
      Number(!!flip)*32+Number(!!easy)*16+Number(!fits)*8+group.filter(x=>!(x.mask&(x.mask-1))).length
    if(score>priority){priority=score;best=group.map(x=>x.id)}
  }
  return best
}

export function flipTrio(round,chosen){
  if(!Array.isArray(chosen)||chosen.length!==3||new Set(chosen).size!==3)return null
  const entries=trioEntries(round)
  const group=chosen.map(id=>entries.find(x=>x.id===id))
  if(group.some(x=>!x))return null
  const fits=trioFits(...group)
  let best=null,priority=-Infinity
  for(const x of entries){
    if(chosen.includes(x.id))continue
    for(let i=0;i<3;i++){
      const next=group.slice()
      next[i]=x
      if(trioFits(...next)===fits)continue
      const score=trioClarity(next)*2+Number(fits&&!(x.mask&(x.mask-1)))
      if(score>priority){priority=score;best=next.map(item=>item.id)}
    }
  }
  return best
}

// Three distinct entries fit on two pages exactly when two of them share a page.
// Count distinct entries under the current hypothesis, but retain the reader's raw inputs.
export function trios(round,aliases=new Map(),chosen=[],focus=''){
  const {sources}=explain(round,'',aliases)
  const raw=Object.keys(explain(round,'').sources)
  const ids=Object.keys(sources)
  if(ids.length<3)return null
  const key=id=>aliases.get(id)??id
  const shared=(x,y)=>sources[x].some(letter=>sources[y].includes(letter))
  let total=0,blocked=0,example,priority=-1
  for(let i=0;i<ids.length-2;i++)for(let j=i+1;j<ids.length-1;j++)for(let k=j+1;k<ids.length;k++){
    const group=[ids[i],ids[j],ids[k]]
    const [a,b,c]=group
    total++
    if(shared(a,b)||shared(a,c)||shared(b,c))continue
    blocked++
    const weight=Number(group.includes(key(focus)))*4+group.filter(id=>sources[id].length===1).length
    if(weight>priority){example=group;priority=weight}
  }
  const selected=chosen.length===3&&new Set(chosen).size===3&&chosen.every(x=>raw.includes(x))?
    chosen:example??ids.slice(0,3)
  const pairs=Object.keys(solve(round,aliases).scores).filter(p=>selected.every(id=>sources[key(id)].some(l=>p.includes(l))))
  return {ids:selected,distinct:new Set(selected.map(key)).size,blocked,total,pairs}
}

export function doubleAnswer(b,first,second){
  if(!b.aliases)return null
  const fits=ids=>!!trios(b,new Map(),ids)?.pairs.length
  if(fits(first)===fits(second))return null
  let fallback=null
  for(const [x,y] of Object.entries(b.aliases??{})){
    const aliases=new Map([[x,y]])
    const a=trios(b,aliases,first),c=trios(b,aliases,second)
    if(a?.distinct!==3||c?.distinct!==3||!a.pairs.length||!c.pairs.length)continue
    const common=a.pairs.find(p=>c.pairs.includes(p))
    if(common)return {x,y,firstPair:common,secondPair:common}
    fallback??={x,y,firstPair:a.pairs[0],secondPair:c.pairs[0]}
  }
  return fallback
}

export function singlePage(round,id) {
  const sizes=round.pages.map(p=>new Set(p.items.map(x=>x.id)))
  const best=Math.max(...sizes.map(s=>s.size))
  const protectedBest=Math.max(...sizes.filter(s=>s.has(id)).map(s=>s.size))
  return Number.isFinite(protectedBest)?{best,protectedBest,cost:best-protectedBest}:null
}

export function pledge(round, pair, id, aliases = new Map()) {
  const current = explain(round, pair, aliases)
  const key = aliases.get(id) ?? id
  if (!Object.hasOwn(current.sources, key)) return null

  const { best: maximum, scores } = solve(round, aliases)
  const eligible = Object.keys(scores).filter(p =>
    current.sources[key].some(letter => p.includes(letter))
  )
  if (!eligible.length) return null

  const best = Math.max(...eligible.map(p => scores[p]))
  const pairs = eligible.filter(p => scores[p] === best).sort()
  const distance = p => [...p].filter(letter => !pair.includes(letter)).length
  const example = pairs.reduce((a, b) => distance(b) < distance(a) ? b : a)
  const next = explain(round, example, aliases)

  return {
    best,
    pairs,
    cost: maximum - best,
    kept: current.kept.includes(key),
    gain: next.kept.filter(id => !current.kept.includes(id)),
    loss: current.kept.filter(id => !next.kept.includes(id)),
    example
  }
}

export function spotlight(board) {
  const { pairs } = solve(board)
  const names = new Map(board.pages.flatMap(page =>
    page.items.map(({ id, name }) => [id, name])
  ))
  const seen = new Set()
  let winner = null
  let rarity = Infinity

  for (const free of pairs) {
    const { missing, sources } = explain(board, free)
    for (const id of (missing.length ? missing : [...names.keys()]).sort()) {
      if (seen.has(id)) continue
      seen.add(id)

      const one = singlePage(board, id)
      const two = pledge(board, free, id)
      if (!one || !two) continue

      const oneCost = one.cost
      const twoCost = two.cost
      const count = sources[id].length

      if (
        !winner ||
        twoCost > winner.twoCost ||
        (twoCost === winner.twoCost && oneCost > winner.oneCost) ||
        (twoCost === winner.twoCost && oneCost === winner.oneCost && count < rarity)
      ) {
        rarity = count
        winner = {
          id,
          name: names.get(id) ?? id,
          oneCost,
          twoCost,
          free,
          protectedPair: two.example,
          gain: two.gain,
          loss: two.loss
        }
      }
    }
  }

  return winner
}
