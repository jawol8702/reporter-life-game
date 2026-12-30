import test from 'node:test'
import assert from 'node:assert/strict'
import boards from '../data/snapshot.json' with {type:'json'}
import {solve} from '../src/round.mjs'
import {discovery,frequencyContrast,lengthChallenge} from '../src/discovery.mjs'

const board=(slug,week='2026-12-27')=>boards.find(b=>b.slug===slug&&b.week===week)
test('같은 질문의 다른 주에서 가장 긴 두 장이 모두 최고점에 못 미칠 때만 다시 묻는다',()=>{
  const history=board('historical-best-general'), early=board(history.slug,'2026-12-13')
  const tied=board(history.slug,'2026-12-20')
  const editions=[history,early,tied,board('arts-best-general')]
  assert.equal(lengthChallenge(editions,0,'CE'),1)
  assert.equal(lengthChallenge(editions,0,'CD'),-1)
  assert.equal(lengthChallenge([history,tied],0,'CE'),-1)
  assert.equal(lengthChallenge([history,{...early,slug:'other'}],0,'CE'),-1)
  assert.equal(lengthChallenge([history,early,{...tied,week:early.week}],0,'CE'),-1)
  assert.equal(lengthChallenge([history,early],1,'CD'),-1)
})

const science=[board('science-best-general','2026-12-20'),board('science-best-general')]

test('모든 보관 판의 15쌍을 원본 ID 합집합으로 검산하고 실제 한 장 교체만 제안한다',()=>{
  for(const [index,b] of boards.entries()){
    const expected={}
    for(const a of b.pages)for(const c of b.pages)if(a.letter<c.letter){
      const pair=a.letter+c.letter
      expected[pair]=new Set([...a.items,...c.items].map(x=>x.id)).size
      const hint=discovery(boards,index,pair)
      if(hint?.swap){
        assert.match(hint.swap,/^[A-F]{2}$/)
        assert.equal(new Set(pair+hint.swap).size,3)
        assert.equal([...hint.swap].filter(l=>pair.includes(l)).length,1)
      }
    }
    assert.equal(Object.keys(expected).length,15)
    assert.deepEqual(solve(b).scores,expected)
  }
})

test('과학 DE는 주가 바뀌어 원고 글자가 뒤집혀도 같은 두 서비스의 11개와 10개를 비교한다',()=>{
  const later=structuredClone(science[1])
  for(const p of later.pages)p.letter='FEDCBA'['ABCDEF'.indexOf(p.letter)]
  for(const [i,pair] of [[0,'DE'],[1,'BC']]){
    const hint=discovery([science[0],later],i,pair)
    assert.equal(hint.week,true)
    assert.match(hint.text,/2026-12-20.*11개.*2026-12-27.*10개.*준숙 로/)
    assert.ok(hint.text.includes(pair))
  }
  assert.equal(discovery(science,1,'DE').week,true)
})

test('비교 주가 없거나 서비스가 다르면 해당 판의 원고만 비교한다',()=>{
  const later=structuredClone(science[1])
  later.pages[3].service='다른 AI'
  for(const input of [[science[0]],[science[0],later]]){
    const hint=discovery(input,0,'DE')
    assert.ok(hint.swap)
    assert.doesNotMatch(hint.text,/준숙 로|2026-12-27/)
  }
})

test('세계사에서는 빠질 이름을, 미술에서는 새롭게 실리는 이름을 원고와 함께 알려 준다',()=>{
  const history=discovery([board('influential-figures-human-history-ko')],0,'BF')
  assert.ok(history.swap.includes('F'))
  assert.match(history.text,/BF.*알렉산드로스 대왕.*칭기즈칸.*12개.*10개/)
  const art=discovery([board('arts-best-general')],0,'DF')
  assert.ok(art.swap.includes('E'))
  assert.match(art.text,/DF.*김아영.*크리스틴 선 킴.*5개.*14개.*12개/)
})

test('여러 장에 나온 이름이 유일한 최고 조합에서 빠질 때만 질문을 만든다',()=>{
  const art=board('arts-best-general')
  assert.deepEqual(frequencyContrast(art,['DF']),{often:'양혜규',rare:'정미래',count:4,letter:'F'})
  assert.equal(frequencyContrast(art,['DF','EF']),null)
  assert.equal(frequencyContrast(science[1],['DE']),null)
  const changed=structuredClone(art)
  for(const p of changed.pages)for(const item of p.items)if(item.name==='양혜규')item.name='새 이름'
  assert.equal(frequencyContrast(changed,['DF']).often,'새 이름')
})
