// README의 ‘이 자료에서 찾은 사실’을 저장해 둔 자료에서 다시 세어 적는다. 자료가 늘면 npm run facts 한 번으로 숫자가 모두 바뀐다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { leafOf, lifeOf } from '../src/life.mjs'

const load = path => existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : []
export const savedLife = () => lifeOf([...load('data/history.json'), ...load('data/snapshot.json').map(leafOf)])
const share = ([n, all]) => all ? Math.round(n / all * 100) : 0
const num = n => n.toLocaleString('ko-KR')
const times = ([n, all]) => `${num(all)}번 중 ${num(n)}번`

// 혼자 말한 이름이 많이 사라진 AI와 적게 사라진 AI. 다섯 번 넘게 센 AI끼리만 견주고, 차이가 15%p가 안 되면 갈렸다고 말하지 않는다.
function whoAlone(life, mark = '') {
  const gone = {}
  for (const x of life.cases) { const row = gone[x.by] ??= [0, 0]; row[1]++; if (x.gone) row[0]++ }
  const rows = Object.entries(gone).filter(x => x[1][1] > 5).sort((a, b) => share(b[1]) - share(a[1]))
  const [most, least] = [rows[0], rows.at(-1)], say = ([by, n]) => `${by}만 말한 이름은 ${share(n)}%(${times(n)})`
  return rows.length < 2 || share(most[1]) - share(least[1]) < 15 ? '' : `${mark}누가 혼자 말했느냐도 갈랐습니다.${mark} ${say(most)}, ${say(least)}가 사라졌습니다.`
}
const back = life => { const later = life.cases.filter(x => x.back !== null); return [later.length, later.filter(x => x.back).length] }

export function factsBlock(life) {
  const who = whoAlone(life, '**'), [later, returned] = back(life), alone = Object.entries(life.alone).sort((a, b) => share(a[1]) - share(b[1])), [quiet, loud] = [alone[0], alone.at(-1)]
  const row = (name, n, strong) => `| ${name} | ${strong ? `**${share(life.next[n])}%**` : share(life.next[n]) + '%'} (${times(life.next[n])}) |`
  return `**몇 곳이 말했느냐에 따라 다음 주가 갈립니다.** 질문 ${life.questions}개를 ${life.weeks}주에 걸쳐 물은 답 ${num(life.answers)}건에서 잇단 두 주를 견주었고, 한 곳만 말한 ${num(life.cases.length)}번은 [하나도 빼지 않고 모두 적었습니다](https://jawol8702.github.io/reporter-life-game/life/).

| 그 주에 이름을 말한 AI | 다음 주에 여섯 곳 모두에서 사라짐 |
|---|---|
${[row('한 곳', 1, true), row('두 곳', 2), row('세 곳', 3), row('네 곳 이상', 4, true)].join('\n')}

${who && `- ${who}\n`}- **사라진 이름은 돌아오기도 합니다.** 사라진 뒤 한 주를 더 잰 이름 ${num(later)}개 가운데 ${num(returned)}개가 그다음 주에 돌아왔습니다.
- **같은 질문에도 답이 갈립니다.** 나온 이름 ${num(life.spread.names)}개 가운데 ${num(life.spread.one)}개(${share([life.spread.one, life.spread.names])}%)는 한 곳만 말했고, 여섯 곳이 모두 말한 이름은 ${num(life.spread.all)}개(${share([life.spread.all, life.spread.names])}%)뿐입니다.
- **혼자 말하는 버릇도 다릅니다.** ${quiet[0]}만 말한 이름은 ${num(quiet[1][1])}개 중 ${num(quiet[1][0])}개, ${loud[0]}만 말한 이름은 ${num(loud[1][1])}개 중 ${num(loud[1][0])}개였습니다.`
}
// 제출문에 넣을 한 문단
export function factsOf(life) {
  const who = whoAlone(life), [later, returned] = back(life), three = [life.next[3][0] + life.next[4][0], life.next[3][1] + life.next[4][1]]
  return `질문 ${life.questions}개를 ${life.weeks}주에 걸쳐 물은 답 ${num(life.answers)}건에서 셌습니다. AI 한 곳만 말한 이름은 다음 주에 ${share(life.next[1])}%가 사라졌습니다(${times(life.next[1])}). 두 곳은 ${share(life.next[2])}%(${times(life.next[2])}), 세 곳 이상은 ${share(three)}%(${times(three)})였습니다. ${who && who + ' '}사라진 뒤 한 주를 더 잰 이름 ${num(later)}개 가운데 ${num(returned)}개는 돌아왔습니다. 센 ${num(life.cases.length)}번은 /life/ 에 하나도 빼지 않고 적었습니다.`
}

if (import.meta.main) {
  const life = savedLife(), old = readFileSync('README.md', 'utf8'), line = old.includes('\r\n') ? '\r\n' : '\n'
  const now = old.replaceAll('\r\n', '\n').replace(/(<!-- 센 수 -->\n)[\s\S]*?(\n<!-- \/센 수 -->)/, (_, a, b) => a + factsBlock(life) + b).replaceAll('\n', line)
  writeFileSync('README.md', now)
  console.log((now === old ? 'README는 그대로입니다.' : 'README의 숫자를 고쳤습니다.') + '\n\n제출문에 넣을 문단:\n' + factsOf(life))
}
