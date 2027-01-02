import test from 'node:test'
import assert from 'node:assert/strict'
import boards from './fixtures/december.mjs'
import {createForecast} from '../src/forecast.mjs'

const slot='press:forecast:1'
const [after,before]=boards.filter(b=>b.slug==='influential-figures-human-history-ko')
const science=boards.filter(b=>b.slug==='science-best-general'&&b.week>='2026-12-20')
const blocked=()=>{throw Error('사용 불가')}
let data
test.beforeEach(()=>{
  data=new Map([['press:watch','수첩'],['press:reporter:1','본편']])
  globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
})

test('최신 측정판의 한 곳만 언급한 세계사 인물을 제시하고 선택·복원·삭제를 다른 기록과 분리한다',()=>{
  const f=createForecast(boards)
  for(const text of [after.question,'2026-12-27','알렉산드로스 대왕','네이버 AI 브리핑',
    'https://www.genrank.com/ko-kr/q/'+after.slug,'forecast-yes','forecast-no'])assert.ok(f.view().includes(text),text)
  assert.equal(f.act('guess-yes'),false)
  assert.equal(f.act('forecast-yes'),true)
  const restored=createForecast(boards)
  assert.match(restored.view(),/나온다/)
  assert.match(restored.view(),/2027-01-03/)
  assert.doesNotMatch(restored.view(),/forecast-yes|맞혔다|빗나갔다/)
  assert.equal(restored.act('forecast-delete'),true)
  assert.match(createForecast(boards).view(),/forecast-yes/)
  assert.deepEqual([...data],[['press:watch','수첩'],['press:reporter:1','본편']])
})

test('같은 질문 7일 뒤 0곳을 판정하고 이번 주 새 예상을 받을 수 있다',()=>{
  createForecast([before]).act('forecast-no')
  const f=createForecast(boards)
  for(const text of ['찰스 다윈','Claude','안 나온다','2026-12-20','2026-12-27','0곳','맞혔다','알렉산드로스 대왕'])assert.ok(f.view().includes(text),text)
  f.act('forecast-yes')
  assert.doesNotMatch(createForecast(boards).view(),/찰스 다윈|맞혔다/)
  assert.match(createForecast(boards).view(),/2027-01-03/)
})

test('다른 서비스에 등장해도 실제 이름과 서비스로 채점한다',()=>{
  createForecast([science[0]]).act('forecast-no')
  const html=createForecast(science).view()
  for(const text of ['석상일 (과학자)','Gemini','구글 AI 개요','빗나갔다'])assert.ok(html.includes(text),text)
})

test('정정판의 이름 순서가 바뀌어도 저장한 인물을 채점하고 두 곳 이상이면 보류한다',()=>{
  createForecast([before]).act('forecast-no')
  const revised=structuredClone(before)
  revised.revision='api-corrected'
  const names=revised.pages[2].items
  names.reverse()
  const list=[before,revised,after]
  assert.match(createForecast(list).view(),/맞혔다[^]*찰스 다윈/)
  revised.pages[0].items.push(names.find(x=>x.slug==='찰스-다윈'))
  assert.doesNotMatch(createForecast(list).view(),/맞혔다|빗나갔다/)
})

test('다른 질문, 14일 뒤, 미측정·불완전한 판은 저장된 예상을 채점하지 않는다',()=>{
  createForecast([before]).act('forecast-yes')
  for(const next of [science[1],{...after,question:'다른 질문?'},{...after,week:'2027-01-03'},
    {...after,revision:'r1'},{...after,pages:[]},{...after,pages:after.pages.slice(1)}]){
    const html=createForecast([before,next]).view()
    assert.match(html,/찰스 다윈/)
    assert.doesNotMatch(html,/맞혔다|빗나갔다|0곳|forecast-yes/)
  }
})

test('최신 주에 대상이 없으면 지난 판으로 예상을 받지 않는다',()=>{
  const same=after.pages.map(p=>({...p,items:after.pages[0].items}))
  for(const list of [[],[{...before,revision:'r1'}],[before,{...after,pages:same}],[before,{...after,pages:[]}],
    [{...after,week:'2026-12-27 (<img>)'}],[{...after,week:'2026-02-31'}]]){
    assert.equal(createForecast(list).view(),'')
  }
})

test('저장과 삭제 실패를 알리고 원래 예상은 보존한다',()=>{
  const f=createForecast(boards),write=localStorage.setItem
  localStorage.setItem=blocked
  f.act('forecast-yes')
  assert.match(f.view(),/저장하지 못/)
  assert.doesNotMatch(f.view(),/저장했|forecast-delete/)
  localStorage.setItem=write
  f.act('forecast-no')
  localStorage.removeItem=blocked
  f.act('forecast-delete')
  assert.match(f.view(),/지우지 못/)
  assert.match(createForecast(boards).view(),/안 나온다/)
  localStorage.getItem=blocked
  assert.match(createForecast(boards).view(),/저장.*(차단|없|못)/)
})

test('손상된 예상은 화면에 주입하거나 자동으로 덮어쓰지 않는다',()=>{
  createForecast(boards).act('forecast-yes')
  const valid=JSON.parse(data.get(slot))
  for(const raw of ['{','null','{}',JSON.stringify({...valid,item:'<img src=x>'}),JSON.stringify({...valid,guess:'<img src=x>'})]){
    data.set(slot,raw)
    const f=createForecast(boards)
    assert.doesNotMatch(f.view(),/<img|맞혔다|빗나갔다|저장했/)
    assert.equal(data.get(slot),raw)
    f.act('forecast-delete')
    assert.match(f.view(),/forecast-yes/)
  }
})
