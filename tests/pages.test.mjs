import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import december from './fixtures/december.mjs'
import {categoryPages,lifePage,namePages,pageHead,questionPages} from '../scripts/pages.mjs'
import {leafOf,lifeOf} from '../src/life.mjs'
import {notices,watchLoading} from '../src/notice.mjs'
const boards=JSON.parse(readFileSync('data/snapshot.json','utf8')).map(b=>({...b,title:b.question})),play=b=>`<a href="/play/${b.week}/${b.slug}/">풀기</a>`
const all=[...namePages(boards,play),...questionPages(boards,play),...categoryPages(boards,play),lifePage(lifeOf(boards.map(leafOf)))]

test('이름, 질문, 분야마다 주소가 하나씩 있고 제목과 설명과 공유 그림이 모두 다르다',()=>{
  const names=new Set(boards.flatMap(b=>b.pages.flatMap(p=>p.items.map(x=>x.slug))))
  assert.equal(all.filter(p=>p.path.startsWith('/e/')).length,names.size);assert.equal(all.filter(p=>p.path.startsWith('/q/')).length,4);assert.equal(all.filter(p=>p.path.startsWith('/c/')).length,3)
  for(const key of ['path','title','description'])assert.equal(new Set(all.map(p=>p[key])).size,all.length,key)
  const url=path=>'https://example.org'+path,heads=all.map(p=>pageHead(p,url))
  heads.forEach((h,i)=>{for(const x of [`<link rel="canonical" href="https://example.org${all[i].path}">`,`<meta property="og:image" content="https://example.org${all[i].path}share.svg">`])assert.ok(h.includes(x),x);assert.match(h,/<meta name="description" content="[^"]{20,}">/)})
})
test('쪽마다 그 이름의 측정값과 GenRank.com 원본이 있다',()=>{
  const darwin=all.find(p=>p.path==='/e/찰스-다윈/')
  assert.match(darwin.body,/2026-12-20.*여섯 곳 중 1곳/s);assert.match(darwin.body,/2026-12-27.*여섯 곳 중 0곳/s);assert.ok(darwin.body.includes('https://www.genrank.com/ko-kr/e/찰스-다윈'))
})
test('이름의 수명 쪽은 센 경우를 하나도 빼지 않고 적는다',()=>{
  const page=lifePage(lifeOf(december.map(leafOf)));assert.equal(page.path,'/life/');assert.match(page.title,/64%/)
  for(const n of ['69개','117건','질문 3개','5쌍','62건','25건','20개'])assert.ok((page.description+page.body).includes(n),n)
  assert.equal(page.body.match(/<tr class="case"/g).length,25);assert.ok(['25번 중 16번','23번 중 0번','찰스 다윈','돌아왔다'].every(x=>page.body.includes(x)))
  // 혼자 말한 수와 다음 주를 센 수가 다른 까닭을 적는다
  assert.ok(page.body.includes('마지막 주에 나온 이름은 다음 주를 아직 재지 않아'));assert.match(page.body,/ChatGPT<\/th><td>33개<\/td><td>0개<\/td><td>없음<\/td>/)
  // 자료가 늘어도 읽히게 질문마다 접어 두고, 접힌 제목에 그 질문의 수를 적는다
  const groups=[...page.body.matchAll(/<details class="asked"( open)?><summary>“([^”]+)” <b>(\d+)번 중 (\d+)번<\/b><\/summary>/g)];assert.equal(groups.length,3);assert.deepEqual([groups[0][1],groups.reduce((n,g)=>n+ +g[3],0),groups.reduce((n,g)=>n+ +g[4],0)],[' open',25,16])
})
test('첫 표에 한 곳만 말한 이름을 비교한 기간과 질문 원문만 싣는다',()=>{
  const leaves=december.map(leafOf)
  leaves.push({...leaves[0],week:'2027-01-17',slug:'unpaired'})
  const first=lifePage(lifeOf(leaves)).body.split('</section>')[0]
  assert.match(first,/2026-12-13.*2026-12-27/)
  assert.doesNotMatch(first,/2027-01-17|unpaired|arts-best-general/)
  assert.deepEqual([...first.matchAll(/href="https:\/\/www.genrank.com\/ko-kr\/q\/([^"]+)"/g)].map(m=>m[1]).sort(),
    ['historical-best-general','influential-figures-human-history-ko','science-best-general'])
})
test('비교할 이름이 없는 집단과 사라진 이름이 0건인 집단을 구별한다',()=>{
  const paper=week=>({slug:'q',question:'질문',week,names:{a:['가',1]}})
  const page=lifePage(lifeOf([paper('2027-01-03'),paper('2027-01-10')]))
  assert.match(page.title,/0%/)
  assert.match(page.body,/한 곳<\/th><td>1번 중 0번<\/td>[^<]*<td[^>]*>0%/)
  assert.ok(page.body.includes('표본 없음'))
  assert.ok(!(page.description+page.body).includes('0번 중 0번'))
})
test('느리거나 실패하면 까닭과 다시 불러오기를 화면에 띄운다',()=>{
  const hint={hidden:true,firstChild:{textContent:''}},app={},timers=[],on={}
  const parts={loading:hint,app},show=watchLoading(notices,{find:id=>parts[id],loaded:()=>false,later:(f,ms)=>timers.push([f,ms]),listen:(k,f)=>{on[k]=f}})
  assert.equal(timers[0][1],4000);timers[0][0]();assert.deepEqual([hint.hidden,hint.firstChild.textContent,app.inert],[false,notices.slow+' ',true])
  hint.hidden=true;show('failed');assert.equal(hint.firstChild.textContent,notices.failed+' ');hint.hidden=true;on.error({error:new Error()});assert.equal(hint.firstChild.textContent,notices.broken+' ')
  // 게임이 이미 떴으면 늦게 온 신호로 화면을 덮지 않는다
  parts.loading=null;app.inert=false;timers[0][0]();assert.equal(app.inert,false)
})
