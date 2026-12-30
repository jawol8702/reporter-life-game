import { initial, remaining, step } from './play.mjs'
import { explain, solve } from './round.mjs'

export function tutorialStep(state, action) {
  if (action === 'tutorial' || action === 'tutor-repeat') return { ...initial(), stage: 1 }
  if (!state || state.stage === 2 && action !== 'tutor-undo') return state
  const move = /^tutor-remove-([A-F])$/.exec(action)?.[1]
  if (!move && action !== 'tutor-undo' && action !== 'tutor-seal') return state
  const next = step(state, move || action.slice(6))
  if (next === state) return state
  const stage = state.stage === 1 ? 2 : next.sealed ? 5 : next.removed.length === 4 ? 4 : 3
  return { ...next, stage }
}

function tutorPages(board, state) {
  return board.pages.map(({ letter, items }) => {
    const off = state.removed.includes(letter)
    const disabled = off || state.stage === 2 || state.stage === 4
    const names = [...new Map(items.map(x => [x.id, printedName(x)])).values()]
    const label = off ? '제외됨' : disabled ? '남김' : '빼기'
    return inkBtn('tutor-remove-' + letter, `<strong>${safeText(letter)}</strong>
      <span>${names.map(safeText).join(' · ')}</span><small>${names.length}개</small><b>${label}</b>`,
      'tutor-page' + (off ? ' tutor-off' : ''), disabled)
  }).join('')
}

let tutorialState
export function tutorialAction(a, b) {
  if (a !== 'tutorial' && !a.startsWith('tutor-')) return false
  const next = tutorialStep(tutorialState, a)
  if (next === tutorialState) return true
  tutorialState = next
  const { stage, removed, sealed } = next
  const pages = remaining(next)
  const { kept, missing, sources } = explain(b, pages)
  const { best } = solve(b)
  const names = new Map(b.pages.flatMap(p => p.items.map(x => [x.id, printedName(x)])))
  const name = id => `‘${safeText(names.get(id))}’`
  let heading, detail, content, focus
  if (sealed) {
    const [left, right] = [...pages].map(l => kept.filter(id => sources[id].includes(l)).length)
    const shared = kept.filter(id => [...pages].every(l => sources[id].includes(l)))
    heading = kept.length === best ? '가장 많이 남겼어요!' : `목표까지 ${best - kept.length}개 남았어요`
    detail = shared.length ? `${name(shared[0])}처럼 두 장에 똑같이 적힌 이름은 한 번만 세요.`
      : '두 장에 겹치는 이름이 없어 모두 한 번씩 셌어요.'
    content = `<div id="tutor-status" class="tutor-score"><strong>${kept.length}개</strong> 최고 ${best}개
      <p>${pages[0]} ${left}개 + ${pages[1]} ${right}개 − 겹친 이름 ${shared.length}개</p></div>
      ${inkBtn('tutor-repeat', '다시 연습하기', 'line')}`
    focus = 'skip-quiz'
  } else {
    heading = stage === 1 ? '원고 한 장을 빼 보세요' : stage === 2 ? '방금 뺀 원고를 되살려 보세요'
      : stage === 4 ? `${pages[0]} · ${pages[1]} 두 장을 확정하세요`
      : removed ? `원고 ${pages.length - 2}장을 더 빼세요` : '네 장을 빼고 두 장만 남기세요'
    detail = stage === 1 ? (b.aliases ? `두 장에 이름을 가장 많이 남겨 보세요. ${namePairs(b)[0]}는 다르게 적혀 있어 2개로 세요.` : '신문에는 두 장만 실을 수 있어요. 최대한 많은 이름을 남겨 보세요.')
      : '여섯 장이 다시 모였어요. 똑같이 적힌 이름은 한 번만 세요.'
    if (removed) {
      const last = removed.at(-1)
      detail = safeText(moveResult(b, last, pages, { missing, sources }))
    }
    const undo = removed ? inkBtn('tutor-undo', '직전 선택 취소', stage === 2 ? 'primary' : 'line') : ''
    content = `<div id="tutor-status" class="tutor-count">남은 원고 ${pages.length}장 · 이름 ${kept.length}개 <b>두 장 목표 ${best}개</b></div>
      <div class="tutor-pages">${tutorPages(b, next)}</div>
      <div class="tutor-tools">${undo}${stage === 4 ? inkBtn('tutor-seal', '두 장 확정', 'primary') : ''}</div>`
    focus = stage === 2 ? 'tutor-undo' : stage === 4 ? 'tutor-seal' : 'tutor-remove-' + pages[0]
  }
  showPanel('튜토리얼', `<section class="tutor" data-stage="${stage}">
    <div id="tutor-instruction"><h3><span>${sealed ? '완료' : stage + ' / 4'}</span>${heading}</h3>
      <p>${detail}</p></div>${content}
    ${inkBtn('skip-quiz', sealed ? '본게임 시작' : '건너뛰고 본게임 시작', sealed ? 'primary' : 'tutor-skip')}
    ${dataReference(b)}
  </section>`)
  pop.querySelector('[data-act="close"]').textContent = '표지로 돌아가기'
  const target = pop.querySelector(`[data-act="${focus}"]`)
  target.setAttribute('aria-describedby', 'tutor-instruction tutor-status')
  pop.scrollTop = 0
  target.focus()
  return true
}
