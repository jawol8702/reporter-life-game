import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
// 글꼴에는 쓰는 글자만 남겼다. 터미널과 README에만 나오는 history.mjs, watch.mjs, facts.mjs의 글은 세지 않는다. 새 이름이나 문장이 들어와 빠진 글자가 생기면 다른 글꼴로 보이므로 여기서 알려 준다.
test('화면과 자료에 쓰는 한글이 모두 글꼴에 들어 있다',()=>{
  const kept=new Set(readFileSync('src/fonts/letters.txt','utf8')),used=new Set()
  for(const [dir,kind] of [['src','.mjs'],['scripts','.mjs'],['data','.json']])for(const f of readdirSync(dir))if(f.endsWith(kind)&&!/^(live|status)\.json$|^(history|watch|facts)\.mjs$/.test(f))for(const c of readFileSync(dir+'/'+f,'utf8'))if(c>='가'&&c<='힣')used.add(c)
  assert.deepEqual([...used].filter(c=>!kept.has(c)),[],'python scripts/fonts.py를 다시 돌리세요')
})
