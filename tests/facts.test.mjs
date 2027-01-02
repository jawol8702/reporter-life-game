import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import boards from '../data/snapshot.json' with {type:'json'}

test('주간 갱신 뒤 README의 근거도 빌드와 같은 누적 판을 쓴다',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'reporter-facts-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  mkdirSync(join(cwd,'data'))
  const doc=join(cwd,'README.md')
  writeFileSync(doc,'<!-- 센 수 -->\n기존\n<!-- /센 수 -->')
  const publish=()=>{
    execFileSync(process.execPath,[resolve('scripts/facts.mjs')],{cwd})
    return readFileSync(doc,'utf8')
  }
  const b=boards[0]
  writeFileSync(join(cwd,'data/snapshot.json'),JSON.stringify([b]))
  assert.match(publish(),/1주에 걸쳐 물은 답 6건/)
  writeFileSync(join(cwd,'data/live.json'),JSON.stringify([b,{...b,week:new Date(Date.parse(b.week)+7*864e5).toISOString().slice(0,10)}]))
  assert.match(publish(),/2주에 걸쳐 물은 답 12건/)
})
