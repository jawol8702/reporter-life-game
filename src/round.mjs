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
