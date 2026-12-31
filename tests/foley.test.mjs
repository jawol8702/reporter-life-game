import test from 'node:test'
import assert from 'node:assert/strict'
import {soundOf} from '../src/foley.mjs'

test('동작마다 다른 효과음이 있고 길이와 크기가 정해진 범위에 있다',()=>{
  const kinds=['phone','paper','lift','drop','print','whoosh','slam','tick','hour','rewind']
  assert.equal(new Set(kinds.map(k=>JSON.stringify(soundOf(k)))).size,kinds.length)
  for(const kind of kinds)for(const [at,length,from,to,vol] of soundOf(kind,2.4))
    assert.ok(at>=0&&length>0&&at+length<3&&Math.min(from,to)>=30&&Math.max(from,to)<8000&&vol>0&&vol<=.35,kind)
  // 윤전기는 점점 빨라지고 오래 돌수록 소리도 이어진다.
  const beats=soundOf('print',2.4).filter(x=>x[2]===98).map(x=>x[0])
  assert.ok(beats[1]-beats[0]>beats.at(-1)-beats.at(-2))
  assert.ok(soundOf('print',2.4).length>soundOf('print',1.5).length)
})
