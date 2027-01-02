import snapshot from '../../data/snapshot.json' with { type: 'json' }
import life from '../life.json' with { type: 'json' }

// 주간 갱신이나 같은 주의 정정판이 들어와도 완주 저장본의 아홉 판을 재현한다.
export default snapshot.filter(b => life.keys.includes(`${b.week}/${b.slug}/${b.revision}`))
