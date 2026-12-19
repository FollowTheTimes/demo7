export type Character = { id: number; name: string; job: string; scope: string; line: string }
export type Card = {
  id: string
  title: string
  body: string
  source: string
  time: string
  image: boolean
  via: string[]
  records: [string, string][]
}
export type Turn = {
  turnId: string
  question: string
  actor: number
  answer: string
  askedAt?: string
  unlock: string | null
  presented: string[]
  mode: 'model' | 'rule' | 'checked' | 'fallback'
}
export type Vote = { votes: number[]; actor: number; place: number; motive: number; citations: string[] }
export type Verdict = Vote & { missing: string[]; correct: boolean }
export type Solution = {
  solved: boolean
  early: boolean
  votes: number[]
  actor: string
  place: string
  motive: string
  summary: string
  timeline: string[][]
}
export type Case = {
  id: string
  cast: Character[]
  cards: Card[]
  turns: Turn[]
  dry: number
  doubts: string[]
  verdict: Verdict | null
  places: string[]
  motives: string[]
  solution: Solution | null
}
export type Hint = { text: string; actor?: number; cards?: string[] }
export const prompts = [
  ['签收之后，展柜开过几次？', '交接时样机齐全吗？'],
  ['撤场时你在拍什么？', '能按这段时间查一下照片吗？'],
  ['怎么核实画面上的人？', '可以调另一个角度的监控吗？'],
  ['这套样机怎么追踪？', '核对一下开柜后的标签读数。'],
  ['撤场的器材怎样登记？', '请按这个区域核对入库记录。'],
  ['你当晚负责什么？', '请解释一下我出示的材料。'],
]
export function toggle<T>(arr: T[], val: T): T[] {
  return arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]
}
export function voteInfo(votes: number[]) {
  const total = votes.reduce((sum, x) => x + sum, 0)
  const leaders = total
    ? votes.map((n, i) => (n === Math.max(...votes) ? i : -1)).filter((x) => x !== -1)
    : []
  return { total, leaders }
}
export const cardTitle = (c: Case, id: string) => c.cards.find((x) => x.id === id)?.title || ''
export const photo = (c: Case, id: string) => '/api/cases/' + c.id + '/evidence/' + id
export function ordered(c: Case) {
  return [...c.cards].sort((a, b) => a.time.localeCompare(b.time))
}
