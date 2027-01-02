// README의 ‘이 자료에서 찾은 사실’을 저장해 둔 자료에서 다시 세어 적는다. 자료가 늘면 npm run facts 한 번으로 숫자가 모두 바뀐다.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { leafOf, lifeOf } from '../src/life.mjs'

const load = path => existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : []
export const savedLife = () => lifeOf([...load('data/history.json'), ...load(existsSync('data/live.json') ? 'data/live.json' : 'data/snapshot.json').map(leafOf)])
const share = ([n, all]) => Math.round(n / all * 100)
const num = n => n.toLocaleString('ko-KR')
const times = ([n, all]) => `${num(all)}번 중 ${num(n)}번`
const rate = (row, mark = '') => row[1] ? `${mark}${share(row)}%${mark} (${times(row)})` : '표본 없음'

// 혼자 말한 이름이 많이 사라진 AI와 적게 사라진 AI. 다섯 번 넘게 센 AI끼리만 견주고, 차이가 15%p가 안 되면 갈렸다고 말하지 않는다.
function whoAlone(life, mark = '') {
  const gone = {}
  for (const x of life.cases) { const row = gone[x.by] ??= [0, 0]; row[1]++; if (x.gone) row[0]++ }
  const rows = Object.entries(gone).filter(x => x[1][1] > 5).sort((a, b) => share(b[1]) - share(a[1]))
  const [most, least] = [rows[0], rows.at(-1)], say = ([by, n]) => `${by}만 말한 경우 ${rate(n)}`
  return rows.length < 2 || share(most[1]) - share(least[1]) < 15 ? '' : `${mark}한 곳만 말한 경우를 서비스별로 나눴습니다.${mark} 다음 주에 사라진 비율은 ${say(most)}, ${say(least)}였습니다.`
}
function back(life) {
  const later = life.cases.filter(x => x.back !== null)
  return later.length ? `한 곳만 말하고 다음 주에 사라진 뒤 한 주 더 잰 ${num(later.length)}건 가운데 ${num(later.filter(x => x.back).length)}건은 다시 나왔습니다.` : ''
}

export function factsBlock(life) {
  const { comparison, spread } = life
  const alone = Object.entries(life.alone).filter(([, counts]) => counts[1]).sort((a, b) => share(a[1]) - share(b[1]))
  const [quiet, loud] = [alone[0], alone.at(-1)]
  const row = (name, n, mark) => `| ${name} | ${rate(life.next[n], mark)} |`
  const details = [
    life.cases.length && `[한 곳만 말한 ${num(life.cases.length)}건](https://jawol8702.github.io/reporter-life-game/life/)을 원본 주소로 구분하면 서로 다른 이름은 ${num(comparison.uniqueOne)}개입니다.`,
    whoAlone(life, '**'), back(life),
    spread.names && `전체 ${num(spread.names)}건 중 한 곳만 말한 경우는 ${num(spread.one)}건(${share([spread.one, spread.names])}%), 여섯 곳이 모두 말한 경우는 ${num(spread.all)}건(${share([spread.all, spread.names])}%)입니다.`,
    alone.length > 1 && `${quiet[0]}가 말한 ${num(quiet[1][1])}건 중 다른 곳이 말하지 않은 경우는 ${num(quiet[1][0])}건, ${loud[0]}는 ${num(loud[1][1])}건 중 ${num(loud[1][0])}건입니다.`
  ]
  return `질문 ${life.questions}개를 ${life.weeks}주에 걸쳐 물은 답 ${num(life.answers)}건에서 원본 주소가 서로 다른 이름 ${num(spread.unique)}개를 찾았습니다. 같은 이름도 질문이나 측정 주가 다르면 따로 세어 누적 ${num(spread.names)}건입니다.

**다음 주에도 같은 이름이 나왔을까요?** 연속으로 두 주 이상 측정한 질문 ${num(comparison.questions)}개에서 잇단 두 주 ${num(comparison.pairs)}쌍을 견줬습니다. 앞 주에 나온 이름 ${num(comparison.observations)}건이 비교 대상입니다.

| 그 주에 이름을 말한 AI | 다음 주에 여섯 곳 모두에서 사라짐 |
|---|---|
${[row('한 곳', 1, '**'), row('두 곳', 2), row('세 곳', 3), row('네 곳 이상', 4, '**')].join('\n')}

${details.filter(Boolean).map(line => '- ' + line).join('\n')}`
}
// 제출문에 넣을 한 문단
export function factsOf(life) {
  const { next, comparison } = life, three = [next[3][0] + next[4][0], next[3][1] + next[4][1]]
  return [`질문 ${num(comparison.questions)}개에서 잇단 두 주 ${num(comparison.pairs)}쌍을 견줘 이름 ${num(comparison.observations)}건을 추적했습니다. 다음 주에 사라진 비율은 AI 한 곳만 말한 경우 ${rate(next[1])}, 두 곳 ${rate(next[2])}, 세 곳 이상 ${rate(three)}입니다.`,
    whoAlone(life), back(life), life.cases.length && `한 곳만 말한 ${num(life.cases.length)}건(원본 주소 ${num(comparison.uniqueOne)}개)은 /life/에 모두 적었습니다.`].filter(Boolean).join(' ')
}

if (import.meta.main) {
  const life = savedLife(), old = readFileSync('README.md', 'utf8'), line = old.includes('\r\n') ? '\r\n' : '\n'
  const now = old.replaceAll('\r\n', '\n').replace(/(<!-- 센 수 -->\n)[\s\S]*?(\n<!-- \/센 수 -->)/, (_, a, b) => a + factsBlock(life) + b).replaceAll('\n', line)
  writeFileSync('README.md', now)
  console.log((now === old ? 'README는 그대로입니다.' : 'README의 숫자를 고쳤습니다.') + '\n\n제출문에 넣을 문단:\n' + factsOf(life))
}
