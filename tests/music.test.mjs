import test from 'node:test'
import assert from 'node:assert/strict'
import {musicBar,moodFor} from '../src/music.mjs'

test('배경음악은 장면마다 곡이 다르고 음표가 마디 안에서 시작한다',()=>{
  assert.deepEqual(['cover','call','desk','street','negotiation','night','rewind','end'].map(moodFor),
    ['desk','desk','desk','desk','night','night','end','end'])
  for(const mood of ['desk','night','end'])for(let n=0;n<32;n++){
    const {notes,beat,beats}=musicBar(mood,n)
    assert.ok(beat>.5&&beat<1.2&&notes.length)
    for(const x of notes){
      assert.ok(x.at>=0&&x.at<beats&&x.len>0&&x.vol>0&&x.vol<=.2,JSON.stringify([mood,n,x]))
      if(x.voice!=='brush')assert.ok(x.key>=34&&x.key<=88,JSON.stringify([mood,n,x]))
    }
  }
})

test('편집국 선율은 여덟 마디를 쉬고 다시 들어온다',()=>{
  const bells=n=>musicBar('desk',n).notes.filter(x=>x.voice==='bell').length
  const rounds=[0,1,2,3].map(r=>Array.from({length:8},(_,i)=>bells(r*8+i)).reduce((a,b)=>a+b))
  assert.ok(rounds[0]>10&&rounds[2]===rounds[0]&&!rounds[1]&&!rounds[3])
})
