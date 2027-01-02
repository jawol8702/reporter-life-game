if (globalThis.BOARDS) {
// The API and the archive use different IDs. Match sources by their stable page URLs.
function sameSources(board, archive) {
  if (!archive?.pages || archive.week !== board.week || archive.slug !== board.slug) return false
  const signature = page => JSON.stringify([page.service, page.items.map(item => item.slug).sort()])
  const saved = new Map(archive.pages.map(page => [page.letter, signature(page)]))
  return saved.size === board.pages.length && board.pages.every(page => saved.get(page.letter) === signature(page))
}

function currentIndices(boards) {
  const latest = new Map()
  boards.forEach((b, i) => latest.set(b.week + '/' + b.slug, i))
  return [...latest.values()]
}

function explain(round, pair, aliases = new Map()) {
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

function solve(round, aliases = new Map()) {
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

function weeklyPairs(boards,index,picked) {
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

function openingTrio(round,focus=''){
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

function flipTrio(round,chosen){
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
function trios(round,aliases=new Map(),chosen=[],focus=''){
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

function doubleAnswer(b,first,second){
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

function singlePage(round,id) {
  const sizes=round.pages.map(p=>new Set(p.items.map(x=>x.id)))
  const best=Math.max(...sizes.map(s=>s.size))
  const protectedBest=Math.max(...sizes.filter(s=>s.has(id)).map(s=>s.size))
  return Number.isFinite(protectedBest)?{best,protectedBest,cost:best-protectedBest}:null
}

function pledge(round, pair, id, aliases = new Map()) {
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

function spotlight(board) {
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

;
function initial(duo = false) {
  return { removed: '', duo, sealed: false }
}

const pageLetters = [...'ABCDEF']

function remaining(state) {
  return pageLetters.filter(letter => !state.removed.includes(letter)).join('')
}

function currentPlayer(state) {
  return state.duo ? state.removed.length % 2 + 1 : 1
}

function step(state, action) {
  const { removed, duo, sealed } = state
  if (action === 'reset') return initial(duo)
  if (sealed) return state
  if (action === 'undo' && removed) return { ...state, removed: removed.slice(0, -1) }
  if (removed.length === 4) return action === 'seal' ? { ...state, sealed: true } : state
  if (!pageLetters.includes(action) || removed.includes(action)) return state
  return { ...state, removed: removed + action }
}

;


function longest(board){
  const sizes=Object.fromEntries(board.pages.map(p=>[p.letter,new Set(p.items.map(x=>x.id)).size]))
  const [first,second]=Object.values(sizes).sort((a,b)=>b-a)
  return ([a,b])=>sizes[a]+sizes[b]===first+second
}
// 동률을 포함해 최장 두 장으로는 최고점이 나오지 않는 판.
function needsOverlap(board){
  return !solve(board).pairs.some(longest(board))
}
function lengthChallenge(boards,index,pair){
  const board=boards[index]
  if(!longest(board)(pair)||!solve(board).pairs.includes(pair))return -1
  return currentIndices(boards).find(i=>{
    const other=boards[i]
    return other.slug===board.slug&&other.week!==board.week&&needsOverlap(other)
  })??-1
}

// 최고 조합이 하나이고 자주 나온 이름과 한 번 나온 이름의 결과가 엇갈릴 때만 묻는다.
function frequencyContrast(board,pairs){
  if(pairs.length!==1)return null
  const {kept,missing,sources}=explain(board,pairs[0])
  const common=missing.sort((a,b)=>sources[b].length-sources[a].length)[0]
  const unique=kept.findLast(id=>sources[id].length===1)
  if(common==null||unique==null||sources[common].length<3)return null
  const items=board.pages.flatMap(p=>p.items)
  const name=id=>items.find(x=>x.id===id).name
  return {often:name(common),rare:name(unique),count:sources[common].length,letter:sources[unique][0]}
}

function discovery(boards,index,pair){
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

;



function newsCycle(boards,records){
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
function followIssue(before,issue,after,actualPair){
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

;



function safeText(x) {
  return String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function inkIcon(key) {
  const paths={
    sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
    mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2q-2 1-2 3 M12 17v.3',
    book:'M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14',
    undo:'M9 5 3 11l6 6 M4 11h10q7 0 7 8',
    reset:'M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h6',
    seal:'M5 16v-3q5-1 4-5c-3-8 9-8 6 0q-1 4 4 5v3z M4 20h16',
    close:'M6 6l12 12m0-12L6 18',down:'M6 9l6 6 6-6',
    share:'M12 15V3m-5 5 5-5 5 5 M4 12v9h16v-9',
    users:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M1 20q1-11 14 0 M16 4q7 4 0 8 M17 15q5 1 5 5'
  }
  return `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`
}
function inkBtn(act,text,cls='',disabled=false) {
  return `<button type="button" class="${cls}" data-act="${safeText(act)}"${disabled?' disabled':''}>${text}</button>`
}
function dataReference(b){
  return `<div class="data-ref">${safeText(b.week)} 측정 · ${archiveLink({...b,question:'출처: GenRank.com'})}<br>원본 링크에는 최신 결과가 나올 수 있어요.</div>`
}
function archiveLink(b,item) {
  const path=item?'e/'+encodeURIComponent(item.slug):'q/'+encodeURIComponent(b.slug)
  return `<a href="https://www.genrank.com/ko-kr/${path}" rel="noopener noreferrer" target="_blank">${safeText(item?printedName(item):b.question)}&nbsp;↗</a>`
}
function printedName(item) {
  return item.slug&&/[①②]/.test(item.name)?item.slug.replaceAll('-',' '):item.name
}
function namePairs(b) {
  const items=new Map(b.pages.flatMap(p=>p.items.map(x=>[x.id,x])))
  return Object.entries(b.aliases??{}).map(([short,long])=>{
    const raw=id=>safeText(printedName(items.get(id)))
    const name=raw(short)
    const particle=(name.charCodeAt(name.length-1)-0xac00)%28?'과':'와'
    return `‘${name}’${particle} ‘${raw(long)}’`
  })
}
function moveResult(b,last,remainingPages,result) {
  const items=b.pages.find(p=>p.letter===last).items
  const lost=items.filter(x=>result.missing.includes(x.id))
  if(lost.length)return `${last}에서 빠진 이름 · ${lost.map(printedName).join(', ')}`
  const same=items[0],other=result.sources[same.id].find(l=>remainingPages.includes(l))
  return `${last}를 빼도 이름 수는 그대로예요. ${other}에도 남은 이름 · ${printedName(same)}`
}
function puzzleCard(p,state,focus,aliases,labels,keep,clues) {
  const off=state.removed.includes(p.letter), fixed=state.sealed||state.removed.length===4
  const names=[...new Set(p.items.map(x=>aliases.get(x.id)??x.id))]
  return inkBtn(p.letter,`<span class="edge"><strong>${p.letter}</strong><small>${state.sealed?safeText(p.service):names.length+'개'}</small></span>
    <span class="words">${names.map(id=>`<span class="${clues?.includes(id)?'clue':id===focus?'point':''}${id===keep?' pledged':''}">${safeText(labels.get(id))}</span>`).join(' ')}</span>
     ${off?'<svg class="strike" aria-hidden="true" viewBox="0 0 270 130" preserveAspectRatio="none"><path d="M8 120Q94 85 260 7L254 8Q124 77 9 122M16 11Q111 44 254 119L247 118Q155 67 16 14Z"/></svg>':''}<span class="foot">${off?'제외됨':fixed?'보존':inkIcon('close')+'빼기'}</span>`, `sheet${off?' off':''}${names.includes(focus)?' marked':''}`, off||fixed||!!clues)
}
function grouping(b,merge){
  const mode=merge===true?3:Number(merge)||0
  const labels=new Map(b.pages.flatMap(p=>p.items.map(x=>[x.id,x.name])))
  const aliases=new Map()
  for(const [x,y] of Object.entries(b.aliases??{})){
    const names=[labels.get(x),labels.get(y)].join(' ')
    const bit=names.includes('김대중')?2:names.includes('김구')?1:0
    if(mode===3||(mode&bit)){
      aliases.set(x,y)
      for(const id of [x,y])labels.set(id,labels.get(id).replace(/[①②]/g,'').trim())
    }
  }
  for(const p of b.pages)for(const item of p.items){
    if(/[①②]/.test(labels.get(item.id)))labels.set(item.id,printedName(item))
  }
  const title=['원본 기준','김구만 묶기','김대중만 묶기','두 쌍 모두 묶기'][mode]
  return {mode,title,aliases,labels}
}
// 원본 주소(slug)를 이름의 기준으로 삼아 주간 기록을 비교한다.
function readWeek(board,services) {
  const x={...board,pages:board.pages.map(p=>({...p,items:p.items.map(a=>({...a,id:a.slug??a.id}))}))}
  const pair=services.map(s=>x.pages.find(p=>p.service===s)?.letter)
  const tally=solve(x), service=l=>x.pages.find(p=>p.letter===l).service
  const pairs=tally.pairs.map(k=>[...k].map(service).sort().join(' + ')).sort()
  return {
    week:board.week, total:tally.total, minPages:tally.minPages,
    best:`${pairs.slice(0,2).join(' / ')}${pairs.length>2?` 외 ${pairs.length-2}쌍`:''} (${tally.best}개)`,
    names:new Map(x.pages.flatMap(p=>p.items).map(a=>[a.id,printedName(a)])),
    missing:pair.every(Boolean)?explain(x,pair).missing:null,
    perfect:tally.best===tally.total?tally.pairs:[]
  }
}
function weeklyLead(b,lastWeek,focus) {
  if(!lastWeek||!b.slug||lastWeek.slug!==b.slug||Date.parse(b.week)-Date.parse(lastWeek.week)!==7*864e5)return ''
  for(const board of [b,lastWeek]){
    const {pages}=board
    if(new Set(pages.map(p=>p.service)).size!==pages.length||pages.some(p=>!p.service||p.items.some(x=>!x.slug)))return ''
  }
  const past=readWeek(lastWeek,[])
  if(!past.total||!past.perfect.length)return ''
  const items=b.pages.flatMap(p=>p.items)
  const preferred=items.find(x=>x.id===(focus?.id??focus))?.slug
  const letters=new Map(b.pages.map(p=>[p.service,p.letter]))
  let choice,priority=-1
  for(const pair of past.perfect){
    const services=[...pair].map(l=>lastWeek.pages.find(p=>p.letter===l).service)
    const now=readWeek(b,services)
    if(!now.missing?.length)continue
    for(const slug of now.missing){
      const added=!past.names.has(slug)
      const rank=Number(slug===preferred)*2+Number(added)
      if(rank<=priority)continue
      priority=rank
      choice={pair,current:services.map(s=>letters.get(s)).sort().join(''),now,slug,added}
    }
  }
  if(!choice)return ''
  const {pair,current,now,slug,added}=choice
  const title=past.perfect.length>1?'지난주 공동 1위 중':'지난주 정답'
  const mapped=current===pair?'같은 두 장':current.split('').join('와 ')
  const name=now.names.get(slug)
  return safeText(`${title} ${pair.split('').join('와 ')}에는 ${past.total}개가 모두 실렸어요. 이번 주 ${mapped}에는 ${now.total-now.missing.length}개만 남고 ${added?'새로 등장한 ':''}${name} 이름이 빠졌어요.`)
}
function weekNotes(boards,index,picked,trial,web) {
  const b=boards[index], week=i=>boards[i].week
  const others=currentIndices(boards).filter(i=>boards[i].slug===b.slug&&week(i)!==b.week).sort((x,y)=>week(x).localeCompare(week(y)))
  const near=[['이전 측정',others.filter(i=>week(i)<b.week).at(-1)],['다음 측정',others.find(i=>week(i)>b.week)]].filter(([,i])=>i!==undefined)
  if(!near.length)return ''
  const servicesOf=pair=>[...pair].map(l=>b.pages.find(p=>p.letter===l).service)
  const services=servicesOf(picked)
  const now=readWeek(b,services)
  const list=names=>names.length?names.map(safeText).join(', '):'없음'
  const shift=(x,y)=>x===y?`${safeText(x)} 그대로`:`${safeText(x)} → ${safeText(y)}`
  const only=(x,y)=>[...x.names].filter(([slug])=>!y.names.has(slug)).map(([,name])=>name)
  const source=x=>`<small>측정 ${safeText(x.week)} · ${archiveLink({...x,question:'GenRank 원본'})}</small>`
  const cards=near.map(([label,i])=>{
    const other=readWeek(boards[i],services)
    const alternate=trial&&trial!==picked&&readWeek(boards[i],servicesOf(trial))
    const count=x=>x.missing?(x.total-x.missing.length)+'/'+x.total:'비교 불가'
    // 이전·다음 어느 쪽이든 변화는 오래된 주 → 최근 주 순서로 읽는다.
    const [from,to]=other.week<now.week?[other,now]:[now,other]
    return `<div class="week"><h4>${label}</h4>${source(boards[i])}
    ${alternate?`<p><b>확정 ${picked} · ${count(other)}　교체 ${trial} · ${count(alternate)}</b><br>교체 시 놓치는 이름 · ${alternate.missing?list(alternate.missing.map(slug=>alternate.names.get(slug))):'비교 불가'}</p>`:''}
    <p>${other.missing?`내 두 기록을 그대로 남기면 ${other.total}개 중 <b>${other.missing.length}개를 놓칩니다.</b> 이번 판에서는 ${now.total}개 중 ${now.missing.length}개를 놓쳤습니다.${other.missing.length?`<br>그 주에 놓치는 이름 · ${list(other.missing.map(slug=>other.names.get(slug)))}`:''}`:'그 주에는 내가 고른 두 AI의 기록이 모두 있지 않아 비교할 수 없습니다.'}</p>
    <dl><dt>변화 방향</dt><dd>${safeText(from.week)} → ${safeText(to.week)}</dd>
    <dt>빠진 이름</dt><dd>${list(only(from,to))}</dd>
    <dt>새로 나온 이름</dt><dd>${list(only(to,from))}</dd>
    <dt>최적 기록</dt><dd>${shift(from.best,to.best)}</dd>
    <dt>모두 남길 최소 장수</dt><dd>${shift(from.minPages+'장',to.minPages+'장')}</dd></dl>
    ${inkBtn('board-'+i,`${label} ${safeText(other.week)} 판 열기 →`,'line')}</div>`
  }).join('')
  const fixed=weeklyPairs(boards,index,picked)
  const maxGap=fixed&&Math.max(...fixed.weeks.map(w=>w.best-w.mine))
  const proposal=j=>'제안'+(fixed.pairs.length>1?' '+(j+1):'')
  const report=fixed?`<div class="fixed-choices"><h4>매주 같은 두 장</h4>
    <p>${fixed.weeks.length}주간 15가지 조합을 비교했습니다. ${fixed.loss===0?'매주 최고 기록과 같은 수의 항목을 남긴 조합입니다.':`아래 조합은 어느 주에도 그 주의 최고 기록보다 ${fixed.loss}개 넘게 뒤처지지 않았습니다.`}</p>
    <p>${fixed.pairs.map((c,j)=>`<b>${c.pair===picked?'내 선택 · ':''}${proposal(j)} · ${c.services.map(safeText).join(' + ')}</b>`).join('<br>')}</p>
    ${fixed.weeks.map((w,i)=>{
      const gap=w.best-w.mine, worst=gap>0&&gap===maxGap
      const other=fixed.pairs.flatMap((c,j)=>c.pair===picked?[]:[proposal(j)+' '+c.scores[i]+'개'])
      const x=boards[w.index]
      return `<div class="week-row">
        <div class="row">${inkBtn('board-'+w.index,safeText(w.week)+' 판 열기 →','line')}
        <b class="${worst?'loss':''}">${worst?'가장 큰 차이 '+gap+'개':gap?'차이 '+gap+'개':'최고와 동점'}</b></div>
        <span>${['내 선택 '+w.mine+'개',...other,'최고 '+w.best+'개'].join(' · ')}</span>
        <small>${archiveLink({...x,question:'GenRank 원본'})}${web?`　<a href="/review/${x.week}/${x.slug}/${x.revision}/">해당 주 해설</a>`:''}</small></div>`
    }).join('')}</div>`:''
  return `<details class="weeks"><summary>다른 주에도 이 두 장이 통할까요?</summary>
    <p>확정 ${picked} · <b>${services.map(safeText).join(' + ')}</b>${trial&&trial!==picked?`<br>교체 ${trial} · <b>${servicesOf(trial).map(safeText).join(' + ')}</b>`:''}<br>원본 기준 · 같은 질문의 이름을 원본 주소별로 비교합니다.<br><small>GenRank 원본은 최신 결과로 바뀔 수 있습니다. 당시 기록은 해당 판을 열어 확인하세요.</small></p><div class="week-spread"><div class="week-grid">${cards}</div>${report}</div><details class="mini"><summary>측정 판본 확인</summary>${currentIndices(boards).map(i=>boards[i]).filter(x=>x.slug===b.slug).map(x=>`<p>${safeText(x.week)} · 판본 ${safeText(x.revision)}</p>`).join('')}</details></details>`
}
function balanceStages(b,pair,keep){
  const one=singlePage(b,keep)
  return [['한 장',one.best,one.protectedBest],...(b.aliases?[0,3]:[0]).map(n=>{
    const {aliases}=grouping(b,n)
    const p=pledge(b,pair,keep,aliases)
    return [n?'두 쌍 묶기':'두 장',p.best+p.cost,p.best]
  })]
}
function proofSheet(b,proof,aliases,title,pair,confirmed=pair) {
  if(!proof)return ''
  const items=[...new Map(b.pages.flatMap(page=>page.items.map(item=>[item.id,item]))).values()]
  const {sources}=explain(b,'',aliases)
  const examples=proof.pairs
  const result=examples.includes(pair)?pair:examples[0]
  const rows=proof.ids.map((id,i)=>{
    const item=items.find(x=>x.id===id)
    const letters=sources[aliases.get(id)??id]
    const options=items.map((x,k)=>`<option value="${k}" ${x.id===id?'selected':proof.ids.includes(x.id)?'disabled':''}>${safeText(printedName(x))}</option>`).join('')
    return `<div class="lineup"><select aria-label="${i+1}번째 이름" data-slot="${i}">${options}</select>
      <span class="typeset">${[...'ABCDEF'].map(l=>`<b class="${letters.includes(l)?'ink':''}${letters.includes(l)&&pair.includes(l)?' picked':''}">${letters.includes(l)?l:'·'}</b>`).join('')}</span>
      <a target="_blank" rel="noopener noreferrer" href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(item.slug)}" aria-label="${safeText(printedName(item))} 원본">원본&nbsp;↗</a></div>`
  }).join('')
  return `<section class="proofsheet"><div class="proofhead"><h2>${pair?'추가 실험 · 세 이름을 함께 실을 수 있을까?':'세 이름, 두 장에 실릴까?'}</h2><span>${safeText(b.week)} · ${title}</span></div>
  ${pair!==confirmed?`<p class="paper-state">미리보기 ${pair} · 확정 ${confirmed}</p>`:''}
  <p>이름을 바꿔 보세요. ${pair?`글자는 이름이 나온 원고예요. 밑줄은 ${pair===confirmed?'확정한':'미리 보는'} 원고예요.`:'글자는 이름이 나온 원고입니다.'}</p>
  ${rows}
  <p class="finding" role="status"><b>${result?`원고 ${examples.length}쌍에서 가능`:pair?'이 세 이름에는 세 장이 필요해요':'원고 15쌍 모두 불가능'}</b> ${result?proof.distinct<3?`표기 두 개를 묶어 세 이름을 ${proof.distinct}개 항목으로 셉니다. ${result}에 모두 남습니다.`:`${result} 두 장이면 선택한 이름이 모두 남습니다.`:pair?'세 이름이 서로 다른 원고에만 나와요. 원고 15쌍을 모두 확인했어요.':'세 이름이 서로 다른 원고에만 나와 세 장이 필요합니다.'}</p>
  <p class="totalproof">이름 세 개를 고르는 ${proof.total}가지${proof.blocked?` 중 ${proof.blocked}가지가 두 장에 함께 실리지 않습니다.`:' 모두 두 장에 담을 수 있어요.'}${aliases.size?' 같은 표기로 묶은 항목은 한 번만 셉니다.':''}</p>
  </section>`
}

function latestWeek(boards) {
  return boards.reduce((week,b)=>b.week>week?b.week:week,'')
}
function editionChange(board,before) {
  if(!before)return '이 질문의 첫 기록'
  const date=safeText(before.week)+' 대비'
  // 보관판과 API판은 내부 ID가 다르므로 주간 비교에는 원본 주소를 쓴다.
  const names=b=>new Set(b.pages.flatMap(p=>p.items.map(x=>x.slug)))
  const now=names(board), then=names(before)
  if([...now,...then].some(s=>!s))return date+' · 원본 주소 누락으로 비교 불가'
  const added=[...now].filter(s=>!then.has(s)).length
  const lost=then.size-now.size+added
  const byService=b=>new Map(b.pages.map(p=>[p.service,JSON.stringify([...new Set(p.items.map(x=>x.slug))].sort())]))
  const current=byService(board), old=byService(before)
  const comparable=current.size===board.pages.length&&old.size===before.pages.length&&current.size===old.size&&[...current.keys()].every(s=>s&&old.has(s))
  const changed=[...current].filter(([s,names])=>old.get(s)!==names).length
  const pages=!comparable?'AI 구성 변경':changed?`원고 ${changed}장 변경`:'원고별 이름 그대로'
  return `${date} · ${pages}`+(added||lost?` · 새 이름 ${added}개 · 빠진 이름 ${lost}개`:'')
}
function chapter(boards,index) {
  const current=currentIndices(boards), b=boards[index]
  const position=current.findIndex(i=>boards[i].slug===b.slug&&boards[i].week===b.week)
  const latest=current[position]===index&&b.week===latestWeek(boards)
  return {number:position+1, next:current[(position+1)%current.length], last:position===current.length-1, latest}
}
// 같은 두 장 안에서 표기 기준만 바꿔 실제로 판정이 뒤집히는 사례만 쓴다.
function gradingExample(b,first,second){
  if(!b?.aliases)return null
  first??=openingTrio(b)
  if(!first)return null
  second??=flipTrio(b,first)
  const twist=second&&doubleAnswer(b,first,second)
  if(!twist)return null
  const {sources}=explain(b,'')
  const pair=[twist.firstPair,twist.secondPair].find(k=>
    !sources[twist.x].some(l=>k.includes(l))&&sources[twist.y].some(l=>k.includes(l)))
  if(!pair)return null
  const clip=[...pair].find(l=>sources[twist.y].includes(l))
  const items=b.pages.flatMap(p=>p.items)
  const text=id=>items.find(x=>x.id===id).slug.replaceAll('-',' ')
  const answer=text(twist.x),entry=text(twist.y)
  const trio=[first,second].find(ids=>!trios(b,new Map(),ids).pairs.length)
  const twin=twist.x
  if(!trio?.includes(twin)||!trio.every(id=>sources[id].length===1)||!entry.startsWith(answer+' '))return null
  const rest=trio.filter(id=>id!==twin).sort((x,y)=>Number(sources[x][0]===clip)-Number(sources[y][0]===clip))
  if(sources[rest[1]][0]!==clip)return null
  const names=[...rest.map(id=>items.find(x=>x.id===id).name),answer]
  return {pair,clip,answer,entry,twin,rest,id:twist.y,prompt:`${names.join(' · ')}. 이 세 사람을 두 장에 모두 실을 수 있을까요?`}
}
function page(boards,index,state=initial(),merge=false,trial='',focus='',audio=false,status='',web=false,keep='',prediction='',chosen=[],editing=false,hint=false,practice=false,duty=false) {
  const {number,next,last,latest}=chapter(boards,index)
  const b=boards[index],data=b.pages.flatMap(p=>p.items)
  const {mode,title,aliases,labels}=grouping(b,merge)
  const picked=remaining(state), pair=trial||picked, tally=solve(b,aliases), result=explain(b,pair,aliases)
  const sealed=state.sealed, left=picked.length, win=result.kept.length===tally.best
  const ids=Object.keys(result.sources), gone=result.missing
  const display=id=>safeText(labels.get(id))
  const candidate=!sealed&&!keep&&(!editing||b.aliases||b.revision?.startsWith('api-'))&&spotlight(b)
  const subject=candidate&&display(candidate.id)
  // 같은 질문의 정확히 7일 전 기록에 원본 slug가 모두 있을 때만 '없던 이름'이라고 말한다.
  const slug=candidate&&data.find(x=>x.id===candidate.id)?.slug
  const lastWeek=slug&&boards[currentIndices(boards).find(i=>boards[i].slug===b.slug&&Date.parse(b.week)-Date.parse(boards[i].week)===7*864e5)]
  const fresh=lastWeek&&lastWeek.pages.flatMap(p=>p.items).every(x=>x.slug&&x.slug!==slug&&x.name!==candidate.name)
  const question=!editing&&candidate&&trios(b,aliases,chosen.length?chosen:openingTrio(b,candidate.id)??[],candidate.id)
  const lobby=question&&!practice&&!chosen.length
  const other=question&&!chosen.length&&flipTrio(b,question.ids)
  const swap=other?other.findIndex((id,i)=>id!==question.ids[i]):-1
  const shared=question&&question.ids.filter((_,i)=>i!==swap)
  const options=other?[question.ids[swap],other[swap]]:[]
  const choices=options.map((id,i)=>inkBtn('choose-'+i,display(id),'line'))
  if(number%3!==2)choices.reverse()
  const readName=display
  const example=other&&gradingExample(b,question.ids,other)
  const {clip,twin,rest}=example||{}
  const letter=id=>result.sources[id][0]
  const leaf=(id,names)=>`<div class="copyline${id===twin?' leaf':''}"><span>원고 ${letter(id)}</span>${names}
    ${inkBtn('fold-'+letter(id),letter(id)+' 빼기','line')}</div>`
  const source=(id,name)=>archiveLink(b,{...data.find(x=>x.id===id),name})
  const practiceShare=practice&&question?inkBtn('share',clip?'세 사람 연습 문제 복사':'이 연습 문제 복사','quiet practice-share'):''
  const flip=clip?`<section class="appeal" data-prompt="${safeText(example.prompt)}">
    <h2>연습 <span>세 사람을 모두 남기려면?</span></h2>
    <p>원고에서 이름을 일부만 골랐어요. ${clip}에는 <b>‘${safeText(example.entry)}’</b>, ${letter(twin)}에는 <b>‘${safeText(example.answer)}’</b>라고 적혀 있어요. <br>연습은 같은 사람으로 보고 <b>1명</b>, 본게임은 적힌 이름대로 <b>2개</b>로 세요.</p>
    <p>세 사람이 모두 남도록 <b>뺄 원고 한 장</b>을 누르세요.</p>
    <div class="fold">
    ${leaf(rest[0],`<b>${readName(rest[0])}</b>`)}
    ${leaf(rest[1],`<b>${readName(rest[1])}</b><b class="same">${safeText(example.answer)}<span class="cut">${safeText(example.entry.slice(example.answer.length))}</span></b>`)}
    ${leaf(twin,`<b>${safeText(example.answer)}</b>`)}
    </div>
    <div class="feedback" role="status"></div>
    <div class="outcome" role="status"><b>정답! ${letter(twin)}를 빼면 두 장에 모두 실려요.</b>
    <p>${letter(rest[0])}에 남은 사람　${readName(rest[0])}<br>${clip}에 남은 사람　${readName(rest[1])} · ${safeText(example.answer)}</p>
    <p>두 기록 확인　${source(twin,example.answer)} · ${source(example.id,example.entry)}</p></div>
  </section>`:''
  // 지난주 대비는 답을 고른 뒤에만 보여 준다.
  const answered=candidate&&editing&&chosen.length>0
  const solved=answered&&trios(b,aliases,chosen,candidate.id)
  const prior=solved&&lastWeek&&trios(lastWeek)
  const lead=question?`<div class="scoop"><strong class="trio-names">${shared.map(readName).join(' · ')}${other?' ＋':''}</strong>
    <div>${other?choices.join(''):inkBtn('three-yes','된다','line')}${other?'':inkBtn('three-no','안 된다','line')}</div></div>`:''
  const change=answered&&weeklyLead(b,lastWeek,candidate)||(prior&&solved.blocked?`두 장에 못 싣는 조합　지난주 ${prior.blocked}가지 → 이번 주 ${solved.blocked}가지`:'')
  const provenance=b.method==='공개 기록'?'보관판':'API '+safeText(b.method)+(b.serviceCount===8?' · 8곳 중 6곳':'')
  const promise=keep&&pledge(b,pair,keep,aliases)
  const missed=promise&&!promise.kept
  const bestKept=promise?.kept&&result.kept.length===promise.best
  const verdict=promise?(missed?'약속 실패':bestKept?'약속 달성':'약속 지킴'):(win?'최적 조합':'비교 결과')
  const firstLost=missed?(aliases.get(keep)??keep):gone[0]
  const stages=sealed&&promise?balanceStages(b,pair,keep):[]
  const swapStep=()=>`<div class="swapline">${inkBtn('pair-'+promise.example,`${pair} → ${promise.example}<span class="sr"> 바꿔 보기</span>`,missed?'accent':'line')}
    <p>＋ 얻음　${promise.gain.map(display).join(', ')||'없음'}<br><span class="loss">－ 잃음　${promise.loss.map(display).join(', ')||'없음'}</span></p></div>`
  const firstStep=missed?`약속한 이름 ‘${display(firstLost)}’ 누락 · 먼저 ${promise.example}로 바꿔 보세요.`:gone.length?`놓친 이름 ‘${display(firstLost)}’ · 어느 원고에서 빠졌는지 확인하세요.`:'모두 남겼어요. 한 장을 바꿔 어떤 이름이 빠지는지 확인하세요.'
  const mission=promise?`<div class="mission"><div class="proof-name"><b>${archiveLink(b,data.find(x=>x.id===keep))}</b><span class="${missed?'loss':''}">${missed?'빠짐':sealed?'지킴':'지키는 중'}</span></div>
    ${sealed?`${bestKept?'':swapStep()}
    <p class="guess">${prediction!==''?'내 예상 '+safeText(prediction)+'개 · ':''}두 장 원본에서 ${stages[1][1]-stages[1][2]}개 차이</p>
    ${inkBtn('balance',`<span>이 이름을 지킬 때 최고 기록과의 차이 ↗</span><span class="cost">${stages.map(([label,top,got])=>`<span>${label} <b>${top-got}개</b></span>`).join('')}</span>`,'ruling')}`:
    `<p>밑줄 친 이름을 직접 지켜 보세요. 해당 원고도 뺄 수 있습니다.</p>`}</div>`:''
  const playing=`<div class="row"><span id="turn">${state.duo?currentPlayer(state)+'번 차례':`<span class="wide-turn">남은 원고</span><span class="narrow-turn">${promise?'약속 도전':'목표 '+tally.best+'개 · '+state.removed.length+'/4장 뺌'}</span>`}</span><b>${left}장 <small>/ 목표 2장</small><span class="mobile-kept"> · 이름 ${result.kept.length}개</span></b></div>
    <div class="ticks">${[...'ABCDEF'].map(x=>`<i class="${picked.includes(x)?'in':''}">${x}</i>`).join('')}</div>
    <div class="controls">${inkBtn('undo',inkIcon('undo')+'취소','undo',left===6)}${inkBtn('seal',left===2?inkIcon('seal')+'이 두 장으로 확정':(left-2)+'장 더 빼세요','primary',left!==2)}</div>`
  let summary='',advice=''
  const mainName=sealed&&(keep||spotlight(b)?.id)
  const story=promise||(sealed&&mainName?pledge(b,pair,mainName,aliases):null)
  const check=sealed&&trios(b,aliases,chosen,mainName)
  const checkText=!check?'':check.blocked?`세 이름 조합 ${check.total}가지 중 ${check.blocked}가지는 두 장에 못 담아요.`:`세 이름 조합 ${check.total}가지 모두 두 장에 담을 수 있어요.`
  const keepPreview=trial&&!promise&&b.aliases&&!mode&&story?.kept&&!explain(b,picked).kept.includes(mainName)
  const mainItem=story&&data.find(x=>x.id===mainName)
  const finding=story?`<div class="missing-proof">${archiveLink(b,mainItem)}${story.cost?` · 이 이름까지 꼭 실으려면? 이때는 최대 ${story.best}개입니다.`:` · ${story.example}에서는 이 이름을 지키면서 최고점을 얻습니다.`}</div>`:''

  if(sealed){
    const swaps=Object.keys(tally.scores).filter(x=>[...x].filter(a=>pair.includes(a)).length===1).sort((a,b)=>tally.scores[b]-tally.scores[a])
    const changes=k=>{
      const changed=explain(b,k,aliases)
      return {plus:changed.kept.filter(x=>gone.includes(x)),minus:changed.missing.filter(x=>!gone.includes(x))}
    }
    if(!win&&!promise&&!keepPreview){
      const one=swaps[0],either=tally.scores[one]>result.kept.length
      const swap=either?one:tally.pairs[0],gain=tally.scores[swap]-result.kept.length
      const remove=[...pair].find(x=>!swap.includes(x)), add=[...swap].find(x=>!pair.includes(x))
      const {plus,minus}=changes(swap)
      const action=either?remove+' 대신 '+add+' 넣어 보기':'두 장 모두 바꿔 보기 · '+swap
      advice=`<div class="swap-impact"><b>${trial?'미리 본 조합에서 다시 교체　':''}${pair} → ${swap}</b><dl><dt>추가</dt><dd>${plus.map(display).join(', ')}</dd><dt>빠짐</dt><dd>${minus.map(display).join(', ')||'없음'}</dd></dl></div>
        ${inkBtn('pair-'+swap,action+' · '+gain+'개 더','accent write-note better-swap')}`
    }
    const differences=k=>{
      const {plus,minus}=changes(k)
      return inkBtn('pair-'+k,`<b>${k} · ${tally.scores[k]}개</b><span>${plus.length?'<em class="gain">＋ 얻음 '+plus.map(display).join(', ')+'</em>':''} ${minus.length?'<em class="loss">－ 잃음 '+minus.map(display).join(', ')+'</em>':''}${plus.length+minus.length?'':'변화 없음'}</span>`,'swap')
    }
    const experiment=`<div class="experiment"><h3>${b.aliases?'표기 묶기 실험과 한 줄 근거':'한 줄 근거 적기'}</h3>${b.aliases?`<p>${title} · 직함이 붙은 이름과 짧은 이름을 같은 사람으로 볼지 골라 보세요.</p>
    ${Object.entries(b.aliases).map(([x,y])=>`<div class="name-pair">${[y,x].map(id=>archiveLink(b,data.find(a=>a.id===id))).join(' + ')}</div>`).join('')}
    <details class="criteria"><summary>${pair} 두 장으로 네 가지 기준 비교</summary>
    <div class="group-options">
    <div class="group-key"><span>집계 기준</span><span>${pair}</span><span>최고 조합</span><span>세 이름을<br>못 담는 경우</span></div>
    ${[0,1,2,3].map(n=>{
      const option=grouping(b,n), t=solve(b,option.aliases), proof=trios(b,option.aliases)
      return `<button type="button" data-act="group-${n}" aria-pressed="${mode===n}" aria-label="${option.title}, ${pair} ${t.scores[pair]}/${t.total}, 최고 조합 ${t.pairs.join(', ')} ${t.best}/${t.total}${proof?`, 세 이름을 못 담는 경우 ${proof.total}가지 중 ${proof.blocked}가지`:''}"><b>${option.title}</b><span>${t.scores[pair]}/${t.total}</span><span>${t.pairs.join(', ')}<br>${t.best}/${t.total}</span><span>${proof?proof.total+'가지 중 '+proof.blocked+'가지':'해당 없음'}</span></button>`
    }).join('')}</div></details>`:''}
    <label for="reason-note"><span class="paper-state">${trial?'미리보기 '+pair+' · ':''}확정 ${picked} · ${title}</span>한 줄 근거 · ${b.aliases?'어떤 표기를 왜 묶거나 구분했나요?':'왜 이 두 기록을 남겼나요?'}</label>
    <textarea id="reason-note" rows="2" maxlength="300" required autocomplete="off" placeholder="원본을 읽고 판단 근거를 적으세요."></textarea>
    <p>개인정보는 적지 마세요. 글은 서버에 보내지 않아요. 다시 풀거나 판을 바꾸면 저장하지 않은 글은 사라져요.</p>
    <p class="record-target">저장·인쇄　${trial?'미리보기 '+pair+' 결과 · ':''}확정 ${picked} · ${title}</p>
    ${inkBtn('save-note','내 기록 저장','primary')}${inkBtn('print-card','판단 카드 인쇄','line')}</div>`
    summary=`<section class="analysis">
    ${proofSheet(b,check,aliases,title,pair,picked)}
    <details class="more-swaps"><summary>사라진 이름 확인하기 · 한 장만 바꾼다면?</summary>
    <p class="result-brief"><b>${pair} · ${result.kept.length}/${tally.total}개</b>　${gone.length?'사라진 이름과 등장 원고':'모든 이름을 남겼습니다.'}</p>
    ${gone.map(id=>`<span class="reason">${missed&&id===firstLost?'<b>약속한 이름 · </b>':''}${archiveLink(b,data.find(x=>x.id===id))} → ${result.sources[id].join('·')}</span>`).join('')}
    <p>다른 조합을 눌러도 처음 선택은 유지됩니다.</p>${!win&&tally.scores[swaps[0]]<=result.kept.length?'<p>한 장으로 늘릴 수 없어요. 두 장 모두 바꿔 보세요.</p>':''}
    ${swaps.map(differences).join('')}
    <h3>15가지 조합</h3><div class="pairs">${Object.entries(tally.scores).sort().map(([k,n])=>inkBtn('pair-'+k,k+' · '+n,k===pair?'primary':'line')).join('')}</div></details>${experiment}</section>`
  }
  const feed=status?`<p class="feed" role="status">${safeText(status)}</p>`:''
  const updated=!/실패|못|오류/.test(status)&&/추가했습니다|재검증/.test(status)
  const insight=sealed&&win&&!promise&&!mode&&!b.aliases&&!trial?discovery(boards,index,pair):null
  const contrast=!b.aliases&&(lobby||insight)&&frequencyContrast(b,tally.pairs)
  const originalTally=mode&&sealed?solve(b):null
  const rematch=sealed&&!promise?lengthChallenge(boards,index,picked):-1
  const extraTools=sealed&&b.aliases&&!mode&&!keepPreview&&(!win||promise)
  const nameRule=namePairs(b)
  const recent=!sealed&&state.removed?moveResult(b,state.removed.at(-1),picked,result):''
  const overlap=(sealed||lobby)&&needsOverlap(b)
  const follow=overlap&&sealed&&currentIndices(boards).find(i=>boards[i].slug===b.slug&&boards[i].week>b.week&&boards[i].aliases)
  const lostNow=recent&&b.pages.find(p=>p.letter===state.removed.at(-1)).items.filter(x=>gone.includes(x.id))
  const lossLine=recent&&gone.length?inkBtn('losses',`<span>${state.removed.at(-1)} 제외 · ${lostNow.length?lostNow.length+'개 더 빠짐':'이름 수 그대로'}</span>
    <b>빠진 이름 ${gone.length}개　${gone.map(display).join(' · ')}</b><em>명단 보기 〉</em>`,'move-result loss-list'):''
  const launch=lobby?`<section class="game-launch" aria-label="시작 메뉴">
    <div class="cover-story">
      <p class="lesson"><b>신문 편집 퍼즐</b><span>중·고교 국어·사회 수업 5분</span></p>
      <h1><em>두 장</em>에 서로 다른 <br>이름을 가장 많이 남기세요</h1>
      <div class="scene" aria-hidden="true"></div>
      <div class="rules">여러분은 <b>신문 편집자</b>예요. 같은 질문에 AI 여섯 곳이 원고를 한 장씩 보냈어요. <b>뺄 원고 네 장을 누르세요.</b></div>
    </div>
    <div class="play-menu">
      <p><b>이번 판</b>　${safeText(b.title??b.question)}</p>
      <strong>목표　${tally.total}개 중 ${tally.best}개 남기기</strong>
      <p>${b.aliases?`똑같이 적힌 이름은 한 번만 세요.<br>${nameRule[0]}는 따로 세요.<br><b class="hook">두 이름을 하나로 세면 정답도 바뀔까요?</b>`:'두 장에 똑같이 적힌 이름은 한 번만 세요.'}</p>
      ${overlap?'<b class="hook">내가 뺀 이름, 다음 주에 다시 나올까요?</b>':contrast?`<p class="riddle">‘${safeText(contrast.often)}’는 ${contrast.count}장, ‘${safeText(contrast.rare)}’는 한 장에 나와요. 최고점을 받으면 누구의 이름이 남을까요?</p>`:''}
      ${boards.some(x=>x.revision?.startsWith('api-'))?inkBtn('newsroom','주간 편집국 <span>창간호 만들기 →</span>','primary desk-start'):''}
      ${inkBtn('skip-quiz','<b>한 판 바로 하기</b><span>게임 시작 →</span>')}
      ${inkBtn('rules','<b>게임 설명</b><span>규칙과 점수 계산</span>')}
      ${inkBtn('tutorial','<b>튜토리얼</b><span>따라 하며 조작 익히기</span>')}
      ${inkBtn('practice','<b>연습 모드</b><span>힌트로 풀고 다시 도전</span>')}
    </div>
  </section>`:''
  const practiceTools=practice&&question?`<div class="practice-tools">
    ${inkBtn('practice-hint',hint?'힌트 닫기':'힌트 보기','line')}
    ${inkBtn('retry-practice',inkIcon('reset')+'다시 풀기','quiet')}
    ${inkBtn('home','시작 메뉴','quiet')}
  </div>${hint?`<p class="practice-tip" role="status">${clip?'직함을 가려 보세요. 두 번 나온 이름만 있는 원고를 빼도 그 이름이 한 번 남아요.':'아래 원고에서 밑줄 친 이름을 찾아보세요. 한 장에만 나오는 이름이 있다면 그 장부터 남겨 보세요.'}</p>`:''}`:''
  return `<header><div class="bar">
  <div class="brand">마지막 두 장<i aria-hidden="true">記</i></div>
  ${inkBtn('library',`<b>수업 보관소</b><time datetime="${safeText(b.week)}">${latest?'최신 ':''}${safeText(b.week)}</time><span>${safeText(b.title??b.question??b.categoryName)}</span>${inkIcon('down')}`,'select')}
  <nav aria-label="도구">
  ${inkBtn('duo',inkIcon('users')+(state.duo?'둘이 하는 중':'둘이 하기'),state.duo?'on':'',sealed)}
  ${inkBtn('class',inkIcon('book')+'활동지')}
  ${inkBtn('sound',inkIcon(audio?'sound':'mute')+`<span class="sr">${audio?'소리 끄기':'소리 켜기'}</span>`)}
  ${inkBtn('help',inkIcon('help')+'<span class="sr">도움말</span>')}</nav></div></header>
  <main class="${sealed?'closed':lobby?'open reading front':question?'open reading'+(clip?' turnover':''):'open'}">
  ${updated?'':feed}
  ${lobby?launch:`<div class="banner"><div class="intro">
  <p class="lesson"><b>${sealed?'교정 결과':practice&&question?'연습 모드':'중·고교 국어·사회 수업 5분'}</b> <span>${safeText(b.week)} 측정${question&&lastWeek?' · 주간 문제':''}</span></p>
  ${practiceTools||`<div class="mode-line">${sealed?'':inkBtn('home','← 시작 메뉴','quiet')}<ol class="lesson-steps" aria-label="수업 순서">${['연습','본게임 · 네 장 빼기','근거 쓰기'].map((text,i)=>`<li${i===(sealed?2:question?0:1)?' aria-current="step"':''}><span>${text}</span></li>`).join('')}</ol></div>`}
  <h1>${sealed?(trial?`교체 미리보기 · ${pair}`:missed?'약속한 이름이 빠졌습니다':bestKept?'약속을 지킨 최고 조합입니다':promise?'약속을 지켰어요. 더 남길 수 있어요':win?'최선의 두 장을 찾았습니다':'다른 조합이 있습니다'):keep?display(keep)+' 지키기':clip?'원고 <em>한 장</em>을 빼 보세요':question?'세 이름, <em>두 장</em>에 실릴까?':candidate?'<em>두 장</em>에 누구를 남길까?':'AI 답변 두 장 퍼즐'}</h1>
  <p${clip?' hidden':''}>${sealed?(trial?`${pair} · ${result.kept.length}/${tally.total}개 보존. 확정한 ${picked}는 그대로입니다. ${missed?firstStep:b.aliases?'표기를 묶어 보고 판단 근거를 한 줄로 적으세요.':'이 조합을 고른 근거를 한 줄로 적으세요.'}`:firstStep):(other?'아래 여섯 원고를 보고 두 이름과 함께 실을 한 명을 고르세요.':question?'아래 여섯 원고에서 두 장만 골라 세 이름을 모두 담을 수 있는지 맞혀 보세요.':'AI 원고 네 장을 빼고 이름을 가장 많이 남기세요.')}</p>
  ${flip}
  ${clip?`<div class="handoff"><span>본게임은 적힌 이름대로 <b>2개</b>로 세요. 같은 사람으로 보고 <b>1명</b>으로 셀 때와 결과를 비교해 보세요.</span>
    ${inkBtn('skip-quiz','본게임 시작 · 네 장 빼기 →','line')}</div>
    <details class="bonus"><summary>연습 한 문제 더 풀기</summary>
    <label class="tie"><input type="checkbox" id="tie-names" checked> 직함이 달라도 한 사람으로 세기</label>
    <p>이 기준으로 두 장에 함께 실을 한 명을 누르세요.</p>${lead}</details>
    `:lead}${practiceShare}
  ${!clip&&other?`<p class="twist">둘 중 하나만 함께 실립니다.</p>`:''}
  ${candidate&&!question?`<div class="invitation"><span${change?' class="week-change"':''}>${change||(result.sources[candidate.id].length===1?(fresh&&answered?subject+' · 지난주에는 없었고 이번 주에는 한 장에만 나와요.':subject+' · 여섯 장 중 한 장에만 나와요.'):subject+' · 이 이름을 남기면 무엇이 빠질까요?')}</span></div>`:''}
  </div><div class="scene" aria-hidden="true"></div></div>`}
  <div class="origin"><span>${archiveLink(b)}</span><span>출처: GenRank.com · ${safeText(b.week)}${b.method==='공개 기록'?' · 보관판':''}</span></div>
  ${lobby?'<details class="peek"><summary>원고 여섯 장 미리 보기</summary>':''}
  <div class="desk"><section class="papers"><div class="row"><h2>${question?`AI 답변 ${b.pages.length}개`:sealed?'여섯 원고':left===2?'남은 두 장을 확정하세요':'뺄 원고를 고르세요'}</h2>${!sealed&&!candidate?inkBtn('pick',keep?'약속 바꾸기':'지킬 이름 선택','line'):''}${lobby||sealed?'':question?inkBtn('clues',hint?'힌트 감추기':'힌트 보기','quiet'):inkBtn('reset',inkIcon('reset')+'처음부터','quiet')}</div>
  ${lobby?'':question?`<div class="read-guide">${clip?'연습에 쓴 이름을 원고에서 확인해 보세요.':inkBtn('skip-quiz','연습 건너뛰고 본게임 시작 →','line')}</div>`:!sealed?`<div class="edit-guide"><b>${duty?'1면 편집':'본게임'}</b>　네 장을 빼고, 남은 두 장에 서로 다른 이름을 가장 많이 담으세요. <span>잘못 뺐다면 ‘취소’를 누르세요.</span>${candidate&&result.sources[candidate.id].length===1?`<strong class="one-page">관찰　${subject} · 한 장에만 나와요.</strong>`:''}</div>`:''}
  <div class="cards">${b.pages.map(p=>puzzleCard(p,trial?{...state,removed:[...'ABCDEF'].filter(x=>!trial.includes(x)).join('')}:state,focus,aliases,labels,aliases.get(keep)??keep,question?(hint?[...shared,...options]:[]):null)).join('')}</div>
  <div class="source"><b>출처: GenRank.com</b>　${safeText(b.week)} 측정<br>${archiveLink(b)}
  <details class="mini"><summary>기록 갱신 안내</summary>${provenance}${updated&&status.includes('검산 시각')?' · <time>검산 '+safeText(status.split('검산 시각 ')[1])+'</time>':''}${updated?feed:''}</details>
  ${candidate?inkBtn('challenge',subject+' 지키기 →','line'):''}
  ${inkBtn('sources','항목별 근거 ↗','quiet')}${web?`<p><a href="/q/${b.slug}/">같은 질문의 기록</a>　<a href="/c/${b.category}/">분야별 기록</a>${sealed?`　<a href="/review/${b.week}/${b.slug}/${b.revision}/">원본 해설</a>`:''}</p>`:''}</div></section>
  <aside>${!sealed&&!question?`<div class="edit-dock">
    ${lossLine||`<p class="move-result">${recent?safeText(recent):b.aliases?nameRule[0]+'는 따로 세요.':'같은 이름은 두 장에 있어도 한 번만 세요.'}</p>`}
    ${playing}</div>`:''}<div class="row"><h2>${sealed?pair+' · '+verdict:'뺀 원고 '+state.removed.length+' / 4장'}</h2><span class="goal">${promise&&!sealed?'약속 도전':(sealed?'전체 최고 ':'두 장 목표 ')+tally.best+'개'}</span></div>
  ${sealed?`
  ${trial?`<p class="trial">확정 ${picked} ${tally.scores[picked]}개 → 미리보기 ${pair} ${result.kept.length}개</p>`:''}
  <div class="tally"><div id="score"><b>${result.kept.length}</b>/${tally.total}</div>
    <div><p class="score-meaning">${promise?(missed?'약속한 이름이 빠졌어요.':`약속을 지켰어요. 이 조건에서 최고 ${promise.best}개`):win?'목표 달성!':`목표까지 ${tally.best-result.kept.length}개 부족해요.`}</p>
    <p class="score-math">${[...pair].map(l=>l+' '+result.kept.filter(id=>result.sources[id].includes(l)).length+'개').join(' + ')}<br>− 겹친 이름 ${result.kept.filter(id=>[...pair].every(l=>result.sources[id].includes(l))).length}개</p></div>
  </div>
  <div class="count-rule"><b>${mode?'같은 사람으로 묶어 센 결과':'원고에 적힌 이름 그대로'}</b>
    ${b.aliases?`<p>${mode?nameRule.filter((_,i)=>aliases.has(Object.keys(b.aliases)[i])).join('<br>')+(`<strong class="recount">${pair}만 비교　묶기 전 ${originalTally.scores[pair]}/${originalTally.total} → 묶은 뒤 ${result.kept.length}/${tally.total}</strong>`):nameRule[0]+'는 따로 세요.'}</p>`:''}</div>`:`<div class="count"><span><span class="wide-turn">현재 ${left}장에 </span>남은 이름</span> <b>${result.kept.length}개</b></div>`}
  ${duty&&sealed?inkBtn('compose',pair+'로 제목 쓰고 발행하기 →','primary compose'):''}
  ${mission}${advice}
  ${insight?`<div class="insight"><b>이 판의 발견</b><p>${contrast?`‘${safeText(contrast.often)}’는 ${contrast.count}장에 나와도 ${pair}에는 없어요. ${contrast.letter}에만 나온 ‘${safeText(contrast.rare)}’는 남았어요.`:safeText(insight.text)}</p>
    ${inkBtn(insight.week?'weeks':'pair-'+insight.swap,insight.week?'주별 원고 비교하기':insight.swap+' 두 장으로 확인하기','accent')}</div>`:''}
  ${sealed&&trial?inkBtn('original',picked+' 복귀','quiet alternative write-note'):''}
  ${extraTools?`<details class="result-tools"><summary>같은 사람으로 묶어 보기</summary>`:''}
  ${sealed?`<div class="result-steps">${b.aliases?`<p>${mode?'재도전하면 원고에 적힌 이름을 다시 따로 세요.':`직함이 붙어도 같은 사람으로 본다면?<br>${nameRule.join('<br>')}`}</p>${inkBtn('merge',keepPreview?display(mainName)+' 지키고 같은 사람으로 다시 세기':merge?'적힌 대로 다시 세기':'같은 사람으로 보고 다시 세기',keepPreview?'accent':trial?'quiet alternative':win&&!promise?'accent':'line')}`:''}</div>`:''}
  ${extraTools?'</details>':''}
  ${sealed&&win&&!promise&&!trial&&!insight&&story?.cost?inkBtn('pair-'+story.example,display(mainName)+' 지키기 · '+story.example+'로 비교','quiet alternative'):''}
  ${sealed?`<div class="note-actions">
    <p>${checkText}</p>
    ${inkBtn('notes','세 이름 검증 ↓',trial&&!keepPreview?'primary':'line')}
    ${inkBtn('write','근거 한 줄 쓰기 ↓','line')}</div>`:''}
  ${sealed?`<div class="replay">${inkBtn('reset',inkIcon('reset')+'같은 판 재도전','line')}${inkBtn('home','시작 메뉴','quiet')}</div>`:''}
  ${!duty&&rematch>=0?`<div class="rematch"><b>이름이 가장 많은 두 장이 늘 이길까요?</b>
    <p>처음 고른 ${picked}는 적힌 대로 세면 최고점이에요. 같은 질문의 다른 주에도 해 보세요.</p>
    ${inkBtn('board-'+rematch,safeText(boards[rematch].week)+' 판 도전 →','line')}
    ${archiveLink({...boards[rematch],question:'GenRank 원본'})}</div>`:''}
  ${!duty&&Number.isInteger(follow)?`<div class="rematch continuation"><b>‘김구’와 ‘김구 독립운동가’는 한 명일까요?</b>
    <p>다음 판에서는 이름을 세는 기준도 정해 보세요.</p>
    ${inkBtn('board-'+follow,safeText(boards[follow].week)+' 판 도전 →','line')}
    ${archiveLink({...boards[follow],question:'GenRank 원본'})}</div>`:''}
  ${sealed?dataReference(b):''}
  ${sealed?`<details class="roster"><summary>전체 이름 ${ids.length}개 · 빠진 이름 ${gone.length}개</summary>`:''}
  <div class="ledger">${ids.map((x,i)=>inkBtn('name-'+i,display(x),`${gone.includes(x)?'lost ':''}${x===focus||x===(aliases.get(keep)??keep)?'chosen':''}`)).join('')}</div>
  <p class="hint">${focus&&result.sources[focus]?`${display(focus)} · 기록 ${result.sources[focus].join(', ')}에 등장<br>측정 주 ${safeText(b.week)} · 원본 ${[...new Map(data.filter(x=>(aliases.get(x.id)??x.id)===focus).map(x=>[x.slug??x.id,x])).values()].map(x=>archiveLink(b,x)).join(' · ')}`:gone.length?`사라진 이름 ${gone.length}개 · 눌러서 기록 찾기`:'이름을 누르면 해당 기록이 보입니다.'}</p>
  ${sealed?'</details>':''}
  ${sealed?`<div class="verdict">${promise?!story.kept?finding:'':win&&!insight&&story?.cost?finding:''}<b>${promise?'약속을 지킨 최고 조합　'+promise.pairs.join(', '):'최적 조합　'+tally.pairs.join(', ')}</b><p>${tally.best===tally.total?'두 장으로 모두 남길 수 있습니다.':'모두 남기려면 최소 '+tally.minPages+'장이 필요합니다.'}</p>
  ${!insight?.week&&boards.some(x=>x.slug===b.slug&&x.week!==b.week)?inkBtn('weeks','다른 주와 비교하기','line'):''}
  ${inkBtn('compare','다른 교체 방법 보기 ↓','line')}</div>
  ${!last&&boards[next]?.aliases?`<div class="mission"><p>일주일 뒤에는 정약용이 등장합니다. 한 사람을 꼭 지키면 몇 개를 놓칠까요?</p>${inkBtn('challenge','다음 도전 · 정약용 지키기 →',missed?'line':'accent')}</div>`:''}
  <div class="controls">${inkBtn('share',inkIcon('share')+'공유','undo')}${inkBtn('next',last?'첫 판으로':!last&&boards[next]?.aliases?'다음 판 자유롭게':'다음 판 →',missed||(!last&&boards[next]?.aliases)?'line':'primary')}</div>`:''}</aside>
  ${summary}${sealed?weekNotes(boards,index,picked,trial,web):''}</div>${lobby?'</details>':''}
  <footer><span>마지막 두 장　·　제 ${String(number).padStart(2,'0')}호</span>${inkBtn('share',inkIcon('share')+'이 판 공유','quiet')}</footer></main>`
}

;



function tutorialStep(state, action) {
  if (action === 'tutorial' || action === 'tutor-repeat') return { ...initial(), stage: 1 }
  if (!state || state.stage === 2 && action !== 'tutor-undo') return state
  const move = /^tutor-remove-([A-F])$/.exec(action)?.[1]
  if (!move && action !== 'tutor-undo' && action !== 'tutor-seal') return state
  const next = step(state, move || action.slice(6))
  if (next === state) return state
  const stage = state.stage === 1 ? 2 : next.sealed ? 5 : next.removed.length === 4 ? 4 : 3
  return { ...next, stage }
}

function tutorPages(board, state) {
  return board.pages.map(({ letter, items }) => {
    const off = state.removed.includes(letter)
    const disabled = off || state.stage === 2 || state.stage === 4
    const names = [...new Map(items.map(x => [x.id, printedName(x)])).values()]
    const label = off ? '제외됨' : disabled ? '남김' : '빼기'
    return inkBtn('tutor-remove-' + letter, `<strong>${safeText(letter)}</strong>
      <span>${names.map(safeText).join(' · ')}</span><small>${names.length}개</small><b>${label}</b>`,
      'tutor-page' + (off ? ' tutor-off' : ''), disabled)
  }).join('')
}

let tutorialState
function tutorialAction(a, b) {
  if (a !== 'tutorial' && !a.startsWith('tutor-')) return false
  const next = tutorialStep(tutorialState, a)
  if (next === tutorialState) return true
  tutorialState = next
  const { stage, removed, sealed } = next
  const pages = remaining(next)
  const { kept, missing, sources } = explain(b, pages)
  const { best } = solve(b)
  const names = new Map(b.pages.flatMap(p => p.items.map(x => [x.id, printedName(x)])))
  const name = id => `‘${safeText(names.get(id))}’`
  let heading, detail, content, focus
  if (sealed) {
    const [left, right] = [...pages].map(l => kept.filter(id => sources[id].includes(l)).length)
    const shared = kept.filter(id => [...pages].every(l => sources[id].includes(l)))
    heading = kept.length === best ? '가장 많이 남겼어요!' : `목표까지 ${best - kept.length}개 남았어요`
    detail = shared.length ? `${name(shared[0])}처럼 두 장에 똑같이 적힌 이름은 한 번만 세요.`
      : '두 장에 겹치는 이름이 없어 모두 한 번씩 셌어요.'
    content = `<div id="tutor-status" class="tutor-score"><strong>${kept.length}개</strong> 최고 ${best}개
      <p>${pages[0]} ${left}개 + ${pages[1]} ${right}개 − 겹친 이름 ${shared.length}개</p></div>
      ${inkBtn('tutor-repeat', '다시 연습하기', 'line')}`
    focus = 'skip-quiz'
  } else {
    heading = stage === 1 ? '원고 한 장을 빼 보세요' : stage === 2 ? '방금 뺀 원고를 되살려 보세요'
      : stage === 4 ? `${pages[0]} · ${pages[1]} 두 장을 확정하세요`
      : removed ? `원고 ${pages.length - 2}장을 더 빼세요` : '네 장을 빼고 두 장만 남기세요'
    detail = stage === 1 ? (b.aliases ? `두 장에 이름을 가장 많이 남겨 보세요. ${namePairs(b)[0]}는 다르게 적혀 있어 2개로 세요.` : '신문에는 두 장만 실을 수 있어요. 최대한 많은 이름을 남겨 보세요.')
      : '여섯 장이 다시 모였어요. 똑같이 적힌 이름은 한 번만 세요.'
    if (removed) {
      const last = removed.at(-1)
      detail = safeText(moveResult(b, last, pages, { missing, sources }))
    }
    const undo = removed ? inkBtn('tutor-undo', '직전 선택 취소', stage === 2 ? 'primary' : 'line') : ''
    content = `<div id="tutor-status" class="tutor-count">남은 원고 ${pages.length}장 · 이름 ${kept.length}개 <b>두 장 목표 ${best}개</b></div>
      <div class="tutor-pages">${tutorPages(b, next)}</div>
      <div class="tutor-tools">${undo}${stage === 4 ? inkBtn('tutor-seal', '두 장 확정', 'primary') : ''}</div>`
    focus = stage === 2 ? 'tutor-undo' : stage === 4 ? 'tutor-seal' : 'tutor-remove-' + pages[0]
  }
  showPanel('튜토리얼', `<section class="tutor" data-stage="${stage}">
    <div id="tutor-instruction"><h3><span>${sealed ? '완료' : stage + ' / 4'}</span>${heading}</h3>
      <p>${detail}</p></div>${content}
    ${inkBtn('skip-quiz', sealed ? '본게임 시작' : '건너뛰고 본게임 시작', sealed ? 'primary' : 'tutor-skip')}
    ${dataReference(b)}
  </section>`)
  pop.querySelector('[data-act="close"]').textContent = '표지로 돌아가기'
  const target = pop.querySelector(`[data-act="${focus}"]`)
  target.setAttribute('aria-describedby', 'tutor-instruction tutor-status')
  pop.scrollTop = 0
  target.focus()
  return true
}

;
const editionKey='last-two-pages:editions:1'
let issues=[],temporary=false,onDuty=false
function readIssues(){
  if(!temporary)try{
    const raw=JSON.parse(localStorage.getItem(editionKey)||'[]')
    if(!Array.isArray(raw))throw Error()
    issues=raw
  }catch{temporary=true}
  return newsCycle(BOARDS,issues)
}
function deskDialog(title,html){
  showPanel(title,`<div class="news-desk">${html}</div>`)
  pop.scrollTop=0
}
const issueBoard=x=>BOARDS.find(b=>b.week===x.week&&b.slug===x.slug&&b.revision===x.revision)
const storeNotice=()=>temporary?'저장을 사용할 수 없어 이 창을 닫거나 새로고침하면 이번 발행 기록이 사라져요.':'이 브라우저에만 저장돼요. 외부에 공개되지 않아요.'
function nextReport(issue,week){
  if(!issue||!week)return ''
  const board=issueBoard(issue)
  const next=BOARDS.findLast(b=>b.week===week&&b.slug===issue.slug&&b.revision.startsWith('api-'))
  const result=followIssue(board,issue,next)
  if(!result)return `<p class="followup">${safeText(week)}에는 비교할 수 있는 같은 질문이나 두 AI의 기록이 없어요.</p>`
  const groups=[['다시 실림',result.returned],['또 빠짐',result.missedAgain],['여섯 원고에 없음',result.absent]]
  const source=board.pages.filter(p=>issue.pair.includes(p.letter)).map(p=>safeText(p.service)).join(' · ')
  const count=result.returned.length+result.missedAgain.length
  const lead=groups.some(([,names])=>names.length)?count?`빠뜨린 이름 중 ${count}개가 다시 나왔어요`:'빠뜨린 이름이 이번엔 원고에 없어요':'지난 호에는 모든 이름을 실었어요'
  return `<section class="followup"><small>후속 취재　${safeText(week)} · ${archiveLink({...next,question:'GenRank 원본'})}</small>
    <h3>${lead}</h3>
    <p>지난 호와 같은 두 AI(${source})를 고르면 ${result.total}개 중 <b>${result.count}개</b>가 남아요. 최고는 ${result.best}개예요.</p>
    ${groups.map(([label,names])=>names.length?`<p><b>${label}</b>　${names.map(safeText).join(' · ')}</p>`:'').join('')}
    ${count?'<p>같은 질문에서 이 이름을 직접 살리면 <b>복귀 특종</b> 인장을 받아요.</p>':''}
    <small>직함을 합치기 전 원본 주소로 비교했어요.</small></section>`
}
const seals=['창간','최고 기록','복귀 특종','3호 발행']
function honors(past,i){
  const issue=past[i],last=past[i-1],board=issueBoard(issue)
  const recovered=last&&followIssue(issueBoard(last),last,board,issue.pair)?.returned||[]
  const best=solve(board,grouping(board,issue.mode).aliases).pairs.includes(issue.pair)
  const earned=seals.filter((_,k)=>[i===0,best,recovered.length>0,i===2][k])
  return {earned,recovered}
}
function collection(past){
  const got=new Set(past.flatMap((_,i)=>honors(past,i).earned))
  const goals=['첫 신문을 발행하면 창간 인장이 찍혀요.','가장 많은 이름을 남겨 최고 기록에 도전하세요.','복귀 특종은 지난 호에서 빠진 이름을 다음 호에 실으면 받습니다.','세 번째 신문을 발행해 보세요.']
  const goal=goals[seals.findIndex(s=>!got.has(s))]
  return `<div class="collection"><b>편집장 인장 ${got.size}/4</b>　${[...got].join(' · ')}<small>${goal||'네 인장을 모두 모았어요. 내 신문에서 다시 읽어 보세요.'}</small></div>`
}
function newsroom(){
  const {issues:past,weeks,week,pitches}=readIssues()
  const last=past.at(-1)
  const items=pitches.map(i=>{
    const board=BOARDS[i], {best,total}=solve(board)
    return inkBtn('pitch-'+i,`<span>${safeText(board.categoryName)}　·　${total}개 중 ${best}개 남기기</span><strong>${safeText(board.question)}</strong><i>→</i>`,'pitch')+archiveLink({...board,question:'GenRank 원본'})
  }).join('')
  deskDialog('주간 편집국',`<div class="press-date">${weeks.length}주치 원고 · ${past.length}호 발행<span>GenRank.com</span></div>
    ${collection(past)}
    ${last?`<p class="last-title">지난 호　${safeText(last.headline)}</p>${nextReport(last,week)}`:''}
    ${week?`<h3>${safeText(week)}　${past.length?'제 '+(past.length+1)+'호':'창간호'}</h3>
    <p>이번 주 1면에 실을 질문을 고르세요. 원고 두 장을 남기고 제목을 붙이면 다음 호에서 빠진 이름을 다시 추적해요.</p>${items}`:
    `<h3>다음 호를 기다리고 있어요</h3><p>새 측정이 반영된 판을 열면 이어서 편집할 수 있어요. 그동안 지난 지면을 다시 읽거나 한 판을 연습해 보세요.</p>`}
    <small>${storeNotice()}</small>
    ${past.length?`<h3>내가 만든 신문</h3>${past.map((x,i)=>inkBtn('edition-'+i,`<span>제 ${i+1}호 · ${safeText(x.week)}</span><b>${safeText(x.headline)}</b>`,'back-issue')).reverse().join('')}`:''}`)
}
function openIssue(index,fresh=false){
  const {issues:past,weeks}=readIssues(), issue=past[index]
  if(!issue)return newsroom()
  const board=issueBoard(issue), group=grouping(board,issue.mode)
  const result=explain(board,issue.pair,group.aliases)
  const names=ids=>ids.map(x=>safeText(group.labels.get(x))).join(' · ')
  const next=weeks.find(w=>w>issue.week)
  const {earned,recovered}=honors(past,index)
  deskDialog(fresh?'발행 완료':'지난 지면',`<article class="frontpage">
    <div class="press-date">제 ${index+1}호<span>${safeText(issue.week)} 측정</span></div>
    <div class="mast"><strong>마지막 두 장</strong><div class="scene" aria-hidden="true"></div></div>
    <h3>${safeText(issue.headline)}</h3>
    <div class="byline">${archiveLink(board)}</div>
    <p>${safeText(issue.note)}</p>
    ${earned.length?`<div class="stamps">${earned.map(s=>`<b>${s}</b>`).join('')}</div>`:''}
    ${recovered.length?`<p class="recovered">지난 호에서 놓쳤던 ${recovered.map(safeText).join(' · ')}<br>이번엔 직접 지면에 실었어요.</p>`:''}
    <div class="press-date">${issue.pair} · ${group.title}<span>지면에 실린 이름 ${result.kept.length}개</span></div>
    <div class="by-names">${names(result.kept)}</div>
    <p><b>빠진 이름</b>　${names(result.missing)||'없음'}</p>
    ${dataReference(board)}</article><small>${storeNotice()}</small>
    ${inkBtn('newsroom',fresh&&next?'다음 호 편집하기 →':'편집국으로 돌아가기','primary')}
    ${nextReport(issue,next)}`)
}
function comeback(board,pair){
  const last=readIssues().issues.at(-1)
  if(!last)return ''
  const result=followIssue(issueBoard(last),last,board,pair)
  if(!result)return ''
  const {returned,missedAgain}=result,total=returned.length+missedAgain.length
  if(!total)return ''
  const names=[...returned,...missedAgain].map(safeText).join(' · ')
  return `<strong class="comeback">복귀 특종 · ${returned.length}/${total}명 남음</strong>${names} 중 한 명 이상을 실어 보세요.`
}
function composeIssue(board){
  if(!gameState.sealed||!onDuty)return
  const {issues:past,week}=readIssues()
  if(week!==board.week)return newsroom()
  const pair=comparison||remaining(gameState)
  const last=past.at(-1)
  const recovered=last&&followIssue(issueBoard(last),last,board,pair)?.returned
  const group=grouping(board,merged), result=explain(board,pair,group.aliases)
  deskDialog('1면 마감',`<div class="press-date">제 ${past.length+1}호 · ${safeText(week)}<span>${pair} · ${group.title}</span></div>
    <p>${comparison?'미리 본 '+pair+' 두 장으로 발행합니다. ':''}지면에 실릴 이름 ${result.kept.length}개 · 빠진 이름 ${result.missing.length}개</p>
    <p>${result.missing.length?'빠짐　'+result.missing.map(id=>safeText(group.labels.get(id))).join(' · '):'모든 이름을 지켰어요.'}</p>
    ${recovered?.length?`<p class="recovered">복귀 특종 예정　${recovered.map(safeText).join(' · ')}</p>`:''}
    <label for="headline">1면 제목</label>
    <input id="headline" maxlength="48" required placeholder="이번 호에서 가장 중요한 이야기는?">
    <label for="editor-note">편집장의 한마디</label>
    <textarea id="editor-note" required rows="3" maxlength="300" placeholder="이 두 장을 고른 이유를 한 줄로 적으세요."></textarea>
    <small>한 주에 한 호만 발행합니다. 개인정보는 적지 마세요. ${storeNotice()}</small>
    ${inkBtn('issue','이 기기에 발행','primary')}${dataReference(board)}`)
  pop.querySelector('#editor-note').value=reasonNote
  pop.querySelector('#headline').focus()
}
function finishIssue(board){
  if(!onDuty||!gameState.sealed)return
  const title=pop.querySelector('#headline'),editor=pop.querySelector('#editor-note')
  for(const el of [title,editor]){
    el.value=el.value.trim()
    if(!el.reportValidity())return
  }
  const {week,issues:past}=readIssues()
  if(week!==board.week){pop.close();return newsroom()}
  const note=editor.value
  const record={week,slug:board.slug,revision:board.revision,pair:comparison||remaining(gameState),mode:grouping(board,merged).mode,headline:title.value,note}
  issues=[...past,record]
  try{if(!temporary)localStorage.setItem(editionKey,JSON.stringify(issues))}catch{temporary=true}
  pop.close()
  reasonNote=note
  savedNote=noteKey()
  onDuty=false
  draw()
  openIssue(past.length,true)
}

;
const app=document.querySelector('#app')
const pop=document.createElement('dialog'),speech=document.createElement('div'),sheet=document.createElement('article')
speech.className='sr'
speech.setAttribute('role','status')
pop.setAttribute('aria-labelledby','dialog-title')
sheet.id='worksheet'
document.body.append(pop,speech,sheet)
let boardIndex=START_INDEX, gameState=initial(), comparison='', merged=false, highlight='', soundOn=false, audioContext
let selectedTrio=[],editing=false,hint=false,practice=false
let reasonNote='',protectedId='',prediction='',savedNote=''
const noteValue=()=>reasonNote.trim().replace(/\s+/g,' ')
// 글자가 같아도 저장 파일의 쌍·표기 가정·예상·세 원본이 달라지면 다른 기록이다
const noteKey=()=>{
  const picked=remaining(gameState)
  return JSON.stringify([noteValue(),boardIndex,protectedId,picked,comparison,grouping(BOARDS[boardIndex],merged).title,prediction,
    selectedTrio])
}
const dirty=()=>!!noteValue()&&noteKey()!==savedNote
const warnLeave=e=>{
  if(!dirty())return
  e.preventDefault()
  e.returnValue=true
}
function syncLeaveGuard(){
  if(dirty())window.addEventListener('beforeunload',warnLeave)
  else window.removeEventListener('beforeunload',warnLeave)
}
const canLeave=()=>!dirty()||window.confirm('저장하지 않은 탐구 기록이 사라집니다.\n계속하려면 확인, 이 판에 남으려면 취소를 누르세요.')
const challengeItems=b=>[...new Map(b.pages.flatMap(p=>p.items.map(x=>[x.id,x]))).values()]
const keepIndex=b=>challengeItems(b).findIndex(x=>x.id===protectedId)
app.addEventListener('input',e=>{
  if(e.target.id==='reason-note'){
    reasonNote=e.target.value
    syncLeaveGuard()
    e.target.setCustomValidity('')
  }
})
app.addEventListener('change',e=>{
  const slot=e.target.dataset.slot
  if(slot==null||!gameState.sealed)return
  const b=BOARDS[boardIndex],id=challengeItems(b)[Number(e.target.value)]?.id
  if(!id||selectedTrio.includes(id))return
  selectedTrio[Number(slot)]=id
  draw()
  app.querySelector(`[data-slot="${slot}"]`).focus({preventScroll:true})
  speech.textContent=app.querySelector('.finding').textContent
})
const boardPath=b=>`${b.week}/${b.slug}/${b.revision}/`
const online=location.protocol.startsWith('http')
const rootPath=online?globalThis.SITE_BASE||'':''
function printSheet(b){
  const t=solve(b)
  const first=openingTrio(b), other=flipTrio(b,first)
  const {aliases}=grouping(b,false), {sources}=explain(b,'')
  const names=new Map(challengeItems(b).map(x=>[x.id,printedName(x)]))
  const name=id=>safeText(names.get(id))
  let question='',answer=''
  if(first){
    const swap=other?first.findIndex((id,i)=>id!==other[i]):-1
    const common=first.filter((_,i)=>i!==swap)
    const choices=other?[first[swap],other[swap]]:[]
    if(chapter(BOARDS,BOARDS.indexOf(b)).number%3!==2)choices.reverse()
    const pairs=trios(b,aliases,first).pairs
    const winning=pairs.length?first:other
    const valid=pairs.length?pairs:other?trios(b,aliases,other).pairs:[]
    const evidence=[...common,...choices].map(id=>name(id)+'('+sources[id].join('·')+')').join('　')
    question=`<p><b>이번 주 문제</b>　${common.map(name).join(' · ')}<br>${other?
      '두 장에 함께 남길 수 있는 세 번째 이름은?　'+choices.map(id=>'□ '+name(id)).join('　'):
      '세 이름을 두 장에 남길 수 있나요?　□ 된다　□ 안 된다'}<br>근거가 되는 원고 기호를 쓰세요.　________________________</p>`
    answer=`<p><b>이번 주 정답　${other?name(winning[swap]):winning?'된다':'안 된다'}</b>　${winning?'가능한 두 장 '+valid.join(', '):'서로 겹치는 원고가 없습니다.'}<br>${evidence}
      ${other?'<br>다른 이름을 고르면 세 이름이 서로 다른 원고에만 나와 세 장이 필요합니다.':''}</p>`
    if(other&&b.aliases){
      const both=doubleAnswer(b,first,other)
      if(both&&both.firstPair===both.secondPair){
        answer+=`<p>두 이름(‘${name(both.y)}’, ‘${name(both.x)}’)이 같은 사람이라면 둘 다 ${both.firstPair}로 가능합니다. 두 원본의 직함과 활동 시기를 대조하세요.</p>`
      }
    }
  }
  return `<h1>마지막 두 장　·　${safeText(b.title??b.categoryName)}</h1>
  <p>${archiveLink(b)}　|　출처: GenRank.com · ${safeText(b.week)} · ${safeText(b.method)}</p>
  <p>네 장을 지우고 두 장을 남기세요. 서로 다른 이름이 가장 많이 남는 조합을 찾으세요. 똑같이 적힌 이름은 한 번만 셉니다.</p>
  <table>${b.pages.map(p=>`<tr><th>${p.letter}</th><td>${p.items.map(x=>safeText(printedName(x))).join(' · ')}</td></tr>`).join('')}</table>
  <section class="student">${question}<h2>내가 남길 두 장　(　　　) + (　　　)</h2>
  <p>남은 이름을 한 번씩만 써 보세요.</p><div class="lines"></div><p>빠진 이름은 어느 장에 있었나요? 한 장을 바꾸면 어떻게 달라지나요?</p><div class="lines"></div></section>
  <section class="teacher">${answer}<h2>교사용 해설 · ${t.pairs.join(', ')}　${t.best}/${t.total}개</h2>
  <p>${b.pages.map(p=>p.letter+' '+safeText(p.service)).join(' · ')}</p>
  <p>${Object.entries(t.scores).sort().map(([k,v])=>k+' '+v).join('　')}</p>
  <p>모두 남기려면 최소 ${t.minPages}장이 필요합니다. 같은 원본 항목은 몇 번 나와도 한 번만 셉니다.</p>
  ${b.aliases?'<p>CE에 빠진 정약용은 D에 있습니다. 김구와 김대중의 이름을 직함에 관계없이 각각 한 번만 세면 CE가 11/12, CD가 12/12입니다. 같은 사람이라고 판단할 근거는 무엇일까요?</p>':''}
  <p>토론 · 더 자주 등장한 이름이 더 중요한 인물일까요? 어떤 질문을 추가하면 다른 이름을 만날 수 있을까요?</p></section>
  <p>https://www.genrank.com/ko-kr/q/${safeText(b.slug)} · AI가 언급한 항목이며 사실이나 공식 후보 명단을 뜻하지 않습니다.</p>`
}
function showPanel(title,body){
  pop.innerHTML=`<div class="row"><h2 id="dialog-title">${title}</h2>${inkBtn('close',inkIcon('close')+'닫기')}</div>${body}`
  pop.showModal()
}
function showDesk(){
  if(innerWidth>720&&app.querySelector('.edit-dock').getBoundingClientRect().bottom+scrollY<=innerHeight)scrollTo(0,0)
  else app.querySelector('.origin').scrollIntoView({block:'start'})
}
function draw(focusAction='',announce='',scope=''){
  const y=scrollY
  const wasOpen=app.querySelector('.analysis>details')?.open
  const rosterOpen=app.querySelector('.roster')?.open
  const criteriaOpen=app.querySelector('.criteria')?.open
  const weeksOpen=app.querySelector('.weeks')?.open
  const retry=!editing&&practice&&focusAction!=='retry-practice'&&app.querySelector('.appeal.tried + .handoff + .bonus')
  app.innerHTML=page(BOARDS,boardIndex,gameState,merged,comparison,highlight,soundOn,FEED_STATUS,online,protectedId,prediction,selectedTrio,editing,hint,practice,onDuty)
  if(onDuty&&!gameState.sealed){
    const mission=comeback(BOARDS[boardIndex],remaining(gameState))
    if(mission)app.querySelector('.edit-guide').innerHTML=`<b>1면 편집</b>　네 장을 빼고 이름을 최대한 많이 남기세요.${mission}`
  }
  const deskStart=app.querySelector('.desk-start span')
  if(deskStart){
    const {issues:past,week}=readIssues()
    if(past.length)deskStart.textContent=week?`제${past.length+1}호 이어하기 →`:'내 신문 보기 →'
  }
  if(rootPath)for(const a of app.querySelectorAll('a[href^="/"]'))a.setAttribute('href',rootPath+a.getAttribute('href'))
  const note=app.querySelector('#reason-note')
  if(note)note.value=reasonNote
  syncLeaveGuard()
  const details=app.querySelector('.analysis>details')
  if(details&&wasOpen)details.open=true
  const roster=app.querySelector('.roster')
  if(roster&&rosterOpen)roster.open=true
  const weeks=app.querySelector('.weeks')
  if(weeks&&weeksOpen)weeks.open=true
  const criteria=app.querySelector('.criteria')
  if(criteria&&criteriaOpen)criteria.open=true
  if(retry&&app.querySelector('.appeal')){
    app.querySelector('.appeal').classList.add('tried')
    app.querySelector('.bonus').open=retry.open
    app.querySelector('#tie-names').checked=retry.querySelector('input').checked
  }
  const el=app.querySelector(`${scope} [data-act="${CSS.escape(focusAction)}"]:not(:disabled)`)
  if(el)el.focus({preventScroll:true})
  speech.textContent=announce
  scrollTo(0,y)
}
function showDouble(b){
  const first=openingTrio(b,spotlight(b).id), second=flipTrio(b,first)
  const {x,y,firstPair,secondPair}=doubleAnswer(b,first,second)
  const items=new Map(challengeItems(b).map(item=>[item.id,{...item,name:item.slug.replaceAll('-',' ')}]))
  const sources=explain(b,'').sources
  const line=id=>`<div class="entry-source">${archiveLink(b,items.get(id))}<strong>${sources[id].join(' · ')}</strong></div>`
  const {labels}=grouping(b,false)
  const name=id=>safeText(labels.get(id))
  const combined=explain(b,'',new Map([[x,y]])).sources
  const row=(ids,pair)=>`<p class="read-pair">${ids.map(id=>`<span>${name(id)} <b>${[...pair].find(l=>combined[id===x?y:id].includes(l))}</b></span>`).join('')}</p>`
  const add=sources[y].filter(l=>!sources[x].includes(l))
  showPanel('직함이 달라도 같은 사람이라면?',`<section class="double-answer">
  <h3>둘 다 정답이 됩니다.</h3>
  <p>‘${name(x)}’가 ${sources[x].join('·')}뿐 아니라 ${add.join('·')}에도 실린 셈입니다.</p>
  ${line(x)}${line(y)}
  <p>두 답에서 각 이름이 실린 원고를 확인하세요.</p>${row(first,firstPair)}${row(second,secondPair)}
  <p>직함만 보고 두 이름이 같은 사람인지 알 수 있을까요? 위 이름을 눌러 두 기록을 읽어 보세요.</p>
  ${practice?inkBtn('retry-practice','연습 다시 풀기','line'):''}
  ${inkBtn('back-proof','따로 세어 보기','line')}${inkBtn('edit-now','본게임 시작 · 적힌 대로 세기 →','primary')}
  <p class="trio-source">${archiveLink({...b,question:'출처: GenRank.com'})} · ${safeText(b.week)}</p></section>`)
}
function revealThree(b,title,previous,firstPick=false){
  const aliases=new Map(), proof=trios(b,aliases,selectedTrio)
  const before=previous&&trios(b,aliases,previous)
  const next=flipTrio(b,selectedTrio), {labels}=grouping(b,false)
  const name=id=>safeText(labels.get(id))
  const count=proof.pairs.length
  const pairs=Object.keys(solve(b).scores).sort()
  const rows=[]
  for(let j=0;j<pairs.length;j+=5){
    const cells=pairs.slice(j,j+5).map(pair=>{
      const fits=proof.pairs.includes(pair)
      const lost=!fits&&before?.pairs.includes(pair)
      return `<td class="${fits?'possible':lost?'erased':''}"><span>${safeText(pair)}</span><span class="sr"> ${fits?'가능':'불가능'}</span></td>`
    }).join('')
    rows.push(`<tr>${cells}</tr>`)
  }
  const changed=previous?.findIndex((id,k)=>id!==selectedTrio[k])
  const shift=firstPick?`<div class="trio-shift"><strong>내 선택 ${name(selectedTrio[changed])} · ${count}쌍</strong><span>${name(previous[changed])} · ${before.pairs.length}쌍</span></div>`:before?`<div class="trio-shift" role="status"><span>${name(previous[changed])} → ${name(selectedTrio[changed])}</span><strong>가능 ${before.pairs.length}쌍 → ${count}쌍</strong></div>`:''
  const i=next?.findIndex((id,k)=>id!==selectedTrio[k])
  const twist=firstPick&&doubleAnswer(b,selectedTrio,previous)
  const switchName=next?`<div class="trio-switch"><span id="trio-replacement">${name(selectedTrio[i])} → ${name(next[i])}</span>${inkBtn('three-flip','한 명 바꾸기',twist?'quiet':'accent')}</div>`:''
  showPanel(title,`<div class="trio-result">
    ${proofSheet(b,proof,aliases,'원본 기준','')}
    ${shift}
    <details class="trio-detail"><summary>원고 조합 ${pairs.length}쌍 모두 보기 · 가능 ${count}쌍</summary>
    <table class="trio-pairs" aria-label="세 이름을 모두 실을 수 있는 원고 조합"><caption>원고 두 장 · ${pairs.length}쌍 <span><u>가능</u>　<s>불가능</s></span></caption><tbody>${rows.join('')}</tbody></table></details>
    ${app.querySelector('.week-change')?`<details class="trio-detail"><summary>지난주와 비교하기</summary>${app.querySelector('.week-change').outerHTML}</details>`:''}
    ${twist?`<div class="reversal">${inkBtn('double-answer','직함을 빼고 같은 사람으로 보면? →','accent')}</div>`:''}
    ${switchName}
    <div class="quiz-actions">${practice?inkBtn('retry-practice','연습 다시 풀기','line'):''}${inkBtn('edit-now','본게임 시작 →','quiet')}</div>
    <details class="quiz-more"><summary>이름 지키기와 문제 공유</summary>
      ${inkBtn('three-keep',safeText(spotlight(b).name)+' 지키기','line')}${inkBtn('three-share','문제 공유','quiet')}</details>
    <div class="trio-source">${archiveLink({...b,question:'출처: GenRank.com'})}</div>
  </div>`)
  const flip=pop.querySelector('[data-act="double-answer"]')||pop.querySelector('[data-act="three-flip"]')
  if(flip){
    flip.setAttribute('aria-describedby','trio-replacement')
    flip.focus({preventScroll:true})
  }
  pop.scrollTop=0
}
pop.addEventListener('change',e=>{
  const slot=e.target.dataset.slot
  if(slot==null)return
  const b=BOARDS[boardIndex],id=challengeItems(b)[Number(e.target.value)]?.id
  if(!id||selectedTrio.includes(id))return
  const previous=selectedTrio.slice()
  selectedTrio[Number(slot)]=id
  draw()
  revealThree(b,'한 이름만 바꾼 결과',previous)
  pop.querySelector(`[data-slot="${slot}"]`).focus({preventScroll:true})
})
function enterPractice(retry){
  practice=true
  selectedTrio=[]
  editing=hint=false
  draw(retry?'retry-practice':'practice-hint','연습 모드입니다. 몇 번이든 다시 풀 수 있습니다.')
  scrollTo(0,0)
}
pop.addEventListener('cancel',()=>{
  if(practice&&editing)enterPractice(true)
})
pop.addEventListener('close',()=>{
  if(!pop.open&&pop.querySelector('.proofsheet'))pop.replaceChildren()
})
// 판을 다시 열면 선택을 초기화하므로 이전 결과 화면의 스크롤도 복원하지 않는다.
history.scrollRestoration='manual'
let position=history.state?.puzzlePosition??0
let activeUrl=location.href
history.replaceState({...history.state,puzzlePosition:position},'')
function startBoard(i,update=true,keep='',three=[],assignment=false){
  if(update&&!canLeave())return false
  reasonNote=savedNote=''
  syncLeaveGuard()
  selectedTrio=three
  onDuty=assignment
  editing=assignment
  hint=practice=false
  prediction=''
  protectedId=keep
  boardIndex=i
  gameState=initial(gameState.duo)
  comparison=highlight=''
  merged=false
  const b=BOARDS[i]
  sheet.innerHTML=printSheet(b)
  document.body.dataset.print='student'
  if(update){
    const key=boardPath(b)
    const goal=keep?'?keep='+keepIndex(b):''
    history.pushState({puzzlePosition:position+1},'',(online?rootPath+'/play/'+key:'#'+key)+goal)
    position++
  }
  document.title=(b.title??b.question)+' · '+b.week+' | 마지막 두 장'
  activeUrl=location.href
  draw(update?'library':'',b.title??b.question)
  scrollTo(0,0)
  return true
}
function routeBoard(){
  if(pop.open)pop.close()
  const [path,params]=online?[location.pathname.slice(rootPath.length+6),location.search]:location.hash.slice(1).split('?')
  const i=path?BOARDS.findIndex(b=>boardPath(b)===path):START_INDEX
  const query=new URLSearchParams(params),n=query.get('keep'),values=query.getAll('three')
  const items=i<0?[]:challengeItems(BOARDS[i])
  const item=/^\d+$/.test(n)?items[Number(n)]:null
  const three=!item&&values.length===1&&/^\d{1,2},\d{1,2},\d{1,2}$/.test(values[0])?
    values[0].split(',').map(k=>items[Number(k)]?.id):[]
  startBoard(i<0?0:i,false,item?.id,three.every(Boolean)&&new Set(three).size===3?three:[])
  if(i>=0&&query.has('practice')&&!query.has('three')&&!query.has('keep')){
    const mode=app.querySelector('.game-launch')&&gradingExample(BOARDS[i])?'fold-person':'trio-written'
    if(query.getAll('practice').length===1&&query.get('practice')===mode&&app.querySelector('.game-launch'))enterPractice(false)
    else showPanel('연습 링크를 확인하세요','<p>이 판과 맞지 않는 연습 문제예요. 닫고 연습 모드를 선택하면 이 판의 문제를 풀 수 있어요.</p>')
  }
  if(i<0)showPanel('이 판을 찾지 못했습니다','<p>보관 중인 첫 판을 열었습니다. 상단 제목을 눌러 다른 판을 고를 수 있어요.</p>')
}
window.addEventListener('popstate',e=>{
  const next=e.state?.puzzlePosition
  if(next===position&&location.href===activeUrl)return
  if(!canLeave()){
    if(Number.isInteger(next)&&position!==next)history.go(position-next)
    else history.pushState({puzzlePosition:position},'',activeUrl)
    return
  }
  position=next??0
  routeBoard()
})
function chime(seal){
  if(!soundOn||!window.AudioContext)return
  audioContext??=new AudioContext()
  const osc=audioContext.createOscillator(),gain=audioContext.createGain(),t=audioContext.currentTime
  osc.frequency.value=seal?392:620
  osc.frequency.exponentialRampToValueAtTime(seal?196:240,t+.09)
  gain.gain.value=.09
  gain.gain.exponentialRampToValueAtTime(.0001,t+(seal?.7:.18))
  osc.connect(gain).connect(audioContext.destination)
  osc.start();osc.stop(t+.8)
}
function libraryPanel(){
  const indices=currentIndices(BOARDS), issues=indices.map(i=>BOARDS[i]), latest=latestWeek(issues)
  const previous=new Map(), last=new Map()
  for(const x of [...issues].sort((a,b)=>a.week.localeCompare(b.week))){
    previous.set(x,last.get(x.slug))
    last.set(x.slug,x)
  }
  const rows=[...indices].sort((a,b)=>BOARDS[b].week.localeCompare(BOARDS[a].week)).map(i=>{
    const x=BOARDS[i], n=indices.indexOf(i), person=spotlight(x), before=previous.get(x)
    const figure=person&&challengeItems(x).find(item=>item.id===person.id)
    const label=[x.title!==x.question&&x.title,x.revision.startsWith('api-')?'API '+x.method:'보관판'].filter(Boolean).map(safeText).join(' · ')
    return `<div class="archive-row">${inkBtn('board-'+i,`<span class="archive-date"><time>${safeText(x.week)}</time><small>제 ${String(n+1).padStart(2,'0')}호</small>
      ${x.week===latest?'<b>최신 주</b>':''}${i===boardIndex?'<strong>현재 판</strong>':''}</span>
      <span class="archive-copy"><small>${label}</small><strong>${safeText(x.question??x.title)}</strong>
      <span>${person?'주목할 인물 <b>'+safeText(person.name)+'</b> · ':''}이름 ${challengeItems(x).length}개</span>
      <small>${editionChange(x,before)}</small></span>`,'archive-entry')}
      <div class="archive-links">${archiveLink({...x,question:'GenRank 질문'})}
      ${figure?archiveLink(x,{...figure,name:figure.name+' 원본'}):''}
      ${before?inkBtn('prior-'+BOARDS.indexOf(before),safeText(before.week)+' 판 열기 →'):''}</div></div>`
  }).join('')
  return `<div class="archive"><p><b>최신 ${safeText(latest)} · ${issues.filter(x=>x.week===latest).length}판</b>판을 고르면 처음부터 시작합니다.</p>
    ${rows}<p>같은 질문의 직전 측정과 비교했습니다. 원본 주소가 같으면 한 이름으로 셉니다. GenRank 질문 원본은 최신 측정을 보여 주므로, 이전 측정은 이 게임의 보관판으로 연결합니다.</p></div>`
}
function menu(action,b){
  if(action==='help')showPanel('게임 설명',`<div class="how-to">
  <p><b>목표</b>　AI 여섯 곳의 원고 중 두 장에 서로 다른 이름을 가장 많이 실어 보세요. 이 판의 기본 목표는 <b>${solve(b).best}개</b>입니다.</p>
  <p><b>네 장 빼기</b>　뺄 원고를 누르거나 왼쪽으로 미세요. ‘취소’로 직전 원고를 되살릴 수 있어요. 둘이 할 때는 번갈아 한 장씩 뺍니다.</p>
  <p><b>두 장 확정</b>　두 장에 똑같이 적힌 이름은 한 번만 세요. 한 장에 이름이 2개, 다른 장에 3개 있고 1개가 겹치면 총 4개예요. 두 장이 남으면 ‘이 두 장으로 확정’을 누르세요.</p>
  <p><b>결과 비교</b>　최고점과 비교하고 한 장을 바꿔 누가 빠지는지 보세요. ${b.aliases?`${namePairs(b)[0]}는 다르게 적혀 있어 2개로 세요. 결과에서 같은 사람으로 보면 1명이 돼요.`:'재도전으로 같은 원고를 다시 골라 볼 수 있어요.'}</p>
  <p>등장 횟수는 인물의 가치나 사실 여부를 뜻하지 않습니다. 과학자 기록은 공식 후보 명단이 아닙니다.</p>${archiveLink(b)}</div>`)
  if(action==='library'){
    showPanel('수업 보관소',libraryPanel())
    pop.scrollTop=0
  }
  if(action==='sources')showPanel('이름의 근거',`<p>${archiveLink(b)}</p><p>GenRank.com · ${b.week} 측정 · ${safeText(b.method)}. 질문 페이지는 최신 측정 결과로 바뀔 수 있습니다. 이름을 누르면 어떤 기록에서 왔는지 볼 수 있어요.</p>
    ${b.pages.map(p=>`<p><b>${p.letter} ${gameState.sealed?safeText(p.service):''}</b>　${p.items.map(x=>archiveLink(b,x)).join('　')}</p>`).join('')}`)
  if(action==='class')showPanel('교실 활동지',`<p>현재 판을 A4 한 장에 맞춰 인쇄합니다. 인쇄 창에서 PDF로 저장할 수도 있어요.</p>${inkBtn('student','학생용 문제 인쇄','swap')}${inkBtn('teacher','교사용 해설 인쇄 · 정답 포함','swap')}`)
  if(action==='share'||action==='three-share'){
    const idx=keepIndex(b),items=challengeItems(b)
    const trio=action==='three-share'?selectedTrio.map(id=>items.findIndex(x=>x.id===id)):[]
    const exercise=practice&&!editing&&!trio.length
    const fold=exercise&&app.querySelector('.appeal')
    const link=exercise?'?practice='+(fold?'fold-person':'trio-written'):trio.length?'?three='+trio.join(','):idx<0?'':'?keep='+idx
    const intro=fold?'연습 모드 · 직함이 달라도 같은 사람으로 보세요. '+fold.dataset.prompt:
      exercise?'연습 모드 · 이름은 적힌 대로 세세요. 두 장에 함께 실릴 이름을 찾아보세요.':
      trio.length?trio.map(k=>printedName(items[k])).join(' · ')+' 세 이름, 두 장에 실릴까?':
      idx<0?'여섯 AI의 기록에서 두 장만 남겨 보세요.':printedName(items[idx])+' 지키기 · 최대 몇 개가 남을까요?'
    const value=online?location.origin+rootPath+'/play/'+boardPath(b)+link:`마지막 두 장 · ${b.title} · ${b.week} · ${b.revision} | ${intro}`
    showPanel('같은 판에 도전하기',`<p>${safeText(intro)}</p><p>${online?'기록 선택과 정답, 작성한 근거는 공유하지 않습니다.':'오프라인판입니다. 이 HTML 파일과 아래 도전 문구를 함께 전달하세요.'}</p><textarea readonly aria-label="공유 내용">${safeText(value)}</textarea>${inkBtn('copy','복사','primary')}`)
  }
}
document.addEventListener('click',async e=>{
  const button=e.target.closest('button[data-act]')
  if(!button||button.disabled)return
  const a=button.dataset.act==='three-keep'?'challenge':button.dataset.act,b=BOARDS[boardIndex]
  if(a==='issue')return finishIssue(b)
  if(a==='copy'){
    const area=pop.querySelector('textarea')
    area.select()
    try{await navigator.clipboard.writeText(area.value);button.textContent='복사했습니다'}catch{button.textContent='선택한 내용을 직접 복사하세요'}
    return
  }
  if(a==='tutorial'||a.startsWith('tutor-'))return tutorialAction(a,b)
  const guess=pop.querySelector('#prediction')?.value??''
  if(pop.open)pop.close()
  if(a==='close')return practice&&editing?enterPractice(true):undefined
  if(a==='newsroom')return newsroom()
  if(a==='compose')return composeIssue(b)
  if(a.startsWith('edition-'))return openIssue(Number(a.slice(8)))
  if(a.startsWith('pitch-')){
    const i=Number(a.slice(6))
    if(startBoard(i,true,'',[],true)){
      app.querySelector('.sheet:enabled').focus({preventScroll:true})
      showDesk()
    }
    return
  }
  if(a==='losses'){
    const {missing,sources}=explain(b,remaining(gameState))
    const names=new Map(challengeItems(b).map(x=>[x.id,x]))
    return showPanel('지금까지 빠진 이름 '+missing.length+'개',`<p>빠진 이름 옆에 원래 실렸던 원고를 표시했어요. 닫고 ‘취소’를 누르면 마지막 원고가 돌아와요.</p>
      ${missing.map(id=>`<div class="entry-source">${archiveLink(b,names.get(id))}<strong>${sources[id].join(' · ')}</strong></div>`).join('')}
      ${dataReference(b)}`)
  }
  if(a==='rules')return menu('help',b)
  if(a==='home'){
    if(!canLeave())return
    startBoard(boardIndex,!!protectedId||/[?&](?:three|practice)=/.test(activeUrl))
    app.querySelector('[data-act="skip-quiz"]')?.focus({preventScroll:true})
    return
  }
  if(a==='practice'||a==='retry-practice')return enterPractice(a==='retry-practice')
  if(a.startsWith('fold-')){
    const exercise=button.closest('.appeal'), page=button.closest('.copyline')
    const message=exercise.querySelector('.feedback')
    if(!page.classList.contains('leaf')){
      const missing=page.querySelector('b').textContent
      message.textContent=`${a.slice(5)}를 빼면 빠지는 이름은 ‘${missing}’입니다. 다른 한 장을 빼 보세요.`
      return
    }
    message.textContent=''
    exercise.classList.add('tried')
    app.querySelector('[data-act="skip-quiz"]').focus({preventScroll:true})
    app.querySelector('.handoff').scrollIntoView({block:'nearest'})
    return
  }
  if(a==='clues'||a==='practice-hint'){
    hint=!hint
    return draw(a,hint?'힌트를 열었습니다.':'힌트를 감췄습니다.')
  }
  if(a==='choose-0'||a==='choose-1'){
    const tied=app.querySelector('#tie-names')?.checked
    const first=openingTrio(b,spotlight(b)?.id), second=flipTrio(b,first)
    selectedTrio=a==='choose-0'?first:second
    const other=selectedTrio===first?second:first
    editing=true
    draw()
    if(tied)return showDouble(b)
    const right=trios(b,new Map(),selectedTrio).pairs.length>0
    return revealThree(b,right?'맞혔어요! 두 장이면 돼요':'세 장이 필요해요',other,true)
  }
  if(a==='edit-now'||a==='skip-quiz'){
    if(practice)selectedTrio=[]
    practice=hint=false
    editing=true
    draw()
    app.querySelector('.sheet:not(:disabled)')?.focus({preventScroll:true})
    return showDesk()
  }
  if(a==='double-answer')return showDouble(b)
  if(a==='back-proof')return revealThree(b,'두 표기를 따로 세면')
  if(a==='three-flip'){
    const next=flipTrio(b,selectedTrio)
    if(!next)return
    const previous=selectedTrio
    selectedTrio=next
    draw()
    return revealThree(b,'한 이름만 바꾼 결과',previous)
  }
  if(a==='three-yes'||a==='three-no'){
    const focus=spotlight(b)?.id
    const proof=trios(b,new Map(),selectedTrio.length?selectedTrio:openingTrio(b,focus)??[],focus)
    selectedTrio=proof.ids
    editing=true
    draw()
    const correct=(a==='three-yes')===(proof.pairs.length>0)
    return revealThree(b,(correct?'맞혔어요! ':'다시 보세요. ')+(proof.pairs.length?'두 장이면 돼요':'세 장이 필요해요'))
  }
  if(a==='pick'){
    const items=challengeItems(b)
    return showPanel('누구를 꼭 남길까요?',`<p>하나를 고른 뒤, 그 이름을 지키면 몇 개를 놓칠지 예상해 보세요. 새 도전을 시작하면 원고는 처음부터 다시 고릅니다.</p>
      <div class="ledger">${items.map((v,k)=>inkBtn('promise-'+boardIndex+'-'+k,safeText(printedName(v)))).join('')}</div>`)
  }
  if(a==='challenge'||a.startsWith('promise-')){
    const i=a==='challenge'?(gameState.sealed?chapter(BOARDS,boardIndex).next:boardIndex):Number(a.split('-')[1])
    if(i<0)return menu('library',b)
    const target=BOARDS[i],items=challengeItems(target)
    const id=a==='challenge'?spotlight(target).id:null
    const x=a==='challenge'?items.find(item=>item.id===id):items[Number(a.split('-')[2])]
    const one=singlePage(target,x.id)
    return showPanel('한 사람과의 약속',`<p>${archiveLink(target)}<br>GenRank.com · ${target.week} 측정</p>
    ${i===boardIndex&&selectedTrio.length===3?`<p class="keep-trio">앞서 고른 세 이름도 함께 검증합니다.<br><b>${selectedTrio.map(id=>safeText(printedName(items.find(item=>item.id===id)))).join(' · ')}</b></p>`:''}
    <h3>한 장만 남긴다면?</h3>
    <div class="bars"><p>가장 많이 남긴 기록 <b>${one.best}개</b></p><i style="width:100%"></i>
    <p>${safeText(printedName(x))} 포함 시 최대 <b>${one.protectedBest}개</b></p><i style="width:${one.protectedBest/one.best*100}%"></i></div>
    <p>한 장일 때 차이는 ${one.cost}개입니다. 두 장이면 이 차이가 사라질까요?</p>
    <label>두 장일 때 차이 예상 <select id="prediction"><option value="">예상 건너뛰기</option>${Array.from({length:one.best+1},(_,n)=>`<option value="${n}">${n}개</option>`).join('')}</select></label>
    ${inkBtn('accept-'+i+'-'+items.indexOf(x),safeText(printedName(x))+' 지키러 가기 →','primary')}
    <details><summary>다른 이름과 약속하기</summary><div class="ledger">${items.map((v,k)=>inkBtn('promise-'+i+'-'+k,safeText(printedName(v)))).join('')}</div></details>`)
  }
  if(a.startsWith('accept-')){
    const [,i,n]=a.split('-')
    const trio=Number(i)===boardIndex?selectedTrio.slice():[]
    if(startBoard(Number(i),true,challengeItems(BOARDS[Number(i)])[Number(n)].id,trio))prediction=guess
    return
  }
  if(a==='balance'&&protectedId){
    const stages=balanceStages(b,remaining(gameState),protectedId)
    return showPanel('약속을 지키면?',`<p>${archiveLink(b,challengeItems(b)[keepIndex(b)])} 지키기 · ${b.week}<br>${prediction!==''?'두 장 원본 · 내 예상 '+prediction+'개 / 실제 '+(stages[1][1]-stages[1][2])+'개 차이':'약속이 없을 때와 남는 이름의 수를 비교해 보세요.'}</p>
    <div class="bars">${stages.map(([label,top,got])=>`<p>${label}　<b>${top-got}개 차이</b><br>약속을 지킬 때 / 전체 최고　<strong>${got}/${top}</strong></p><i style="width:${got/top*100}%"></i>`).join('')}</div>
    <p>${b.aliases?'표기를 합치면 세는 대상 자체가 달라집니다. 같은 인물이라고 판단할 근거는 무엇일까요?':'선택한 이름이 빠진다면 어느 기록을 다시 읽어야 할까요?'}</p>
    ${inkBtn('notes','내 근거 남기기','accent')}${inkBtn('share','친구에게 도전장 보내기','line')}`)
  }
  if(a==='compare'){
    app.querySelector('.more-swaps').open=true
    app.querySelector('.analysis .swap').focus({preventScroll:true})
    app.querySelector('.analysis .swap').scrollIntoView({block:'center'})
    return
  }
  if(a==='write'){
    const note=app.querySelector('#reason-note')
    note.focus({preventScroll:true})
    note.scrollIntoView({block:'center'})
    return
  }
  if(a==='weeks'||a==='notes'){
    const area=app.querySelector(a==='weeks'?'.weeks':'.analysis')
    if(a==='weeks')area.open=true
    else if(area.querySelector('.criteria'))area.querySelector('.criteria').open=true
    const first=area.querySelector(a==='notes'?'select':'button')||area.querySelector('#reason-note')
    first.focus({preventScroll:true})
    area.scrollIntoView({block:'start'})
    return
  }
  if(['help','library','sources','class','share','three-share'].includes(a))return menu(a,b)
  if(['student','teacher'].includes(a)){
    document.body.dataset.print=a
    window.print()
    document.body.dataset.print='student'
    return
  }
  if(a==='next'||a.startsWith('board-')||a.startsWith('prior-'))return startBoard(a==='next'?chapter(BOARDS,boardIndex).next:Number(a.slice(6)))
  const aliases=()=>grouping(b,merged).aliases
  if((a==='save-note'||a==='print-card')&&gameState.sealed){
    const note=app.querySelector('#reason-note')
    const reason=noteValue()
    if(!reason){
      note.setCustomValidity('판단한 근거를 한 줄 적어 주세요.')
      note.reportValidity()
      return
    }
    const picked=remaining(gameState), pair=comparison||picked
    const g=grouping(b,merged), t=solve(b,g.aliases), r=explain(b,pair,g.aliases)
    const items=new Map(b.pages.flatMap(p=>p.items.map(x=>[x.id,x])))
    const proof=trios(b,g.aliases,selectedTrio)
    const lines=[
      '마지막 두 장 · 탐구 기록',b.question??b.title,
      `측정 ${b.week} · ${b.method} · 판본 ${b.revision}`,
      `확정 ${picked} · 선택 ${pair}${comparison?' (교체 미리보기)':''}`,
      `표기 기준 ${g.title}`,
      ...(protectedId?['약속한 이름 '+g.labels.get(protectedId)+' · https://www.genrank.com/ko-kr/e/'+items.get(protectedId).slug,
        (prediction!==''?'내 예상 '+prediction+'개 · ':'')+'두 장 원본에서 실제 '+pledge(b,pair,protectedId).cost+'개 차이']:[]),
      `보존 ${r.kept.length}/${t.total}개 · 최적 ${t.pairs.join(', ')} ${t.best}/${t.total}개`,
      `누락 ${r.missing.map(id=>`${g.labels.get(id)} (${r.sources[id].join('·')})`).join(', ')||'없음'}`,
      ...(proof?[`세 이름 · ${proof.ids.map(id=>printedName(items.get(id))).join(' / ')}`,
        `선택한 세 이름을 ${proof.distinct}개 항목으로 계산`,
        `15쌍 중 ${proof.pairs.length}쌍 가능 · ${proof.pairs.join(' ')||'세 장 필요'} · 불가능한 조합 ${proof.blocked}/${proof.total}`]:[]),
      `나의 근거 ${reason}`,'','같은 두 장의 기준별 결과',
      ...(b.aliases?[0,1,2,3]:[0]).map(n=>{
        const option=grouping(b,n), s=solve(b,option.aliases)
        return `${option.title} · ${pair} ${s.scores[pair]}/${s.total} · 최적 ${s.pairs.join(', ')} ${s.best}/${s.total}`
      }),'','출처 GenRank.com',
      `https://www.genrank.com/ko-kr/q/${b.slug}`,
      ...b.pages.map(p=>`${p.letter} · ${p.service}`),
      ...Object.entries(b.aliases??{}).flatMap(([x,y])=>[y,x].map(id=>{
        const item=items.get(id)
        return `${printedName(item)} · https://www.genrank.com/ko-kr/e/${item.slug}`
      }))
    ]
    if(a==='print-card'){
      const card=document.createElement('pre')
      card.id='judgment'
      card.textContent=lines.join('\n')
      document.body.append(card)
      document.body.dataset.print='card'
      try{window.print()}finally{document.body.dataset.print='student';card.remove()}
      return
    }
    const url=URL.createObjectURL(new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/plain;charset=utf-8'}))
    const link=document.createElement('a')
    link.href=url
    link.download=`마지막두장-${b.week}-${pair}.txt`
    document.body.append(link)
    link.click()
    savedNote=noteKey()
    syncLeaveGuard()
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(url),10000)
    speech.textContent='탐구 기록 파일 다운로드를 요청했습니다.'
    return
  }
  if(a==='reset'&&!canLeave())return
  const before=explain(b,comparison||remaining(gameState),aliases())
  if(a==='duo')gameState={...gameState,duo:!gameState.duo}
  else if(a==='sound')soundOn=!soundOn
  else if(a.startsWith('name-')){
    const id=Object.keys(before.sources)[Number(a.slice(5))]
    highlight=highlight===id?'':id
  }else{
    highlight=''
    if(a==='merge')merged=!merged
    else if(/^group-[0-3]$/.test(a)&&gameState.sealed&&b.aliases)merged=Number(a.slice(6))
    else if(a==='original')comparison=''
    else if(a.startsWith('pair-'))comparison=a.slice(5)===remaining(gameState)?'':a.slice(5)
    else {
      gameState=step(gameState,a)
      if(a==='reset'){selectedTrio=[];editing=true;hint=practice=false;merged=false;comparison='';reasonNote=savedNote='';prediction='';syncLeaveGuard()}
    }
  }
  const pair=comparison||remaining(gameState),after=explain(b,pair,aliases())
  const names=grouping(b,merged).labels
  let target=a
  if(/^[A-F]$/.test(a))target=pair.length===2?'seal':[...pair].find(x=>x>a)||pair[0]
  if(a==='seal'){
    selectedTrio=trios(b,new Map(),selectedTrio,protectedId||spotlight(b)?.id)?.ids??[]
    const promised=aliases().get(protectedId)??protectedId
    target=after.missing.includes(promised)?'pair-'+pledge(b,pair,protectedId,aliases()).example:
      'notes'
  }
  if(a==='undo')target=pair[0]
  if(a==='reset')target='A'
  const inPairs=!!button.closest('.pairs')
  // 목록 밖에서 고른 조합의 버튼은 접힌 목록 안에만 남으므로 복귀 버튼으로 포커스를 옮긴다
  if(a.startsWith('pair-')&&!button.closest('details'))target=comparison?'original':'notes'
  const msg=/^[A-F]$/.test(a)?moveResult(b,a,pair,after):a==='undo'?'직전 선택을 취소했습니다. '+after.kept.length+'개가 남았습니다.':
    `${after.kept.length}개 보존. 빠진 이름 ${after.missing.map(x=>names.get(x)).join(', ')||'없음'}.`
  draw(target,highlight?`${names.get(highlight)} 기록 ${after.sources[highlight].join(', ')}`:msg,inPairs?'.pairs':'')
  if(a==='seal'||a==='original'||a==='merge'||(a.startsWith('pair-')&&!inPairs))document.querySelector('aside').scrollIntoView({block:'start'})
  if(a==='reset')showDesk()
  if(e.detail===0&&(/^[A-F]$/.test(a)||a==='undo')){
    document.activeElement.scrollIntoView({block:'nearest'})
  }
  chime(a==='seal')
})
let touchOrigin
app.addEventListener('touchstart',e=>{
  touchOrigin={el:e.target.closest('.sheet'),x:e.touches[0].clientX,y:e.touches[0].clientY}
},{passive:true})
app.addEventListener('touchend',e=>{
  if(touchOrigin?.el&&touchOrigin.x-e.changedTouches[0].clientX>55&&Math.abs(touchOrigin.y-e.changedTouches[0].clientY)<32){
    if(e.cancelable)e.preventDefault()
    touchOrigin.el.click()
  }
  touchOrigin=null
},{passive:false})
routeBoard()
app.inert=false
document.getElementById('loading')?.remove()

;



function careerSeason(boards){
  const api=boards.filter(b=>b.revision?.startsWith('api-'))
  const latest=currentIndices(api).map(i=>api[i]).sort((a,b)=>b.week.localeCompare(a.week))
  for(const slug of new Set(['historical-best-general',...latest.map(b=>b.slug)])){
    const weeks=latest.filter(b=>b.slug===slug).slice(0,3)
    if(weeks.length===3)return weeks.reverse()
  }
  return []
}

function pressEntries(board,pair){
  const items=board.pages.flatMap(p=>p.items)
  const keys=new Map(items.map(x=>[x.id,x.slug]))
  const names=new Map(items.map(x=>[x.slug,printedName(x)]))
  return {...explain(board,pair,keys),names}
}

function pressFacts(board){
  const {sources,names}=pressEntries(board,'')
  const choices=board.pages.map(({letter:ban})=>({
    ban,rare:[...names].filter(([slug])=>sources[slug].length===1&&sources[slug][0]===ban).map(([,name])=>name)
  }))
  return choices.sort((a,b)=>b.rare.length-a.rare.length||a.ban.localeCompare(b.ban))[0]
}

function pressLedger(board,pair,policy,previous=null,oldBoard=null,rescue='',ad=false){
  if(typeof pair!=='string'||pair.length!==2||new Set(pair).size!==2||
     ![...pair].every(l=>board.pages.some(p=>p.letter===l))||
     !['honest','bribe','type','lens'].includes(policy))return null
  pair=[...pair].sort().join('')
  const bribe=ad||policy==='bribe',lens=policy==='lens',big=policy==='type'
  if(bribe&&pair.includes(pressFacts(board).ban))return null
  const {cash:funds=60,trust:standing=50,ties:old={},missing:dropped=[]}=previous??{}
  const {kept,missing,names}=pressEntries(board,pair)
  const label=slug=>names.get(slug)
  let saved=''
  if(lens){
    // 기존 저장본의 김구① 같은 편집 부호도 해당 원본으로 복구한다.
    const legacy=rescue&&board.pages.flatMap(p=>p.items).find(x=>x.name===rescue)?.slug
    const index=rescue?missing.findIndex(s=>label(s)===rescue||s===legacy):0
    if(funds<20||!missing.length||index<0)return null
    const [slug]=missing.splice(index,1)
    kept.push(slug)
    saved=label(slug)
  }
  const echo=[]
  if(oldBoard&&oldBoard.slug===board.slug&&Date.parse(board.week)-Date.parse(oldBoard.week)===7*86400000){
    for(const [slug,name] of pressEntries(oldBoard,'').names){
      if(dropped.includes(name)&&names.has(slug))echo.push(slug)
    }
  }

  // 조회와 신뢰는 가상 판매 규칙이며 이름 자체에는 가중치를 주지 않는다.
  const coverage=kept.length/names.size
  const follow=echo.reduce((sum,s)=>sum+(kept.includes(s)?1:-2),0)
  const views=Math.round(800+2500*coverage+10*standing+(big?3000:0))
  const reception=Math.round(12*coverage)-6+follow+(policy==='bribe'?0:big?-10:lens?12:6)-(bribe?16:0)
  const trust=Math.max(0,Math.min(100,standing+reception))
  const change=trust-standing
  let delta=Math.round(views/100)-55+(bribe?45:0)-(lens?20:0)
  const perks=[]
  function adjust(label,amount){
    if(!amount)return
    delta+=amount
    perks.push(label+' '+(amount>0?'+':'')+amount+'만 원')
  }
  adjust('인쇄소 정산',5*Math.sign(old.press??0))
  if(bribe)adjust('광고주 계약',10*Math.sign(old.ads??0))
  if(lens)adjust('기자 취재 지원',5*Math.sign(old.reporter??0))
  const cash=funds+delta
  const relation=(value=0,up)=>Math.max(-3,Math.min(3,value+(up?1:-1)))
  const ties={press:relation(old.press,cash>=0),ads:relation(old.ads,bribe),reporter:relation(old.reporter,!bribe&&!big)}
  const mood=change<0?'cold':change>=8?'warm':'quiet'
  const topic=board.categoryName||'인물'
  const headline=lens?'마감 직전 되살린 이름, '+saved:
    big?(missing.length?topic+' 특집, 끝내 빠진 '+missing.length+'명은 누구?':'단 두 장에 모든 이름이!'):
    topic+' 특집, '+kept.map(label).slice(0,2).join('·')+' 등 '+kept.length+'개 이름'
  return {cash,trust,views,delta,change,reception,kept:kept.map(label),missing:missing.map(label),saved,
    echo:echo.map(label),mood,headline,pair,policy,ties,perks}
}

function careerRun(boards){
  const api=boards.filter(b=>b.revision?.startsWith('api-')&&/[가-힣]/.test(b.question))
  const history=b=>Number(b.slug==='historical-best-general')
  const newest=currentIndices(api).map(i=>api[i]).sort((a,b)=>
    b.week.localeCompare(a.week)||history(b)-history(a)||a.slug.localeCompare(b.slug))
  if(newest.length<9)return []
  const weeks=newest.slice(0,9).sort((a,b)=>a.week.localeCompare(b.week))
  return weeks.concat(weeks)
}

// 전화한 사람의 입장에서 지난 호를 말한다. 같은 선택이 이어지면 횟수를 짚는다.
function recall(who,records){
  const i=records.length,last=records.at(-1)
  const kind=last.ad?'ad':last.saved?'saved':last.policy==='type'?'type':last.met?'met':last.missing.length?'missing':'quiet'
  const streak=test=>i-1-records.findLastIndex(r=>!test(r))
  const ads=streak(r=>r.ad),loud=streak(r=>r.policy==='type'),n=last.missing.length
  return {
    writer:{ad:ads>1?'광고가 '+ads+'호째 1면을 차지했네요. ':'광고 자리를 내주느라 원고 하나를 포기했더군요. ',saved:'제'+i+'호 「'+last.saved+'」 취재, 잘 읽었어요. ',
      type:loud>1?'큰 제목만 '+loud+'호째예요. ':'그 큰 제목, 멀리서도 보이던데요. ',met:'제'+i+'호 '+last.pair+' 조합, 목표를 이뤘군요. ',missing:'지난 호 교정지에 빠진 이름 '+n+'개를 적어 뒀어요. ',quiet:'지난 호는 아쉬웠어요. '},
    reader:{ad:ads>1?'단골들이 '+ads+'호째 광고 면부터 빼고 가져가요. ':'어제는 손님들이 광고 면을 두고 가더라고요. ',saved:'「'+last.saved+'」 기사는 오려 간 손님이 있어요. ',
      type:loud>1?'제목이 '+loud+'호째 크니까 이젠 그냥들 지나가요. ':'제목 보고 다들 한 번씩은 멈췄어요. ',met:'제'+i+'호는 가판대에 오래 안 남았어요. ',missing:'지난 호에서 '+n+'명을 못 찾았다는 손님이 있었어요. ',quiet:'지난 호는 몇 부 남았어요. '},
    printer:{ad:'광고 동판까지 '+(ads>1?ads+'호째 ':'')+'거느라 밤을 새웠어요. ',saved:'「'+last.saved+'」 기사 때문에 판을 다시 짰죠. ',
      type:'큰 활자는 '+(loud>1?loud+'호 내리 써서 다 닳았어요. ':'잉크를 두 배로 먹어요. '),met:'제'+i+'호 '+last.pair+' 판, 깨끗하게 찍혔어요. ',missing:'지난 판에 못 넣은 이름이 '+n+'개였죠. ',quiet:'지난 호 종이가 조금 남았어요. '},
    ad:{ad:ads>1?'벌써 '+ads+'호째 함께하는군요. ':'지난번 광고 자리, 마음에 들었습니다. ',saved:'「'+last.saved+'」 취재에 돈깨나 쓰셨다면서요. ',
      type:loud>1?'큰 제목이 '+loud+'호째면 옆의 광고가 묻힙니다. ':'그런 큰 제목 옆이라면 광고도 잘 보이겠더군요. ',met:'지난 호 평이 좋더군요. ',missing:'지난 호는 '+n+'명이나 빠졌더군요. ',quiet:'지난 호는 조용하더군요. '}
  }[who][kind]
}

function lifeAssignment(run,records,rules=12){
  const i=records.length,board=run[i]
  if(!board)return null
  const {ban,rare}=pressFacts(board)
  const {best,total,scores}=solve(board)
  // 모든 이름을 실어야 하는 목표는 찾는 이름까지 저절로 채운다. 규칙 7부터는 두 번째로 많이 싣는 조합도 인정한다.
  const second=rules>=7&&best===total?Math.max(0,...Object.values(scores).filter(n=>n<best)):0
  const most=second||best,near=second||best-1
  const name=rare[0]??printedName(board.pages[0].items[0])
  const past=records[i-9]
  const target=past?.missing[0]??name
  const oldPair=past?.pair
  const ad='광고주 장 사장',printer='인쇄소 오 반장',writer='선배 윤서',reader='가판대 순자 씨'
  const last=records.at(-1)
  const jobs=[
    [writer,'옆자리 윤서예요. 첫 특집은 두 원고를 대조해서 사실만 간결하게 써 봐요.','스트레이트 기사 발행',r=>r.policy==='honest',0,5],
    [writer,'첫 특집 스크랩했어요. 이번엔 작은 활자도 다 읽어 볼게요.',most+'개 이상 싣기',r=>r.kept.length>=most,15,0],
    [reader,'한 학생이 이 이름을 찾으러 벌써 세 번 왔어요.',name+' 싣기',r=>r.kept.includes(name),10,0],
    [ad,'수습이 끝났으니 제안 하나 하죠. '+ban+' 원고를 빼면 광고비 '+adOffer(records,rules)+'만 원 드리죠.','자극적 제목으로 발행',r=>r.policy==='type',15,0],
    [writer,'제 첫 단독 기사예요. 이번 한 번만 원고 그대로 가요.',ban+' 원고로 스트레이트 기사',r=>r.pair.includes(ban)&&r.policy==='honest',0,7],
    [ad,'특집 광고를 더 사죠. 대신 독자가 얼마나 모이는지 봅시다.','조회 5,000회 이상',r=>r.views>=5000,20,0],
    [printer,(last?.cash<0?'밀린 대금 때문에 윤전기가 멈추기 직전이에요.':'교대할 사람이 없어요. 오늘은 인쇄비만큼은 벌어야 합니다.'),'이번 호 현금 수지 0 이상',r=>r.delta>=0,25,0],
    [reader,records[3]?.ad?'그때 광고 때문에 뺀 원고, 기억나요? 오늘은 단골들한테 맨 앞줄을 내줘요.':'첫 광고를 거절한 날, 단골이 한 명 늘었어요. 그 학생이 오늘도 와 있어요.',near+'개 이상, 광고 거절',r=>r.kept.length>=near&&!r.ad,20,0],
    [writer,records[0]?.policy==='honest'?'처음 두 원고를 대조하던 밤, 기억나요? 이번 특집도 그때처럼 써 주세요.':'첫 호에선 우리 둘 생각이 달랐죠. 오늘은 사실만 간결하게 다뤄 줄래요?','스트레이트 기사로 마감',r=>r.policy==='honest',0,8],
    [reader,past?.missing.length?'그 학생이 어른이 돼서 첫 호를 들고 왔어요. 그때 빠진 이름, 이번엔요?':'그 학생이 첫 호를 가져왔어요. 그때처럼 모두 실어 줄래요?',
      past?.missing.length?'창간호 누락 1개 이상 복원':'첫 호처럼 전부 싣기',r=>past.missing.length?r.echo.length>0:!r.missing.length,0,6],
    [writer,'자료실에서 누렇게 바랜 두 장을 찾았어요. 오늘은 다른 조합으로 읽어 봐요.',oldPair+' 외 조합, '+(best-1)+'개 이상',r=>r.pair!==oldPair&&r.kept.length>=best-1,15,0],
    [printer,'예전 납활자가 서랍에 남았더군요. 이 이름부터 다시 찍어 볼까요?',target+' 싣고 광고 거절',r=>r.kept.includes(target)&&!r.ad,0,5],
    [writer,'지우가 벌써 첫 단독을 준비하네요. 오늘은 선배가 한 수 보여 주세요.',most+'개 이상 스트레이트 기사',r=>r.kept.length>=most&&r.policy==='honest',20,0],
    [ad,'새 기자가 당차네요. 오늘은 계약 없이도 팔 수 있다던데?','광고 없이 조회 4,500회',r=>!r.ad&&r.views>=4500,15,0],
    [reader,'우리 학생 첫 원고가 왔어요. 제목만 보고 지나치는 일은 없었으면 해요.',ban+' 원고 포함, 자극적 제목 피하기',r=>r.pair.includes(ban)&&r.policy!=='type',0,6],
    [printer,'제 마지막 야근입니다. 필름 한 통에 최대한 많이 담아 봅시다.','누락 '+(total-best)+'개 이하',r=>r.missing.length<=total-best,25,0],
    [ad,records[3]?.ad?'그 첫 광고, 아직 기억하십니까? 마지막 제안입니다.':'첫 제안을 거절당한 일, 아직도 생생합니다. 이번엔 어떻습니까?',
      '광고 거절, '+name+' 싣기',r=>!r.ad&&r.kept.includes(name),0,7],
    [writer,'순자 씨도 오 반장님도 와 계세요. 마지막 특집, 그 친구와 나란히 서명해요.',
      target+' 싣고 스트레이트 기사',r=>r.kept.includes(target)&&r.policy==='honest',0,10]
  ]
  const [caller,line,goal,check,cash,trust]=jobs[i]
  const age=[24,26,28,30,32,35,37,40,43,45,48,51,53,55,57,60,63,65][i]
  const role=['수습기자','취재기자','선임기자','특별취재기자','수석기자','대기자'][Math.floor(i/3)]
  const who={[writer]:'writer',[reader]:'reader',[printer]:'printer',[ad]:'ad'}[caller]
  const memory=!last?'':last.contact==='senior'&&i===1?(last.promiseKept?'첫 약속, 지켜 줬네요. ':'약속한 원고와 다르더군요. '):recall(who,records)
  const quote=memory+line
  const prize=cash?'운영비 +'+cash+'만 원':'신뢰 최대 +'+trust
  return {brief:{age,role,caller,quote,goal,prize},check,cash,trust}
}

function lifeBrief(run,records,rules=12){
  return lifeAssignment(run,records,rules)?.brief??null
}

// 규칙 버전을 주지 않으면 지금 발행할 호의 조건을 보여 준다.
function lifeCalls(records,rules=12){
  if(records.length>=18)return []
  const ties=records.at(-1)?.ties
  const quota=records.at(-1)?.decision?3000+Math.max(0,ties.press)*300:3000
  const calls=[
    [1,'senior','선배 윤서','스트레이트',r=>r.policy==='honest','신뢰',4,3,
      ['약속한 원고만 봐 줄게요.','첫 문장부터 같이 읽죠. 사실만 단정하게 써 봐요.','오늘도 같이 봐요. 교정까지 맡을게요.']],
    [1,'press','인쇄소 오 반장','조회 '+quota.toLocaleString('ko-KR')+'회 이상',r=>r.views>=quota,'현금',7,4,
      ['지난번 정산이 걸려요. 반품은 직접 맡아요.','많이 팔릴 거면 종이는 한꺼번에 싸게 떼죠.','단골 몫은 빼뒀어요. 종잇값 더 깎아 줄게요.']],
    [4,'ads','돈줄 장 사장','광고 수락',r=>r.ad,'현금',8,5,
      ['이번엔 계약부터 확인합시다.','광고 자리를 잡아 주시면 배달비도 보태죠.','늘 고맙습니다. 배달 트럭 한 대 더 보내죠.']],
    [7,'politics','가상 정치인 한 의원','광고 없이 스트레이트·탐사',r=>!r.ad&&r.policy!=='type','신뢰',5,4,
      ['이번엔 답변을 서면으로만 드리죠.','광고와 분리된 차분한 지면이라면 공개 질의에 응하죠.','지난 보도 잘 봤습니다. 추가 질문도 받겠습니다.']],
    [10,'junior','후배 지우','탐사 기사',r=>r.policy==='lens','현금',10,3,
      ['이번엔 취재 일정이 확실한 거죠?','제가 발로 뛸게요. 취재비를 아낄 수 있어요.','선배, 동선까지 다 짜 놨어요. 오늘은 제게 맡겨요!']]
  ]
  return calls.filter(([start])=>records.length>=start-1).map(([,id,name,condition,check,unit,base,loss,lines])=>{
    const level=ties?.[id]??0
    const prior=records.findLastIndex(r=>r.contact===id)
    // 지우는 연속 동행 규칙이 따로 있다. 나머지는 최근 세 호에 부탁한 횟수만큼 보상이 준다.
    const asked=rules>=4&&id!=='junior'?records.slice(-3).filter(r=>r.contact===id).length:0
    const line=asked>1&&records[prior].promiseKept?
      ({senior:'또 저예요? 제 기사도 마감인데, 오늘은 첫 문장만 봐 줄게요.',press:'매번 깎아 드리면 저도 남는 게 없어요.',politics:'한빛일보에만 답한다는 말이 나옵니다. 오늘은 짧게 하죠.',ads:'이달 광고비는 거의 다 썼습니다. 조금만 보태죠.'})[id]:
      prior<0?lines[1+Math.sign(level)]:records[prior].promiseKept?
      ({senior:'제'+(prior+1)+'호 교정쇄를 펴 봐요. 이번에도 사실만 남깁시다.',press:'제'+(prior+1)+'호는 잘 팔렸죠. 이번엔 '+quota.toLocaleString('ko-KR')+'회는 읽혀야 합니다.',junior:'제'+(prior+1)+'호 취재 수첩, 아직 갖고 있어요. 한 번 더 나갈까요?',politics:'제'+(prior+1)+'호처럼 광고와 거리를 두면 답하겠습니다.',ads:'제'+(prior+1)+'호 때처럼 한 칸 비워 주시죠.'})[id]:
      '제'+(prior+1)+'호 약속은 어긋났죠. '+lines[0]
    const overtime=id==='junior'&&records.at(-1)?.decision&&records.slice(-2).some(r=>r.contact==='junior')
    const full=base+level,reward=overtime?Math.max(2,full-8):Math.max(1,full-4*asked)
    const suffix=unit==='현금'?'만 원':''
    const effect=(overtime?'연속 동행으로 지원금 8만 원 감소. ':asked&&reward<full?'최근 세 호에 '+asked+'번 부탁해 보상 '+(full-reward)+' 감소. ':'')+(id==='ads'?'지정 원고를 빼고 ‘광고 받기’를 눌러야 계약됩니다. ':'')+condition+' 시 '+unit+' +'+reward+suffix+', 어기면 −'+loss+suffix+' · 인맥 ±1'
    return {id,name,line,effect,condition,check,unit,reward,loss,suffix}
  })
}

function contactsFor(records){
  return lifeCalls(records).map(({id,name,line,effect,condition,unit,reward,loss})=>({id,name,line,effect,condition,unit,reward,loss}))
}

function rivalCalls(n){
  return ({
    4:['senior','ads','윤서는 첫 단독을 광고 없이 내자고 한다. 장 사장은 그 자리를 사겠다고 한다.'],
    7:['politics','ads','한 의원은 광고 없는 질의응답을, 장 사장은 전면 광고를 요구한다.'],
    10:['junior','senior','지우는 취재를 더 하자고 한다. 윤서는 사실만 간결히 쓰고 마감하자고 한다.'],
    13:['junior','ads','지우가 더 취재할 그 자리를 장 사장이 사겠다고 한다.'],
    16:['politics','ads','한 의원의 공개 답변과 장 사장의 마지막 광고가 한 칸을 두고 맞선다.'],
    18:['senior','junior','윤서는 마지막 호를 담백하게, 지우는 마지막 한 사람까지 취재하자고 한다.']
  })[n]
}

// 원고에 적힌 이름마다 원고료를 낸다. 겹친 이름에도 내므로 긴 두 장이 늘 유리하지 않다.
const FEE=2,PLATE=25
// 규칙 10부터 종잇값이 10·13·16호에 3만 원씩 오른다. 구독료가 다 찬 뒤에는 저절로 흑자가 나서 약정이 내기가 되지 않았다.
const plateCost=(i,rules=12)=>PLATE+(rules>=10?3*Math.max(0,Math.floor(i/3)-2):0)
const copyFee=(board,pair)=>FEE*board.pages.reduce((n,p)=>n+(pair.includes(p.letter)?p.items.length:0),0)

// 가판대에서 찾는 이름. 한 원고에만 있으면서 이름이 가장 많은 조합이나 가장 남는 조합이 놓치는 이름을 고른다.
function soughtName(run,records,rules=12){
  const i=records.length,board=run[i]
  if(!board)return ''
  const letters=board.pages.map(p=>p.letter)
  const pairs=letters.flatMap((a,k)=>letters.slice(k+1).map(b=>a+b)).map(pair=>{
    const {kept,names}=pressEntries(board,pair)
    return {pair,kept,most:kept.length,lean:25*kept.length/names.size-copyFee(board,pair)}
  })
  const top=key=>pairs.reduce((a,b)=>b[key]>a[key]?b:a)
  const {sources,names}=pressEntries(board,''),goal=pressFacts(board).rare[0]
  const solo=[...names.keys()].filter(slug=>sources[slug].length===1)
  const outside=pair=>solo.filter(slug=>!pair.kept.includes(slug))
  // 규칙 6부터는 목표를 이루면 저절로 실리는 이름과, 목표와 함께 실을 조합이 하나뿐이라 답이 정해지는 이름을 피한다.
  // 현금 목표는 찾는 이름을 판 돈까지 있어야 이뤄지므로 여기서는 이룬 조합이 없는 것으로 본다.
  const {check}=lifeAssignment(run,records,rules),old=records[i-9]?.missing??[]
  const met=rules<6?[]:pairs.filter(({pair})=>{
    const r=pressLedger(board,pair,'honest',records.at(-1))
    return check({...r,echo:old.filter(name=>r.kept.includes(name))})
  })
  const spare=met.length?[...names.keys()].sort((a,b)=>sources[a].length-sources[b].length):[]
  const all=[...new Set([...outside(top('most')),...outside(top('lean')),...solo,...spare])]
  const both=slug=>met.filter(x=>x.kept.includes(slug)).length
  const loose=all.filter(slug=>both(slug)<met.length),open=loose.filter(slug=>both(slug)!==1)
  const list=[...new Set([...open,...loose,...all])].map(slug=>names.get(slug))
  // 편집 목표와 같은 이름, 전에 찾던 이름은 되도록 피한다. 같은 원고를 두 번 만나도 고민이 달라진다.
  // ‘석상일’과 ‘석상일 (과학자)’처럼 주마다 다른 표기는 같은 이름으로 본다.
  const plain=name=>name.replace(/ \(.*\)$/,''),asked=records.map(r=>plain(r.sought??''))
  // 규칙 7부터는 새 이름이 모두 저절로 실릴 판이면 전에 찾던 이름이라도 고민이 남는 쪽을 다시 찾는다.
  const again=rules>=7&&loose.length&&loose.every(slug=>asked.includes(plain(names.get(slug))))
  if(again)return list[0]
  return list.find(name=>name!==goal&&!asked.includes(plain(name)))??list.find(name=>name!==goal)??list[0]??''
}

function secondLead(board,records){
  const past=records[records.length-9]
  if(!past||past.missing.length)return ''
  return pressFacts(board).rare[0]||past.kept[0]
}

function readerLetter(records){
  const last=records.at(-1)
  if(!last)return ''
  if(last.sought&&!last.found)return last.sought
  return last.displaced[0]||((records.length%3===1||records.length>=9)?last.missing[0]:'')||''
}

// 독자가 떠난 신문의 광고 자리는 값이 내려간다.
const adCut=last=>(last?.trust??50)<20?30:0

// 믿던 독자일수록 광고에 크게 실망한다. 신뢰 50을 넘는 몫의 절반을 더 잃는다.
const adHurt=last=>Math.max(0,Math.floor(((last?.trust??50)-50)/2))

// 규칙 9부터는 실망할 독자 1점마다 광고비를 1만 원 더 준다. 믿음이 클수록 비싸게 팔리고 많이 잃는다.
const adPrice=last=>45+10*Math.sign(last?.ties.ads??0)-adCut(last)+adHurt(last)

// 규칙 11부터 독자가 떠난 신문의 광고는 거듭될수록 싸진다. 신뢰가 바닥나면 잃을 것이 없어 광고만 받는 일이 되풀이됐다.
const deserted=last=>(last?.trust??50)<20
// 규칙 12부터 독자가 떠난 신문은 업계에서도 힘을 잃는다. 광고와 큰 제목만으로 영향력이 100에 붙어 멈췄다.
const slipping=last=>deserted(last)?Math.max(0,Math.ceil(((last?.influence??35)-40)/2)):0
const adWorn=records=>deserted(records.at(-1))?8*records.slice(-3).filter(r=>r.ad).length:0
const adOffer=(records,rules=12)=>rules<9?45:rules<11?adPrice(records.at(-1)):Math.max(2,adPrice(records.at(-1))-adWorn(records))

// 신뢰 80 이상에 광고와 큰 제목 없이 낸 호가 이어질수록 다음 호 구독료가 오른다.
const loyal=r=>r.trust>=80&&!r.ad&&r.policy!=='type'
const subscription=(records,rules=12)=>(rules>=8?3:2)*Math.min(5,records.length-1-records.findLastIndex(r=>!loyal(r)))

// 규칙 8부터 60을 넘는 신뢰는 매 호 절반이 식는다. 쌓아 두기만 하면 신뢰 보상이 모두 의미를 잃는다.
const fading=last=>Math.max(0,Math.ceil(((last?.trust??50)-60)/2))

// 같은 큰 제목이 반복되면 조회가 줄어, 신뢰가 바닥난 뒤에도 대가가 남는다.
function wearOut(issue,records,ad,rules){
  const repeats=issue.policy==='type'?records.slice(-3).filter(r=>r.policy==='type').length:0
  // 규칙 12부터 독자가 떠난 신문의 큰 제목은 더 빨리 싫증 난다. 잃을 신뢰가 없어 늘 큰 제목이 답이었다.
  const tired=rules>=12&&deserted(records.at(-1))?1500:900
  const views=Math.max(300,issue.views-tired*repeats),cut=ad?adCut(records.at(-1)):0
  const loss=Math.round(issue.views/100)-Math.round(views/100)+cut
  issue.lostViews=issue.views-views
  issue.views=views;issue.delta-=loss;issue.cash-=loss
  if(repeats)issue.perks.push('반복된 큰 제목 조회 −'+(issue.lostViews).toLocaleString('ko-KR')+'회')
  if(cut)issue.perks.push('떠난 독자만큼 광고비 −'+cut+'만 원')
}

function lifeIssue(run,records,pair,policy,rescue='',ad=false,contact='',decision=null){
  const i=records.length,board=run[i]
  if(!board||policy==='bribe'||typeof ad!=='boolean'||(ad&&i<3))return null
  const last=records.at(-1),rules=decision?.rules??1
  const call=contact&&lifeCalls(records,rules).find(x=>x.id===contact)
  if(contact!==''&&!call)return null
  const j=i<9?run.slice(0,i).findLastIndex(b=>b.slug===board.slug):-1
  // 먼저 식히고 이번 호 신뢰를 쌓는다. 나중에 식히면 100에서 넘친 약속과 편지가 버려진다.
  const faded=rules>=8?fading(last):0
  const previous=last&&{...last,trust:last.trust-faded,...(j>=0&&{missing:records[j].missing})}
  const issue=pressLedger(board,pair,policy,previous,run[j],rescue,ad)
  if(!issue||![1,2,3,4,5,6,7,8,9,10,11,12].includes(rules))return null
  issue.faded=faded
  if(faded)issue.perks.push('지난 신뢰가 식음 −'+faded)
  if(rules>=2)wearOut(issue,records,ad,rules)
  if(rules>=5){
    issue.fee=copyFee(board,issue.pair);issue.sought=soughtName(run,records,rules);issue.found=issue.kept.includes(issue.sought)
    issue.plate=plateCost(i,rules)
    const saving=55-issue.plate-issue.fee+(issue.found?6:0)
    issue.delta+=saving;issue.cash+=saving
    issue.perks.push('원고료 −'+issue.fee+'만 원')
    if(issue.found)issue.perks.push('찾던 이름을 실어 +6만 원')
  }
  const dues=rules>=3?subscription(records,rules):0
  if(dues){issue.delta+=dues;issue.cash+=dues;issue.perks.push('정기구독료 +'+dues+'만 원')}
  const premium=ad&&rules>=9?adHurt(last):0
  if(premium){issue.delta+=premium;issue.cash+=premium;issue.perks.push('믿는 독자 몫 광고비 +'+premium+'만 원')}
  const worn=ad&&rules>=11?adPrice(last)-adOffer(records,rules):0
  if(worn){issue.delta-=worn;issue.cash-=worn;issue.perks.push('거듭된 광고 값 '+(worn>0?'−'+worn:'+'+-worn)+'만 원')}
  issue.ad=ad
  issue.contact=contact
  const opposedAd=decision&&rivalCalls(i+1)?.[1]==='ads'&&contact===rivalCalls(i+1)[0]
  issue.promiseKept=call?call.check(issue)&&!(opposedAd&&ad):null
  issue.reference=i>=9?i-9:j>=0&&Date.parse(board.week)-Date.parse(run[j].week)===604800000?j:-1
  issue.displaced=i>=9?records[i-9].kept.filter(name=>issue.missing.includes(name)):[]
  for(const id of ['senior','politics','junior'])issue.ties[id]=last?.ties[id]??0
  if(i<3)issue.ties.ads=0
  let overflow=0
  if(call){
    const kept=issue.promiseKept
    const before=last?.ties[contact]??0
    issue.ties[contact]=Math.max(-3,Math.min(3,before+(kept?1:-1)))
    let amount=kept?call.reward:-call.loss
    if(call.unit==='현금'){
      issue.cash+=amount
      issue.delta+=amount
    }else{
      if(decision&&amount>0)overflow=Math.max(0,amount+issue.trust-100)
      // 신뢰가 가득 차면 윤서와 한 의원의 보상이 사라지므로 넘친 만큼 신문이 더 팔린다.
      if(rules>=4){issue.cash+=overflow;issue.delta+=overflow}
      amount=Math.min(100-issue.trust,Math.max(-issue.trust,amount))
      issue.trust+=amount
    }
    issue.perks.push(call.name+(kept?' 약속 이행 ':' 약속 불이행 ')+(overflow&&!amount?'신뢰 상한':call.unit+' '+(amount>0?'+':'')+amount+call.suffix))
  }
  if(i>=9){
    issue.echo=records[i-9].missing.filter(name=>issue.kept.includes(name))
    const bonus=Math.min(100-issue.trust,2*issue.echo.length)
    if(bonus)issue.perks.push('누락 복원 신뢰 +'+bonus)
    issue.trust+=bonus
  }
  const prior=last?.influence??35
  const backed=decision&&prior>=60&&policy==='lens'
  if(backed){
    issue.delta+=12;issue.cash+=12
    issue.perks.push('업계 취재 지원 +12만 원'+(rules>=8?' · 영향력 −10':''))
  }
  if(decision?.follow){issue.delta-=12;issue.cash-=12}
  const {check,cash,trust}=lifeAssignment(run,records,rules)
  issue.met=check(issue)
  if(issue.met){
    issue.cash+=cash
    issue.delta+=cash
    const gain=Math.min(100-issue.trust,trust)
    issue.trust+=gain
    issue.perks.push('목표 달성 '+(cash?'운영비 +'+cash+'만 원':gain?'신뢰 +'+gain:'신뢰 최고치 유지'))
  }
  // 구버전 발행 기록은 당시 계약과 잔액이 바뀌지 않게 기존 방식으로 재생한다.
  if(decision!==null){
    const {follow=false,evening=''}=decision
    const letter=readerLetter(records)
    if(typeof follow!=='boolean'||(follow&&!letter)||!['','home','work'].includes(evening)||(evening&&(!i||i%3)))return null
    issue.decision={follow,evening,...(rules>1&&{rules})}
    issue.letter=letter
    const clashing=rivalCalls(i+1)
    let reach=policy==='type'?8:policy==='lens'?4:0
    if(overflow){reach+=overflow;issue.perks.push('약속의 초과 신뢰 → '+(rules>=4?'판매 +'+overflow+'만 원 · ':'')+'영향력 +'+overflow)}
    if(ad)reach+=7
    if(backed&&rules>=8)reach-=10
    const slip=rules>=12?slipping(last):0
    if(slip){reach-=slip;issue.perks.push('독자 없는 신문의 영향력 −'+slip)}
    if(call)reach+=issue.promiseKept?4:-6
    if(clashing&&clashing.slice(0,2).includes(contact)){
      const other=contact===clashing[0]?clashing[1]:clashing[0]
      issue.rival=other
      const name=lifeCalls(records).find(c=>c.id===other).name
      const before=issue.ties[other]
      issue.ties[other]=Math.max(-3,before-1)
      issue.perks.push(name+'의 제안 거절 · 인맥 '+(before===-3?'최저':'−1'))
    }
    const trustShift=(label,value)=>{
      const before=issue.trust
      issue.trust=Math.max(0,Math.min(100,before+value))
      const diff=issue.trust-before
      issue.perks.push(label+' 신뢰 '+(diff>0?'+':'')+diff)
    }
    const lead=secondLead(board,records)
    if(lead){
      const old=records[i-9]
      issue.rewrite=issue.pair!==old.pair&&issue.kept.includes(lead)
      issue.headline=issue.rewrite?'새 원고로 다시 만난 「'+lead+'」':issue.pair===old.pair?'제'+(i-8)+'호와 같은 두 장, 이번에도 '+issue.kept.length+'명':'새 지면에서 사라진 「'+lead+'」'
      reach+=issue.rewrite?6:-4
      issue.perks.push(issue.rewrite?'새 조합으로 이름 지킴 · 영향력 +6':'재편집 과제 미달 · 영향력 −4')
    }
    if(policy==='type'){
      const recent=records.slice(-3).filter(r=>r.policy==='type').length
      trustShift('큰 제목 피로',-4-5*recent)
    }
    if(issue.displaced.length)trustShift('옛 지면에서 '+issue.displaced.length+'명 빠짐',-Math.min(18,6*issue.displaced.length))
    if(rules>=5&&!issue.found)trustShift('찾던 이름 「'+issue.sought+'」 빠짐',-6)
    // 규칙 11부터 떠난 독자는 정직한 지면에서 찾던 이름을 다시 보면 돌아온다.
    issue.regained=rules>=11&&deserted(last)&&!ad&&policy!=='type'&&issue.found
    if(issue.regained)trustShift('돌아온 단골',10)
    if(letter){
      if(follow){
        reach-=3
        trustShift('후속란 −12만 원',6)
      }else{
        reach+=2
        trustShift('독자 편지 보류',-6)
      }
    }
    if(evening==='home')trustShift('저녁에 읽은 독자 편지',5)
    if(evening==='work')reach+=8
    issue.influence=Math.max(0,Math.min(100,prior+reach-(i>=9?6:0)))
    issue.influenceChange=issue.influence-prior
  }
  if(rules>=3){
    const hurt=ad?Math.min(issue.trust,adHurt(last)):0
    if(hurt){issue.trust-=hurt;issue.perks.push('믿던 독자의 실망 신뢰 −'+hurt)}
    // 80을 넘는 신뢰는 절반만 쌓인다. 한 호 만에 되찾으면 잃어도 대가가 없다.
    const base=Math.max(80,last?.trust??50),extra=rules>=8?0:Math.floor((issue.trust-base)/2)
    if(extra>0){issue.trust-=extra;issue.perks.push('80 넘는 신뢰는 절반만 · −'+extra)}
    if(dues&&!loyal(issue))issue.perks.push('정기구독 끊김 · 다음 호부터 구독료 없음')
  }
  if(contact!=='press')issue.ties.press=Math.max(-3,Math.min(3,(last?.ties.press??0)+(issue.cash>=0?1:-1)))
  issue.change=issue.trust-(last?.trust??50)
  // 손님 반응은 저절로 식은 몫을 빼고 이번 지면만 본다.
  const earned=issue.change+faded
  const response=earned===0&&(issue.trust===0||issue.trust===100)?issue.reception:earned
  issue.mood=response<0?'cold':response>=8&&issue.kept.length>issue.missing.length?'warm':'quiet'
  if(i>=9&&issue.echo.length){
    const names=issue.echo.slice(0,2).join('·')
    issue.headline=policy==='type'?'그때는 왜 빠졌나? '+names:'다시 쓴 제'+(i-8)+'호, '+names+' 복원'
  }
  return issue
}

;
const ranks=['기자','취재기자','선임기자','특별취재기자','수석기자','대기자','편집국장']
const restored=r=>r.echo.find(name=>r.kept.includes(name))
const reporting=r=>r.saved||restored(r)
const profitable=r=>r.delta>0
function contractRule(key,record){
  if(key==='sales'&&record.decision)return {goal:'탐사 또는 누락 복원',need:2,check:reporting}
  return conditions[key]
}
const conditions={
  story:{goal:'흑자',need:2,check:profitable},
  sales:{goal:'탐사 또는 누락 복원',need:1,check:reporting}
}

function payReview(records,choices=[]){
  const state={salary:3200,bonus:0,role:'수습기자',pledge:'',review:null,last:''}
  let rank=0,pending=null
  for(let start=0;start<=records.length;start+=3){
    const group=records.slice(start,start+3)
    let settled=''
    if(pending){
      const {goal,need,check}=contractRule(pending.key,records[start-1])
      const count=group.filter(check).length
      const progress=goal+' '+count+'/'+need+'회'
      if(group.length<3){
        state.pledge=progress+' · '+(start+3)+'호 심사 때 달성 시 연봉 +'+pending.amount+'만 원'
        break
      }
      if(count>=need)state.salary+=pending.amount
      settled=goal+' '+count+'회 (목표 '+need+'회)'+(count>=need?' 달성 · 연봉 +'+pending.amount+'만 원':' 미달 · 연봉 동결')
    }
    if(group.length<3)break
    const end=start+3,final=end===18
    const goals=group.filter(r=>r.met).length,calls=group.filter(r=>r.promiseKept).length
    const reports=group.filter(reporting).length,profits=group.filter(profitable).length
    const trust=group[2].trust,threshold=60+rank*5
    const promoted=trust>=threshold&&goals>=2&&(calls+reports>0||goals===3)
    if(promoted)rank++
    state.role=ranks[rank]
    const reason=(start+1)+'~'+end+'호 신뢰 '+trust+'점 · 목표 '+goals+'회 · 약속 이행 '+calls+'회 · 탐사·복원 '+reports+'회. 승진하려면 신뢰 '+threshold+'점 이상에 목표 2회와 약속 이행 또는 탐사·복원 1회가 필요합니다. 목표 3회면 추가 조건은 면제됩니다.'
    const best=group.reduce((a,b)=>a.views>=b.views?a:b)
    const lead=group.find(reporting)??group.find(r=>r.met)??group[0]
    const issue=r=>(start+group.indexOf(r)+1)+'호 '
    const story=issue(lead)+(lead.saved?'탐사로 살린 ':restored(lead)?'다시 실은 ':'게재 ')+(reporting(lead)||lead.kept[0])
    const sales=issue(best)+'조회 '+best.views.toLocaleString('ko-KR')+'회 · 흑자 '+profits+'회'
    const bonus=10*goals+5*calls+10*reports+5*profits+Math.floor(best.views/1000)*5
    state.bonus+=bonus
    const base=promoted?120:60
    function offer(key,title,evidence,amount,available=true){
      const rule=contractRule(key,group[2])
      const terms=final?'은퇴 성과급 +'+amount+'만 원':!rule?'연봉 +'+amount+'만 원 즉시 확정':
        '다음 세 호에서 '+rule.goal+' '+rule.need+'회 이상이면 연봉 +'+amount+'만 원, 미달 시 동결'
      const commitment=final?{base:'기본 성과급',story:'취재 공로',sales:'판매 공로'}[key]:!rule?title:rule.goal+' '+rule.need+'회 약정'
      return {key,title,evidence,amount,available,terms,commitment}
    }
    const offers=[
      offer('base','회사 기본안',issue(group[2])+group[2].kept[0]+' 게재 · 신뢰 '+trust+'점 · 목표 '+goals+'회',base),
      offer('story','취재 역제안',story+' · 신뢰 50점 이상에 목표 2회 또는 탐사·복원 1회 필요',base+70+20*reports+10*calls,trust>=50&&(goals>=2||reports>0)),
      offer('sales','수익 역제안',sales+' · 조회 4천 회 또는 흑자 1회 필요',base+50+20*profits+10*Math.floor(best.views/1000),best.views>=4000||profits>0)
    ]
    const deal=offers.find(o=>o.available&&Array.isArray(choices)&&o.key===choices[start/3])
    if(!deal){
      state.review={promoted,role:state.role,reason,facts:{trust,threshold,goals,extra:calls+reports},settled,bonus,offers}
      break
    }
    pending=null
    if(final)state.bonus+=deal.amount
    else if(deal.key==='base')state.salary+=deal.amount
    else pending=deal
    state.last=end+'호 '+deal.commitment+' · '+(pending?'조건부 계약 체결':deal.terms)
  }
  return state
}

;
function deskArt(kind){
  const ink='#192a2a', teal='#39726b', mint='#759e8d', gold='#eacb91', brass='#b68045', paper='#fff0bc', red='#c66239'
  const row=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
  const svg=(size,body)=>`<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="100%" height="100%" viewBox="0 0 ${size}" fill="${ink}" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
  if(kind==='phone')return svg('360 240',`
    <ellipse cx="190" cy="207" rx="156" ry="19" opacity=".23" stroke="none"/>
    <path fill="none" stroke-width="7" d="M141 193C39 253 4 176 41 178S25 223 24 172C24 140 35 115 30 87Q27 68 60 68"/>
    <g fill="none">${row(13,i=>`<ellipse cx="${27+Math.sin(i*.44)*3}" cy="${87+i*7}" rx="12" ry="6" transform="rotate(13 26 ${87+i*7})"/>`)}</g>
    <g transform="rotate(4 183 124)">
      <path stroke-width="5" d="M62 179Q46 216 79 216H284Q303 216 315 193L324 169Z"/>
      <path fill="${teal}" stroke-width="5" d="M61 178L96 82Q99 55 122 55H270Q291 55 294 84L323 162Q327 178 295 202Q287 208 273 208H78Q48 208 61 178Z"/>
      <path fill="${mint}" d="M63 174L104 77Q108 70 121 70H254Q268 70 271 86L290 173Q293 190 273 190H81Q59 190 63 174Z"/>
      <path stroke="none" d="M90 111L106 76H265L276 112L265 104Q219 96 200 87L205 83H156L117 93Z"/>
      <path fill="none" stroke="${gold}" stroke-width="4" d="M71 173L94 119M78 183H112M121 183H132"/>
      <path fill="none" d="M61 191Q64 198 82 198H269Q291 198 303 184L322 165"/>
      ${row(9,i=>`<path stroke-width="2" d="M${280+i*3} ${127+i*6}l13 -13"/>`)}
      <g transform="translate(183 134) skewX(-6) scale(1 .82)">
        <ellipse cx="1" cy="5" rx="82" ry="63" fill="${teal}"/>
        <ellipse rx="79" ry="62" fill="${gold}" stroke-width="4"/>
        <ellipse rx="74" ry="57" stroke-width="1.5" fill="none"/>
        <g transform="scale(1 .8)">
        ${row(10,i=>`<g transform="rotate(${-45-29*i}) translate(54 0) rotate(${45+29*i})"><circle r="11.5" fill="${brass}" stroke-width="1.5"/><circle r="9.5" cy="1.5"/><text stroke="none" text-anchor="middle" y="7" font-family="Georgia,serif" font-weight="bold" font-size="17" fill="${paper}">${(i+1)%10}</text></g>`)}
        <circle r="37" fill="${teal}"/><circle r="30" fill="${paper}"/><circle r="25" stroke-width="1" fill="${gold}"/>
        <path d="M-22 -8H22M-22 9H22" stroke-width="1.5"/>
        <path fill="none" d="M-13 -4v8m8 -8v8m7 -8v8m6 -8h6L9 4"/>
        </g>
        <path fill="${brass}" d="M78 15L42 12Q34 17 43 22L74 27Z"/>
        <path stroke="${paper}" d="M46 16l26 3"/>
      </g>
      <path fill="${teal}" stroke-width="5" d="M43 62Q47 25 86 19Q177 2 277 15Q325 19 331 57L323 75L255 71L246 53Q180 45 131 57L116 81L52 82Z"/>
      <path fill="${mint}" stroke="none" d="M47 60Q52 29 90 21Q178 6 278 17Q317 20 326 51L307 45Q288 26 249 32Q200 25 121 38Q89 27 73 56Z"/>
      <path fill="none" stroke="${paper}" stroke-width="4" d="M61 40Q73 26 111 24M122 23Q167 16 216 18M267 21Q292 20 301 30"/>
      <path d="M120 48Q158 39 252 41L257 68L243 54Q183 48 131 58L116 78Z"/>
      ${row(2,i=>`<g transform="translate(${42+i*212} ${60-i*9}) rotate(${i?8:-5})">
        <rect width="79" height="30" rx="12" stroke-width="4"/>
        <rect y="-2" width="79" height="22" rx="8" fill="${teal}"/>
        <path stroke="${mint}" stroke-width="5" d="M6 6H48"/>
        <path stroke="${gold}" d="M10 5H24"/>
        ${row(5,j=>`<path stroke-width="2" d="M${54+j*4} 4l-5 10"/>`)}
        <path fill="${mint}" d="M5 21Q29 28 75 21" stroke-width="1"/>
      </g>`)}
      <path fill="${mint}" d="M126 72L130 48Q134 40 143 47L146 65ZM232 64L239 43Q248 38 251 48L254 69Z"/>
    </g>`)
  if(kind==='lever')return svg('120 140',`
    <ellipse cx="61" cy="125" rx="57" ry="12" stroke="none" opacity=".3"/>
    <path d="M7 102V124L99 133L114 115V95Z" fill="${teal}"/>
    <path d="M7 102L19 85L113 94L99 112Z" fill="${gold}"/>
    <path d="M99 112V133M11 108l82 8M11 118l80 7"/>
    <path d="M27 101Q34 63 57 62Q86 58 95 103L79 110Z" fill="${brass}"/>
    <path d="M26 101Q52 23 79 109Z" fill="${gold}"/>
    <path d="M53 99Q54 69 63 65L76 66L65 98"/>
    <g class="handle">
      <path fill="${brass}" d="M51 98L54 24H66L69 98Z"/>
      <path stroke="${paper}" stroke-width="4" d="M58 80L59 34"/>
      <path fill="${gold}" d="M50 29H70V40H50Z"/>
      <rect x="24" y="7" width="72" height="25" rx="10" fill="${red}" stroke-width="4"/>
      <path fill="#893b28" stroke="none" d="M27 20Q60 29 94 19Q93 30 86 30H34Q27 29 27 20Z"/>
      <path d="M34 13H63M70 13H74" stroke="${paper}" stroke-width="4"/>
      <path d="M38 9V30M82 9V30" stroke-width="2"/>
    </g>
    <circle cx="57" cy="94" r="14" fill="${brass}"/><circle cx="56" cy="93" r="9" fill="${gold}"/>
    <path d="M51 97L61 89"/>
    ${row(5,i=>`<path stroke-width="2" d="M${82+i*2} 102l3 -5"/>`)}`)
  if(kind==='press')return svg('360 240',`
    <ellipse cx="183" cy="209" rx="171" ry="19" stroke="none" opacity=".24"/>
    <path d="M17 169L46 145H346V187L315 211H17Z" fill="${teal}" stroke-width="5"/>
    <path d="M17 169H315L346 145M315 169V211M21 180H310M22 200H310"/>
    <path fill="${mint}" stroke-width="5" d="M39 160L45 60L74 34H306L325 55V155Z"/>
    <path d="M57 33L86 13H311L338 47V135L308 157L53 133Z" fill="${teal}" stroke-width="5"/>
    <path d="M57 33L86 13H311L282 33Z" fill="${mint}"/>
    <path d="M86 46H262V151H86Z"/>
    ${row(2,i=>`<g transform="translate(0 ${55+i*57})">
      <rect x="69" y="-20" width="220" height="47" rx="12" fill="${brass}" stroke-width="5"/>
      <path d="M88 -15H273V3H88Z" fill="${gold}" stroke="none"/>
      <path stroke="${paper}" stroke-width="6" d="M100 -11H181M192 -11H232"/>
      <path stroke-width="2" d="M87 9H275M89 16H273M89 21H272"/>
      ${row(13,j=>`<path stroke-width="1.6" d="M${208+j*5} 6l8 16"/>`)}
    </g>`)}
    ${row(2,i=>`<g transform="translate(${32+216*i} 0)">
      <path d="M-2 164L1 54Q2 33 23 33H42Q59 33 60 54L65 164Z" fill="${teal}" stroke-width="5"/>
      <path d="M3 159V54Q4 36 25 36L15 159Z" fill="${mint}" stroke="none"/>
      <path d="M-4 152H68V169H-4Z" fill="${brass}"/>
      <path stroke="${paper}" d="M1 156H37"/>
      ${row(2,k=>`<g transform="translate(30 ${62+k*57})"><circle r="22" fill="${brass}" stroke-width="4"/><circle r="16" fill="${gold}"/><path d="M-11 0L-6 -9H6L11 0L6 9H-6Z" fill="${teal}"/><path stroke="${gold}" d="M-4 4l8 -8"/></g>`)}
    </g>`)}
    <path d="M105 84H241C202 125 264 180 200 230H50C124 169 60 139 105 84Z" fill="${paper}" stroke-width="4"/>
    <path d="M106 86H236L227 100H97Z" stroke="none" fill="${gold}"/>
    <path d="M104 109H215M97 138H218M89 205H210" stroke-width="2"/>
    <path d="M103 117H153V129H100ZM160 117H192V129H159ZM200 117H214V129H200Z"/>
    <path d="M101 147H153Q159 168 153 189H102Q105 166 101 147Z" fill="${mint}"/>
    <path d="M105 185L120 164L134 175L141 168L152 186Z"/>
    ${row(7,i=>`<path stroke-width="2.5" d="M166 ${148+i*7}h${i===6?35:50}"/>`)}
    <path fill="${gold}" d="M90 211H222L201 230H50L70 211Z"/>
    <path d="M73 217H200M70 223H174" stroke-width="2"/>
    <path d="M324 73L341 62V90L324 100Z" fill="${red}"/>
    <path stroke="${gold}" d="M327 77l9 -7"/>
    ${row(4,i=>`<path d="M326 ${111+7*i}l9 -7"/>`)}`)
  if(kind==='bribe')return svg('120 90',`
    <g transform="rotate(-7 61 45)">
      <path d="M9 33L52 6Q59 2 65 6L110 33V78H9Z" fill="${brass}"/>
      ${row(2,i=>`<g transform="rotate(${i?8:-8} 60 38)"><rect x="21" y="14" width="80" height="39" fill="${mint}"/><path d="M26 19H96V47H26Z" stroke-width="1.5" fill="${gold}"/><circle cx="60" cy="33" r="14" fill="${teal}" stroke-width="2"/><path stroke="${paper}" stroke-width="2.5" fill="none" d="M51 28L56 39L60 29L65 39L69 28M50 33H70"/><path d="M33 26h8M81 26h8"/></g>`)}
      <path d="M9 32L60 57L110 32V78H9Z" fill="${gold}"/>
      <path d="M9 78L50 54Q60 48 69 54L110 78Z" fill="#e2ac60"/>
      <path stroke="${paper}" d="M14 38L43 52M15 72V44"/>
      <path d="M15 74H99" stroke="${brass}"/>
    </g>`)
  if(kind==='pen')return svg('120 90',`
    <path d="M11 53L25 44V33H53V44L66 53V79H11Z" fill="${teal}" stroke-width="4"/>
    <path d="M11 53H66V79H11Z"/>
    <rect x="22" y="28" width="34" height="11" rx="3" fill="${brass}"/>
    <path stroke="${paper}" d="M26 32H43M17 60V72"/>
    <path d="M24 57H47V74H24Z" fill="${gold}"/>
    <g transform="translate(51 72) rotate(42)">
      <path d="M0 8L-11 -15L-7 -28H7L11 -15Z" fill="${gold}"/>
      <path d="M0 7V-14"/><circle cy="-15" r="2"/>
      <rect x="-10" y="-83" width="20" height="58" rx="8"/>
      <path d="M-4 -74V-43" stroke="${mint}" stroke-width="4"/>
      <path d="M-11 -36H11V-25H-11Z" fill="${red}"/>
      <path d="M-7 -31H7" stroke="${gold}"/>
    </g>`)
  if(kind==='lens')return svg('120 90',`
    <g transform="rotate(-12 47 45)">
      <path d="M11 9H80V80L72 77L63 81L49 77L38 80L27 77L11 80Z" fill="${gold}"/>
      <path stroke-width="7" d="M20 21H66"/>
      ${row(6,i=>`<path stroke-width="2" d="M19 ${30+i*7}h21m7 0h22"/>`)}
    </g>
    <path d="M72 48L111 74L103 85L65 57Z" fill="${red}" stroke-width="4"/>
    <path stroke="${gold}" d="M83 60L101 72"/>
    <circle cx="57" cy="35" r="30" fill="${brass}" stroke-width="4"/>
    <circle cx="57" cy="35" r="24" fill="#b4d5bc"/>
    <path d="M42 35H69M45 44H64" stroke-width="4"/>
    <path d="M42 28Q46 19 56 19" stroke="${paper}" stroke-width="5" fill="none"/>`)
  if(kind==='type')return svg('120 90',`
    <g transform="rotate(-9 60 43)">
      <path d="M24 10H81L99 25V82H42L24 68Z" fill="${teal}" stroke-width="4"/>
      <path d="M24 68H81L99 82H42Z" fill="${mint}"/>
      <rect x="24" y="10" width="57" height="58" rx="3" stroke-width="4" fill="${brass}"/>
      <rect x="29" y="15" width="47" height="48" rx="2"/>
      <path d="M43 20H61L57 44H47Z" fill="${gold}" stroke="none"/>
      <circle cx="52" cy="54" r="6" fill="${gold}" stroke="none"/>
      ${row(6,i=>`<path stroke-width="2" d="M86 ${27+7*i}l9 8"/>`)}
      <path d="M43 73H75" stroke="${paper}"/>
    </g>`)
  return ''
}

function portraitArt(id){
  const ink='#242e2b',shade='#aa8760',paper='#f3dcae'
  const dots=Array.from({length:35},(_,i)=>`M${i%2?1:0} ${i*3}h90`).join('')
  const faces={
    senior:`
      <path d="M17 69Q9 64 14 46Q12 15 30 10Q55 -3 71 21Q76 32 74 48L79 61Q69 74 48 70Z"/>
      <path fill="${paper}" d="M31 72L36 56H57L61 73L46 90Z"/>
      <path stroke="none" fill="${shade}" d="M33 65L57 60L58 68L41 77Z"/>
      <path fill="${paper}" d="M24 35Q39 31 52 18Q57 32 66 32L63 51Q58 64 45 66Q35 65 28 55Z"/>
      <path fill="${shade}" stroke="none" d="M24 35Q37 35 52 18Q48 30 34 35L32 54L41 64L29 57ZM51 42L55 47L60 45L55 52Z"/>
      <path fill="none" d="M32 36L40 37M50 36L59 34M33 42L40 41M51 41L58 40M46 42L44 49L48 50M40 56Q47 58 53 54"/>
      <path stroke-width="2.5" d="M37 41v2M54 41v2"/>
      <path fill="none" d="M25 39L42 40Q44 49 31 47ZM49 40L65 37L60 46Q49 49 49 40ZM42 41H49"/>
      <path fill="none" stroke="${shade}" d="M20 31Q29 13 48 13M23 33Q40 24 43 19M63 19L70 30M18 49L20 59"/>
      <circle cx="25" cy="54" r="3" fill="${paper}"/>
      <path d="M0 100L6 82L30 70L47 89L61 69Q85 77 90 100Z"/>
      <path fill="${paper}" d="M24 73L32 66L47 87L33 82L30 89ZM47 87L61 65L68 73L61 88L57 82Z"/>
      <path stroke="${shade}" fill="none" d="M19 79L24 88L18 90L27 99M73 79L69 87L74 91L68 99"/>`,
    junior:`
      <path fill="${shade}" d="M1 100L7 81L31 71H59L84 82L90 100"/>
      <path fill="${paper}" d="M32 59L31 77L50 95L60 77L57 56Z"/>
      <path d="M32 61L33 71L55 80L58 61Z"/>
      <path fill="${paper}" d="M24 39Q13 34 20 49L27 52L33 61L46 68Q53 70 64 54L67 34L55 19L23 24Z"/>
      <path fill="${shade}" stroke="none" d="M23 28L57 27L38 35L32 34L35 53L45 66L29 55Z"/>
      <path d="M24 39L19 37L15 20L20 22Q19 10 41 7L36 4Q61 4 69 18L75 16L69 39L61 29L59 33L47 24Q44 31 33 34L36 26L27 36L27 47Z"/>
      <path stroke="${shade}" fill="none" d="M25 22L34 13M26 27Q43 9 56 14M57 18L64 23"/>
      <path fill="none" d="M34 38L42 36M54 36L62 37M35 43Q39 40 42 42M55 42Q58 40 61 43M49 41L52 49L49 50"/>
      <path stroke-width="3" d="M39 42v1M58 42v1"/>
      <path d="M41 54Q49 57 56 53Q53 64 41 54Z" fill="${paper}"/>
      <path fill="${paper}" d="M31 65L48 85L36 95L23 73ZM48 85L60 67L66 75L58 95Z"/>
      <path d="M43 90L48 85L54 90L52 94L55 100H44L46 94Z"/>
      <path d="M13 80L27 75L19 100H11ZM71 77L78 80L82 100H74Z"/>`,
    press:`
      <path fill="${shade}" d="M0 99L6 80L27 68H63L84 78L90 100Z"/>
      <path d="M24 66L44 87L66 66L76 80L66 83L70 88L56 100H34L17 83L24 81L14 78Z"/>
      <path fill="${paper}" d="M23 38Q12 34 17 49L22 51L24 62L35 72L53 73L67 60L69 52Q78 50 75 38L69 40V22H21Z"/>
      <path fill="${shade}" stroke="none" d="M20 29L68 31L61 37L52 36L46 49L53 49L63 42L62 54L56 55L46 68L31 61L39 71H53L66 60L69 31Z"/>
      <path d="M21 28L21 45L26 39L27 29ZM61 28L68 45L71 28ZM28 37L39 39L38 42ZM47 39L58 36L48 42Z"/>
      <path fill="none" d="M29 44H37M48 44H56M42 41L38 50L44 51M28 50L24 47M34 51L30 57M54 52L57 58M38 65H48"/>
      <path stroke-width="3" d="M33 44v1M52 44v1"/>
      <path d="M32 57Q41 49 52 56L55 60L43 57L32 60ZM37 61H49"/>
      <path d="M16 28Q15 8 43 7Q74 7 73 30L62 33L31 30Z"/>
      <path fill="${shade}" d="M16 24Q37 18 66 25L54 32L7 31Z"/>
      <path stroke="${paper}" fill="none" d="M24 18L33 12M42 11H50L51 19H42ZM15 28H39M16 88L25 99M69 96H80"/>
      <path fill="${paper}" d="M30 69L43 87L58 70L45 77Z"/>`,
    ads:`
      <path d="M1 100L7 82L30 69H58L84 80L90 100Z"/>
      <path fill="${paper}" d="M29 66L43 78L62 65L55 100H36Z"/>
      <path d="M38 81L43 78L49 82L46 88L50 100H38L41 88Z"/>
      <path fill="${paper}" d="M22 36Q20 11 43 11Q68 9 67 39Q76 32 73 47L67 52L64 63L53 72Q37 77 25 65L19 54Z"/>
      <path fill="${shade}" stroke="none" d="M48 19L62 34L58 52L50 63L28 65L41 72L53 71L66 61L67 21Z"/>
      <path d="M20 37Q11 22 27 12Q45 0 60 9Q77 14 67 44L62 43L60 29L54 20Q24 13 20 37Z"/>
      <path fill="none" stroke="${shade}" d="M24 20Q36 6 56 11M51 13Q65 14 67 25M60 22L66 31M22 81L33 98M68 80L57 99"/>
      <path fill="none" d="M24 35L34 34M43 34L55 33M24 42L32 40M43 40L51 41M36 43L31 50L39 51M30 50L26 56M46 49L52 54M34 65L43 64"/>
      <path d="M29 56Q41 56 49 52Q40 66 29 56Z" fill="${paper}"/>
      <g fill="none" stroke-width="2.7"><circle cx="28" cy="42" r="8"/><circle cx="48" cy="41" r="8"/><path d="M36 41H40M56 40L68 37"/></g>
      <path stroke="${paper}" d="M64 94L70 90L76 94Z"/>`,
    politics:`
      <path d="M22 50Q6 45 11 26Q6 16 26 11Q33 1 53 7Q67 4 71 15Q84 22 74 41L64 60Z"/>
      <path fill="${paper}" d="M30 55V72L45 88L60 71L58 55Z"/>
      <path fill="${shade}" stroke="none" d="M31 62L32 69L58 76L57 56Z"/>
      <path fill="${paper}" d="M22 41L25 29Q40 28 49 18L63 34L61 43Q72 35 67 51L60 53Q54 68 40 68Q25 66 22 41Z"/>
      <path fill="${shade}" stroke="none" d="M24 36Q40 36 48 23L54 35L54 48L45 60L38 67L52 63L60 52L62 34L49 20Z"/>
      <path fill="none" stroke="${shade}" d="M16 29Q17 17 31 16M22 26Q38 20 43 13M57 13Q72 18 70 31M57 19L66 29"/>
      <path fill="none" d="M26 37Q31 34 36 37M43 36Q50 32 55 36M27 42L35 41M44 41L52 40M38 42L35 50L40 51M33 56L47 55M36 58H43M31 51L29 56M46 49L51 54M52 43L55 44"/>
      <path stroke-width="3" d="M31 42v1M48 41v1"/>
      <circle cx="63" cy="53" r="3" fill="${paper}"/>
      <path d="M0 100L6 81L29 69L44 90L61 67L86 80L90 100Z"/>
      <path fill="${shade}" d="M30 66L44 90L59 65L69 74L47 100H40L19 74Z"/>
      <path fill="none" stroke="${paper}" stroke-width="3.5" stroke-dasharray=".1 4" d="M34 73Q43 90 56 73"/>
      <path fill="${paper}" d="M68 83L73 90L68 96L63 90Z"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="100%" height="100%" viewBox="0 0 90 100" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="${ink}">
    <path d="M0 0H90V100H0Z" fill="${paper}" stroke="none"/>
    <path d="${dots}" stroke-dasharray=".1 3" opacity=".24"/>
    ${faces[id]||''}
    <path d="${dots}" stroke-dasharray=".1 3" stroke-width="1" opacity=".22"/>
  </svg>`
}

// 글 대신 쓰는 작은 기호. 색은 글자색을 따르고, 뜻은 쓰는 쪽에서 aria-label로 붙인다.
function glyph(kind){
  const line='fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"'
  const shapes={
    coin:`<circle cx="12" cy="12" r="9.5" ${line}/><path d="M7 9l2.4 7L12 10.4 14.6 16 17 9M6 12.4h12" ${line}/>`,
    heart:'<path d="M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6.6 4.8 4.8 0 0 1 21 8.8C21 15 12 20.5 12 20.5Z"/>',
    horn:`<path d="M3 9.5v5h3.6L15 19V5L6.6 9.500Z"/><path d="M18 9q2 3 0 6M20.5 6.500q3.5 5.5 0 11" ${line}/>`,
    target:`<circle cx="12" cy="12" r="9.5" ${line}/><circle cx="12" cy="12" r="5.2" ${line}/><circle cx="12" cy="12" r="1.8"/>`,
    lens:`<circle cx="10.5" cy="10.5" r="6.5" ${line}/><path d="M15.5 15.5 21 21" ${line} stroke-width="3.4"/>`,
    mail:`<path d="M3 6h18v12.500H3Z M3 6.500l9 7 9-7" ${line}/>`,
    paper:`<path d="M4 4h13v16H6a2 2 0 0 1-2-2ZM17 8h3v10a2 2 0 0 1-2 2" ${line}/><path d="M7 8h7M7 12h7M7 16h4" ${line}/>`,
    person:'<circle cx="12" cy="7.5" r="4.2"/><path d="M4 21c0-5 3.2-8 8-8s8 3 8 8Z"/>',
    back:`<path d="M5 9h9a5 5 0 0 1 0 10H8M5 9l4-4M5 9l4 4" ${line}/>`,
    home:'<path d="M12 3 2.5 11H5v9.500h5V15h4v5.500h5V11h2.500Z"/>',
    crowd:'<circle cx="8" cy="8.5" r="3.2"/><circle cx="16.5" cy="8.5" r="3.2"/><path d="M2 19.500c0-4 2.4-6.3 6-6.300s6 2.3 6 6.300ZM15 19.500c0-2.4-.6-4.3-1.7-5.7.900-.4 2-.6 3.2-.6 3.5 0 5.5 2.3 5.5 6.300Z"/>',
    pen:`<path d="M4 20l1.2-5L16 4.200a2.3 2.3 0 0 1 3.6 3.600L9 18.800Z" ${line}/>`,
    two:`<path d="M3 5h9v13H3Z" ${line}/><path d="M12 8h9v13h-9Z" ${line}/><path d="M5.5 9h4M5.5 12h4M14.5 12h4M14.5 15h4" ${line} stroke-width="1.6"/>`,
    clock:`<circle cx="12" cy="12" r="9.5" ${line}/><path d="M12 6.5V12l4 2.5" ${line}/>`,
    overlap:`<circle cx="9" cy="12" r="6.5" ${line}/><circle cx="15" cy="12" r="6.5" ${line}/><path d="M12 6.300a6.5 6.5 0 0 1 0 11.4 6.5 6.5 0 0 1 0-11.400Z"/>`
  }
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${shapes[kind]}</svg>`
}

;
function streetScene(mood, issueNumber) {
  const warm = mood === 'warm', cold = mood === 'cold'
  const issue = Number.isInteger(issueNumber) && issueNumber>=1 && issueNumber<=18 ? issueNumber : 1
  const id = 'alley' + issue + (warm ? 'w' : cold ? 'c' : 'q')
  const ink = '#192a2a', teal = '#759e8d', red = '#c66239', gold = '#eacb91'
  const light = cold ? '#577973' : warm ? '#ffe3a0' : '#dfb677'
  const caption = warm ? '단골이 신문을 들어 반기고 환한 가판대 앞에 줄이 늘어섰다.' :
    cold ? '간판이 꺼졌다. 반품 더미를 등지고 단골이 돌아간다.' : '단골 한 명이 가판대 앞에서 신문을 읽는다.'
  const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
  const paper = `<path fill="#f9dda2" d="M0 0h49l2 57-50 2z"/>
    <path d="M5 6h39v7H5zm0 14h21v16H5zM5 40h11v13H5z" fill="#40554c" stroke="none"/>
    <path d="M5 16h39M30 21h14m-14 5h14m-14 5h14m-14 5h14M20 41h25m-25 5h25m-25 5h25" stroke-width="1.7"/>`
  const building = (x, y, rows, columns) => `<g transform="translate(${x} ${y})">
    <path fill="#304b49" d="M0 230V0h${columns*28+8}v230"/>
    <path d="M-4 4h${columns*28+16}M16 0v-18h35V0m-22-19v-18m-13 5h27" stroke-width="4"/>
    ${repeat(rows*columns, i => `<g transform="translate(${10+i%columns*28} ${13+Math.floor(i/columns)*38})">
      <path fill="${(x+i*7+issue)%11 < (warm ? 7 : cold ? 2 : 4) ? '#d6a765' : '#203637'}" d="M0 0h15v22H0z"/>
      <path d="M7 0v22M0 7h15M-3 23h22"/></g>`)}</g>`
  const era=Math.floor((issue-1)/3)
  const shop=['다방','다방','서점','서점','카페','카페'][era]
  const sky=['#203c40','#503840','#24384b','#674642','#2e4656','#3e3f57'][era]
  const weather=issue%3===0?'snow':issue%3===2?'rain':'clear'
  const readerX = cold ? 705 : warm ? 518 : 500
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 330" width="100%" style="display:block;height:auto" role="img" aria-label="제${issue}호. ${caption}" fill="${ink}" font-family="Malgun Gothic, sans-serif" font-weight="900">
    <style>
      @media (prefers-reduced-motion:no-preference) {
        @keyframes alleyDrift {to{transform:translate(-18px,36px)}}
        .alley-flurry{animation:alleyDrift 4s ease-in-out infinite alternate}
        .alley-shower{animation:alleyDrift .9s linear 3}
        @keyframes alleyLight {to{opacity:.55}}
        @keyframes alleySalute {50%{transform:rotate(9deg)}}
        @keyframes alleyLeave {from{transform:translateX(46px)}}
        .alley-light{animation:alleyLight 2s ease-in-out infinite alternate}
        .alley-salute{animation:alleySalute 1.6s ease-in-out 2;transform-origin:0 63px}
        .alley-leave{animation:alleyLeave 2s ease-out}
      }
    </style>
    <defs>
      <linearGradient id="${id}sky" x2="0" y2="1">
        <stop stop-color="${sky}"/><stop offset=".6" stop-color="${cold ? '#517775' : '#8eac91'}"/>
        <stop offset="1" stop-color="${cold ? teal : '#d39560'}"/>
      </linearGradient>
      <radialGradient id="${id}lamp"><stop stop-color="#ffda81" stop-opacity=".8"/><stop offset="1" stop-color="#ffb556" stop-opacity="0"/></radialGradient>
      <pattern id="${id}cut" width="6" height="8" patternUnits="userSpaceOnUse">
        <path d="M-1 9L6-1M5 9l3-4M-3 4l4-5" stroke="${ink}" stroke-width="1.3"/>
      </pattern>
      <pattern id="${id}grain" width="81" height="53" patternUnits="userSpaceOnUse">
        <path d="M3 8h10m-4 3h7m6 26h16m17-18h7m-18 6h4m22 19h8M53 3h2M4 45h3m10-23h4m37 11h3M71 5h4" stroke="#fff4c4" stroke-opacity=".22"/>
        <path d="M8 27h25m2-19h6m8 31h8m-55 0h8m20-19h7M68 16h13M12 50h8" stroke="#0c1218" stroke-opacity=".23"/>
      </pattern>
    </defs>
    <path fill="url(#${id}sky)" d="M0 0h920v225H0z"/>
    <path fill="${gold}" d="M629 24a23 23 0 1 0 27 31q-19 8-27-10-5-10 0-21M407 14l2 6 5 1-5 2-2 6-1-6-6-2 6-1zM526 32l1 4 4 1-4 1-1 5-2-5-4-1 4-1z"/>
    <path fill="#466762" d="M300 183l163-65 25 4 92-46 17 4 21-9 88 51 42-12 172 95v40H300z"/>
    <path fill="url(#${id}cut)" opacity=".65" d="M421 170l160-95-29 30 67-34-20 34 44-14 73 49-108 67z"/>
    <g stroke="${ink}" stroke-width="1.5">
      ${era>=2?building(504,106,4,2):''}${era>=3?building(668,45,6,2):''}${era>=4?building(390,25,7,3):''}
      ${building(-18,39,5,6)}${building(352,93,3,4)}${building(490,150,2,3)}
      ${building(596,123,3,5)}${building(737,68,4,4)}${building(841,15,6,4)}
      <path d="M0 83q125 34 196-102M0 74q106 37 211-94M369-8Q596 87 785 15L920-9M418-9q141 89 367 29l135-15M787 28q71 14 135 4" fill="none" stroke-width="2.5"/>
      <path d="M777 238l7-246h8l1 246zM754 13h63v5h-63zm10 12h43v5h-43z"/>
      <path d="M0 135l134-10 64 112H0zM795 124l125-26v141H787z"/>
      <path fill="#456661" d="M799 135l121-20v115H799zM0 146l96-10v93H0z"/>
      <path fill="url(#${id}cut)" d="M793 135l127-20v115H793zM0 146l96-10v93H0z"/>
      <path d="M824 233v-79l81-10v89z"/>
      <path fill="${light}" d="M833 163l65-9v35l-65 2z"/>
      <path stroke-width="4" d="M849 160v31m17-34v34m16-36v35m-49-14 65-7"/>
      <path fill="${red}" d="M794 71h29v78h-29z"/>
      <text x="808" y="102" font-size="19" text-anchor="middle" stroke="none" fill="${gold}">${shop[0]}<tspan x="808" dy="29">${shop[1]}</tspan></text>
      <path d="M0 228h920v102H0z" fill="#38524e"/>
      <path d="M0 242H920M0 254l920-14M632 241l288 45M133 245L0 293" stroke-width="3"/>
      <path d="M0 285l123-30h440l290 75H0zM615 257l305 49v24z"/>
      <path fill="${cold ? '#476664' : '#ad8054'}" d="M142 245l404-8 164 57-199 4 85 17-555-3 201-25-170 4z"/>
      <path fill="url(#${id}cut)" d="M0 248l226-12-43 37 211-11 185 68H0z"/>
      <path d="M138 280l348-18 150 26-377 8z"/>
    </g>
    <g stroke="${ink}" stroke-width="3" stroke-linejoin="round">
      <path fill="#476b61" d="M120 92l82-34 235 2v204l-237 12-80-25z"/>
      <path fill="url(#${id}cut)" d="M120 92l82-34v218l-82-25z"/>
      <path d="M211 95h213v104H211z" fill="${cold ? '#526762' : '#cf8e50'}"/>
      <path d="M211 96h213v21l-213 43z" fill="url(#${id}cut)"/>
      <path d="M219 112h54v85h-54zM361 112h54v85h-54z"/>
      ${repeat(4,i=>`<g transform="translate(${i%2?367:225} ${i>1?156:120}) scale(.78 .6)">${paper}</g>`)}
      <path d="M318 95v19m-14 5 8-11h12l9 11z"/>
      <circle cx="318" cy="124" r="6" fill="${light}"/>
      ${cold?'':`<circle class="alley-light" cx="318" cy="124" r="75" fill="url(#${id}lamp)" stroke="none"/>`}
      <path fill="#385752" d="M277 207q-2-43 28-43l27 2q25 1 24 41z"/>
      <path fill="${gold}" d="M301 151q0-16 19-14t15 19l4 6-5 1q-1 11-14 10l-2 10-14-14z"/>
      <path d="M303 162q-18-34 21-26l13 10-23-2-2 12-5-3z"/>
      <path d="M318 154h17m-13 0v4m4 9h5M299 168l17 22 9-13" stroke-width="2" fill="none"/>
      <path d="M201 203h230v61l-230 13z" fill="#875238"/>
      ${repeat(11,i=>`<path d="M${208+i*20} 206v${69-i}" stroke-width="2"/>`)}
      <path d="M193 194h250v14l-250 4z" fill="${gold}"/>
      <path fill="${light}" d="M232 216h162v39l-162 9z"/>
      <text x="312" y="245" text-anchor="middle" font-size="22" stroke="none" transform="rotate(-2 312 245)">오늘 제 ${issue} 호</text>
      <path d="M131 123l51 6v79l-51-13z" fill="${gold}"/>
      <path d="M138 136l36 5v21l-36-7zM138 164l36 7m-36 0 36 7m-36 0 36 7m-36 0 36 7" stroke-width="2"/>
      <path d="M100 89l89-51h240l33 41-274 4z" fill="#547b6d"/>
      <path d="M100 89l89-51h240l33 41-274 4z" fill="url(#${id}cut)"/>
      <path d="M100 89l88-6v24l-88-4z"/>
      <path d="M188 83l18-20h234l22 16v21l-274 7z" fill="${red}"/>
      ${repeat(7,i=>`<path fill="${light}" d="M${211+i*38} 63h18l${-13+i*5} 17v21l-19 .5V80z" stroke-width="1.7"/>`)}
      <path d="M187 83l275-4" fill="none"/>
      <path fill="${cold?ink:'#b75831'}" d="M202 17h230v47H202z"/>
      <path d="M207 22h220v37H207z" stroke="${light}" fill="none" stroke-width="1.6"/>
      <text x="317" y="52" fill="${light}" font-size="30" letter-spacing="8" text-anchor="middle" stroke="none">신문 가판대</text>
      <g stroke-width="5" fill="none">
        <circle cx="38" cy="254" r="32"/><circle cx="142" cy="258" r="32"/>
        <path stroke="${teal}" stroke-width="3" d="M38 254l33-44 21 50zM71 210l61 2-40 48-27-62m77 60-16-71-17 2"/>
        <path d="M52 198h26m-72 13h48m70-24h-19"/>
      </g>
      <circle cx="92" cy="260" r="8" fill="${teal}"/>
      ${cold ? repeat(3,i=>`<g transform="translate(${410+i*5} ${258-i*21})">
        <path fill="${gold}" d="M0 0l29-14h81v24L85 24H0z"/>
        <path fill="#719089" d="M85 0l25-14v24L85 24z"/>
        <path d="M0 0h85M0 6h85M0 12h85M0 18h85" stroke-width="1.5"/>
        <path d="M21 24V0l26-14M68 24V0l26-14" stroke="${red}" fill="none" stroke-width="5"/>
        </g>`)+`<g transform="translate(431 218) rotate(-6)"><path fill="${gold}" d="M0 0h58v35H0z"/><text x="29" y="25" text-anchor="middle" fill="#993721" stroke="none" font-size="21">반품</text></g>` : ''}
      ${warm ? ['#436861','#99583d','#b99967'].map((coat,i)=>`<g transform="translate(${600+i*75} ${282-i*6}) scale(${[.96,.81,.92][i]})">
        <path d="M-47 0l41-6 100 8-97 3zM-14-62L-16-9-30-3h28L3-46 11-9 7-2h24l-6-8-3-59z"/>
        <path d="M-17-136l1 13-5 7 6 1 4 9 14 3 11-24-8-14z" fill="${gold}"/>
        <path d="${i===1?'M-18-130q11-34 32-9l13 38-25 2-2-29z':'M-24-132l7-14 27 1 10 20-11 18-6-21z'}"/>
        <path d="M-12-126v4m-4 11h6" stroke-width="2.5"/>
        <path fill="${coat}" d="M-10-106q26-12 31 12l10 ${i===1?68:45}-56 0z"/>
        <path fill="url(#${id}cut)" d="M9-92l19 42-44 1z"/>
        <path d="M2-95L-6-65-26-72l-4 10 27 12 15-32" fill="${coat}"/>
        <path d="M-27-74l-10-3-4 9 11 6z" fill="${gold}"/>
        ${i===2?`<path fill="#6b4232" d="M-44-54h38v28h-38zm7 0v-7h18v7"/>`:''}
        </g>`).join('') : ''}
      <path d="M${readerX-54} 295l49-11 130 14-89 2z"/>
      <g transform="translate(${readerX} 120) scale(${cold?-1:1} 1)">
        <g class="${cold?'alley-leave':''}">
          <path d="${cold?'M-15 99l-14 63-15 8 28 3 22-50 27 43-4 10 21-7-8-14-22-57z':'M-19 101l-2 60-14 9h30l7-48 14 43-10 7h28l-7-12-4-61z'}"/>
          <path d="M-11 47l-4-6-7-1-1-9-6-1 6-10 2-14 35-1-2 25 4 19z" fill="${gold}"/>
          <path d="M-18 19v4m-5 11${warm?'q8 1 9-4':'h6'}" fill="none"/>
          <path d="M-10 10l9 14q4-9 7-2l-1 8 9 6 6-28z"/>
          <path fill="#bb663e" d="M-36 12q6-6 12-6Q-10-20 17-3l7 13z"/>
          <path fill="url(#${id}cut)" d="M-25 6Q-2-9 23 8z"/>
          <path fill="#669284" d="M-14 44q30-9 38 18l12 59-66-2 5-50z"/>
          <path fill="url(#${id}cut)" d="M19 62l16 58-59-1z"/>
          <path fill="#e2733e" d="M-18 38l30-6 8 12 29 11-7 12-29-18-34 5z"/>
          <path d="M-15 43l24-6m17 13 19 9" stroke="${gold}" stroke-width="2"/>
          ${cold?`<path d="M-4 100l10 1 2 13-9 1z" fill="${gold}"/><path d="M-3 61l-6 41 18 4 9-37" fill="#5b857a"/>`:
          `<g class="${warm?'alley-salute':''}">
            <g transform="${warm?'translate(-80 -48) rotate(-13)':'translate(-82 45) rotate(-9)'}">${paper}</g>
            <path fill="#78a693" d="${warm?'M7 54l-28-9-22-37-14 7 24 46 37 13':'M3 56l-9 25-30-4-4 16 43 8 15-33'}"/>
            <path fill="${gold}" d="${warm?'M-58 16l-5-14 16-7 5 14z':'M-37 93l-13-7 4-14 12 5z'}"/>
          </g>`}
        </g>
      </g>
    </g>
    ${weather==='snow'?`<g class="alley-flurry" fill="#fffbdf" opacity=".75">${repeat(94,i=>`<circle cx="${(i*83)%947}" cy="${(i*i*71)%397-45}" r="${1+i%3/2}"/>`)}</g>`:weather==='rain'?`<path class="alley-shower" stroke="#d9e6ca" stroke-width="1.5" opacity=".4" d="${repeat(64,i=>`M${i*89%941} ${i*i*23%373-42}l-6 12`)}"/>`:''}
    <path d="M0 0h920v330H0z" fill="url(#${id}grain)" pointer-events="none"/>
  </svg>`
}

;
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
const moodFor=page=>({negotiation:'night',night:'night',rewind:'end',end:'end'})[page]??'desk'

// 한 마디의 음표. at과 len은 박자 단위다. 편집국 선율은 여덟 마디 걸러 쉬어 오래 들어도 덜 물린다.
function musicBar(mood,n){
  const s=SCORES[mood],i=n%8,round=Math.floor(n/8),notes=[]
  s.bass[i].forEach((key,k)=>notes.push({voice:'bass',key,at:k,len:s.bass[i].length>1?.9:s.beats-.2,vol:.2}))
  if(s.roll)[0,1,2,3,2,1].forEach((c,k)=>notes.push({voice:'keys',key:s.chords[i][c],at:k*.66,len:1.6,vol:.05}))
  else s.hits.forEach((at,k)=>s.chords[i].forEach(key=>notes.push({voice:'keys',key,at,len:k?.5:1.5,vol:k?.028:.042})))
  if(s.brush)[0,1,1.67,2,3,3.67].forEach(at=>notes.push({voice:'brush',key:0,at,len:at%2===1?.3:.12,vol:at%2===1?.035:.014}))
  if(mood!=='desk'||round%2===0)s.tune[i].forEach(([at,key,len])=>notes.push({voice:'bell',key:key+(round%4===2?-12:0),at,len,vol:.07}))
  return {notes,beat:60/s.bpm,beats:s.beats}
}

let hiss
function hissFor(ctx){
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
function playBar(ctx,out,mood,n,start){
  const {notes,beat,beats}=musicBar(mood,n)
  for(const note of notes)playNote(ctx,out,note,start+note.at*beat,note.len*beat)
  return beats*beat
}

;


// 효과음도 녹음 없이 합성한다. 울림이 있는 소리는 ring, 종이와 바람은 잡음을 걸러 만든 brush다.
// 각 항목은 [시작 초, 길이, 시작 주파수, 끝 주파수, 크기, 파형 또는 'brush'].
function soundOf(kind,seconds=2){
  const clunk=at=>[[at,.09,150,52,.16,'triangle'],[at,.03,2600,1500,.05,'brush']]
  if(kind==='phone')return Array.from({length:12},(_,i)=>[Math.floor(i/6)*.42+i%6*.05,.07,i%2?1310:1040,i%2?1290:1025,.03,'sine']).concat(clunk(.8))
  if(kind==='lift')return [[0,.13,2300,5200,.06,'brush']]
  if(kind==='drop')return [[0,.08,4200,1800,.07,'brush'],[.01,.1,170,62,.15,'triangle']]
  if(kind==='rub')return [[0,.12,2300+Math.random()*900,3700,.045,'brush']]
  if(kind==='whoosh')return [[0,.55,380,2600,.12,'brush']]
  if(kind==='slam')return [[0,.34,125,36,.34,'triangle'],[0,.13,1100,420,.16,'brush'],[.09,.2,3600,1900,.03,'brush']]
  if(kind==='tick')return [[0,.03,1750,1400,.022,'sine']]
  if(kind==='hour')return [[0,.03,1900,1500,.03,'sine'],[.16,.03,1500,1200,.03,'sine'],[.62,.7,660,652,.07,'sine'],[.62,.35,1652,1640,.02,'sine']]
  if(kind==='rewind')return [[0,.5,900,3600,.05,'brush']].concat(Array.from({length:6},(_,i)=>[i*.08,.08,140+i*70,320+i*70,.06,'triangle']))
  if(kind==='print'){
    // 손잡이가 걸리고, 점점 빨라진 윤전기가 쿵, 착 소리를 번갈아 낸다.
    const notes=clunk(0).concat([[.1,seconds,190,240,.05,'brush']])
    let at=.22,gap=.24
    for(let i=0;at<seconds;i++){
      notes.push(i%2?[at,.04,3100,2100,.055,'brush']:[at,.09,98,46,.15,'triangle'])
      if(i%4===3)notes.push([at,.1,1800,4600,.03,'brush'])
      at+=gap;gap=Math.max(.095,gap*.86)
    }
    return notes
  }
  return [[0,.09,3900,2300,.05,'brush']]
}

function playSound(ctx,out,kind,seconds){
  for(const [delay,length,from,to,vol,type] of soundOf(kind,seconds)){
    const amp=ctx.createGain(),start=ctx.currentTime+delay,end=start+length
    const source=type==='brush'?ctx.createBufferSource():ctx.createOscillator()
    let pitch=source.frequency,tail=source
    if(type==='brush'){
      tail=ctx.createBiquadFilter();tail.type='bandpass';tail.Q.value=.8;pitch=tail.frequency
      source.buffer=hissFor(ctx);source.loop=true;source.connect(tail)
    }else source.type=type
    pitch.setValueAtTime(from,start);pitch.exponentialRampToValueAtTime(to,end)
    amp.gain.setValueAtTime(.0001,start)
    amp.gain.exponentialRampToValueAtTime(vol,start+Math.min(.012,length/3))
    // 긴 소리는 끝까지 버티다 사라지고, 짧은 소리는 치자마자 잦아든다.
    if(length>.4)amp.gain.setValueAtTime(vol,start+length*.7)
    amp.gain.exponentialRampToValueAtTime(.0001,end)
    tail.connect(amp).connect(out);source.start(start);source.stop(end+.02)
  }
}

;
// 화면의 움직임. 움직임 줄이기를 켠 사람에게는 모두 건너뛰고 결과만 보여 준다.
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches

function ghost(el,box){
  const copy=el.cloneNode(true)
  copy.removeAttribute('data-job');copy.setAttribute('aria-hidden','true');copy.tabIndex=-1
  copy.classList.add('flying-paper')
  Object.assign(copy.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'})
  return copy
}
// 원고를 집어 들어 빈칸에 내려놓는다. from을 주면 끌고 온 자리에서 이어진다.
function flyPaper(stage,copy,target,from='none',landed=()=>{}){
  stage.append(copy)
  const a=copy.getBoundingClientRect(),b=target.getBoundingClientRect(),base=copy.style
  const dx=b.left+b.width/2-parseFloat(base.left)-parseFloat(base.width)/2,dy=b.top+b.height/2-parseFloat(base.top)-parseFloat(base.height)/2
  const shrink=Math.min(1,b.width/a.width)*.8,lean=dx>0?5:-5
  const steps=[{transform:from,opacity:1},{transform:`translate(${dx*.45}px,${dy*.45-46}px) rotate(${lean}deg) scale(1.05)`,opacity:1,offset:.45},
    {transform:`translate(${dx}px,${dy}px) rotate(${-lean/3}deg) scale(${shrink})`,opacity:.9,offset:.9},{transform:`translate(${dx}px,${dy}px) scale(${shrink*.92})`,opacity:0}]
  copy.animate(steps,{duration:360,easing:'cubic-bezier(.3,.1,.25,1)'}).finished.catch(()=>{}).then(()=>{copy.remove();landed()})
  target.animate([{transform:'none',offset:.8},{transform:'scale(1.06,.9)',offset:.88},{transform:'none'}],{duration:480})
}

// 종이는 손끝을 조금 늦게 따라오고, 움직이는 쪽으로 기운다.
function carryPaper(stage,el,e,{lift,over,drop}){
  const box=el.getBoundingClientRect(),x0=e.clientX,y0=e.clientY
  let copy=null,x=0,y=0,tx=0,ty=0,tilt=0,frame=0
  const pose=()=>`translate(${x}px,${y}px) rotate(${tilt}deg) scale(1.04)`
  const follow=()=>{
    const vx=tx-x
    x+=vx*.32;y+=(ty-y)*.32;tilt+=(Math.max(-14,Math.min(14,vx*.22))-tilt)*.25
    copy.style.transform=pose();frame=requestAnimationFrame(follow)
  }
  const move=ev=>{
    tx=ev.clientX-x0;ty=ev.clientY-y0
    if(!copy){
      if(Math.hypot(tx,ty)<7)return
      copy=ghost(el,box);stage.append(copy);el.classList.add('lifted');lift();follow()
    }
    over(document.elementFromPoint(ev.clientX,ev.clientY))
  }
  const end=ev=>{
    removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end)
    if(!copy)return
    cancelAnimationFrame(frame);el.classList.remove('lifted');over(null)
    // 끌기가 끝난 자리의 click이 한 번 더 원고를 고르지 않게 막는다.
    const block=c=>{c.stopPropagation();c.preventDefault()}
    addEventListener('click',block,{capture:true,once:true});setTimeout(()=>removeEventListener('click',block,true),60)
    const at=pose()
    if(ev.type==='pointerup'&&drop(document.elementFromPoint(ev.clientX,ev.clientY),copy,at))return
    copy.animate([{transform:at},{transform:'none'}],{duration:260,easing:'cubic-bezier(.2,1.4,.4,1)'}).finished.catch(()=>{}).then(()=>copy.remove())
  }
  addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end)
}

// 결산 숫자를 차례로 올린다. 화면 읽기 도구는 끝난 값만 읽는다.
function countUp(root,tick){
  if(calm())return
  const list=[...root.querySelectorAll('.cash-row strong,.cash-row span>b')].filter(el=>/\d/.test(el.textContent))
  root.setAttribute('aria-live','off')
  list.forEach((el,i)=>{
    const text=el.textContent,goal=+text.match(/\d+/)[0],from=performance.now()+260+i*170
    el.style.opacity=.25
    let last=-1
    const step=now=>{
      if(!el.isConnected)return
      const t=Math.max(0,Math.min(1,(now-from)/520)),value=Math.round(goal*(1-(1-t)**3))
      if(now>=from){
        el.style.opacity=1;el.textContent=text.replace(/\d+/,value)
        if(value!==last&&Math.floor(t*6)!==Math.floor((now-16-from)/520*6))tick()
        last=value
      }
      if(t<1)requestAnimationFrame(step)
      else el.textContent=text
    }
    requestAnimationFrame(step)
  })
}

// 윤전기 장면. 캔버스에 기계와 쏟아지는 신문을 그리고, 끝에 내 1면이 돌며 날아와 꽂힌다.
function runPress(stage,{number,label=`제${number}호`,front,seconds,sound,done}){
  const box=document.createElement('div')
  box.className='printing-now';box.setAttribute('role','status')
  box.innerHTML=`<canvas aria-hidden="true"></canvas><b>${label} 인쇄 중</b><small>누르면 건너뜁니다</small><div class="front-sheet" aria-hidden="true">${front}</div>`
  stage.append(box)
  const canvas=box.querySelector('canvas'),g=canvas.getContext('2d'),sheet=box.querySelector('.front-sheet')
  const ink='#0d1b1b',teal='#39726b',mint='#759e8d',gold='#eacb91',brass='#b68045',paper='#fff0bc',red='#c66239'
  const noise=n=>{const v=Math.sin(n*127.1)*43758.5;return v-Math.floor(v)}
  let W,H,k,frame,begin=performance.now(),over=false
  const fit=()=>{const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;canvas.width=W*d;canvas.height=H*d;g.setTransform(d,0,0,d,0,0);k=Math.min(W/760,H/560)*(W<600?1.28:1)}
  fit();addEventListener('resize',fit)
  const shape=(fill,draw,width=5)=>{g.beginPath();draw();if(fill){g.fillStyle=fill;g.fill()}if(width){g.lineWidth=width;g.strokeStyle=ink;g.stroke()}}
  const wheel=(x,y,r,turn,rim,face)=>{
    g.save();g.translate(x,y)
    shape(rim,()=>g.arc(0,0,r,0,7));shape(face,()=>g.arc(0,0,r*.76,0,7),3)
    g.rotate(turn)
    for(let i=0;i<6;i++){g.rotate(Math.PI/3);shape(rim,()=>g.roundRect(-r*.07,r*.14,r*.14,r*.6,3),2.5)}
    shape(gold,()=>g.arc(0,0,r*.2,0,7),3);g.restore()
    g.beginPath();g.lineWidth=4;g.strokeStyle='#fff0bc88';g.arc(x,y,r*.88,3.6,4.7);g.stroke()
  }
  const news=(size,alpha=1)=>{
    g.globalAlpha=alpha;g.scale(size,size)
    shape(paper,()=>g.rect(-46,-60,92,120),3)
    g.fillStyle=ink;g.fillRect(-37,-51,74,7);g.fillRect(-37,-37,74,13);g.fillRect(-37,-20,52,6)
    g.fillStyle=mint;g.fillRect(-37,-7,34,28)
    g.fillStyle='#6d6248';for(let i=0;i<9;i++)g.fillRect(3,-7+i*7,i%4===3?22:34,2.4)
    for(let i=0;i<4;i++)g.fillRect(-37,28+i*7,i===3?20:34,2.4)
    g.globalAlpha=1
  }
  const draw=now=>{
    const t=(now-begin)/1000,power=Math.min(1,t/.7)**2,turn=t<.7?t**3*8:(t-.7)*16+2.7,shake=power*1.6
    g.clearRect(0,0,W,H);g.save()
    const glow=g.createRadialGradient(W/2,H*.42,10,W/2,H*.42,Math.max(W,H)*.6)
    glow.addColorStop(0,`rgba(255,213,138,${.1+.2*power})`);glow.addColorStop(1,'rgba(10,22,21,0)');g.fillStyle=glow;g.fillRect(0,0,W,H)
    g.translate(W/2+Math.sin(t*70)*shake,H*.47+Math.cos(t*83)*shake);g.scale(k,k);g.translate(-380,-250);g.lineJoin='round'
    g.fillStyle='#0004';g.beginPath();g.ellipse(380,424,370,24,0,0,7);g.fill()
    shape(teal,()=>g.roundRect(150,70,440,330,14));shape('#1f4642',()=>g.roundRect(174,96,392,280,8),4)
    shape(mint,()=>{g.moveTo(140,74);g.lineTo(178,36);g.lineTo(562,36);g.lineTo(600,74);g.closePath()})
    for(let i=0;i<9;i++)shape(gold,()=>g.arc(190+i*45,386,4,0,7),2)
    shape(power>.95&&Math.sin(t*14)>0?'#ff8a5c':red,()=>g.arc(370,22,13,Math.PI,0),4)
    // 두루마리에서 풀린 종이가 원통 사이를 지나며 활자가 찍힌다.
    const web=()=>{g.beginPath();g.moveTo(66,214);g.bezierCurveTo(150,150,210,120,262,128);g.bezierCurveTo(340,140,310,350,410,350);g.bezierCurveTo(500,350,470,160,560,190);g.lineTo(676,262)}
    g.lineCap='butt';web();g.lineWidth=40;g.strokeStyle=ink;g.stroke();web();g.lineWidth=33;g.strokeStyle=paper;g.stroke()
    web();g.lineWidth=22;g.strokeStyle='#4b4533';g.setLineDash([5,7,3,6,14,24]);g.lineDashOffset=-turn*52;g.stroke();g.setLineDash([])
    wheel(72,292,82,turn*.55,paper,'#dcc894')
    wheel(262,190,56,turn,brass,gold);wheel(262,318,50,-turn*1.1,teal,mint)
    wheel(410,286,56,-turn,brass,gold);wheel(410,160,50,turn*1.1,teal,mint);wheel(548,258,54,turn,brass,gold)
    shape(teal,()=>{g.moveTo(0,424);g.lineTo(30,396);g.lineTo(700,396);g.lineTo(730,424);g.closePath()})
    // 압력계 바늘이 속도와 함께 오른다.
    shape(paper,()=>g.arc(480,118,25,0,7),4);g.save();g.translate(480,118);g.rotate(-2.2+power*3.4+Math.sin(t*40)*.06*power);g.fillStyle=red;g.fillRect(-2,-19,4,21);g.restore()
    g.restore()
    // 갓 나온 신문이 포물선을 그리며 화면 쪽으로 날아온다.
    const ox=W/2+(676-380)*k,oy=H*.47+(262-250)*k,each=.085
    for(let i=0;i<(seconds-.5)/each;i++){
      const age=t-.55-i*each
      if(age<0||age>1.5)continue
      const a=noise(i+1),b=noise(i+50),c=noise(i+99)
      g.save();g.translate(ox+(-W*(.25+.85*a)+W*.12)*age,oy-H*(.55+.35*b)*age+H*.95*age*age)
      g.rotate((a-.5)*2+age*(4*b-2)*2.4);g.transform(1,0,Math.sin(age*7+i)*.35,.35+.65*Math.abs(Math.cos(age*5+c*3)),0,0)
      news(k*(.42+age*(.5+c*1.1)),Math.min(1,(1.5-age)*4));g.restore()
    }
    if(!over)frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
  sound('print',seconds)
  const timers=[setTimeout(()=>{
    sound('whoosh');box.classList.add('landing')
    sheet.animate([{transform:'rotate(-760deg) scale(.04)',opacity:1},{transform:'rotate(8deg) scale(1.12)',opacity:1,offset:.86},{transform:'rotate(-2deg) scale(1)',opacity:1}],{duration:620,easing:'cubic-bezier(.25,.5,.35,1)',fill:'forwards'})
  },seconds*1000),setTimeout(()=>{
    sound('slam')
    box.animate([{translate:'0 0'},{translate:'-7px 9px'},{translate:'6px -6px'},{translate:'-3px 3px'},{translate:'0 0'}],{duration:260})
  },seconds*1000+530),setTimeout(()=>close(),seconds*1000+1500)]
  function close(){
    if(over)return
    over=true;timers.forEach(clearTimeout);cancelAnimationFrame(frame);removeEventListener('resize',fit);removeEventListener('keydown',skip,true)
    box.remove();done()
  }
  function skip(e){if(['Enter',' ','Escape'].includes(e.key)&&!e.repeat){e.preventDefault();e.stopPropagation();close()}}
  // 손잡이를 놓는 순간의 입력으로 바로 닫히지 않게 조금 기다린다.
  timers.push(setTimeout(()=>{if(over)return;box.addEventListener('click',close);addEventListener('keydown',skip,true)},350))
}

// 은퇴 주마등. 평생 만든 신문이 등불 둘레를 돌고, 기억에 남은 밤마다 멈춰 앞으로 나온다.
// 기자의 그림자는 65세의 지팡이 걸음에서 24세의 달리기로 되돌아간다.
function runLantern(stage,{sheets,stops,sound,done}){
  const box=document.createElement('div'),step=360/sheets.length
  box.className='lantern'
  box.innerHTML=`<div class="lamp-glow"></div><div class="lamp-stage"><div class="lamp-ring">${sheets.map((s,i)=>`<article class="lamp-sheet ${s.kind}" style="--turn:${i*step}deg"><div>${s.front}</div></article>`).join('')}</div></div>
    <canvas aria-hidden="true"></canvas><div class="lamp-age" aria-hidden="true"></div><div class="lamp-voice" role="status"></div><button type="button" class="lamp-skip">건너뛰기</button>`
  stage.append(box)
  const ring=box.querySelector('.lamp-ring'),cards=[...box.querySelectorAll('.lamp-sheet')],age=box.querySelector('.lamp-age'),voice=box.querySelector('.lamp-voice')
  const canvas=box.querySelector('canvas'),g=canvas.getContext('2d')
  // 처음엔 두 바퀴를 빠르게 돌아 마지막 호에 선다. 그 뒤로는 기억에서 기억으로 거슬러 간다.
  const plan=[{from:stops[0]+2*sheets.length,to:stops[0],go:3200,hold:3400}].concat(stops.slice(1).map((to,k)=>({from:stops[k],to,go:Math.min(3400,1100+240*Math.abs(stops[k]-to)),hold:3400})))
  let at=900
  for(const p of plan){p.start=at;p.stop=at+p.go;p.end=p.stop+p.hold;at=p.end}
  const total=at+1500,begin=performance.now()
  let frame,over=false,passed=null,spoken=-1,stride=0,last=begin
  let W,H,radius
  const fit=()=>{const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;canvas.width=W*d;canvas.height=170*d;g.setTransform(d,0,0,d,0,0);radius=cards[0].offsetWidth/2/Math.tan(Math.PI/sheets.length)*1.12}
  fit();addEventListener('resize',fit)
  const walker=(years,pace)=>{
    // 나이가 들수록 허리가 굽고 보폭이 준다. 멈추면 신문을 들고 선다.
    const old=Math.max(0,Math.min(1,(years-24)/41)),x=W/2,floor=150,lean=.12*pace*(1-old)+old*.2,reach=(17-9*old)*pace,hip=floor-40
    const ink='#060d0d',line=(w,...pts)=>{g.beginPath();g.lineWidth=w;g.moveTo(...pts[0]);pts.slice(1).forEach(p=>g.lineTo(...p));g.stroke()}
    g.clearRect(0,0,W,170)
    // 등불 빛이 바닥과 벽에 번져 그림자가 또렷해진다.
    const warm=g.createRadialGradient(x,90,6,x,90,80);warm.addColorStop(0,'#ffcf82c0');warm.addColorStop(.5,'#c9743f55');warm.addColorStop(1,'#c9743f00')
    g.fillStyle=warm;g.fillRect(x-80,10,160,160)
    g.save();g.lineCap=g.lineJoin='round';g.strokeStyle=g.fillStyle=ink
    g.globalAlpha=.55;g.beginPath();g.ellipse(x,floor+4,46,6,0,0,7);g.fill();g.globalAlpha=1
    // 거슬러 가는 시간이라 왼쪽을 보고 걷는다.
    g.translate(x,0);g.scale(-1,1)
    const bob=Math.abs(Math.sin(stride))*4*pace*(1-old*.6)
    for(const side of [0,Math.PI]){const s=Math.sin(stride+side),lift=Math.max(0,Math.cos(stride+side))*(15-9*old)*pace
      line(9,[0,hip-bob],[s*reach*.55+4*pace,hip+20-lift*.5],[s*reach-(lift>3?6:0),floor-lift],[s*reach+8,floor-lift])}
    g.translate(0,hip-bob);g.rotate(lean)
    g.beginPath();g.moveTo(-11,8);g.lineTo(-9,-38);g.quadraticCurveTo(0,-47,10,-38);g.lineTo(13,10);g.quadraticCurveTo(0,16,-11,8);g.fill()
    const arm=Math.sin(stride+Math.PI)*.7*pace
    line(7,[1,-34],[10+arm*10,-18],[21+arm*9,-22+old*5])
    g.save();g.translate(23+arm*9,-25+old*5);g.rotate(.25);g.fillStyle='#f2c16e';g.fillRect(-3,-11,15,19);g.restore()
    g.beginPath();g.arc(4,-55,10,0,7);g.fill();g.fillRect(-9,-64,28,4);g.fillRect(-4,-73,17,10)
    if(years>=55)line(4,[12,-22],[24,30+bob])
    g.restore()
  }
  const draw=now=>{
    const t=now-begin,p=plan.findLast(x=>t>=x.start)??plan[0],k=Math.max(0,Math.min(1,(t-p.start)/p.go)),ease=k<.5?4*k**3:1-(-2*k+2)**3/2
    const place=p.from+(p.to-p.from)*ease,speed=t<p.start||k>=1?0:Math.min(1,12*Math.min(k,1-k)*.9)
    const held=k>=1?Math.min(1,(t-p.stop)/420)*Math.min(1,Math.max(0,(p.end-t)/380)):0,spin=place*step
    ring.style.transform=`translateZ(${-radius}px) rotateX(${-2-3*speed}deg) rotateY(${-spin}deg)`
    const front=((Math.round(place)%sheets.length)+sheets.length)%sheets.length
    cards.forEach((card,i)=>{
      const gap=Math.abs(((i*step-spin)%360+540)%360-180),pop=i===front?held:0
      card.style.opacity=Math.min(1,Math.max(0,(t-150-i*35)/500))*(gap>100?.16:1-gap/125)*(held&&i!==front?1-.55*held:1)
      card.style.transform=`rotateY(${i*step}deg) translateZ(${radius+70*pop}px) scale(${1+.16*pop})`
    })
    if(front!==passed){
      if(passed!==null&&t>p.start)sound('paper')
      passed=front;age.textContent=p===plan[0]&&k<.8?'':sheets[front].age+'세'
    }
    const index=plan.indexOf(p)
    if(k>=1&&spoken!==index&&t<p.end){spoken=index;sound('drop');voice.innerHTML=sheets[p.to].voice;voice.classList.add('on')}
    if(k<1||t>p.end-300)voice.classList.remove('on')
    stride+=(now-last)/1000*(5+9*speed)*(speed?1:0);last=now
    walker(sheets[front].age,speed)
    if(!over)frame=requestAnimationFrame(draw)
  }
  frame=requestAnimationFrame(draw)
  sound('rewind')
  const timers=[setTimeout(()=>{box.classList.add('dawn');sound('whoosh')},at),setTimeout(()=>close(),total)]
  function close(){
    if(over)return
    over=true;timers.forEach(clearTimeout);cancelAnimationFrame(frame);removeEventListener('resize',fit);removeEventListener('keydown',skip,true)
    box.remove();done()
  }
  function skip(e){if(e.key==='Escape'){e.preventDefault();close()}}
  addEventListener('keydown',skip,true)
  box.querySelector('.lamp-skip').addEventListener('click',e=>{e.stopPropagation();close()})
  box.querySelector('.lamp-skip').focus({preventScroll:true})
}

;


// 첫 화면의 빈자리를 연필로 문지르면 지난주 이름이 떠오른다. 앞 장에 눌려 찍힌 글자에는 심이 닿지 않아 희게 남는다.
const rubSize=13,rubCell=10,rubEnough=.52

// 연필심이 한 번 닿은 자국. 알갱이가 보이는 둥근 얼룩이다.
function leadDab(){
  const c=document.createElement('canvas'),n=c.width=c.height=rubSize*4,x=c.getContext('2d'),d=x.createImageData(n,n)
  for(let i=0;i<n*n;i++){
    const far=Math.hypot(i%n-n/2,Math.floor(i/n)-n/2)/(n/2)
    d.data.set([52,58,64,far<1&&Math.random()<.6?Math.random()*62*(1-far*far):0],i*4)
  }
  x.putImageData(d,0,0)
  return c
}

function gapOn(button,name,dab,hold){
  const canvas=button.firstElementChild,list=button.closest('ul'),font=getComputedStyle(list),ratio=Math.min(2,devicePixelRatio||1),pen=canvas.getContext('2d')
  let size=parseFloat(font.fontSize)+2
  const face=()=>`${font.fontWeight} ${size}px ${font.fontFamily}`
  pen.font=face()
  const wide=pen.measureText(name).width,room=list.clientWidth-22
  if(wide>room)size*=room/wide
  button.style.width=Math.max(64,Math.ceil(Math.min(wide,room))+22)+'px'
  const W=button.clientWidth,H=button.clientHeight
  const layer=()=>{const c=document.createElement('canvas');c.width=W*ratio;c.height=H*ratio;const x=c.getContext('2d');x.scale(ratio,ratio);return x}
  const word=color=>{const x=layer();x.font=face();x.textAlign='center';x.textBaseline='middle';x.fillStyle=color;if('letterSpacing' in x)x.letterSpacing=font.letterSpacing;x.fillText(name,W/2,H/2+1);return x.canvas}
  canvas.width=W*ratio;canvas.height=H*ratio
  const lead=layer(),letters=word('#000'),pressed=word('#7d6a45'),grain=layer(),dust=grain.createImageData(canvas.width,canvas.height)
  // 종이 결에는 심이 덜 묻는다
  for(let i=3;i<dust.data.length;i+=4)dust.data[i]=Math.random()<.36?30+Math.random()*110:0
  grain.putImageData(dust,0,0)
  const cols=Math.ceil(W/rubCell),rows=Math.ceil(H/rubCell),touched=new Set()
  let waiting=false
  const gap={button,done:false}
  const paint=()=>{
    waiting=false
    pen.globalCompositeOperation='source-over';pen.globalAlpha=1;pen.clearRect(0,0,canvas.width,canvas.height);pen.drawImage(lead.canvas,0,0)
    pen.globalCompositeOperation='destination-out';pen.drawImage(grain.canvas,0,0);pen.globalAlpha=.95;pen.drawImage(letters,0,0)
    pen.globalCompositeOperation='destination-over';pen.globalAlpha=gap.done?0:.04;pen.drawImage(pressed,ratio,ratio);pen.globalAlpha=1;pen.fillStyle='#fffdf5';pen.fillRect(0,0,canvas.width,canvas.height)
  }
  const stamp=(x,y)=>{
    lead.save();lead.translate(x,y);lead.rotate(Math.random()*6.3);lead.drawImage(dab,-rubSize,-rubSize,rubSize*2,rubSize*2);lead.restore()
    for(let c=0;c<cols;c++)for(let r=0;r<rows;r++)if(Math.hypot((c+.5)*rubCell-x,(r+.5)*rubCell-y)<rubSize)touched.add(c+r*cols)
    if(!waiting){waiting=true;requestAnimationFrame(paint)}
  }
  gap.share=()=>touched.size/(cols*rows)
  gap.line=(x0,y0,x1,y1)=>{const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/4));for(let i=1;i<=n;i++)stamp(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n)}
  // 드러난 이름은 어떻게 문질렀든 같은 짙기로 남는다
  gap.finish=()=>{gap.done=true;lead.fillStyle='rgba(44,50,56,.8)';lead.fillRect(0,0,W,H);for(let x=0;x<W;x+=7)for(let y=0;y<=H;y+=8)stamp(x+Math.random()*5,y+Math.random()*4);paint()}
  // 연필이 혼자 갈지자로 문지른다. upto가 1이면 끝까지 간다.
  gap.auto=(upto,then)=>{
    const at=t=>[W*(.04+.92*t),H*(.5+.4*Math.sin(t*Math.PI*W/17))]
    let last=at(0),reached=0
    const reach=t=>{for(;reached<t;reached+=.006){const next=at(reached);gap.line(...last,...next);last=next}}
    if(calm()){reach(upto);paint();then?.();return}
    const began=performance.now(),length=upto*W*7.5
    requestAnimationFrame(function step(now){
      const t=Math.max(0,Math.min(1,(now-began)/length))*upto
      reach(t);hold(gap,...last)
      if(t<upto)requestAnimationFrame(step);else then?.()
    })
  }
  paint()
  return gap
}

// names는 빈자리 순서대로의 이름, found는 이미 찾은 이름의 주소. 찾으면 find(이름)을 부른다. 돌려준 함수를 부르면 손짓을 그만 듣는다.
function mountRub(paper,{names,found,sound,find}){
  const stop=new AbortController(),on=(target,kind,act)=>target.addEventListener(kind,act,{signal:stop.signal}),dab=leadDab(),pencil=paper.querySelector('.rub-pencil')
  let gaps=[],stroke=null,liftedAt=-999,heardAt=0,wide=innerWidth
  // 연필심 끝을 닿은 자리에 맞춘다. 손이 문지르는 동안에는 시범을 보이던 연필이 끼어들지 않는다.
  const place=(gap,x,y)=>{const p=paper.getBoundingClientRect(),b=gap.button.getBoundingClientRect();pencil.style.opacity=1;pencil.style.transform=`translate(${b.left-p.left+x-5.5}px,${b.top-p.top+y-76.5}px)`}
  const setup=()=>{
    gaps=[...paper.querySelectorAll('.rub-gap')].map((b,i)=>gapOn(b,names[i].name,dab,(...spot)=>{if(!stroke)place(...spot)}))
    names.forEach((x,i)=>{if(found.has(x.slug))gaps[i].finish()})
  }
  const reveal=gap=>{gap.finish();pencil.style.opacity=0;find(names[gaps.indexOf(gap)])}
  const under=e=>gaps.find(g=>{const b=g.button.getBoundingClientRect();return e.clientX>b.left-6&&e.clientX<b.right+6&&e.clientY>b.top-6&&e.clientY<b.bottom+6})
  // 빈자리에서 시작한 손짓만 따라간다. 떼지 않고 지나가면 여러 빈자리를 함께 문지른다.
  on(paper,'pointerdown',e=>{
    if(!e.isPrimary||e.button||!e.target.closest('.rub-gap'))return
    stroke={x:e.clientX,y:e.clientY,far:0,gap:under(e)}
    if(e.pointerType==='mouse')e.preventDefault()
  })
  on(window,'pointermove',e=>{
    if(!stroke||!e.isPrimary)return
    const gap=under(e)
    stroke.far+=Math.hypot(e.clientX-stroke.x,e.clientY-stroke.y)
    if(gap&&!gap.done){
      const b=gap.button.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top
      gap.line(stroke.x-b.left,stroke.y-b.top,x,y);place(gap,x,y)
      if(e.timeStamp-heardAt>70){heardAt=e.timeStamp;sound('rub')}
      if(gap.share()>rubEnough)reveal(gap)
    }
    stroke.x=e.clientX;stroke.y=e.clientY
  })
  // 톡 누르거나 Enter를 누르면 연필이 대신 문지른다. 찾은 이름을 누르면 그 이름을 다시 고른다.
  const press=gap=>{
    if(!gap||gap.busy)return
    if(gap.done)return find(names[gaps.indexOf(gap)])
    gap.busy=true
    const i=gaps.indexOf(gap),scratch=calm()?0:setInterval(()=>sound('rub'),80)
    gap.auto(1,()=>{clearInterval(scratch);gap.busy=false;if(!stop.signal.aborted&&!gaps[i].done)reveal(gaps[i])})
  }
  // 빠르게 문지른 직후에는 브라우저가 클릭을 빠뜨리기도 해서, 손가락과 마우스는 떼는 순간을 본다. 클릭은 키보드와 보조 기기의 것만 받는다.
  const lift=e=>{
    if(!stroke||!e.isPrimary)return
    const {far,gap}=stroke
    stroke=null;liftedAt=performance.now()
    if(e.type==='pointerup'&&far<=8)press(gap)
  }
  on(window,'pointerup',lift);on(window,'pointercancel',lift)
  on(paper,'click',e=>{if(!e.detail||performance.now()-liftedAt>600)press(gaps.find(g=>g.button===e.target.closest('.rub-gap')))})
  on(window,'resize',()=>{if(innerWidth!==wide){wide=innerWidth;setup()}})
  setup()
  // 아무것도 누르기 전에 첫 빈자리가 반쯤 드러나 있다
  let shown=false
  const show=()=>{shown=true;if(!stop.signal.aborted&&!found.size&&gaps[0]&&!gaps[0].done)gaps[0].auto(.42,()=>setTimeout(()=>{if(!stroke)pencil.style.opacity=0},900))}
  if(calm())show();else setTimeout(show,650)
  // 글꼴이 늦게 오면 이름의 너비가 달라진다. 도착하면 빈자리를 다시 재고 시범도 다시 그린다.
  const list=getComputedStyle(paper.querySelector('ul')),face=`${list.fontSize} ${list.fontFamily}`,letters=names.map(x=>x.name).join('')
  if(!document.fonts.check(face,letters))document.fonts.load(face,letters).then(()=>{if(!stop.signal.aborted){setup();if(shown)show()}})
  return ()=>stop.abort()
}

;



// 같은 질문을 주마다 다시 물었을 때, 여섯 곳 모두의 답에서 사라지거나 돌아온 이름을 센다.
// 서비스마다 한 주에 한 번 측정한 답이고 원본 주소가 같으면 같은 이름으로 본다. 까닭은 데이터로 알 수 없다.
function weeksOf(boards,slug){
  const byWeek=new Map()
  for(const b of boards)if(b.slug===slug&&b.revision.startsWith('api-'))byWeek.set(b.week,b)
  return [...byWeek.values()].sort((a,b)=>a.week<b.week?-1:1)
}
const itemsIn=b=>new Map(b.pages.flatMap(p=>p.items).map(x=>[x.slug,x]))
const consecutive=(a,b)=>Date.parse(b.week)-Date.parse(a.week)===7*864e5

function pastEditions(boards){
  const pairs=[]
  for(const slug of [...new Set(boards.map(b=>b.slug))].sort()){
    const weeks=weeksOf(boards,slug)
    for(let i=1;i<weeks.length;i++)if(consecutive(weeks[i-1],weeks[i]))pairs.push([weeks[i-1],weeks[i]])
  }
  return pairs.sort(([a],[b])=>b.week.localeCompare(a.week))
}

// by는 그 주에 이름을 말한 서비스 수. 한 곳만 부르던 이름이 빠진 것을 여섯 곳이 지운 것처럼 말하지 않기 위해 함께 보여 준다.
function vanishing(boards,slug){
  const measured=weeksOf(boards,slug),start=measured.findIndex((b,i)=>i>0&&consecutive(measured[i-1],b))
  if(start<0)return null
  const weeks=measured.slice(start-1)
  const sets=weeks.map(itemsIn),first=[...sets[0].values()]
  const names=first.map(x=>({slug:x.slug,name:printedName(x),seen:sets.map(s=>s.has(x.slug)),by:weeks.map(b=>b.pages.filter(p=>p.items.some(y=>y.slug===x.slug)).length)}))
  const gone=names.filter(x=>!x.seen[1]),back=gone.filter(x=>x.seen.slice(2).some(Boolean))
  return {slug,question:weeks[0].question,weeks:weeks.map(b=>b.week),boards:weeks,names,gone,back,stayed:names.filter(x=>x.seen.every(Boolean))}
}

// 가장 많이 사라졌다 돌아온 질문을 대표로 삼는다. 새 주가 들어오면 다시 계산된다.
function vanishStory(boards){
  const all=[...new Set(boards.map(b=>b.slug))].map(slug=>vanishing(boards,slug)).filter(x=>x?.gone.length)
  return all.sort((a,b)=>b.back.length-a.back.length||b.gone.length-a.gone.length)[0]??null
}

// ‘다섯 자리’처럼 물건을 셀 때 쓰는 수
const inWords=n=>['','한','두','세','네','다섯','여섯','일곱','여덟','아홉','열'][n]??n

// 한 사람이 ‘김구’와 ‘김구 독립운동가’처럼 갈려 적힌 이름인지
const sameFace=(a,b)=>a===b||a.startsWith(b+' ')||b.startsWith(a+' ')

function extraMentions(next,tip){
  return next.pages.filter(p=>p.items.some(x=>x.slug===tip.slug||sameFace(printedName(x),tip.name))).map(p=>p.service)
}

// 다음 주 결과를 보지 않고 원고 순서대로 한 곳만 언급한 첫 이름을 고른다.
function extraTip(before){
  for(const x of itemsIn(before).values()){
    const tip={slug:x.slug,name:printedName(x)},by=extraMentions(before,tip)
    if(by.length===1)return {...tip,service:by[0]}
  }
  return null
}

// null은 비교할 자료가 없는 경우, 빈 배열은 모두 남은 경우다.
function goneBetween(before,now){
  if(!now||now.slug!==before.slug||!consecutive(before,now))return null
  const here=itemsIn(now),names=[...here.values()].map(printedName)
  return [...itemsIn(before).values()].filter(x=>!here.has(x.slug)&&!names.some(n=>sameFace(printedName(x),n)))
    .map(x=>({slug:x.slug,name:printedName(x),was:before.pages.filter(p=>p.items.some(y=>y.slug===x.slug)).map(p=>p.service)}))
}

function tally(b,pair){
  const m=new Map()
  for(const p of b.pages)for(const x of p.items)if(!m.has(x.slug))m.set(x.slug,printedName(x))
  const on=new Set(b.pages.filter(p=>pair.includes(p.letter)).flatMap(p=>p.items.map(x=>x.slug)))
  return {kept:[...m].filter(([k])=>on.has(k)),missing:[...m].filter(([k])=>!on.has(k)),total:m.size}
}

function compareEditions(b,next,pick,rival,firstPrint=false){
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
function leadPair(b,next){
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
function frontPage(boards){
  const pages=pastEditions(boards).flatMap(([before,now])=>{
    const gone=goneBetween(before,now)
    if(!gone.length)return []
    const here=[...itemsIn(now).values()].map(x=>({slug:x.slug,name:printedName(x)}))
    return [{slug:now.slug,question:now.question,from:before.week,to:now.week,board:before,gone:gone.length,names:[...here,...gone].sort((a,b)=>a.name.localeCompare(b.name,'ko'))}]
  })
  return pages.sort((a,b)=>a.to<b.to?1:a.to>b.to?-1:b.gone-a.gone)[0]??null
}

// 지금까지 잰 주마다 그 이름이 여섯 곳 가운데 한 곳에라도 있었는지
const presence=(boards,slug,name)=>weeksOf(boards,slug).map(b=>itemsIn(b).has(name))

// 이번 주 호외: 가장 새 주에서, 두 장에 다 실을 수 없고 지난주와 가장 많이 달라진 질문.
// ‘김대중’과 ‘김대중 전 대통령’처럼 한 사람이 두 이름으로 나오는 판은 몇 명이라고 셀 수 없어 뒤로 미룬다.
const twice=b=>{const n=[...itemsIn(b).values()].map(printedName);return n.some(x=>n.some(y=>y!==x&&y.startsWith(x+' ')))}
function extraBoard(boards){
  const api=boards.filter(b=>b.revision.startsWith('api-')),week=api.map(b=>b.week).sort().at(-1)
  const change=b=>{const w=weeksOf(boards,b.slug),i=w.findIndex(x=>x.week===b.week);if(i<1)return 0
    const a=itemsIn(w[i-1]),z=itemsIn(b);return [...a.keys()].filter(k=>!z.has(k)).length+[...z.keys()].filter(k=>!a.has(k)).length}
  const list=[...new Map(api.filter(b=>b.week===week).map(b=>[b.slug,b])).values()]
  return list.sort((a,b)=>{const full=x=>{const s=solve(x);return s.best===s.total?1:0};return twice(a)-twice(b)||full(a)-full(b)||change(b)-change(a)})[0]??null
}

// 넣은 이름이 질문마다, 주마다 여섯 곳 가운데 몇 곳에서 나왔는지. 띄어쓰기는 무시하고, 한 글자는 똑같을 때만 찾는다.
function traces(boards,text){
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
function lastingOdds(boards){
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
function steadyNames(boards,slug){
  const weeks=weeksOf(boards,slug),last=weeks.at(-1),by=(b,k)=>b.pages.filter(p=>p.items.some(y=>y.slug===k)).length
  return weeks.length>1?[...itemsIn(last)].map(([k,x])=>({item:k,name:printedName(x),by:by(last,k)})).filter(x=>x.by>=4&&weeks.every(b=>by(b,x.item))).sort((a,b)=>b.by-a.by):[]
}

// 주마다 말한 곳의 수를 한 줄 기사 제목으로. 조사를 틀리지 않게 이름 뒤에서 끊는다.
function headlineOf({name,weeks}){
  const by=weeks.map(w=>w.by),n=by.length,first=by[0],last=by.at(-1),since=by.findIndex(Boolean),gap=by.slice(since).some((x,i,a)=>!x&&a.slice(i).some(Boolean))
  const say=n<2?`첫 측정에서 여섯 곳 중 ${last}곳`:!last?`${n-1-by.findLastIndex(Boolean)}주째 어디에도 없다`:gap?'사라졌다 돌아왔다':since===n-1?'새로 이름을 올렸다':since?'뒤늦게 자리를 잡았다'
    :by.every(x=>x===6)?`${n}주 내내 여섯 곳 모두`:last-first>1?`${first}곳에서 ${last}곳으로 늘었다`:first-last>1?`${first}곳에서 ${last}곳으로 줄었다`:`${n}주째 자리를 지켰다`
  return `‘${name}’, ${say}`
}

;



function createForecast(boards){
  const slot='press:forecast:1',world='influential-figures-human-history-ko'
  const measured=boards.filter(b=>b.revision?.startsWith('api-')&&typeof b.week==='string'&&new Date(b.week).toJSON()?.slice(0,10)===b.week)
  const latest=measured.map(b=>b.week).sort().at(-1)
  const complete=b=>b?.pages?.length===6&&b.pages.every(p=>p.items?.length&&p.service)&&new Set(b.pages.map(p=>p.service)).size===6
  const due=b=>new Date(Date.parse(b.week)+7*864e5).toISOString().slice(0,10)
  // 최신 주에 후보가 없어도 이미 답을 아는 지난주로 돌아가지 않는다.
  const candidates=new Map([[world,null]])
  for(const b of measured)if(b.week===latest)candidates.set(b.slug,b)
  let current
  for(const b of candidates.values()){
    if(!complete(b))continue
    const tip=extraTip(b)
    if(tip){current={b,tip};break}
  }

  function restore(raw){
    let x
    try{x=JSON.parse(raw)}catch{return {}}
    if(!x||typeof x.slug!=='string'||!['나온다','안 나온다'].includes(x.guess))return {}
    const weeks=weeksOf(measured,x.slug),b=weeks.find(w=>w.week===x.week)
    if(!complete(b))return {}
    const item=b.pages.flatMap(p=>p.items).find(i=>i.slug===x.item)
    if(!item)return {}
    const tip={slug:item.slug,name:printedName(item)},by=extraMentions(b,tip)
    if(by.length!==1)return {}
    tip.service=by[0]
    const next=weeks.find(w=>w.week===due(b)&&w.question===b.question)
    return {b,tip,guess:x.guess,services:complete(next)?extraMentions(next,tip):null}
  }
  let saved,notice='',blocked=false
  try{
    const raw=localStorage.getItem(slot)
    if(raw!==null)saved=restore(raw)
  }catch{blocked=true;notice='이 브라우저에서는 저장한 예상을 읽을 수 없어요.'}
  const canPick=()=>current&&!blocked&&(!saved||saved.services)
  function act(key){
    if(key==='forecast-delete'&&saved){
      try{
        localStorage.removeItem(slot)
        saved=null;notice='예상을 지웠어요.'
      }catch{notice='예상을 지우지 못했어요.'}
    }else if((key==='forecast-yes'||key==='forecast-no')&&canPick()){
      const {b,tip}=current,guess=key==='forecast-yes'?'나온다':'안 나온다'
      try{
        localStorage.setItem(slot,JSON.stringify({week:b.week,slug:b.slug,item:tip.slug,guess}))
        saved={b,tip,guess};notice='이 브라우저에 저장했어요.'
      }catch{notice='예상을 저장하지 못했어요. 브라우저의 저장 설정을 확인하세요.'}
    }else return false
    return true
  }

  const button=(key,label)=>`<button type="button" data-job="forecast-${key}">${label}</button>`
  const dateTag=week=>`<time>${week}</time>`
  const source=b=>`<small>${dateTag(b.week)} 측정 · <a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(b.slug)}" target="_blank" rel="noopener noreferrer">GenRank.com 원문</a></small>`
  function previous(){
    if(!saved)return ''
    const {b,tip,guess,services}=saved
    const verdict=services?((guess==='나온다')===!!services.length?'맞혔다':'빗나갔다'):'판정 대기'
    const result=services?services.map(safeText).join(', ')||'0곳':'측정 자료가 들어오면 이곳에서 확인하세요.'
    return `<div class="week-row"><div>${b?`<small><b>${verdict}</b> · 내 예상 ‘${guess}’</small>
      <h3>${safeText(tip.name)}</h3><p>${dateTag(b.week)} ${safeText(tip.service)}<br>${dateTag(due(b))} ${result}</p>
      <small>“${safeText(b.question)}”</small>${source(b)}`:'저장한 예상과 원고를 대조할 수 없어 판정을 보류했어요.'}</div>
      <div class="week-options">${button('delete','예상 지우기')}</div></div>`
  }
  function prompt(){
    if(!canPick())return ''
    const {b,tip}=current
    return `<div class="week-row"><div><small><b>다음 주 예상</b> · ${safeText(tip.service)} 한 곳만 언급</small>
      <h3><span class="person-name">${safeText(tip.name)},</span> 다음 주에도 나올까?</h3>
      <p>“${safeText(b.question)}”</p>${source(b)}</div>
      <div class="week-options"><small>${dateTag(due(b))}에 한 곳이라도 언급할까?</small>
      ${button('yes','나온다')}${button('no','안 나온다')}<small>${saved?'선택하면 이전 예상을 바꿉니다.':'선택하면 이 브라우저에만 저장합니다.'}</small></div></div>`
  }
  function view(){
    if(!current&&!saved&&!notice)return ''
    return `<section class="week-pick" aria-label="다음 주 예상" tabindex="-1">
      ${notice?`<p role="status">${notice}</p>`:''}${previous()}${prompt()}</section>`
  }
  const label=()=>saved?.services?'결과 확인':saved?'내 예상 확인':'다음 주 예상'
  return {view,act,label}
}

;
// 내가 낸 1면을 1080×1350 그림으로 그린다. 글꼴은 화면에서 쓰는 것을 그대로 쓴다.
function paperImage({date,headline,question,names=[],missing=[],rows,body='',edition,prediction,note,serif='serif'}){
  const c=document.createElement('canvas');c.width=1080;c.height=1350
  const g=c.getContext('2d'),W=c.width,pad=70,sans='Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif'
  g.fillStyle='#e1dfd3';g.fillRect(0,0,W,c.height)
  // 행 수를 늘리지 않고 가장 긴 행을 줄인다. 이름표와 본문 모두 순서를 지킨다.
  const balance=(items,measure)=>{
    const layout=width=>{
      const lines=[]
      for(const item of items){
        const row=lines.at(-1)
        if(row&&measure([...row,item])<=width)row.push(item)
        else lines.push([item])
      }
      return lines
    }
    let lo=0,hi=W-2*pad,lines=layout(hi)
    if(lines.length<2)return lines
    while(hi-lo>1){
      const mid=Math.floor((lo+hi)/2),trial=layout(mid)
      if(trial.length>lines.length)lo=mid
      else{hi=mid;lines=trial}
    }
    return lines
  }
  const linesOf=(text,font,split)=>{
    g.font=font
    const words=split?text.split(split):text.match(/‘[^’]+’[^ ]*|측정 주[^ ]*|\d+월 \d+일[^ ]*|\d+ (?:명|곳|주)[^ ]*|[^ ]+/gu)??[]
    return balance(words,r=>g.measureText(r.join(' ')).width).map(row=>row.join(' '))
  }
  const wrap=(text,font,y,line,split)=>{
    for(const row of linesOf(text,font,split)){g.fillText(row,pad,y,W-2*pad);y+=line}
    return y
  }
  g.fillStyle='#1e1d1b';g.font=`900 104px ${serif}`;g.fillText('한빛일보',pad-6,150)
  g.fillStyle='#9e2633';g.font=`800 34px ${sans}`;g.textAlign='right';g.fillText(date,W-pad,146);g.textAlign='left'
  g.fillStyle='#1e1d1b';g.fillRect(pad,184,W-2*pad,8);g.fillRect(pad,199,W-2*pad,2)
  let y=wrap(headline,`900 64px ${serif}`,290,80)
  g.fillStyle='#535047';y=wrap(question,`600 32px ${sans}`,y,44)+22
  // 이름 특보: 주마다 여섯 등불 가운데 몇 개가 켜졌는지
  if(rows){y+=20
    const font=`600 37px ${sans}`,lines=linesOf(body,font)
    const step=Math.min(138,Math.floor((1200-y-70-58*(lines.length-1))/rows.length))
    for(const {label,by} of rows){g.fillStyle='#1e1d1b';g.font=`800 42px ${sans}`;g.fillText(label,pad,y+44)
      for(let i=0;i<6;i++){g.beginPath();g.arc(pad+290+i*82,y+29,27,0,7);g.lineWidth=5;g.strokeStyle=i<by?'#24504a':'#989482';g.stroke();if(i<by){g.fillStyle='#24504a';g.fill()}}
      g.fillStyle=by?'#24504a':'#9e2633';g.font=`900 48px ${sans}`;g.fillText(by+'곳',pad+800,y+46);y+=step}
    g.fillStyle='#1e1d1b';g.font=font
    for(const line of lines){g.fillText(line,pad,y+70,W-2*pad);y+=58}
  }else{
  const other=edition?.other,compare=other&&edition.gone>0
  if(other){
    const {mine,otherLabel}=edition
    g.fillStyle='#24504a'
    y=wrap(`내 호외 ${mine.pair} ${mine.total}명　${otherLabel} ${other.pair} ${other.total}명`,`800 36px "Gothic A1",${sans}`,y,54)
  }
  if(body){
    g.fillStyle='#9e2633';g.fillRect(pad,y-38,W-2*pad,2);y+=10
    const report=(comparison,kept)=>{
      g.fillStyle='#9e2633';y=wrap(comparison,`800 35px "Gothic A1",${sans}`,y,compare?51:55)
      g.fillStyle='#1e1d1b'
      if(kept)y=wrap(kept,'42px "Song Myung",Batang,serif',y,52,/(?<=,) /)
    }
    report(...body.split('\n'))
    if(compare)report(`${edition.otherLabel} ${other.pair}에 남은 ${other.names.length}명`,other.names.join(', '))
  }
  // 두 호외를 나란히 실을 때는 사람 그림 자리에 두 명단을 싣는다.
  const all=names.length+missing.length,few=all<=(body?11:13)
  const [height,inset,gapX,gapY]=compare?[few?72:52,16,10,10]:[few?78:58,20,14,15]
  if(compare)y+=12
  else{
    const step=Math.min(66,(W-2*pad)/all)
    for(let i=0;i<all;i++){const x=pad+i*step+step*.42,on=i<names.length;g.globalAlpha=on?1:.22;g.fillStyle='#24504a';g.beginPath();g.arc(x,y+14,step*.17,0,7);g.fill();g.beginPath();g.arc(x,y+58,step*.31,Math.PI,0);g.fill()}
    g.globalAlpha=1;y+=96
  }
  const groups=list=>balance(list.map(n=>({n,w:Math.min(W-2*pad,g.measureText(n).width+2*inset)})),
    row=>row.reduce((s,a)=>s+a.w+gapX,-gapX))
  const base=few?46:34
  let size=base,tall,kept,omitted
  for(;;size--){
    g.font=`700 ${size}px ${sans}`
    kept=groups(names);omitted=groups(missing);tall=Math.round(height*size/base)
    const count=kept.length+omitted.length
    if(y+count*tall+(count-1)*gapY+(omitted.length?80-gapY:0)<=1210||size===1)break
  }
  const chips=(lines,style)=>{g.font=`700 ${size}px ${sans}`
    for(const line of lines){
      let x=pad
      for(const {n,w} of line){
        g.setLineDash(style==='out'?[8,8]:[]);g.lineWidth=3;g.strokeStyle=style==='out'?'#7c796a':'#24504a';g.fillStyle=style==='out'?'#e1dfd3':'#f0efeb'
        g.fillRect(x,y,w,tall);g.strokeRect(x,y,w,tall);g.fillStyle=style==='out'?'#5f5d53':'#132827';g.fillText(n,x+inset,y+tall*.7,w-2*inset);x+=w+gapX}
      y+=tall+gapY
    }
    g.setLineDash([]);y+=36-gapY}
  chips(kept,'in')
  if(missing.length){g.fillStyle='#9e2633';g.font=`800 32px ${sans}`;g.fillText((edition?'내가 뺀 이름 ':'빠진 이름 ')+missing.length,pad,y+20);y+=44;chips(omitted,'out')}
  }
  g.fillStyle='#132827';g.fillRect(0,1228,W,122);g.fillStyle='#f2c16e'
  if(prediction){
    const {name,service,guess,services,correct}=prediction
    g.font=`800 32px ${sans}`;g.fillText(`${name} (${service})　내 예상 ${guess}`,pad,1264,W-2*pad)
    g.fillStyle='#f0efeb';g.fillText(`${edition.nextDay} 실제 ${services.join(', ')||'0곳'}　${correct?'맞혔다':'빗나갔다'}`,pad,1302,W-2*pad)
  }else{g.font=`800 36px ${sans}`;g.fillText(note,pad,1282)}
  g.fillStyle='#e8e6da';g.font=`600 28px ${sans}`;g.fillText('기자의 인생 · 출처: GenRank.com',pad,prediction?1337:1324)
  return c
}

// 휴대폰에서는 공유 창을, 아니면 파일로 내려받는다.
async function sharePaper(canvas,name){
  const blob=await new Promise(done=>canvas.toBlob(done,'image/png'))
  if(!blob)return '그림을 만들지 못했어요. 화면을 캡처해 주세요.'
  const file=new File([blob],name,{type:'image/png'})
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});return '보냈습니다'}catch(e){if(e.name==='AbortError')return ''}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),4000)
  return '그림을 저장했습니다'
}

;
// 한 인생은 시작할 때의 원고 버전을 유지한다. 저장한 선택만 재생해 장부를 재계산한다.
function mountLife(){
  document.querySelector('#opening-note')?.remove()
  const recent=careerRun(BOARDS)
  if(!recent.length)return
  const stage=document.createElement('div')
  stage.id='career'
  stage.hidden=true
  app.before(stage)
  const slot='press:reporter:1'
  const marks={honest:'스트레이트',lens:'탐사 기사',type:'자극적 제목'}
  const styles={honest:'사실만 씁니다. 무난해요.',lens:'빠진 이름 하나를 20만에 더 실어요.',type:'많이 팔리고, 신뢰와 정기구독을 잃어요.'}
  const people={press:'인쇄소',ads:'광고주',reporter:'취재팀',senior:'윤서',politics:'한 의원',junior:'지우'}
  const init={cash:60,trust:50,ties:{press:0,ads:0,reporter:0,senior:0,junior:0,politics:0}}
  const byId=b=>b.week+'/'+b.slug+'/'+b.revision
  const num=n=>(n>0?'+':'')+n
  const html=s=>safeText(String(s))
  const headline=s=>html(s).replace(/\S+·\S+/gu,'<span class="by-name">$&</span>')
  const joinNames=a=>a.map(html).join(', ')||'없음'
  const action=(key,label,cls='',disabled=false)=>`<button type="button" class="${cls}" data-job="${key}" ${disabled?'disabled':''}>${label}</button>`
  const ic=(k,label='')=>`<i class="ic ic-${k}" ${label?`role="img" aria-label="${label}"`:'aria-hidden="true"'}>${glyph(k)}</i>`
  // 돈 +15만, 신뢰 −6 같은 결과는 기호와 숫자로 적는다.
  const units={coin:'돈',heart:'신뢰',horn:'영향력'}
  const gain=(k,n)=>`<span class="gain ${n<0?'minus':'plus'}">${ic(k,units[k])}${n<0?'−':'+'}${Math.abs(n)}${k==='coin'?'만':''}</span>`
  const prizeTag=prize=>{const [,n]=prize.match(/\+(\d+)/);return gain(prize.includes('운영비')?'coin':'heart',+n)}
  const tile=(name,cls='')=>`<span class="tile ${cls}">${html(name)}</span>`
  // 실은 이름과 빠진 이름은 GenRank.com의 그 이름 기록으로 이어진다.
  const itemNamed=(b,name)=>b.pages.flatMap(p=>p.items).find(x=>printedName(x)===name)
  const linked=(b,name,cls='',extra='')=>{const x=itemNamed(b,name);return x?`<a class="tile ${cls}" href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(x.slug)}" rel="noopener noreferrer" target="_blank">${html(name)}${extra}</a>`:tile(name,cls)}
  const day=week=>`${+week.slice(5,7)}월 ${+week.slice(8)}일`
  const story=vanishStory(BOARDS)
  const latest=BOARDS.filter(b=>b.revision.startsWith('api-')).map(b=>b.week).sort().at(-1)
  const nextWeek=new Date(Date.parse(latest)+7*864e5).toISOString().slice(0,10)
  const expected=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})<=nextWeek
  const edge=expected?'이번 주 호외':day(latest)+' 측정 호외'
  let notice=expected?'':`마지막 측정은 ${latest}입니다. GenRank.com에 더 새로운 주가 있을 수 있어요.`
  // 발표나 수업 전날, 자료에 옮길 이름을 넣어 보는 칸
  let asked='',found=[]
  const allNames=[...new Set(BOARDS.filter(b=>b.revision.startsWith('api-')).flatMap(b=>b.pages.flatMap(p=>p.items.map(printedName))))].sort((a,b)=>a.localeCompare(b,'ko'))
  function comparisonSource(){
    const range=globalThis.LIFE?.comparison
    if(!range)return ''
    const {from,to,sources}=range
    return `<div class="comparison-source"><span>전체 집계 ${html(from)} ~ ${html(to)}</span>
      <details><summary>GenRank.com 질문 원문 ${sources.length}개</summary>
      ${sources.map(([slug,q])=>`<a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}" target="_blank" rel="noopener noreferrer">${html(q)} ↗</a>`).join('')}</details>
      ${online?`<a href="${rootPath}/life/#comparison">질문별 건수 보기</a>`:''}</div>`
  }
  function verdict(x,showSource=false){
    const n=x.weeks.length,last=x.weeks.at(-1).by
    if(n<2)return `여섯 곳 중 ${last}곳이 말했어요. 한 주만 잰 질문이라 변화는 아직 몰라요.`
    if(!last){
      const i=x.weeks.findLastIndex(w=>w.by),group=Math.min(4,x.weeks[i].by)
      const row=globalThis.LIFE?.next[group],label=['','한 곳만','두 곳이','세 곳이','네 곳 이상이'][group]
      return '마지막 주에는 어느 AI도 말하지 않았어요.'+(row?.[1]&&consecutive(x.weeks[i],x.weeks[i+1])?` 전체 기록에서 ${label} 말한 이름은 ${row[1].toLocaleString('ko-KR')}번 중 ${row[0].toLocaleString('ko-KR')}번 다음 주에 사라졌어요.${showSource?comparisonSource():''}`:'')
    }
    return x.weeks.some(w=>!w.by)?`빠진 주가 있어요. 마지막 주에는 여섯 곳 중 ${last}곳. 쓰기 전에 원문을 확인하세요.`:`${n}주 내내 나왔어요. 마지막 주에는 여섯 곳 중 ${last}곳.`
  }
  // 취재수첩: 담아 둔 이름은 새 측정 주가 들어오면 달라진 수를 보여 준다. 이 브라우저에만 남는다.
  let watched=[]
  try{watched=JSON.parse(localStorage.getItem('press:watch')||'[]').filter(x=>x&&typeof x.name==='string'&&typeof x.item==='string'&&typeof x.slug==='string'&&typeof x.week==='string'&&Number.isInteger(x.by)&&x.by>=0&&x.by<=6).slice(0,12)}catch{}
  const keepWatch=()=>{try{localStorage.setItem('press:watch',JSON.stringify(watched))}catch{temp=true}}
  // 센 수는 빌드가 더 받아 둔 지난 주까지 합쳐 넣어 준다
  const odds=globalThis.LIFE?{one:LIFE.next[1],many:LIFE.next[4]}:lastingOdds(BOARDS),share=([gone,all])=>all?Math.round(gone/all*100):0
  const lampRow=n=>`<i class="lamps" aria-hidden="true">${Array.from({length:6},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</i>`
  const questionLink=(slug,label)=>`<a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}" target="_blank" rel="noopener noreferrer">${html(label)} ↗</a>`
  const now=x=>traces(BOARDS,x.name).find(y=>y.item===x.item&&y.slug===x.slug)?.weeks.at(-1)
  function notebook(){
    if(!watched.length)return ''
    return `<section class="notebook"><h3>내 취재수첩</h3><ul>${watched.map((x,i)=>{const n=now(x),fresh=n&&n.week>x.week
      return `<li>${action('try-'+html(x.name),html(x.name),'plain')}<span>${fresh?`<b class="turn">${x.by}곳에서 ${n.by}곳으로${!x.by&&n.by?', 돌아왔다':x.by&&!n.by?', 사라졌다':''}</b>`:`${lampRow(x.by)} ${x.by}곳`}</span>${action('unwatch-'+i,'빼기','plain')}<small>${html(x.week)}${fresh?' → '+html(n.week):''} 측정 · ${questionLink(x.slug,'GenRank.com 원문')}</small></li>`}).join('')}</ul>
      <p>${watched.some(x=>now(x)?.week>x.week)?`${day(latest)}까지의 측정과 비교했어요.`:`${expected?'다음 측정은 '+day(nextWeek)+'. ':'새 측정을 기다리고 있어요. '}새 측정이 들어오면 몇 곳으로 바뀌었는지 여기에 떠요.`}</p></section>`
  }
  function sentence(x){
    const w=x.weeks
    return `AI 서비스 여섯 곳에 “${x.question}”라고 물었을 때 ‘${x.name}’ 이름이 나온 곳은 ${w.map(y=>`${day(y.week)} ${y.by}곳`).join(', ')}이다. (출처: GenRank.com, ${w[0].week}${w.length>1?'~'+w.at(-1).week:''} 측정)\nhttps://www.genrank.com/ko-kr/q/${encodeURIComponent(x.slug)}`
  }
  function askName(){
    const card=(x,i)=>{
      const last=x.weeks.at(-1).by,first=x.weeks.length===1,calm4=!first&&last>=4&&x.weeks.every(w=>w.by),swap=calm4||first?[]:steadyNames(BOARDS,x.slug).filter(y=>y.item!==x.item).slice(0,3),on=watched.some(y=>y.item===x.item&&y.slug===x.slug)
      return `<article><div class="special"><div class="front-name">한빛일보<span>이름 특보, ${day(x.weeks.at(-1).week)}</span></div>
        <h3>${html(headlineOf(x)).replace(/^‘([^’]+)’/, '<span class="person-name">‘$1’</span>')}</h3><p class="ask">“${html(x.question)}”</p>
        <ol>${x.weeks.map(w=>`<li><span>${day(w.week)}</span>${lampRow(w.by)}<b>${w.by}곳</b></li>`).join('')}</ol>
        <div class="verdict"><b class="stamp ${calm4?'ok':'no'}">${first?'첫 측정':calm4?'꾸준한 이름':last>1?'지켜볼 이름':'흔들리는 이름'}</b> ${verdict(x,true)}</div>
        <div class="citeline">원본 ${linked(x.board,x.name)}　출처: GenRank.com</div></div>
        <div class="next-acts">${action('play-'+i,ic('target')+'<b>이 이름이 걸린 마감 하기</b>','gold')}${action('line-'+i,ic('pen')+'<b>출처 달린 문장 복사</b>')}${action('sheet-'+i,ic('paper')+'<b>1면 저장</b>')}${on?`<b class="kept">취재수첩에 담았어요</b>`:action('watch-'+i,ic('lens')+'<b>취재수첩에 담기</b>')}</div>
        ${online?`<p class="own"><a href="${rootPath}/e/${encodeURIComponent(x.item)}/">이 기사의 주소</a></p>`:''}
        ${swap.length?`<div class="steadier"><p>같은 질문에서 꾸준한 이름</p><small>${html(x.weeks.at(-1).week)} 측정 · ${questionLink(x.slug,'GenRank.com 원문')}</small>${swap.map(y=>`<button type="button" data-job="try-${html(y.name)}">${html(y.name)} ${lampRow(y.by)} ${y.by}곳</button>`).join('')}</div>`:''}</article>`}
    const result=!asked?'':found.length?(new Set(found.filter(x=>x.slug===found[0].slug).map(x=>x.item)).size>1?'<p class="empty">비슷한 표기를 모두 보여 드려요. 같은 사람이 다른 표기로 따로 기록됐을 수 있어요.</p>':'')+found.slice(0,3).map(card).join('')+(found.length>3?`<p>${found.length-3}개 더 있어요. 이름을 더 적어 보세요.</p>`:'')
      :`<p class="empty"><b>“${html(asked)}”</b>　저장해 둔 질문 ${new Set(BOARDS.map(b=>b.slug)).size}개의 답에는 없는 이름이에요. 다른 표기로 넣거나 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">GenRank.com에서 찾아보세요</a>.</p>`
    return `<form class="ask-name"><label for="ask-name">이름을 주면 1면으로 찍어 드려요</label><p class="when">내일 발표에 쓸 이름이라면, 오늘 밤 먼저 취재하세요.</p>
      <div class="ask-row"><input id="ask-name" name="name" list="ask-names" maxlength="40" autocomplete="off" enterkeyhint="search" placeholder="예: 정주영" value="${html(asked)}"><button type="submit">인쇄</button></div>
      <datalist id="ask-names">${allNames.map(n=>`<option value="${html(n)}">`).join('')}</datalist>
      <p class="try">${['정주영','세종대왕','김대중'].filter(n=>allNames.includes(n)).map(n=>action('try-'+n,n,'plain')).join('')}</p>
      <div class="found" role="status">${result}</div>${asked&&found.length?'<p class="said" role="status"></p>':''}<div class="citeline">출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer">GenRank.com</a>, ${day([...BOARDS].filter(b=>b.revision.startsWith('api-')).map(b=>b.week).sort()[0])}~${day(latest)} 측정. 서비스마다 한 주에 한 번</div></form>`
  }
  // 이름, 질문, 분야마다 따로 열리는 쪽
  function shelves(){
    if(!online)return ''
    const api=BOARDS.filter(b=>b.revision.startsWith('api-')),once=(f)=>[...new Map(api.map(f))]
    const last=new Map(api.toSorted((a,b)=>a.week<b.week?-1:1).flatMap(b=>b.pages.flatMap(p=>p.items.map(x=>[x.slug,printedName(x)]))))
    return `<section class="shelves" aria-label="이름과 질문별 기록"><h3>질문별 기록</h3><p>${once(b=>[b.slug,b.question]).map(([k,q])=>`<a href="${rootPath}/q/${k}/">${html(q)}</a>`).join('')}</p>
      <h3>분야별 기록</h3><p>${once(b=>[b.category,b.categoryName]).map(([k,q])=>`<a href="${rootPath}/c/${k}/">${html(q)}</a>`).join('')}</p>
      <details class="more"><summary>이름별 기록 ${last.size}개</summary><p class="names">${[...last].sort((a,b)=>a[1].localeCompare(b[1],'ko')).map(([k,n])=>`<a href="${rootPath}/e/${encodeURIComponent(k)}/">${html(n)}</a>`).join('')}</p></details></section>`
  }
  function lookUp(text,quiet){
    asked=text.trim().slice(0,40);found=traces(BOARDS,asked)
    if(online)history.replaceState(null,'',rootPath+'/'+(asked?'?name='+encodeURIComponent(asked):''))
    const show=()=>{busy=false;render('cover');stage.querySelector('#ask-name').focus({preventScroll:true});(stage.querySelector('.special')??stage.querySelector('.ask-name')).scrollIntoView({block:'start'})}
    if(quiet||!found.length||calm()){if(!quiet)foley('paper');return show()}
    busy=true;runPress(stage,{label:'이름 특보',front:`<div class="front-name">한빛일보<span>이름 특보</span></div><h2>${html(headlineOf(found[0]))}</h2><p>${found[0].weeks.map(w=>`${day(w.week)} ${w.by}곳`).join(', ')}</p>`,seconds:1,sound:foley,done:show})
  }
  // 첫 화면: 실제로 사라지고 돌아온 이름을 주마다 넘겨 본다.
  // ---- 첫 화면의 신문. 이번 주 이름은 찍혀 있고, 지난주에만 있던 이름은 문질러야 나온다
  const frontPaper=frontPage(BOARDS),missing=frontPaper?.names.filter(x=>x.was)??[],rubbed=new Set()
  let caught='',stopRub=null
  // 같은 달이면 두 번째 날짜에서 달을 뺀다: 12월 20일, 27일
  const toDay=frontPaper&&(frontPaper.from.slice(0,7)===frontPaper.to.slice(0,7)?day(frontPaper.to).split(' ')[1]:day(frontPaper.to))
  const tellGone=x=>`${day(frontPaper.from)} ${x.was.join(', ')} ${x.was.length}곳, ${toDay} 0곳`
  function rubPaper(){
    if(!frontPaper)return ''
    return `<section class="rub-paper" aria-label="${day(frontPaper.to)} 신문"><div class="front-name">한빛일보<span>${day(frontPaper.to)}, AI 여섯 곳의 답</span></div>
      <h2>${inWords(missing.length)} 이름이 사라졌다</h2>
      <p class="ask">“${html(frontPaper.question)}”</p>
      <p class="rub-hint"><i class="rub-dots" role="img">${'<i></i>'.repeat(missing.length)}</i><b></b></p>
      <ul class="rub-names">${frontPaper.names.map(x=>`<li>${x.was?'<button type="button" class="rub-gap"><canvas aria-hidden="true"></canvas></button>':`<a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(x.slug)}" target="_blank" rel="noopener noreferrer">${html(x.name)}</a>`}</li>`).join('')}</ul>
      <div class="citeline">출처: <a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(frontPaper.slug)}" target="_blank" rel="noopener noreferrer">GenRank.com</a>, <span class="by-name">${day(frontPaper.from)}과 ${toDay} 측정.</span>${expected?` <span class="by-name">다음 신문은 ${day(nextWeek)} 측정으로 나옵니다.</span>`:''}</div>
      <div class="rub-pencil" aria-hidden="true"><svg viewBox="0 0 84 90"><g transform="translate(6 84) rotate(-49)" stroke="#171715" stroke-width="2" stroke-linejoin="round"><path d="M0 0 17-7V7Z" fill="#d2cfbe"/><path d="M0 0 7-3V3Z" fill="#23282b"/><path d="M17-7H78V7H17Z" fill="#d24e56"/><path d="M17-2.4H78M17 2.4H78" stroke="#9a3139" stroke-width="1.6"/><path d="M78-7H86V7H78Z" fill="#c9c5af"/><path d="M86-7H93Q97 0 93 7H86Z" fill="#c43a46"/></g></svg></div></section>`
  }
  // 작은 화면에서 전화 안내가 키보드로 고른 이름을 가리지 않게 한다.
  function showPaperFocus(){
    const target=document.activeElement
    if(!target?.matches('.rub-paper :focus-visible'))return
    const call=stage.querySelector('.cover-call:has(.rub-call)')
    if(!call||getComputedStyle(call).position!=='sticky')return
    const covered=target.getBoundingClientRect().bottom+6-call.getBoundingClientRect().top
    if(covered>0)scrollBy(0,covered)
  }
  stage.addEventListener('focusin',showPaperFocus)
  // 찾은 이름에 맞춰 신문의 안내와 전화 칸만 고쳐 쓴다. 문지른 자국은 그대로 둔다.
  function markFront(ring){
    const n=rubbed.size,left=missing.length-n,open=records.length||heard,x=missing.find(y=>y.slug===caught),paper=stage.querySelector('.rub-paper')
    if(paper){
      const dots=paper.querySelector('.rub-dots')
      paper.querySelector('.rub-hint b').textContent=!n?'빈자리를 문질러 보세요':left?`${inWords(left)} 자리 남았다`:`${inWords(n)} 자리를 모두 찾았다`
      dots.setAttribute('aria-label',`빈자리 ${missing.length}곳 가운데 ${n}곳 찾음`);[...dots.children].forEach((d,i)=>d.classList.toggle('on',i<n))
      paper.querySelectorAll('.rub-gap').forEach((b,i)=>{
        const y=missing[i],on=rubbed.has(y.slug)
        b.classList.toggle('found',on);b.setAttribute('aria-label',on?`${y.name}. ${tellGone(y)}`:`빈자리 ${i+1}. 문질러서 ${day(frontPaper.from)} 이름 보기`)
        if(on)b.setAttribute('aria-pressed',y.slug===caught)
      })
    }
    const summary=!left&&odds.one[1]>0,life=heart>=0?'은퇴한 내 기사 보기':'내 인생 이어하기'
    const fact=summary?`<small>전체 기록에서 한 곳만 말한 이름은 ${odds.one[1].toLocaleString('ko-KR')}번 중 ${odds.one[0].toLocaleString('ko-KR')}번 사라졌다.</small>${comparisonSource()}`:''
    stage.querySelector('.cover-call').innerHTML=x?`<div class="rub-call${ring?' ring':''}">${summary?`<b class="rub-share">${share(odds.one)}%</b>`:art('phone')}<div>${summary?'':'<q>일주일 전엔 있던 이름이야.</q>'}<small>${html(tellGone(x))}</small>${fact}</div>${action('hunt-'+html(x.slug),html(x.name)+' 다시 싣기','gold')}<div class="rub-acts">${watched.some(w=>w.item===x.slug&&w.slug===frontPaper.slug)?'<b class="kept">취재수첩에 담았어요</b>':action('keep-gone','돌아오는지 지켜보기')}${action('cite-gone','발표 문장 복사')}${open?action('phone',life):''}</div><p class="said" role="status"></p></div>`
      :open?`${action('phone',life+'','gold')}${records.length?`<small>제${records.length}호까지 발행, 잔액 ${book().cash}만 원, 신뢰 ${book().trust}</small>`:''}`
      :frontPaper?`<div class="rub-idle">${art('phone')}</div>${action('phone','문지르지 않고 시작하기','plain')}`:action('phone','수화기 들기','gold')
  }
  function catchName(x){
    const fresh=!rubbed.has(x.slug)
    rubbed.add(x.slug);caught=x.slug
    if(fresh){navigator.vibrate?.(12);foley(rubbed.size===1?'phone':'drop')}
    markFront(fresh&&rubbed.size===1)
    showPaperFocus()
  }

  // ---- 호외: 원고 여섯 장 가운데 두 장, 한 판으로 끝난다
  let extra=null
  const boardKey=b=>b.week+'~'+b.slug
  const past=pastEditions(BOARDS)
  const leadBoard=frontPaper?.board
  const lead=leadPair(leadBoard,past.find(([b])=>b===leadBoard)?.[1])
  const weekly=createForecast(BOARDS)
  const questionSources=[...new Map(BOARDS.filter(b=>b.revision.startsWith('api-')).map(b=>[b.slug,b.question]))]
  function evidence(){
    const c=globalThis.LIFE?.coverage
    if(!c)return ''
    return `<aside class="press-fact">
      <small>${html(c.first)} ~ ${html(c.last)} · ${c.boards}판 · ${c.boards*15}가지 선택</small>
      <h3>같은 두 장을 고집하면?</h3>
      <p>이름 ${c.total}건 중 늘 같은 두 곳을 골랐을 때 가장 많이 담은 조합은 ${html(c.services)}로 <b>${c.fixed}건</b>입니다. 판마다 가장 많은 이름을 담았다면 <b>${c.best}건</b>입니다.</p>
      <p>${c.wins===0?'그런데 이 두 곳은 어느 한 판에서도 1위를 하지 못했습니다. ':''}한 이름도 여러 판에 나오면 판마다 셉니다.</p>
      ${online?`<a href="${rootPath}/life/#coverage">판별 계산과 ${c.boards*15}개 조합 검산 보기 ↗</a>`:''}
      <div class="query-sources">GenRank.com 원문 ${questionSources.map(([slug,q])=>questionLink(slug,q)).join('')}</div>
    </aside>`
  }
  function pastShelf(){
    if(!past.length)return ''
    return `<details class="past-editions"><summary>지난 호 다시 펴기 <small>${past.length}판</small></summary>
      <p>원고 두 장을 골라 보세요. 일주일 뒤 AI 답에서 어떤 이름이 빠질까요?</p>
      ${past.map(([b])=>action('past-'+html(boardKey(b)),`<time datetime="${b.week}">${day(b.week)}</time><span>${html(b.question)}</span>`)).join('')}</details>`
  }
  function openExtra(b,rival=null,hunt='',guided=false){
    const next=past.find(([before])=>before===b)?.[1]
    extra={b,next,rival,hunt,guided,tip:next&&!hunt&&!guided?extraTip(b):null,guess:'',pick:'',note:''}
    render('extra');scrollTo(0,0)
    stage.querySelector('.extra h2').focus({preventScroll:true})
  }
  const trail=(b,slug)=>presence(BOARDS,b.slug,slug)
  function extraReport({mine,gone,nextDay}){
    if(gone===null)return ''
    if(!gone)return `${nextDay} AI 답에서 사라진 이름은 없습니다.`
    return `${nextDay} AI 답에서 빠진 ${gone}명 중 내 호외에 남은 ${mine.names.length}명`+(mine.names.length?'\n'+mine.names.join(', '):'')
  }
  function printExtra(){
    const {b,next,pick,rival,tip,guess}=extra
    if(pick.length!==2||extra.edition)return
    const edition=compareEditions(b,next,pick,rival,extra.guided||!!extra.hunt)
    edition.nextDay=next?day(next.week):''
    edition.otherLabel=rival?'친구':'다른 선택'
    extra.edition=edition
    extra.report=extraReport(edition)
    if(guess){
      const services=extraMentions(next,tip)
      extra.prediction={...tip,guess,services,correct:(guess==='나온다')===!!services.length}
    }
    const done=()=>{
      busy=false;render('extra');scrollTo(0,0)
      stage.querySelector('.extra h2').focus({preventScroll:true})
    }
    if(calm()){foley('print',.6);return done()}
    const {kept,missing}=tally(b,pick)
    const front=`<div class="front-name">한빛일보<span>${day(b.week)} 호외</span></div><h2>${kept.length}명을 실은 호외</h2><p>${missing.length?'지면에 못 실은 이름 '+missing.length+'명':'모든 이름을 실었다'}</p><div class="ghosts">${missing.map(([,name])=>tile(name)).join('')}</div>`
    busy=true;runPress(stage,{label:'호외',front,seconds:.7,sound:foley,done})
  }
  function guessBox({tip,guess,next}){
    if(!tip)return ''
    const option=(id,text)=>`<button type="button" data-job="guess-${id}" aria-pressed="${guess===text}">${text}</button>`
    return `<div class="tip" role="group" aria-labelledby="guess-question">
      <div><small>${html(tip.service)} 한 곳만 언급한 이름</small><p id="guess-question"><b>${html(tip.name)}</b>, ${day(next.week)}에도 여섯 곳 중 한 곳이라도 언급할까?</p></div>
      <div>${option('yes','나온다')}${option('no','빠진다')}<small>예상은 선택 사항</small></div></div>`
  }
  function extraFindings(){
    const {b,edition:{mine,other,otherLabel,gone,nextDay},report,prediction:p}=extra
    const tallyLine=other?`나 ${mine.pair} ${mine.total}명　·　${otherLabel} ${other.pair} ${other.total}명`:''
    const versus=other&&gone?`${otherLabel} ${other.pair}에 남은 ${other.names.length}명`:''
    const guess=p?`${p.name} · 내 예상 ‘${p.guess}’`:''
    const actual=p?[`${day(b.week)} ${p.service}`,`→ ${nextDay} ${p.services.join(', ')||'0곳'}`]:[]
    const verdict=p?(p.correct?'맞혔다':'빗나갔다'):''
    return {tallyLine,versus,guess,actual,verdict,text:[tallyLine,report,versus,other?.names.join(', '),guess,actual.join(' '),verdict].filter(Boolean).join('\n')}
  }
  const dots=t=>t.length>1?`<i class="trail" role="img" aria-label="${t.map(x=>x?'있음':'없음').join(', ')}">${t.map(x=>x?'●':'○').join('')}</i>`:''
  function extraLink(){
    const q='extra='+encodeURIComponent(boardKey(extra.b))+'&p='+[...extra.pick].sort().join('')
    return online?location.origin+rootPath+'/?'+q:''
  }
  function extraScene(){
    const {b,pick,edition,rival,hunt}=extra,hunted=hunt&&printedName(b.pages.flatMap(p=>p.items).find(x=>x.slug===hunt)),first=pick&&b.pages.find(p=>p.letter===pick[0]),has=(p,x)=>p.items.some(y=>y.slug===x.slug)
    const now=pick.length===2?tally(b,pick):null,weeks=weeksOf(BOARDS,b.slug).map(x=>x.week)
    const people=(k,n)=>`<div class="folk" role="img" aria-label="${n}명 가운데 ${k}명 실림">${Array.from({length:n},(_,i)=>`<i class="${i<k?'in':''}">${glyph('person')}</i>`).join('')}<b>${k}<small>/${n}</small></b></div>`
    if(edition){
      const steady=now.kept.filter(([k])=>trail(b,k).every(Boolean)),shaky=now.kept.filter(([k])=>!trail(b,k).every(Boolean))
      const chip=([k,n])=>linked(b,n,'',dots(trail(b,k)))
      const {mine,other}=edition,{tallyLine,versus,guess,actual,verdict}=extraFindings()
      const [summary,names]=extra.report.split('\n')
      const remaining=list=>list.map(n=>linked(b,n,'kept-name')).join(', ')
      return `<section class="extra done"><div class="dateline">한빛일보 호외　${archiveLink({...b,question:'GenRank.com '+day(b.week)+' 측정'})}</div>
        <h2 tabindex="-1">${mine.total}명을 실은 호외</h2>${hunted?`<p class="duel"><b class="stamp ${now.kept.some(([k])=>k===hunt)?'ok':'no'}">${now.kept.some(([k])=>k===hunt)?'실었다':'놓쳤다'}</b> ${html(hunted)}</p>`:''}${people(mine.total,now.total)}
        ${rival?`<p class="duel"><b class="stamp ${mine.total>=other.total?'ok':'no'}">${mine.total>other.total?'내가 이겼다':mine.total===other.total?'비겼다':'친구가 이겼다'}</b> ${tallyLine}</p>`:other?`<p class="same-total">${tallyLine}</p>`:''}
        ${summary?`<div class="edition-report"><p class="byline">${html(summary).replace(/(\d+명)$/, '<b>$1</b>')}${names?`<strong>${remaining(mine.names)}</strong>`:''}</p>
          ${versus?`<p class="other-edition">${versus.replace(/(\d+명)$/, '<b>$1</b>')}${other.names.length?`<strong>${remaining(other.names)}</strong>`:''}</p>`:''}</div>`:''}
        ${guess?`<div class="prediction"><b class="stamp ${extra.prediction.correct?'ok':'no'}">${verdict}</b><p>${html(guess)}<br>${actual.map(line=>`<span>${html(line)}</span>`).join(' ')}</p></div>`:''}
        <div class="then">${action('phone',heart>=0?'은퇴한 내 기사 보기':records.length||heard?'내 인생 이어하기':'기자의 인생 시작하기','gold')}${action('extra-again','다시 고르기','plain')}</div>
        <div class="next-acts edition-tools">${action('extra-save',ic('paper')+'<b>그림으로 저장</b>')}${action('extra-dare',ic('crowd')+'<b>친구에게 도전</b>')}${action('extra-cite',ic('pen')+'<b>출처와 함께 복사</b>')}</div>
        <p class="said" role="status">${html(extra.note)}</p>
        ${weekly.view()}
        <div class="call-paper"><p class="issue-question">“${html(b.question)}”</p>
        ${weeks.length>1?`<p><b>${weeks.length}주 내내 나온 이름 ${steady.length}</b></p><div class="tiles">${steady.map(chip).join('')}</div>
        ${shaky.length?`<p><b>빠진 주가 있는 이름 ${shaky.length}</b>　발표에 쓰기 전에 눌러서 확인하세요</p><div class="tiles">${shaky.map(chip).join('')}</div>`:''}`:`<div class="tiles">${now.kept.map(chip).join('')}</div>`}
        <p><b>내가 뺀 이름 ${now.missing.length}</b></p><div class="tiles ghosts">${now.missing.map(chip).join('')}</div>${sourceFor(b)}</div>
${evidence()}</section>`}
    return `<section class="extra editor"><div class="choice-scroll"><div class="dateline">한빛일보, ${b.week===latest?edge:day(b.week)+' 호외'}</div>
      <h2 tabindex="-1">${rival?`친구는 ${tally(b,rival).kept.length}명을 실었다. 나는?`:hunted?`‘${html(hunted)}’, 두 장 안에 실을 수 있을까?`:'원고 두 장으로 몇 명을 살릴까?'}</h2><p class="ask">“${html(b.question)}”</p>
      ${extra.guided?`<p class="lead-guide">${lead.mine.total}명씩 실은 두 신문, 누가 다를까요?<br><b>${lead.mine.pair.split('').join(' + ')}</b>를 인쇄하면 <b>${lead.other.pair.split('').join(' + ')}</b>와 비교합니다.</p>`:''}
      ${guessBox(extra)}
      <div class="wire-stack">${b.pages.map(p=>{const on=pick.includes(p.letter),shade=first&&p!==first&&(on||pick.length===1),fresh=shade?p.items.filter(x=>!has(first,x)).length:0
        return `<button type="button" class="wire ${on?'placed':''}" data-job="x-${p.letter}" aria-pressed="${on}"><span class="wire-tag"><b>${p.letter}</b><span class="by">${html(p.service)}</span>${shade?`<strong class="fresh">+${fresh}명</strong>`:`<i>${ic('person','실은 사람')}${p.items.length}</i>`}</span><span class="tiles">${p.items.map(x=>tile(printedName(x),(shade&&has(first,x)?'dim ':'')+(x.slug===hunt?'want':now&&!on&&now.missing.some(([k])=>k===x.slug)?'omitted':''))).join('')}</span></button>`}).join('')}</div>
      ${sourceFor(b)}</div><div class="rack ready"><div class="forecast" role="status">${pick?`<span class="picked-pair">${pick.split('').join(' + ')}</span>`:''}${now?people(now.kept.length,now.total):`<b>${pick?'한 장 더!':'두 장을 골라요'}</b>`}</div>${action('extra-print',art('lever')+'<b>인쇄하기</b>','lever',!now)}</div></section>`
  }
  function extraPaper(){
    const t=tally(extra.b,extra.pick)
    return paperImage({date:'호외, '+extra.b.week+' 측정',headline:`${t.total}명 가운데 ${t.kept.length}명을 실은 호외`,question:extra.b.question,names:t.kept.map(x=>x[1]),missing:t.missing.map(x=>x[1]),body:extra.report,edition:extra.edition,prediction:extra.prediction,note:'여섯 장 중 두 장, 당신의 신문에는 몇 명이 남을까?',serif:getComputedStyle(stage).getPropertyValue('--title')||'serif'})
  }
  const people1={press:'오 반장',ads:'장 사장',senior:'윤서',politics:'한 의원',junior:'지우'}
  const whys={coin:'신문을 만드는 돈. 조회 100회에 1만 원을 벌고, 이름 하나에 2만 원을 써요.',heart:'독자의 믿음. 금빛 선(80)을 지키면 정기구독이 쌓이고, 빗금만큼은 호마다 식어요.',horn:'업계의 힘. 금빛 선(60)을 넘으면 탐사 지원금 12만 원을 받아요.'}
  // 돈, 신뢰, 영향력. 누르면 한 줄로 뜻을 알려 준다.
  function vitals(r,small=false){
    const reach=r.influence??35,fade=fading(r)
    const one=(k,value,bar='')=>`<button type="button" class="vital" data-job="why-${k}" aria-expanded="${why===k}">${ic(k,units[k])}<b>${value}</b>${bar}</button>`
    return `<div class="vitals ${small?'small':''}">${one('coin',r.cash+'만')}${one('heart',r.trust,`<i class="bar" style="--v:${r.trust}%;--f:${fade}%;--m:80%"></i>`)}${one('horn',reach,`<i class="bar" style="--v:${reach}%;--f:0%;--m:60%"></i>`)}</div>${why?`<p class="why" role="status">${whys[why]}</p>`:''}`
  }
  const art=k=>`<span class="prop">${deskArt(k)}</span>`
  const sourceFor=b=>`<div class="citeline">출처 ${archiveLink({...b,question:'GenRank.com API, '+b.week+' 측정'})}</div>`
  let run=recent,records=[],pageName='cover',resume='call',picked='',policy='honest',rescue='',temp=false
  // 이번 호에 펼쳐 본 조합. 처음 한 번과 교체 두 번까지다. 새로고침하거나 표지에 다녀와도 마감 시각이 되돌아가지 않게 저장한다.
  let seen=[]
  const sorted=s=>[...s].sort().join(''),reachable=letter=>seen.length<3||picked.length<2&&seen.some(s=>[...picked,letter].every(l=>s.includes(l)))
  let ad=false,contact='',dial='',memory=[],heart=-1,heard=false,busy=false,muted=false,band=null
  try{muted=localStorage.getItem('press:muted')==='1'}catch{}
  let choices=[],offer='base',evening='',follow=false
  let look=null,glance=null,ledgerOpen=false,helpOpen=false,why=''
  const decision=()=>({evening,follow,rules:12})
  const pay=()=>payReview(records,choices)
  const money=n=>n.toLocaleString('ko-KR')+'만 원'
  const book=()=>records.at(-1)||init
  const shift=()=>lifeBrief(run,records)
  const board=()=>run[records.length]
  const estimate=()=>lifeIssue(run,records,picked,policy,rescue,ad,contact,decision())
  function saveLife(){
    try{
      if(!temp)localStorage.setItem(slot,JSON.stringify({keys:run.slice(0,9).map(byId),editions:records.map(x=>[x.pair,x.policy,x.saved,x.ad,x.contact,x.decision??null]),heart,choices,evening,seen}))
    }catch{temp=true}
  }
  try{
    const data=JSON.parse(localStorage.getItem(slot))
    if(data){
      const series=data.keys.map(k=>BOARDS.find(b=>byId(b)===k&&b.revision.startsWith('api-')))
      if(series.length!==9||series.includes(undefined)||!Array.isArray(data.editions)||data.editions.length>18)throw Error()
      run=series.concat(series)
      for(const choice of data.editions){
        const r=lifeIssue(run,records,...choice)
        if(!r)throw Error()
        records.push(r)
      }
      if(records.length===18&&Number.isInteger(data.heart)&&records[data.heart])heart=data.heart
      const count=Math.floor(records.length/3)
      choices=data.choices??Array(count).fill('base')
      if(!Array.isArray(choices)||choices.length>count||choices.some((key,i)=>!payReview(records.slice(0,(i+1)*3),choices.slice(0,i)).review.offers.some(o=>o.available&&o.key===key)))throw Error()
      const pending=pay().review
      if(choices.length!==count-Number(!!pending)||pending&&(records.length%3||heart>=0))throw Error()
      if(data.evening!==undefined){
        if(!['','home','work','pending'].includes(data.evening)||data.evening&&(pending||!records.length||records.length%3||records.length===18))throw Error()
        evening=data.evening
      }
      const letters=board()?.pages.map(p=>p.letter)??[],pairs=Array.isArray(data.seen)?data.seen:[]
      if(pairs.length<=3&&new Set(pairs).size===pairs.length&&pairs.every(s=>typeof s==='string'&&s.length===2&&s[0]<s[1]&&[...s].every(l=>letters.includes(l))))seen=pairs
      if(records.length)resume=evening==='pending'?'night':heart>=0?'end':pending?'negotiation':records.length===18?'rewind':records.length%3?'street':'call'
    }
  }catch{run=recent;records=[];choices=[];evening='';heart=-1;temp=true}
  // 첫 조작 뒤에 시작하고, 장면이 바뀌면 다음 마디부터 그 장면의 곡으로 넘어간다.
  function strikeUp(ctx){
    if(band)return
    const out=ctx.createGain();out.gain.value=.9;out.connect(ctx.destination)
    let bar=0,next=ctx.currentTime+.6,mood=moodFor(pageName)
    const arrange=()=>{
      while(next<ctx.currentTime+1.5){
        if(moodFor(pageName)!==mood){mood=moodFor(pageName);bar=0}
        next=Math.max(next,ctx.currentTime+.05)
        next+=playBar(ctx,out,mood,bar++,next)
      }
    }
    arrange();band={ctx,out,timer:setInterval(arrange,400)}
  }
  function hush(){
    if(!band)return
    const {ctx,out,timer}=band
    clearInterval(timer);band=null
    out.gain.setTargetAtTime(0,ctx.currentTime,.12)
    setTimeout(()=>out.disconnect(),900)
  }
  document.addEventListener('visibilitychange',()=>{if(band)document.hidden?band.ctx.suspend():band.ctx.resume()})
  function foley(kind,seconds){
    if(stage.hidden||muted||!window.AudioContext)return
    audioContext??=new AudioContext()
    const ctx=audioContext
    if(ctx.state==='suspended')ctx.resume()
    // 연필 소리만 날 때는 음악을 시작하지 않는다
    if(kind!=='rub')strikeUp(ctx)
    playSound(ctx,ctx.destination,kind,seconds)
    if(kind==='print'){
      // 윤전기가 도는 동안 음악을 줄여 기계 소리를 앞세운다.
      const level=band.out.gain,now=ctx.currentTime
      level.setTargetAtTime(.25,now,.1);level.setTargetAtTime(.9,now+seconds+.9,.5)
    }
  }
  function cover(){
    const forecast=weekly.view()
    return `<div class="life-cover"><header><h1>기자의 <em>인생</em></h1><p class="lure">${frontPaper?'AI 답에서 사라진 이름을 찾는 신문 게임':'AI 여섯 곳의 실제 답으로 신문을 만드는 게임'}</p>
      <nav class="shortcuts" aria-label="취재 시작">${action('lookup','발표 준비')}${lead?action('lead','두 신문 비교'):''}${forecast?action('weekly',weekly.label()):''}</nav></header>
      ${rubPaper()}<div class="cover-call" aria-live="polite"></div></div>${notebook()}
      ${notice?`<p class="notice" role="status">${html(notice)}${!expected&&online?`<br>갱신에 실패하면 마지막 검산본을 보여 드려요. <a href="https://github.com/jawol8702/reporter-life-game/actions/workflows/weekly.yml" target="_blank" rel="noopener noreferrer">갱신 기록 보기</a> <img class="weekly-status" alt="주간 갱신 상태" referrerpolicy="no-referrer" src="https://github.com/jawol8702/reporter-life-game/actions/workflows/weekly.yml/badge.svg?branch=main">`:''}</p>`:''}
      ${frontPaper?`<details class="more counted"><summary>어떻게 셌나요?</summary><p>AI 서비스 여섯 곳에 주마다 한 번씩 같은 질문을 한 측정값입니다. ${day(frontPaper.from)}에는 한 곳에라도 나왔지만 ${toDay}에는 여섯 곳 어디에도 나오지 않은 이름을 비워 두었습니다. GenRank.com 원본 주소가 같으면 같은 이름으로 셌고, 표기만 달라진 이름은 비워 두지 않았습니다. 왜 사라졌는지는 이 자료로 알 수 없습니다.</p></details>`:''}
      ${forecast}${askName()}${pastShelf()}<p class="to-extra">${action('extra',edge+' 만들기','plain')}</p>
      ${evidence()}
      <div class="citeline">출처 GenRank.com API　${archiveLink({...run[0],question:"첫 원고 보기"})}　 인물 간 거래와 수입·신뢰·조회수는 게임 속 설정입니다.</div>${shelves()}`
  }
  function weekChange(from,to){
    const names=b=>new Map(b.pages.flatMap(p=>p.items).map(x=>[x.slug,printedName(x)]))
    const a=names(from),z=names(to)
    const list=(label,now,then)=>{
      const only=[...now].filter(([slug])=>!then.has(slug)).map(([,name])=>name)
      return only.length?label+'　'+joinNames(only.slice(0,3))+(only.length>3?' 외 '+(only.length-3)+'개':'')+'<br>':''
    }
    const noun=to.aliases?'표기':'이름'
    return list('새로 나온 '+noun,z,a)+list('이번 주엔 없는 '+noun,a,z)
  }
  // 새로 열리는 것만 그 호의 전화에서 한 번 그림으로 짚는다.
  const firsts={1:()=>[ic('mail'),'독자 편지가 와요',''],3:()=>[artPortrait('ads'),'광고 제안이 와요','<span class="gain plus">'+ic('coin','돈')+'↑↑</span><span class="gain minus">'+ic('heart','신뢰')+'↓↓</span>'],6:()=>[artPortrait('politics'),'가상 정치인 한 의원',''],9:()=>[artPortrait('junior'),'후배 지우 합류','']}
  // 긴 말은 첫 문장과 마지막 문장만 들려준다.
  const brisk=quote=>{const a=quote.match(/[^.?!]+[.?!]+(?:\s|$)/g)??[quote];return a.length>2?a[0].trim()+' '+a.at(-1).trim():quote}
  function call(){
    const brief=shift(),n=records.length,b=board(),old=records[n-9]
    const contract=pay(),letter=readerLetter(records)
    const priorWeek=n<9?run.slice(0,n).findLastIndex(x=>x.slug===b.slug):-1
    const person=brief.caller.includes('윤서')?'senior':brief.caller.includes('반장')?'press':brief.caller.includes('장 사장')?'ads':''
    const notes=[
      firsts[n]&&['처음',...firsts[n]()],
      deserted(book())&&['위기',ic('person'),'단골이 떠났어요. 찾는 이름을 정직하게 실으면 돌아와요',gain('heart',10)],
      old&&['다시',ic('back'),`제${n-8}호를 다시 만들어요`,''],
      old&&story?.back.length&&story.slug===b.slug&&n===9&&['실제',ic('crowd'),`${story.back.slice(0,3).map(x=>html(x.name.replace(/ 전 대통령$/,''))).join('·')}, AI 여섯 곳의 답에서도 사라졌다 돌아왔어요`,''],
      letter&&['편지',ic('mail'),`「${html(letter)}」 찾는 독자`,''],
      evening&&['어제',ic(evening==='home'?'home':'crowd'),evening==='home'?'집에서 편지를 읽었어요':'모임에 다녀왔어요',evening==='home'?gain('heart',5):gain('horn',8)],
      plateCost(n)>plateCost(n-1)&&n&&['오름',ic('paper'),`종잇값 ${plateCost(n)}만`,gain('coin',-3)],
      contract.pledge&&['약정',ic('pen'),html(contract.pledge.split(' · ')[0]),'']
    ].filter(Boolean)
    return `<div class="call-scene">
      <div class="ringing">${art('phone')}<span class="speaker">${person?artPortrait(person):''}<span>${html(brief.caller)}</span></span></div>
      <div class="call-paper"><div class="dateline">제${n+1}호, ${brief.age}세, ${html(contract.role)}</div>
      <h2 class="bubble">${html(brisk(brief.quote))}</h2>
      <div class="orders"><div class="goal-slip">${ic('target','목표')}<span>${html(brief.goal)}</span><b>${prizeTag(brief.prize)}</b></div>
      <div class="goal-slip wanted">${ic('lens','찾는 이름')}<span>${html(soughtName(run,records))}</span><b>${gain('coin',6)}</b></div></div>
      ${n?'':`<ol class="steps"><li>${ic('two')}<b>두 장 고르기</b></li><li>${ic('overlap')}<b>겹치면 손해</b></li><li>${art('lever')}<b>인쇄!</b></li></ol>`}
      ${notes.length?`<ul class="notes">${notes.map(([tag,pic,text,effect])=>`<li><em>${tag}</em>${pic}<span>${text}</span>${effect}</li>`).join('')}</ul>`:''}
      ${vitals(book())}
      ${action('answer','원고 펼치기','gold')}
      <details class="more"><summary>자세히</summary>
      <p>“${html(brief.quote)}”</p>
      ${old?`<p>제${n-8}호　<strong>${html(old.headline)}</strong><br>${old.missing.length?'그때 빠진 이름　'+joinNames(old.missing):'그때는 모두 실었어요. 오늘은 '+old.pair+' 대신 새 조합으로 「'+html(secondLead(b,records))+'」 지키기.'}<br>제${n-8}호와 같은 ${b.week} 측정 원고입니다.</p>`:''}
      ${priorWeek>=0?`<p>제${priorWeek+1}호와 같은 질문, 새 측정 주입니다. ${run[priorWeek].week} → ${b.week}<br>${weekChange(run[priorWeek],b)}그때 빠진 이름　${joinNames(records[priorWeek].missing)}</p>`:''}
      ${letter?`<p>「${html(letter)}」　${archiveLink({...run[n-1],question:run[n-1].week+' 측정 원고'})}</p>`:''}
      ${subscription(records)?`<p>정기구독료 +${subscription(records)}만 원</p>`:''}
      <div class="payline">내 연봉 ${money(contract.salary)}, 누적 성과급 ${money(contract.bonus)}
      <br>${html(contract.pledge||(n%3===0&&contract.last)||'제'+(Math.floor(n/3)*3+3)+'호 발행 후 인사평가')}</div></details>${sourceFor(b)}</div></div>`
  }
  const diff=d=>`<strong class="${d<0?'debit':'credit'}">${num(d)}</strong>`
  function forecast(r,old){
    const one=(k,name,value,d,unit='',bar='')=>`<span class="res">${ic(k,name)}<b>${value}${unit}</b><strong class="${d<0?'debit':d?'credit':''}">${num(d)}${unit}</strong>${bar}</span>`
    const bar=(from,to,mark)=>`<i class="bar grow" style="--from:${from}%;--v:${to}%;--f:0%;--m:${mark}%"></i>`,reach=r.influence??35
    return `<div class="forecast" aria-live="polite"><div class="cash-row">
      ${one('coin','돈',r.cash,r.delta,'만')}${one('heart','신뢰',r.trust,r.change,'',bar(old.trust,r.trust,80))}${one('horn','영향력',reach,r.influenceChange??0,'',bar(old.influence??35,reach,60))}</div>
      ${r.contact||r.perks.some(x=>x.startsWith('정기구독 끊김'))?`<div class="badges">${r.contact?`<span class="${r.promiseKept?'credit':'debit'}">${ic('pen')}${people1[r.contact]} 약속 ${r.promiseKept?'지킴':'어김'}</span>`:''}${r.perks.some(x=>x.startsWith('정기구독 끊김'))?`<span class="debit">${ic('paper')}구독 끊김</span>`:''}</div>`:''}</div>`
  }
  function reasons(r){
    const sum=(pattern,skip)=>r.perks.filter(x=>pattern.test(x)&&!skip?.test(x)).reduce((n,x)=>n+Number(x.match(pattern)[1].replace('−','-')),0)
    const won=/([+−-]\d+)만 원/,faith=/신뢰 ([+−-]\d+)/,ads=/광고/
    const money=[['crowd','읽은 사람',Math.round(r.views/100)],['paper','인쇄와 원고',-(r.fee?(r.plate??PLATE)+r.fee:55)],['lens','찾던 이름',r.found?6:0],['pen','취재비',(r.saved?-20:0)+sum(/취재 지원 ([+−-]\d+)만/)],['pen','약속',sum(/약속 (?:이행|불이행) 현금 ([+−-]\d+)만/)],['paper','인쇄소 정산',sum(/인쇄소 정산 ([+−-]\d+)만/)],['mail','후속 기사',r.decision?.follow?-12:0],
      ['mail','광고',r.ad?45+r.perks.filter(x=>ads.test(x)&&won.test(x)).reduce((n,x)=>n+Number(x.match(won)[1].replace('−','-')),0):0],['paper','정기구독',sum(/정기구독료 ([+−-]\d+)만/)],['target','목표',sum(/목표 달성 운영비 ([+−-]\d+)만/)]]
    const cooled=r.faded??0,trust=[['clock','식음',-cooled],['target','목표',sum(/목표 달성 신뢰 ([+−-]\d+)/)],['pen','약속',sum(/약속 (?:이행|불이행|파기)[^신]*신뢰 ([+−-]\d+)/)],['lens','찾던 이름 빠짐',sum(/찾던 이름 .*빠짐 신뢰 ([+−-]\d+)/)],['mail','독자 편지',sum(/(?:독자 편지 보류|후속란 [^신]*) ?신뢰 ([+−-]\d+)/)],['back','옛 이름',sum(/(?:옛 지면에서 .*빠짐|누락 복원) 신뢰 ([+−-]\d+)/)],['mail','광고 실망',sum(/믿던 독자의 실망 신뢰 ([+−-]\d+)/)],['crowd','돌아온 단골',sum(/돌아온 단골 신뢰 ([+−-]\d+)/)],['home','저녁',sum(/저녁에 읽은 독자 편지 신뢰 ([+−-]\d+)/)]]
    const line=(k,name,total,parts,rest,unit)=>{
      const left=total-parts.reduce((n,x)=>n+x[2],0),all=[...parts,[rest[0],rest[1],left]].filter(x=>x[2])
      return `<p class="because">${ic(k,name)}${all.sort((a,b)=>Math.abs(b[2])-Math.abs(a[2])).map(([p,t,n])=>`<span class="bit ${n<0?'minus':'plus'}">${ic(p)}${t} <b>${n<0?'−':'+'}${Math.abs(n)}</b></span>`).join('')}</p>`}
    return line('coin','돈이 변한 까닭',r.delta,money,['pen','그 밖'])+line('heart','신뢰가 변한 까닭',r.change,trust,['paper','오늘 지면'])
  }
  function ledgerMore(r,old,label){
    return `<details class="ledger-more" ${ledgerOpen?'open':''}><summary>${label==='결산'?'내역 보기':label}</summary>
      <div class="tie-row">${Object.entries(people).filter(([k])=>!['ads','politics','junior'].includes(k)||records.length+(label==='결산'?0:1)>={ads:4,politics:7,junior:10}[k]).map(([k,v])=>`<span>${v}　${label==='결산'?num(old.ties[k])+' → ':''}${diff(r.ties[k])}</span>`).join('')}</div>
      ${r.views?`<div class="cost-line">조회 수익 +${Math.round(r.views/100)}만　인쇄 −${r.fee?(r.plate??PLATE)+'만　원고료 −'+r.fee:55}만${r.found?'　찾던 이름 +6만':''}${r.ad?'　광고 +45만':''}${r.saved?'　취재 −20만':''}</div>`:''}
      ${r.perks.length?`<small>${r.perks.map(html).join(', ')}</small>`:''}</details>`
  }
  const artPortrait=id=>`<span class="portrait">${portraitArt(id)}</span>`
  // 인쇄 전에는 방향만 보여 준다. 숫자를 다 보여 주면 전부 눌러 보고 큰 값을 고르게 된다.
  const drift=(d,big)=>`<b role="img" class="${d<0?'debit':d?'credit':''}" aria-label="${!d?'그대로':(Math.abs(d)>=big?'크게 ':'조금 ')+(d<0?'내림':'오름')}">${!d?'→':(d<0?'↓':'↑').repeat(Math.abs(d)>=big?2:1)}</b>`
  const unsure=goal=>/조회|현금/.test(goal)
  // 인쇄소 약속은 발행해야 알 수 있으므로, 화살표는 그 약속을 뺀 계산(hint)으로 그린다.
  function outlook(r,brief,hint){
    const goal=unsure(brief.goal)?['목표는 인쇄해 봐야','wait']:r.met?['목표 달성','ok']:['목표 미달','no']
    const mark=(k,name,yes,good,bad)=>`<span class="${yes?'credit':'debit'}">${ic(k,name)}${yes?good:bad}</span>`
    return `<div class="forecast" aria-live="polite"><div class="cash-row"><b class="stamp ${goal[1]}">${goal[0]}</b>
      <span>${ic('coin','돈')}${drift(hint.delta,20)}</span><span>${ic('heart','신뢰')}${drift(hint.change,10)}</span><span>${ic('horn','영향력')}${drift(hint.influenceChange??0,8)}</span>
      ${mark('lens','찾는 이름',r.found,'실림','빠짐')}${r.contact?(r.contact==='press'?`<span>${people1.press} 약속 <b>인쇄 뒤 확인</b></span>`:mark('pen','약속',r.promiseKept,people1[r.contact]+' 약속 지킴',people1[r.contact]+' 약속 어김')):''}${r.perks.some(x=>x.startsWith('정기구독 끊김'))?`<span class="debit">${ic('paper','구독')}끊김</span>`:''}</div>`
  }
  function desk(){
    const n=records.length,brief=shift(),b=board(),{ban}=pressFacts(b),prev=book()
    const full=picked.length===2,secret=contact==='press'?'':contact
    const letter=readerLetter(records),clash=rivalCalls(n+1),lead=secondLead(b,records)
    const old=records[n-9]
    const sought=soughtName(run,records)
    const singled=new Set(b.pages.flatMap(p=>p.items.filter(x=>!b.pages.some(q=>q!==p&&q.items.some(y=>y.slug===x.slug))).map(x=>x.slug)))
    const check=full&&lifeIssue(run,records,picked,'honest')
    let r=full&&estimate()
    if(full&&!r){policy='honest';rescue='';r=estimate()}
    const key=full&&[r.pair,policy,r.saved,ad,contact,follow].join('/')
    if(full&&look?.key!==key){glance=look;look={key,r}}
    const since=full&&glance?.r
    const overlap=full&&b.pages.filter(p=>picked.includes(p.letter)).reduce((n,p)=>n+p.items.length,0)-check.kept.length
    const chosenPages=full?b.pages.filter(p=>picked.includes(p.letter)):[]
    const twice=full?chosenPages[0].items.filter(x=>chosenPages[1].items.some(y=>y.slug===x.slug)).map(printedName):[]
    const gained=since?r.kept.filter(x=>!since.kept.includes(x)):[],lost=since?since.kept.filter(x=>!r.kept.includes(x)):[]
    // 여섯 원고에 다 있는 이름은 무엇을 골라도 실린다. 한데 모아 고를 때 볼 이름만 남긴다.
    const common=new Set(b.pages[0].items.map(x=>x.slug).filter(k=>b.pages.every(p=>p.items.some(x=>x.slug===k))))
    const kin=slug=>b.pages.flatMap(p=>p.items).find(x=>x.slug===slug)
    const has=(p,x)=>p.items.some(y=>y.slug===x.slug)
    // 한 장을 고르면 그 장과 겹치는 이름은 흐려지고, 새로 실리는 사람 수가 뜬다.
    const base=picked&&b.pages.find(p=>p.letter===picked[0])
    const pages=b.pages.map(p=>{
      const letter=p.letter,chosen=picked.includes(letter),shade=base&&p!==base&&(chosen||picked.length===1)
      const fresh=shade?p.items.filter(x=>!has(base,x)).length:0
      // 두 장을 고른 뒤 남은 원고에는 바꾸면 새로 얻을 이름만 둔다.
      const spare=full&&!chosen,shownItems=p.items.filter(x=>!common.has(x.slug)&&!(spare&&check.kept.includes(printedName(x))))
      const names=shownItems.map(x=>{const name=printedName(x)
        return tile(name,[singled.has(x.slug)?'solo':'',name===sought?'want':'',old?.missing.includes(name)?'again':'',shade&&has(base,x)?'dim':''].join(' '))}).join('')
      return `<button type="button" data-job="${letter}" aria-pressed="${chosen}" ${chosen||reachable(letter)?'':'disabled'} class="wire ${chosen?'placed':''}">
        <span class="wire-tag"><b>${letter}</b><span class="by">${html(p.service)}</span>${shade?`<strong class="fresh">+${fresh}명</strong>`:`<i>${ic('person','실은 사람')}${p.items.length}　${ic('coin','원고료')}${FEE*p.items.length}</i>`}</span>
        <span class="tiles">${names}${spare?names?'':'<span class="same">새 이름 없음</span>':common.size?`<span class="same">공통 ${common.size}</span>`:''}</span>${n>=3&&letter===ban?'<em class="banned">장 사장이 빼래요</em>':''}</button>`
    }).join('')
    const slots=[0,1].map(i=>`<button type="button" class="typeslot" data-job="slot${i}" aria-label="${picked[i]?picked[i]+' 원고 빼기':i+1+'번 칸, 비어 있음'}">${picked[i]?`<b>${picked[i]}</b> ×`:'＋'}</button>`).join('')
    const policies=Object.entries(marks).map(([k,v],i)=>{
      const alt=full&&lifeIssue(run,records,picked,k,'',ad,secret,decision())
      const help=['사실만',full?(prev.cash<20?'20만 필요':'빠진 이름 없음'):'한 명 더','큰 제목'][i]
      return action(k,`${art(['pen','lens','type'][i])}<b>${v}</b><small>${alt?ic('coin','돈')+drift(alt.delta,20)+' '+ic('heart','신뢰')+drift(alt.change,10):help}</small>`,'tool '+(policy===k?'chosen':''),!alt)
    }).join('')
    const pact=full&&pay().pledge&&payReview([...records,r],choices)
    const ahead=(pact?`<div class="pact">약정　${html((pact.pledge||pact.review.settled).split(' · ')[0])}</div>`:'')
    // 휴대폰에서는 두 장을 고르면 취재 수첩을 접어 결과가 원고 바로 아래에 오게 한다.
    const fold=full&&matchMedia('(max-width:700px)').matches
    const offer=adOffer(records),hurt=16+adHurt(prev),out=full?r.missing.filter(x=>!r.displaced.includes(x)):[]
    const total=full?r.kept.length+r.missing.length:0
    const ghosts=full?check.missing:[]
    const row=(k,a,cls,more='')=>a.length?`<p class="${cls}"><b>${k}</b>${a.map(x=>tile(x)).join('')}${more}</p>`:''
    return `<div class="folio-top">${vitals(prev,true)}<strong class="mission"><span class="folio-no">제${n+1}호</span>${ic('target','목표')}<span class="goal-name">${html(brief.goal)}</span>${prizeTag(brief.prize)}</strong>
    ${full?`<nav class="desk-jump" aria-label="편집대 이동">${action('to-copy','↑ 원고')}<small>실림 ${r.kept.length}, 빠짐 ${r.missing.length}</small>${action('to-print','↓ 인쇄대')}</nav>`:''}</div>
    ${pay().pledge&&!fold?`<div class="promise-line">${ic('pen','약정')}${html(pay().pledge.split(' · ')[0])}</div>`:''}
    <div class="workspace"><section class="wires"><h2>${html(b.question)}</h2>
    ${n?'':'<p>덜 겹치는 두 장을 골라요.</p>'}${b.aliases?'<p class="variant-note">직함이 붙은 이름은 따로 세요.</p>':''}
    ${old?`<p class="old-copy">${ic('back','다시 만들기')}${lead?`${old.pair} 말고 다른 조합으로 <b>${html(lead)}</b> 지키기`:`되살릴 이름 ${old.missing.slice(0,4).map(x=>tile(x,'again')).join('')}${old.missing.length>4?` 외 ${old.missing.length-4}`:''}`}</p>`:''}
    <p class="sought">${ic('lens','찾는 이름')}<b>${html(sought)}</b>${gain('coin',6)}${gain('heart',-6)}</p>
    <div class="wire-stack">${pages}</div>
    ${common.size&&!fold?`<details class="common"><summary>공통 이름 ${common.size}</summary>${[...common].map(k=>tile(printedName(kin(k)))).join('')}</details>`:''}${sourceFor(b)}
    <details class="helpers" ${!fold||helpOpen?'open':''}><summary ${fold?'':'hidden'}>${ic('pen')}${contact?people1[contact]+' 약속 중':clash?`${people1[clash[0]]} ↔ ${people1[clash[1]]}`:'도움 청하기'}</summary>
    ${clash?`<div class="rivalry"><b>오늘은 한 사람만</b> ${people1[clash[0]]} ↔ ${people1[clash[1]]}</div>`:''}
    <div class="address-list">${contactsFor(records).map(c=>action('call-'+c.id,artPortrait(c.id)+'<span>'+html(people1[c.id])+'</span>'+gain(c.unit==='현금'?'coin':'heart',c.reward),(c.id===contact?'selected-friend ':'')+(clash?.slice(0,2).includes(c.id)?'opposing':''))).join('')}</div></details></section>
    <section class="typesetter"><div class="chase">${slots}</div>
    ${seen.length?`<p class="seen"><span class="deadline h${4-seen.length}"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13.5"/><path class="hour" d="M16 16V9"/><path class="minute" d="M16 16V5.5"/></svg><b>마감 ${4-seen.length}시간 전</b></span>${seen.length>2?'교체 끝':''}${seen.length>1?seen.map(s=>action('swap-'+s,s,s===sorted(picked)?'on':'')).join(''):''}</p>`:''}
    <div class="galley">${full?`<h3>${headline(r.headline)}</h3>
      <div class="folk" role="img" aria-label="${total}명 가운데 ${r.kept.length}명 실림">${Array.from({length:total},(_,i)=>`<i class="${i<r.kept.length?'in':''}">${glyph('person')}</i>`).join('')}<b>${r.kept.length}<small>/${total}</small></b></div>
      <p class="sum">${overlap?`${ic('overlap')}겹친 ${overlap}`:''} ${gain('coin',-r.fee)}</p>
      ${gained.length||lost.length?`<div class="since-names">${row('얻음',gained,'got')}${row('잃음',lost,'gone')}</div>`:''}
      ${old&&(gained.length||lost.length)?`<p class="sum old-count">${ic('back')}되살림 ${r.echo.length}　밀어냄 ${r.displaced.length}${r.displaced.length?gain('heart',-Math.min(18,6*r.displaced.length)):''}</p>`:
      row('되살림',old?r.echo:[],'got')+row('밀어냄',r.displaced,'gone',gain('heart',-Math.min(18,6*r.displaced.length)))}
      ${policy==='lens'?`<div class="pick-ghost" role="group" aria-label="취재로 살릴 이름"><b>${ic('lens')}살릴 한 명</b>${ghosts.map((x,i)=>action('rescue-'+i,html(x),'tile '+(r.saved===x?'on':''))).join('')}</div>`:gained.length||lost.length?'':row('빠짐',out,'ghosts')}`:
      `<h3>${picked?'한 장 더!':'오늘의 1면'}</h3><p class="hint">${ic('overlap')}겹친 이름은 한 번만 실려요</p>`}</div>
    <div class="toolshelf">${policies}</div>
    ${n<3||policy==='lens'?`<p class="style-note" aria-live="polite">${styles[policy]}</p>`:''}
    ${n>=3?`<div class="deal">${action('ad',art('bribe')+`<b>${offer}만</b><small>${ad?'계약 취소':'광고 받기'}</small>`,'accept'+(ad?' chosen':''),picked.includes(ban))}
      <div>${adCut(prev)?`<q>${['읽는 사람이 줄었잖습니까.','지난번 광고엔 전화 한 통 없었습니다.','제 이름 거는 것도 민망해집니다.','종이가 아까울 지경입니다.'][adWorn(records)/8]}</q>`:adHurt(prev)>=10?'<q>믿는 독자가 많으니 더 드리죠.</q>':''}<span>${gain('heart',-hurt)}${subscription(records)?`<span class="gain minus">${ic('paper','구독')}끊김</span>`:''}</span><small>${picked.includes(ban)?ban+'를 빼면 받을 수 있어요':ad?'광고 계약 중':contact==='ads'?'눌러야 약속을 지켜요':''}</small></div></div>`:''}
    ${letter?`<div class="letter-row">${action('follow',`${ic('mail','독자 편지')}<span>「${html(letter)}」<br><b>${follow?'✓ 후속 기사 싣기':'후속 기사 싣기'}</b></span><span>${gain('coin',-12)}${gain('heart',6)}${gain('horn',-3)}</span>`,follow?'on':'')}${follow?'':`<small>미루면 ${gain('heart',-6)}${gain('horn',2)}</small>`}</div>`:''}
    <div class="rack ${full?'ready':''}">${full?outlook(r,brief,secret===contact?r:lifeIssue(run,records,picked,policy,rescue,ad,secret,decision()))+ahead+'</div>':'<div class="forecast"><div class="cash-row"><b>두 장을 골라요</b></div></div>'}
    ${action('print',art('lever')+'<b>인쇄하기</b>','lever',!full)}</div>
    ${n>2?'':`<small>${!full?'새 조합을 펼칠 때마다 마감이 한 시간씩 다가와요.':'정확한 숫자는 인쇄하면 나와요.'}</small>`}
    ${ledgerMore({...prev,contact:'',views:0,perks:[]},prev,'인맥')}
    <details><summary>계산법</summary><dl class="how">
      <dt>돈</dt><dd>조회 100회당 1만 원을 법니다. 인쇄비는 25만 원이고 10·13·16호에 3만 원씩 오릅니다. 원고료는 두 장에 적힌 이름 하나당 2만 원이고 겹친 이름에도 나갑니다. 찾는 이름을 실으면 6만 원을 더 법니다. 적자여도 계속할 수 있습니다.</dd>
      <dt>신뢰</dt><dd>판매와 승진에 쓰입니다. 60을 넘는 신뢰는 호마다 넘는 몫의 절반씩 식습니다. 찾는 이름이 빠지면 −6, 옛 지면에서 밀어낸 이름마다 −6(최대 −18)입니다. 신뢰가 20 아래일 때 광고와 자극적 제목 없이 찾는 이름을 실으면 단골이 돌아와 +10입니다.</dd>
      <dt>정기구독</dt><dd>신뢰 80 이상에 광고와 자극적 제목 없이 낸 호가 이어지면 다음 호부터 3만 원씩, 최대 15만 원까지 붙습니다. 끊기면 처음부터 다시 쌓습니다.</dd>
      <dt>기사 방식</dt><dd>탐사는 20만 원으로 빠진 이름 하나를 더 싣습니다. 자극적 제목은 조회 3천 회를 더 얻고 신뢰를 크게 잃습니다. 최근 세 호에 쓴 횟수마다 신뢰 −5와 조회 −900회가 더 붙습니다. 신뢰가 20 아래면 조회가 1,500회씩 빠집니다.</dd>
      <dt>광고</dt><dd>신뢰가 50을 넘으면 넘는 몫의 절반을 더 잃고, 그 1점마다 1만 원을 더 받습니다. 신뢰가 20 아래면 30만 원이 깎이고, 최근 세 호에 받은 광고마다 8만 원씩 더 깎입니다.</dd>
      <dt>영향력</dt><dd>광고 +7, 자극적 제목 +8, 탐사 +4, 약속 이행 +4, 파기 −6이고 10호부터 호마다 −6입니다. 앞 호에 60 이상이면 10을 쓰고 탐사 지원금 12만 원을 받습니다.</dd>
      <dt>사람</dt><dd>최근 세 호에 부탁한 횟수마다 보상이 4씩 줄고, 세 호를 쉬면 돌아옵니다. 인맥은 −3부터 +3까지이며 다음 호 인쇄비와 취재비를 최대 5만 원, 광고비를 최대 10만 원 바꿉니다. 약속으로 얻은 신뢰가 100을 넘으면 1점에 1만 원씩 신문이 더 팔립니다.</dd></dl></details></section></div>`
  }
  function edition(i){
    const r=records[i],b=run[i],bio=lifeBrief(run,records.slice(0,i))
    return `<article class="cutting">
      <div class="cut-date">한빛일보　 /　 제${i+1}호　　${bio.age}세, ${payReview(records.slice(0,i),choices).role}</div>
      <h2>${headline(r.headline)}</h2><p>${html(b.question)}</p>
      <div class="cut-names">${r.kept.map(x=>linked(b,x,r.echo.includes(x)&&i>=9?'again':x===r.saved?'want':'')).join('')}</div>
      <p class="ghosts"><b>빠진 이름</b>${r.missing.length?r.missing.map(x=>linked(b,x,r.displaced.includes(x)?'gone':'')).join(''):'　없음'}</p>
      <p><b>${r.pair}, ${marks[r.policy]}${r.ad?", 광고 수락":""}</b>　조회 ${r.views.toLocaleString('ko-KR')}회</p>
      ${i>=9&&r.echo.length?`<p class="recovered">${ic('back')}제${i-8}호에서 되살림　${r.echo.map(name=>{
        const from=b.pages.filter(p=>r.pair.includes(p.letter)&&p.items.some(x=>printedName(x)===name)).map(p=>p.letter)
        return html(name)+' ('+(from.join('·')||'추가 취재')+')'
      }).join(', ')}</p>`:''}
      ${r.letter?`<div class="follow-cut"><b>독자 편지 ${r.decision.follow?'답함':'미룸'}</b>　${html(r.letter)}, ${archiveLink({...run[i-1],question:run[i-1].week+' 측정 원고'})}</div>`:''}
      ${sourceFor(b)}</article>`
  }
  function readerLine(i,r){
    // 되살린 이름을 알아보는 장면은 한 호 걸러 먼저 나온다. 10호는 늘 그 장면이다.
    const homecoming=i>=9&&i%2&&r.echo.length
    if(!homecoming&&r.sought&&!r.found)return ['“${who} 기사는 없어요?” 손님이 끝장까지 넘겨 보고 돌아선다.','“${who} 나온다더니.” 단골이 신문을 도로 접는다.','순자 씨가 고개를 젓는다. “${who} 찾는 손님이 셋이나 그냥 갔어.”','학생이 이름을 손가락으로 짚어 내려가다 멈춘다. “${who}… 없어요.”'][i%4].replaceAll('${who}','「'+html(r.sought)+'」')
    // 편지에 답하지 않아 신뢰가 내려갔으면 다른 칭찬보다 그 이유를 먼저 말한다.
    const unanswered=r.letter&&!r.decision.follow&&(r.mood==='cold'||r.change<0)
    if(r.regained)return [`“한빛일보, 오랜만에 한 부 줘요.” 손님이 「${html(r.sought)}」 기사를 먼저 편다.`,`발길을 끊었던 단골이 멈춰 선다. “「${html(r.sought)}」, 이제 제대로 쓰네.”`][i%2]
    if(!homecoming&&r.sought&&r.found&&i%2&&r.mood!=='cold'&&!unanswered)return ['“「${who}」 여기 있다!” 손님이 두 부를 집는다.','「${who}」 기사를 오려 가려고 단골이 가위를 빌린다.','순자 씨가 접어 둔 면을 편다. “「${who}」 찾던 손님 거야.”','“「${who}」 읽으려고 한 정거장 먼저 내렸어요.”'][(i>>1)%4].replaceAll('${who}',html(r.sought))
    if(!homecoming&&r.decision?.rules>=3&&subscription(records.slice(0,i))&&!subscription(records.slice(0,i+1)))return '순자 씨가 구독 장부에 줄을 긋는다. '+(r.ad?'“광고 싣는 신문은 안 받겠대.”':r.policy==='type'?'“제목 장사할 줄은 몰랐다며 끊는대.”':'“예전만 못하다고, 당분간 쉬겠대.”')
    const name=html(r.echo[0]||r.saved||r.missing[0]||r.kept[0])
    const {ban}=pressFacts(run[i]),views=r.views.toLocaleString('ko-KR')
    // 같은 원고를 다시 만나는 9호 뒤에도 다른 대사가 나오도록 한 칸 민다.
    const turn=lines=>lines[(i+Math.floor(i/9))%lines.length]
    if(i>=9&&r.echo.length)return turn([`“${name}… 제${i-8}호엔 없었죠. 이번엔 오려 둘게요.”`,`학생이 제${i-8}호를 꺼내 나란히 편다. “${name}, 이제야 실렸네요.”`,`“${name} 기사 기다렸어요.” 단골이 제${i-8}호 옆에 오늘 신문을 끼운다.`])
    if(r.rewrite!==undefined){
      const lead=html(secondLead(run[i],records.slice(0,i)))
      if(r.rewrite)return turn([`“두 장을 바꿔도 「${lead}」 이야기는 지켰네요.”`,`“제${i-8}호랑 다른 원고인데 「${lead}」 이야기가 또 있어요.” 학생이 두 신문을 겹쳐 본다.`])
      return r.pair===records[i-9].pair?turn([`“제${i-8}호의 ${r.pair} 원고 그대로군요. 달라진 이야기도 듣고 싶어요.”`,`“이 신문, 집에 있는 것 같은데.” 단골이 제${i-8}호 날짜를 떠올린다.`,`순자 씨가 제${i-8}호를 옆에 놓는다. “원고 두 장이 똑같네?”`]):
        turn([`“새 지면을 보니 「${lead}」 이야기가 빠졌네요.”`,`“제${i-8}호에선 「${lead}」 기사부터 읽었는데.” 단골이 끝장까지 넘긴다.`])
    }
    if(r.decision?.follow)return turn([`“${html(r.letter)}, 어제 못 읽었던 이야기예요.” 독자가 후속란에 밑줄을 긋는다.`,`“편지 보낸 게 저예요.” 학생이 후속란의 「${html(r.letter)}」 기사를 가리킨다.`,`순자 씨가 후속란을 접어 건넨다. “「${html(r.letter)}」 찾던 손님 몫이야.”`])
    if(r.ad&&r.trust<20)return turn(['가판대 앞이 한산하다. 바람이 광고 면만 넘긴다.','“광고 전단인 줄 알았어요.” 행인이 신문을 도로 내려놓는다.','순자 씨가 묶음을 풀지 않는다. “어제 것도 그대로 남았어.”',`“여기 ${ban} 원고도 있었다면서요?” 묻던 학생이 다른 신문을 집는다.`])
    if(r.ad)return turn([`“${ban} 원고는 왜 빠졌어요?” 단골이 광고 면을 접는다.`,'순자 씨가 광고 면을 빼고 건넨다. “다들 이것부터 버리더라고.”',`“광고 다음 장에 ${ban} 원고가 있을 줄 알았는데.” 학생이 끝장까지 넘긴다.`])
    if(r.policy==='type'){
      const loud=records.slice(Math.max(0,i-3),i).filter(x=>x.policy==='type').length
      return loud>1?turn([`조회 ${views}회. “또 이런 제목이네.” 손님 절반이 그냥 지나친다.`,`조회 ${views}회. “지난번에도 속았는데요.” 단골이 제목만 읽고 돌아선다.`,`조회 ${views}회. 순자 씨가 고개를 젓는다. “글자만 커지고 손님은 줄어.”`]):
        turn([`조회 ${views}회. “제목 보고 왔는데, 다음 호까지 살지는 모르겠어요.”`,`조회 ${views}회. 가판대 앞에 사람이 몰렸다가 금세 흩어진다.`,`조회 ${views}회. “제목만큼 놀랄 일은 아니던데요?” 학생이 웃는다.`])
    }
    if(r.saved)return turn([`“${html(r.saved)} 부분도 나왔네요. 취재해 준 기자님께 전해 주세요.”`,`“다른 신문엔 「${html(r.saved)}」 기사가 없던데요.” 단골이 두 부를 산다.`,`학생이 「${html(r.saved)}」 기사를 수첩에 옮겨 적는다.`])
    if(r.echo.length)return r.kept.includes(r.echo[0])?`“지난번에 찾던 ${name}, 여기 있네요.”`:`“${name}… 이번에도 없군요.” 단골이 두 번 더 지면을 훑는다.`
    if(i>=9&&r.displaced.length)return turn([`“${html(r.displaced[0])}, 예전엔 이 지면에서 봤는데….” 순자 씨가 옛 신문을 꺼낸다.`,`“제${i-8}호에 있던 ${html(r.displaced[0])} 이야기는 어디 갔어요?”`])
    if(i===8)return '“이제 이 동네에선 기자님 이름도 다 알아요.” 순자 씨가 내 이름을 짚는다.'
    if(i===11)return '학생 둘이 신문을 나눠 든다. “읽고 나면 나도 빌려 줘.”'
    if(unanswered)return turn([`“편지에 「${html(r.letter)}」 이야기를 부탁했는데, 답이 없네요.” 손님이 신문을 도로 놓는다.`,`순자 씨가 편지 한 통을 내민다. “「${html(r.letter)}」 기다리던 손님이 그냥 갔어.”`])
    if(r.mood==='cold')return turn(['단골이 신문을 제자리에 놓는다. “기다린 기사는 이게 아닌데…”',r.missing.length?`“${name} 이야기는 다음에 나오나요?” 손님이 빈손으로 돌아선다.`:'손님이 1면을 훑고는 말없이 돌아선다.','순자 씨가 남은 부수를 센다. “오늘은 좀 남네.”'])
    if(r.mood==='quiet')return turn([`“${name} 이야기를 찾고 있는데요.” 단골이 신문을 펼친다.`,'출근길 손님이 말없이 동전을 놓고 한 부를 집어 간다.','“늘 보던 걸로 한 부요.” 단골이 지갑을 꺼낸다.'])
    return turn(['순자 씨가 신문 두 부를 꺼낸다. “한 부는 저 학생 몫이야.”','“오늘은 한 부 더 주세요. 집에서도 같이 읽게요.”','“방금 마지막 한 부 나갔어.” 순자 씨가 빈 매대를 두드린다.'])
  }
  function street(){
    const i=records.length-1,r=book(),before=records[i-1]||init
    const voice=readerLine(i,r)
    return `<div class="newsstand">
    <div class="street-art">${streetScene(r.mood,i+1)}<p>${voice}</p></div>
    <div class="street-bottom"><section>
    <h2 class="stamp ${r.met?'ok':'no'}">${r.met?'목표 달성':'목표 미달'}</h2>
    <p class="made">${ic('target')}${html(lifeBrief(run,records.slice(0,i),r.decision?.rules??1).goal)}</p>
    ${r.sought?`<p class="made ${r.found?'credit':'debit'}">${ic('lens')}${html(r.sought)} ${r.found?'실음':'놓침'}</p>`:''}
    <p class="made">${ic('person')}실은 이름 ${r.kept.length}/${r.kept.length+r.missing.length}${r.saved?' (탐사 1명 포함)':''}</p>
    ${forecast(r,before)}${reasons(r)}
    ${action('next',pay().review?(i===17?'은퇴 성과급 받기':'연봉 협상'):`다음 전화 받기 (${shift().age}세)`,'gold')}${ledgerMore(r,before,'결산')}</section>
    <details class="unfold" ${matchMedia('(max-width:700px)').matches?'':'open'}><summary>${ic('paper')}오늘 신문 펼치기</summary>${edition(i)}<div class="next-acts">${action('page-save',ic('paper')+'<b>1면 저장</b>')}${action('page-dare',ic('crowd')+'<b>같은 원고로 도전</b>')}</div><p class="said" role="status"></p></details></div></div>`
  }
  function night(){
    const {salary,last}=pay(),n=records.length
    const tier=salary>=3800?2:salary>=3450?1:0
    const room=['옥탑방','골목 안 작은 집','강이 보이는 집'][tier]
    const line=['이삿짐도 못 풀었는데 현관에 독자 편지가 쌓였다.','전화기 옆, 식탁에 국 두 그릇이 식는다.','닫힌 문 아래로 아이가 그린 내 얼굴이 보인다.','책장 한 칸이 독자들의 편지로 가득하다.','내일이면 마지막 세 호가 시작된다. 집으로 가는 버스가 온다.'][n/3-1]
    const flat=Array.from({length:10},(_,i)=>`<path fill="${i%3?'#152d34':'#294047'}" d="M${i*60} 280v-${60+(i*43)%134}h61V280Z"/><path stroke="#e6b969" stroke-width="9" stroke-dasharray="8 10" d="M${i*60+8} ${234-(i*43)%134}h44"/>`).join('')
    return `<div class="call-scene after-hours"><div>
      <svg viewBox="0 0 600 414" role="img" aria-label="${room}에서 바라본 밤 풍경과 식탁">
      <rect width="600" height="414" fill="#132323"/><rect x="21" y="18" width="558" height="307" fill="${['#636053','#596173','#455777'][tier]}"/>
      <path stroke="#d0cdb8" d="M74 72h2m148-32h2m89 35h2m102-24h2m89 19h2" stroke-width="4"/>
      ${flat}<path fill="#112427" d="M0 0h22v315H0zM578 0h22v315h-22zM289 0h18v300h-18zM0 270h600v60H0z"/>
      ${tier===2?'<path fill="#53706f" d="M22 252h556v35H22z"/><path stroke="#ddd9c0" stroke-width="3" stroke-dasharray="12 17 2" d="M100 269h395m-427 8h335"/>':''}
      <path fill="#5c584b" d="M0 318h600v96H0z"/><path fill="#d39d62" d="M0 313h600v8H0z"/>
      <g transform="rotate(-7 248 361)"><path fill="#dcdac7" d="M140 322h202v76H140z"/><path fill="none" stroke="#9e9982" stroke-width="3" d="M140 322l101 44 101-44"/><path fill="#a1484b" d="M302 329h27v21h-27z"/></g>
      <path fill="#c8c5b5" d="M382 288h77v67q-38 19-77 0z"/><path fill="none" stroke="#c8c5b5" stroke-width="10" d="M458 302q58 4 0 40"/>
      <ellipse fill="#33312a" cx="421" cy="289" rx="38" ry="9"/><path class="steam" d="M413 265q-17-18 0-34t0-34m19 66q-12-12 0-24" stroke="#e8e6d8" stroke-width="5" fill="none"/>
      <path fill="#e1ae65" d="M62 20h6v126H62zM18 140h93l35 51H0z"/><path fill="#eae8d6" d="M40 191h63q-30 35-63 0"/></svg>
      <div class="dateline">${room}, 연봉 ${money(salary)}</div></div>
      <section><div class="dateline">제${n}호 퇴근길, ${html(last.split(' · ')[0].replace(/^\d+호 /,''))}</div>
      <h2>오늘은 어디로 갈까?</h2><p>${line}</p>
      <div class="ways">${action('night-home',ic('home')+'<b>집에서 편지 읽기</b>'+gain('heart',5),'night-option')}
      ${action('night-work',ic('crowd')+'<b>취재처 모임</b>'+gain('horn',8),'night-option')}</div>${vitals(book())}</section></div>`
  }
  function negotiation(){
    const n=records.length,final=n===18,{salary,review}=pay()
    // 마지막에는 뒤에 걸 호가 없어 고를 이유가 없다. 이뤄 온 실적으로 받을 수 있는 가장 큰 금액을 준다.
    const offers=final?[review.offers.filter(o=>o.available).reduce((a,b)=>b.amount>a.amount?b:a)]:review.offers
    if(final)offer=offers[0].key
    const selected=offers.find(x=>x.key===offer)
    const heading=final?'은퇴 성과급':'연봉'
    return `<section class="negotiation">
      <div class="contract-sheet"><div class="dateline">한빛일보, 인사부 제${n}호</div>
      <h2>${heading}${final?'':' 협상'} <span>${review.promoted?'승진':'승진 보류'}, ${review.role}</span></h2>
      ${review.settled?`<p class="settled ${review.settled.includes('미달')?'debit':'credit'}">${ic('pen')}지난 계약　${html(review.settled)}</p>`:''}
      <ul class="tests" aria-label="승진 심사">${[[ic('heart','신뢰'),review.facts.trust,review.facts.threshold],[ic('target','목표'),review.facts.goals,2],[ic('lens','약속과 탐사'),review.facts.extra,1]].map(([pic,have,need])=>`<li class="${have>=need||need===1&&review.facts.goals===3?'ok':'no'}">${pic}<b>${have}</b><small>/${need}</small></li>`).join('')}</ul>
      <div class="goal-slip pay"><span>연봉 ${money(salary)}</span><b>성과급 +${money(review.bonus)}</b></div>
      ${final?'<p>이뤄 온 실적 가운데 가장 큰 금액이에요.</p>':'<p>지금 받을까, 걸어 볼까?</p>'}
      <div class="offers">${offers.map(o=>`<button type="button" class="offer" data-job="offer-${o.key}" aria-pressed="${offer===o.key}" ${o.available?'':'disabled'}>
      ${ic({base:'pen',story:final?'lens':'coin',sales:final?'coin':'lens'}[o.key])}<b>${final||o.key==='base'?o.commitment:o.commitment.replace(' 약정','')}${!o.available?'　조건 미달':offer===o.key?'　✓':''}</b><strong>+${money(o.amount)}</strong><span>${final||o.key==='base'?'바로 확정':'세 호 안에 두 번, 못 하면 0'+(o.key==='sales'?', 후속란 제외':'')}</span></button>`).join('')}</div>
      <details class="why-offer"><summary>심사와 계산 자세히</summary><p class="review-reason">${html(review.reason)}</p><p>한 호마다 목표 달성과 탐사·누락 복원은 10만 원, 흑자와 약속 이행은 5만 원입니다. 최고 조회수는 1천 회당 5만 원입니다. 탐사 약정에 후속란은 들어가지 않습니다(후속란 제외).</p>${offers.map(o=>`<p><b>${final?o.commitment:o.title}</b>　${html(o.evidence)}</p>`).join('')}</details>
      <div class="sign-row" aria-live="polite"><b>${final?'은퇴 성과급 +'+money(selected.amount):'연봉 '+money(salary+selected.amount)+(offer==='base'?' 확정':' 도전')}</b>
      ${action('sign',final?'성과급 받고 은퇴하기':selected.commitment+' 서명','gold')}</div></div>
      <div class="citeline">출처 GenRank.com API　${run.slice(n-3,n).map((b,i)=>archiveLink({...b,question:(n-2+i)+'호, '+b.week+' 측정'})).join('　')}　개인 보상은 신문사 운영비와 별개입니다.</div></section>`
  }
  const memoir=i=>{
    const r=records[i]
    return i>=9&&r.echo.length?'제'+(i-8)+'호에서 빠졌던 「'+joinNames(r.echo)+'」 복원에 성공한 밤.':r.ad?'서랍 속에 남은 누런 봉투 하나.':r.saved?'「'+html(r.saved)+'」 기사를 살린 밤.':r.contact?html(people[r.contact])+(r.promiseKept?' 약속을 지킨 밤.':' 약속을 어긴 밤.'):r.met?'마감 전에 편집 목표를 이뤘다.':'다른 기사를 택했다.'
  }
  // 되돌아볼 세 밤: 마지막 호, 첫 광고를 받았거나 창간호를 되살린 밤, 창간호.
  function turningPoints(){
    const firstDeal=records.slice(0,17).findIndex(x=>x.ad)
    const pivot=firstDeal>0?firstDeal:records[9].echo.length?9:records.slice(1,17).reduce((best,r,i)=>Math.abs(r.change)>Math.abs(records[best].change)?i+1:best,9)
    return [17,pivot,0]
  }
  function rewind(){
    const i=memory.at(-1)
    const r=records[i],brief=r&&lifeBrief(run,records.slice(0,i))
    return `<div class="call-scene twilight"><section>${r?edition(i):art('press')}</section>
      <section><div class="dateline">65세, 마지막 퇴근길</div>
      <h2>${r?html(brief.caller)+'의 목소리':'윤전기가 멈췄다.'}</h2>
      <p>${r?'“'+html(brief.quote)+'”':'스물넷부터 예순다섯까지 찍어 낸 신문이 주마등처럼 스쳐 간다. 손잡이를 거꾸로 돌려 보자.'}</p>
      ${r?`<p>그날의 순수입 ${num(r.delta)}만 원, 신뢰 ${num(r.change)}<br>${memoir(i)}</p>`:''}
      ${!r?`<p>${html(pay().last)}</p>`:''}
      ${memory.length<3?action('rewind',art('lever')+'손잡이 되감기'+(memory.length?'　'+memory.length+' / 3':''),'reverse'):`<h3>책상 위에 남길 신문 한 장은?</h3>${memory.map(k=>action('remember-'+k,`제${k+1}호　${html(records[k].headline)}`,'keep-cut')).join('')}`}
      </section></div>`
  }
  // AI의 답에서 사라진 이름과 내가 실은 이름을 나란히 놓는다.
  function wiped(){
    if(!story)return ''
    const mine=new Set(records.flatMap((r,i)=>run[i].slug===story.slug?r.kept.map(x=>itemNamed(run[i],x)?.slug):[])),kept=story.gone.filter(x=>mine.has(x.slug))
    return `<section class="wiped"><h3>AI의 답에서 사라진 ${story.gone.length}명, 내가 실은 ${kept.length}명</h3><div class="roll">${story.gone.map(x=>linked(story.boards[0],x.name,mine.has(x.slug)?'came':'lost')).join('')}</div>
      <p class="citeline">“${html(story.question)}”　${day(story.weeks[0])}에 나왔다가 ${day(story.weeks[1])}에는 어느 곳에서도 나오지 않은 이름　출처: ${archiveLink({...story.boards[1],question:'GenRank.com, '+story.weeks[1]+' 측정'})}</p></section>`
  }
  function pagePaper(i){
    const r=records[i],b=run[i]
    return paperImage({date:`제${i+1}호, ${b.week} 측정`,headline:r.headline,question:b.question,names:r.kept,missing:r.missing,note:`${r.kept.length+r.missing.length}명 가운데 ${r.kept.length}명을 실었다`,serif:getComputedStyle(stage).getPropertyValue('--title')||'serif'})
  }
  function farewell(){
    const returned=records.slice(9).reduce((sum,x)=>sum+x.echo.length,0)
    const first=records[9]
    const homes=records.filter(x=>x.decision?.evening==='home').length
    const letters=records.filter(x=>x.decision?.follow)
    const r=book(),bribes=records.filter(x=>x.ad).length
    // 독자를 잃은 채 떠나면 학생의 편지도 달라진다. 무너졌다가 되찾았으면 그 일을 적는다.
    const lost=r.trust<20,back=r.trust>=70&&records.some(deserted)
    const found=joinNames(first.echo),missed=html(records[0].missing[0]??'')
    const letter=first.echo.length?`“제1호에서 찾던 ${found}, 제10호에서 만났어요. ${lost?(bribes>2?'그 뒤로는 광고가 기사보다 많아서':'그 뒤로는 제목만 커져서')+' 한빛일보를 끊었어요.':back?'한동안 끊었다가 다시 보기 시작했어요. 돌아와 줘서 고마워요.':'두 신문을 아직도 갖고 있어요.'}”`:
      missed?`“첫 신문에서 찾던 ${missed} 이야기${lost?'는 끝내 못 봤어요. 이제는 다른 신문을 봐요.':'를 언젠가 써 줄래요?'}”`:`“첫 호엔 하나도 빠짐없이 다 실렸죠. ${lost?'그 신문이 그리워요.':'그 신문을 보고 기자가 되고 싶었어요.'}”`
    const friends=Object.keys(people1).filter(k=>r.ties[k]>0)
    const x=i=>14+i*(332/17),y=v=>104-v*.9
    const medal=(k,name,value)=>`<li>${ic(k,name)}<b>${value}</b><small>${name}</small></li>`
    return `<div class="call-scene twilight farewell"><section><div class="dateline">한빛일보, 65세 은퇴</div>
      <h2>${back&&r.cash>=0?'독자가 다시 찾은 신문':r.trust>=70?r.cash>=0?'독자가 지켜 준 신문':'빚을 남기고 신뢰를 얻다':r.cash>100?'부유한 기자의 빈 책상':'잉크 냄새가 남은 밤'}</h2>
      <figure class="lifeline"><svg viewBox="0 0 360 122" role="img" aria-label="열여덟 호의 신뢰. ${records.map((q,i)=>`${i+1}호 ${q.trust}${q.ad?' 광고':''}`).join(', ')}">
        <path class="mark" d="M14 ${y(80)}H346"/><path class="area" d="M14 ${y(0)}L${records.map((q,i)=>x(i).toFixed(1)+' '+y(q.trust).toFixed(1)).join('L')}L346 ${y(0)}Z"/>
        <path class="line" d="M${records.map((q,i)=>x(i).toFixed(1)+' '+y(q.trust).toFixed(1)).join('L')}"/>
        ${records.map((q,i)=>`<circle class="${q.ad?'sold':q.policy==='type'?'loud':'kept'}" cx="${x(i).toFixed(1)}" cy="${y(q.trust).toFixed(1)}" r="${q.ad||q.policy==='type'?5.5:4}"/>`).join('')}
        <text x="14" y="120">24세</text><text x="346" y="120" text-anchor="end">65세</text></svg>
        <figcaption>${ic('heart')}내 신문을 믿은 독자${bribes?'<i class="dot sold"></i>광고':''}${records.some(q=>q.policy==='type')?'<i class="dot loud"></i>자극':''}</figcaption></figure>
      <div class="farewell-note">${letter}<br><b>가판대 앞의 학생, 지우 드림</b></div>
      <div class="faces">${friends.length?friends.map(k=>`<span>${artPortrait(k)}<small>${people1[k]}</small></span>`).join(''):'<p>불 꺼진 편집국에서 혼자 코트를 챙겼다.</p>'}</div>
      <div class="promise-line">${pay().role} 은퇴　·　연봉 ${money(pay().salary)}</div>
      <ul class="medals">${medal('target','목표',records.filter(q=>q.met).length+'/18')}${medal('back','되살린 이름',returned)}${medal('pen','지킨 약속',records.filter(q=>q.promiseKept).length+'/'+records.filter(q=>q.contact).length)}${medal('mail','광고',bribes)}${medal('home','집에서 저녁',homes)}${medal('paper','독자에게 답장',letters.length)}</ul>
      ${vitals(r)}
      <p class="last-scene">${homes>=3?'식탁에 따뜻한 국과 내 신문 한 부가 놓여 있다.':'꺼진 사무실을 나오자 마지막 취재처에서 전화가 울린다.'}${letters.length?' 서랍에는 「'+html(letters[0].letter)+'」 기사를 오려 보낸 감사 편지가 있다.':''}</p>
      <details class="unfold"><summary>${ic('paper')}책상에 남긴 신문</summary>${edition(heart)}<div class="next-acts">${action('page-save',ic('paper')+'<b>1면 저장</b>')}</div><p class="said" role="status"></p></details>
      ${wiped()}
      <h3>그날로 돌아가도 같은 기사를 쓰겠습니까?</h3>
      ${action('replay','같은 원고로 다시 살기','gold')}
      ${action('latest','최신 원고로 새 인생 시작','keep-cut')}
      <small>새 인생을 발행하면 이전 인생의 진행 기록이 바뀝니다.</small></section></div>`
  }
  const views={cover,extra:extraScene,call,desk,street,negotiation,night,rewind,end:farewell}
  function render(name,focus){
    const same=name===pageName,y=scrollY
    const offset=focus&&name==='extra'?stage.querySelector('.choice-scroll')?.scrollTop:0
    pageName=name
    if(!['cover','extra'].includes(name))resume=name
    stage.hidden=false;app.hidden=true
    document.title='기자의 인생 | 한빛일보'
    stage.innerHTML=`<div class="studio"><div class="ticker">
    ${name==='cover'?'<b>한빛일보　夜刊</b>':action('exit','‹　기자의 인생')}
    ${name==='cover'?'':`<span>${name==='extra'?'호외':`${Math.min(6,1+Math.floor((records.length-(['street','negotiation'].includes(name)?1:0))/3))}장　/　6장`}</span>`}
    ${action('audio',muted?'소리 켜기':'소리 끄기')}</div>
    ${globalThis.FEED_WARNING?`<p class="notice" role="alert">${html(FEED_STATUS)} <a href="">다시 불러오기</a></p>`:''}
    ${views[name]()}
    <div class="fineprint">${['rewind','end'].includes(name)?'출처 GenRank.com API　':''}${temp?'저장소를 사용할 수 없어 이 창을 닫으면 진행이 사라집니다.':'이 브라우저에만 저장돼요.'} ${name!=='cover'?'돈과 관계는 지어낸 이야기예요.':''} ${name==='cover'&&!globalThis.FEED_WARNING?html(FEED_STATUS):''}</div></div>`
    stopRub?.();stopRub=null
    if(name==='cover'){if(frontPaper)stopRub=mountRub(stage.querySelector('.rub-paper'),{names:missing,found:rubbed,sound:foley,find:catchName});markFront()}
    if(offset)stage.querySelector('.choice-scroll').scrollTop=offset
    const focused=focus&&stage.querySelector(`[data-job="${focus}"]`)
    if(focused)focused.focus({preventScroll:true})
    scrollTo(0,same?y:0)
    if(focused&&name==='extra'&&matchMedia('(max-width:700px)').matches)focused.scrollIntoView({block:'nearest'})
  }
  async function copyText(text){
    try{await navigator.clipboard.writeText(text)}catch{const a=document.createElement('textarea');a.value=text;stage.append(a);a.select();const ok=document.execCommand('copy');a.remove();if(!ok)return '복사가 막혀 있어요. 이 글을 직접 옮겨 주세요. '+text}
    return '복사했습니다. 붙여 넣어 보내세요.'
  }
  function said(text){if(extra&&pageName==='extra')extra.note=text;const p=stage.querySelector('.said');if(p)p.textContent=text}
  function leave(){
    hush()
    stage.hidden=true;stage.replaceChildren();app.hidden=false;app.classList.remove('later')
    document.title=BOARDS[boardIndex].title+', 마지막 두 장'
    scrollTo(0,0)
  }
  // 고정된 머리줄이 도착한 칸을 덮지 않게 그 아래에 맞춘다.
  function below(target){
    scrollBy(0,stage.querySelector(target).getBoundingClientRect().top-stage.querySelector('.folio-top').offsetHeight-8)
  }
  // 새 조합을 펼치면 시곗바늘이 한 시간을 돈다.
  function passHour(){
    setTimeout(()=>foley('hour'),300)
    if(calm())return
    const timing={duration:750,delay:300,easing:'cubic-bezier(.5,0,.2,1)',fill:'backwards'}
    stage.querySelector('.deadline .minute').animate([{rotate:'-360deg'},{rotate:'0deg'}],timing)
    stage.querySelector('.deadline .hour').animate([{rotate:(60+seen.length*30-30)+'deg'},{rotate:(60+seen.length*30)+'deg'}],timing)
    stage.querySelector('.deadline b').animate([{opacity:0,scale:1.5},{opacity:1,scale:1}],{duration:220,delay:900,easing:'ease-out',fill:'backwards'})
  }
  // 두 장이 바뀌면 광고 조건과 탐사할 이름도 새 조합에 맞춘다.
  function choose(next){
    picked=next
    if(ad&&picked.includes(pressFacts(board()).ban))ad=false
    if(picked.length===2&&policy==='lens'&&!estimate())rescue=''
  }
  function setPage(letter,slotIndex,held){
    const wire=stage.querySelector(`.wire[data-job="${letter}"]`),adding=!picked.includes(letter)
    const copy=adding&&!calm()&&(held?.copy??ghost(wire,wire.getBoundingClientRect()))
    let hour=false
    const next=picked.includes(letter)?picked.replace(letter,''):picked.length<2?picked+letter:slotIndex===0?letter+picked[1]:slotIndex===1?picked[0]+letter:picked[1]+letter
    if(next.length===2&&!seen.includes(sorted(next))){
      if(seen.length===3)return false
      seen.push(sorted(next));hour=true;saveLife()
    }
    choose(next)
    if(!held)foley(adding?'lift':'paper')
    render('desk',letter)
    if(picked.length===2&&innerWidth<=700)below('.typesetter')
    if(copy)flyPaper(stage,copy,stage.querySelector(`[data-job="slot${picked.indexOf(letter)}"]`),held?.at,()=>foley('drop'))
    if(hour)passHour()
    if(copy&&picked.length===2)for(const [i,line] of [...stage.querySelectorAll('.galley h3,.galley p')].entries())
      line.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 -2% 0 0)'}],{duration:260,delay:300+i*70,easing:'steps(9)',fill:'backwards'})
    return true
  }
  function printNow(){
    if(busy||pageName!=='desk'||picked.length!==2)return
    const result=estimate()
    if(!result)return
    const number=records.length+1,front=`<div class="front-name">한빛일보<span>제${number}호</span></div><h2>${headline(result.headline)}</h2><p>${result.kept.slice(0,9).map(html).join(', ')}</p>`
    busy=true
    // 연출 중에 창을 닫아도 발행한 호가 남도록 먼저 저장한다.
    records.push(result);evening='';follow=false;seen=[];saveLife()
    const done=()=>{
      busy=false;render('street')
      countUp(stage.querySelector('.newsstand .forecast'),()=>foley('tick'))
    }
    if(calm()){foley('print',.5);done()}
    else runPress(stage,{number,front,seconds:[1,10,18].includes(number)?2.4:1.5,sound:foley,done})
  }
  stage.addEventListener('submit',e=>{e.preventDefault();if(!busy)lookUp(new FormData(e.target).get('name')??'')})
  // 그리다 멈추면 빈 화면으로 두지 않는다. 낸 신문은 이미 저장돼 있다.
  window.addEventListener('error',e=>{
    if(!e.error||stage.hidden||stage.querySelector('.crash'))return
    busy=false;stage.insertAdjacentHTML('afterbegin','<p class="notice crash" role="alert">화면을 그리다 멈췄어요. 지금까지 낸 신문은 남아 있어요. <a href="">다시 열기</a></p>');scrollTo(0,0)
  })
  stage.addEventListener('click',e=>{
    const key=e.target.closest('[data-job]')?.dataset.job
    if(!key||busy)return
    if(key==='audio'){muted=!muted;e.target.textContent=muted?'소리 켜기':'소리 끄기';try{localStorage.setItem('press:muted',muted?'1':'0')}catch{}if(muted)hush();foley('paper');return}
    if(key==='exit')return render('cover')
    if(key==='lead'&&lead)return openExtra(leadBoard,null,'',true)
    if(key==='lookup'||key==='weekly'){
      const target=stage.querySelector(key==='lookup'?'#ask-name':'.week-pick')
      target.focus({preventScroll:true});target.scrollIntoView({block:'center'});return
    }
    if(key.startsWith('forecast-')&&weekly.act(key)){
      stage.querySelector('.week-pick').outerHTML=weekly.view()
      stage.querySelector('.week-pick')?.focus({preventScroll:true})
      const shortcut=stage.querySelector('[data-job="weekly"]')
      if(shortcut)shortcut.textContent=weekly.label()
      return
    }
    if(key==='page-save'){const i=pageName==='end'?heart:records.length-1;sharePaper(pagePaper(i),`한빛일보-제${i+1}호.png`).then(said);return}
    if(key==='page-dare'){const b=run[records.length-1],p=book().pair,t=tally(b,p),q='extra='+encodeURIComponent(boardKey(b))+'&p='+p
      copyText(`나는 AI 원고 두 장으로 ${t.total}명 가운데 ${t.kept.length}명을 실었다. 너는? ${online?location.origin+rootPath+'/?'+q:'기자의 인생, '+b.week+', '+b.question}`).then(said);return}
    if(key.startsWith('try-'))return lookUp(key.slice(4))
    if(/^(play|hunt)-/.test(key)){const x=key[0]==='p'?found[+key.slice(5)]:{board:frontPaper.board,item:key.slice(5)};return openExtra(x.board,null,x.item)}
    if(key.startsWith('sheet-')){const x=found[+key.slice(6)];sharePaper(paperImage({date:'이름 특보, '+x.weeks.at(-1).week+' 측정',headline:headlineOf(x),question:x.question,rows:x.weeks.map(w=>({label:day(w.week),by:w.by})),body:verdict(x),note:'AI 서비스 여섯 곳 가운데 이 이름을 말한 곳',serif:getComputedStyle(stage).getPropertyValue('--title')||'serif'}),`한빛일보-${x.name}.png`).then(said);return}
    if(key.startsWith('line-')){copyText(sentence(found[+key.slice(5)])).then(said);return}
    if(key==='cite-gone'){const x=traces(BOARDS,missing.find(y=>y.slug===caught).name).find(y=>y.item===caught&&y.slug===frontPaper.slug);copyText(sentence(x)).then(said);return}
    if(key==='keep-gone'){const x=missing.find(y=>y.slug===caught);watched=[{item:x.slug,slug:frontPaper.slug,name:x.name,week:frontPaper.to,by:0},...watched].slice(0,12);keepWatch();foley('drop');return render('cover')}
    if(key.startsWith('watch-')){const x=found[+key.slice(6)],w=x.weeks.at(-1);watched=[{item:x.item,slug:x.slug,name:x.name,week:w.week,by:w.by},...watched].slice(0,12);keepWatch();foley('drop');render('cover');stage.querySelector('.kept').scrollIntoView({block:'nearest'});return}
    if(key.startsWith('unwatch-')){watched.splice(+key.slice(8),1);keepWatch();foley('paper');return render('cover')}
    if(key==='extra')return openExtra(extraBoard(BOARDS))
    if(key.startsWith('past-')){
      const issue=past.find(([b])=>boardKey(b)===key.slice(5))
      if(issue)openExtra(issue[0])
      return
    }
    if(key==='guess-yes'||key==='guess-no'){
      const answer=key==='guess-yes'?'나온다':'빠진다'
      extra.guess=extra.guess===answer?'':answer
      return render('extra',key)
    }
    if(key.startsWith('x-')){
      const l=key.slice(2),removing=extra.pick.includes(l)
      extra.pick=removing?extra.pick.replace(l,''):(extra.pick+l).slice(-2)
      foley(removing?'paper':'drop');render('extra',key)
      stage.querySelector(`[data-job="${key}"]`).classList.add('moved')
      return
    }
    if(key==='extra-print')return printExtra()
    if(key==='extra-again')return openExtra(extra.b,extra.rival,extra.hunt,extra.guided)
    if(key==='extra-save'){sharePaper(extraPaper(),`한빛일보-호외-${extra.b.week}.png`).then(said);return}
    if(key==='extra-dare'||key==='extra-cite'){const t=tally(extra.b,extra.pick),link=extraLink()
      copyText(key==='extra-dare'?`나는 AI 원고 두 장으로 ${t.total}명 가운데 ${t.kept.length}명을 실었다. 너는? ${link||'기자의 인생 호외, '+extra.b.week+', '+extra.b.question}`:
        `“${extra.b.question}”\n${extra.b.week}에 AI 서비스 여섯 곳에 물은 답 가운데 두 곳(${extra.b.pages.filter(p=>extra.pick.includes(p.letter)).map(p=>p.service).join(', ')})의 이름: ${t.kept.map(x=>x[1]).join(', ')}\n빠진 이름: ${t.missing.map(x=>x[1]).join(', ')||'없음'}\n${[extraFindings().text,'출처: GenRank.com https://www.genrank.com/ko-kr/q/'+extra.b.slug].filter(Boolean).join('\n')}`).then(said);return}
    if(key==='phone'){heard=true;foley('phone');return render(resume)}
    if(key==='answer'){look=glance=null;helpOpen=false;why='';ad=false;contact='';picked='';rescue='';policy='honest';foley('paper');return render('desk')}
    if(/^[A-F]$/.test(key))return setPage(key)
    if(key.startsWith('slot')){
      const letter=picked[Number(key.at(-1))]
      if(letter)return setPage(letter)
      return stage.querySelector('.wire:not(.placed):enabled').focus()
    }
    if(key.startsWith('swap-')){
      rescue='';choose(key.slice(5));foley('paper');render('desk')
      stage.querySelector('.galley').scrollIntoView({block:'center'})
      return
    }
    if(key==='to-copy'||key==='to-print'){
      const spot=key==='to-copy'?'.wires':'.typesetter',target=stage.querySelector(spot)
      target.tabIndex=-1
      target.focus({preventScroll:true})
      return below(spot)
    }
    if(key.startsWith('why-')){why=why===key.slice(4)?'':key.slice(4);return render(pageName,key)}
    if(key.startsWith('rescue-')){rescue=lifeIssue(run,records,picked,'honest').missing[+key.slice(7)];foley('paper');return render('desk',key)}
    if(key==='follow'){follow=!follow;foley('paper');return render('desk','follow')}
    if(key==='ad'){ad=!ad;foley('drop');return render('desk','ad')}
    if(key.startsWith('call-')){
      dial=key.slice(5);foley('phone')
      const c=contactsFor(records).find(x=>x.id===dial)
      const pair=rivalCalls(records.length+1)
      const other=pair?.slice(0,2).includes(dial)?pair[dial===pair[0]?1:0]:''
      stage.insertAdjacentHTML('beforeend',`<dialog class="person-panel" aria-label="취재 수첩">${artPortrait(dial)}<h2>${html(c.name)}</h2>
      <p>“${html(c.line)}”</p><p class="terms"><b>${html(c.condition)}</b> ${gain(c.unit==='현금'?'coin':'heart',c.reward)}<br>어기면 ${gain(c.unit==='현금'?'coin':'heart',-c.loss)}</p>${dial==='ads'?'<p>‘광고 받기’도 눌러야 해요.</p>':''}${other?`<p>${people1[other]} 쪽과는 멀어져요.${other==='ads'?' 광고도 받을 수 없어요.':''}</p>`:''}${action('promise',dial===contact?'약속 취소':contact?'기존 약속 대신 수락':'약속하기','gold')} ${action('hangup','끊기')}</dialog>`)
      const person=stage.querySelector('dialog')
      person.addEventListener('close',()=>person.remove())
      person.showModal()
      return
    }
    if(key==='promise'||key==='hangup'){
      stage.querySelector('dialog').close()
      if(key==='promise'){
        contact=contact===dial?'':dial
        render('desk','call-'+dial)
        if(contact==='ads'&&!ad)stage.querySelector('.deal')?.scrollIntoView({block:'center'})
        return
      }
      return
    }
    if(Object.hasOwn(marks,key)){policy=key;rescue='';foley('drop');return render('desk',key)}
    if(key==='print')return printNow()
    if(key.startsWith('offer-')){
      offer=key.slice(6)
      foley('paper')
      return render('negotiation',key)
    }
    if(key==='sign'&&pageName==='negotiation'){
      choices.push(offer);offer='base'
      if(records.length<18)evening='pending'
      saveLife()
      if(evening)return render('night')
    }
    if(pageName==='night'&&(key==='night-home'||key==='night-work')){
      evening=key.slice(6);saveLife();foley('paper');return render('call')
    }
    if(key==='next'||key==='sign'){
      if(pay().review){foley('paper');return render('negotiation')}
      foley(records.length===18?'rewind':'phone')
      return render(records.length===18?'rewind':'call')
    }
    if(key==='rewind'){
      const stops=turningPoints()
      if(calm()){foley('rewind');memory.push(stops[memory.length]);return render('rewind')}
      busy=true
      const sheets=records.map((r,i)=>{
        const {age,caller,quote}=lifeBrief(run,records.slice(0,i))
        return {age,kind:r.ad?'sold':r.saved?'dug':'',front:`<small>한빛일보　제${i+1}호</small><b>${html(r.headline)}</b>`,
          voice:`<b>${html(caller)}</b>“${html(quote)}”<small>${memoir(i)}</small>`}
      })
      return runLantern(stage,{sheets,stops,sound:foley,done:()=>{busy=false;memory=stops;render('rewind')}})
    }
    if(key.startsWith('remember-')){heart=Number(key.split('-')[1]);saveLife();return render('end')}
    if(key==='replay'||key==='latest'){
      if(key==='latest')run=recent
      records=[];memory=[];choices=[];seen=[];offer='base';heart=-1;evening='';follow=false;return render('call')
    }
  })
  stage.addEventListener('toggle',e=>{if(e.target.matches('.ledger-more'))ledgerOpen=e.target.open;if(e.target.matches('.helpers:has(>summary:not([hidden]))'))helpOpen=e.target.open},true)
  // 손가락으로는 화면을 넘겨야 하므로 끌기는 마우스와 펜에서만 받는다. 손가락은 눌러서 고른다.
  stage.addEventListener('pointerdown',e=>{
    const wire=e.target.closest('.wire:enabled')
    if(pageName!=='desk'||!wire||busy||e.button||e.pointerType==='touch')return
    const letter=wire.dataset.job,desk=node=>node?.closest('.typesetter')
    carryPaper(stage,wire,e,{lift:()=>foley('lift'),
      over:node=>stage.querySelector('.chase')?.classList.toggle('waiting',!!desk(node)),
      drop:(node,copy,at)=>{
        if(!desk(node)||picked.includes(letter))return false
        const slot=node.closest('.typeslot')
        return setPage(letter,slot?Number(slot.dataset.job.at(-1)):undefined,{copy,at})
      }})
  })
  let grab
  stage.addEventListener('pointerdown',e=>{
    const lever=e.target.closest('.lever:enabled,.reverse')
    if(!lever)return
    grab={y:e.clientY,el:lever,sign:lever.matches('.reverse')?-1:1}
    lever.setPointerCapture(e.pointerId)
  })
  stage.addEventListener('pointermove',e=>{
    if(grab)grab.el.style.setProperty('--pull',Math.max(0,Math.min(68,grab.sign*(e.clientY-grab.y)))+'deg')
  })
  for(const ev of ['pointercancel','pointerup','lostpointercapture'])stage.addEventListener(ev,()=>{
    if(grab)grab.el.style.removeProperty('--pull')
    grab=null
  })
  const isRoot=()=>online?location.pathname===rootPath+'/':!location.hash
  function lobby(){
    const brand=app.querySelector('.brand')
    if(brand&&!brand.querySelector('button'))brand.innerHTML=action('back','‹ 기자의 인생','life-back')
  }
  app.addEventListener('click',e=>{
    if(e.target.closest('.life-back')&&canLeave())render('cover')
  })
  new MutationObserver(lobby).observe(app,{childList:true})
  lobby()
  // 도전장 주소로 들어오면 같은 원고의 호외를 바로 연다. 모르는 판이면 표지를 보여 준다.
  function invited(){
    const q=new URLSearchParams(online?location.search:''),b=BOARDS.findLast(x=>x.revision.startsWith('api-')&&boardKey(x)===q.get('extra')),p=q.get('p')??''
    if(!b){if(q.get('name')){lookUp(q.get('name'),true);return true}if(q.get('extra'))notice='받은 도전장의 원고를 찾지 못했어요. 아래에서 '+edge+'로 겨뤄 보세요.';return false}
    openExtra(b,/^[A-F]{2}$/.test(p)&&p[0]!==p[1]&&[...p].every(l=>b.pages.some(x=>x.letter===l))?[...p].sort().join(''):null);return true
  }
  if(isRoot()&&!invited())render('cover')
  window.addEventListener('popstate',()=>{if(isRoot())render('cover');else if(!stage.hidden)leave()})
}
mountLife()

}