// 자료나 게임이 느리거나 실패했을 때 화면에 알리는 말. 게임 파일을 못 받아도 나와야 해서 첫 HTML 안에 그대로 넣는다.
export const notices={
  slow:'불러오는 데 시간이 걸립니다.',
  failed:'기록을 불러오지 못했습니다.',
  broken:'측정 기록이 비어 있거나 깨져 있습니다.',
  game:'게임을 불러오지 못했습니다.',
  stopped:'게임을 열다 멈췄습니다.',
}

// 4초가 지나도 게임이 뜨지 않거나, 파일을 받지 못하거나, 자료가 깨지면 까닭과 ‘다시 불러오기’를 띄운다.
export function watchLoading(notices,{find,loaded,later,listen}){
  const show=why=>{
    const hint=find('loading') // 게임이 뜨면 사라지는 칸이라 부를 때마다 찾는다
    if(!hint?.hidden)return
    find('app').inert=true
    hint.hidden=false
    hint.firstChild.textContent=notices[why]+' '
    globalThis.scrollTo?.(0,0)
  }
  later(()=>show('slow'),4000)
  listen('error',e=>{if(e.error)show(loaded()?'stopped':'broken')})
  return show
}
