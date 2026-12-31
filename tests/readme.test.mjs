import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {factsBlock,factsOf,savedLife} from '../scripts/facts.mjs'
const times=([n,all])=>`${all.toLocaleString('ko-KR')}번 중 ${n.toLocaleString('ko-KR')}번`
const text=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n')
// 문서에 옮긴 코드는 `<!-- 코드: 파일 -->` 아래에 둔다. 파일이 바뀌면 문서도 함께 고치게 한다.
for(const doc of ['README.md','docs/design.md'])test(doc+'에 실은 코드는 저장소의 코드와 글자까지 같다',()=>{
  const blocks=[...text(doc).matchAll(/<!-- 코드: (\S+) -->\n```\w+\n([\s\S]*?)\n```/g)]
  assert.ok(blocks.length>=2,'코드 묶음 '+blocks.length)
  for(const [,file,code] of blocks)for(const part of code.split(/\n *(?:\/\/|\/\*) … ?(?:\*\/)?\n/))assert.ok(text(file).includes(part),file+'와 다릅니다:\n'+part)
})
test('README의 숫자는 저장해 둔 자료에서 센 수와 같다',()=>{
  const life=savedLife(),block=text('README.md').match(/<!-- 센 수 -->\n([\s\S]*?)\n<!-- \/센 수 -->/)?.[1]
  assert.equal(block,factsBlock(life),'npm run facts를 다시 돌리세요')
  for(const n of [1,2,3,4])assert.ok(block.includes(times(life.next[n])))
  const line=factsOf(life);assert.ok(line.includes(times(life.next[1]))&&line.length<420,line)
})
test('문서의 그림과 링크가 실제로 있다',()=>{
  for(const doc of ['README.md','docs/design.md'])for(const [,path] of text(doc).matchAll(/\]\((?!https?:|#)([^)#]+)/g))assert.ok(existsSync(new URL('../'+(doc.includes('/')?'docs/':'')+path,import.meta.url)),doc+' → '+path)
})
