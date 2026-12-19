import { test } from 'node:test'
import assert from 'node:assert/strict'
import { voteInfo, ordered, photo, cardTitle, toggle } from '../src/case.ts'

test('零票没有领先者，允许平票或单独领先', () => {
  assert.deepEqual(voteInfo([0, 0, 0, 0, 0, 0]), { total: 0, leaders: [] })
  assert.deepEqual(voteInfo([3, 0, 3, 1, 2, 0]), { total: 9, leaders: [0, 2] })
  assert.deepEqual(voteInfo([1, 2, 7, 3, 4, 6]), { total: 23, leaders: [2] })
})
test('支持多选、去选和再次选择，不改写原有物证', () => {
  const a = ['E1']
  assert.deepEqual(toggle(a, 'E4'), ['E1', 'E4'])
  assert.deepEqual(toggle(a, 'E1'), [])
  assert.deepEqual(a, ['E1'])
})
const c = {
  id: 'session',
  cards: [
    { id: 'E0', title: '交接', time: '20:40:00' },
    { id: 'E4', title: '记录', time: '20:43:05' },
    { id: 'E1', title: '日志', time: '20:42:12' },
  ],
}
test('时间线按发生时间排序，不影响原始收集顺序', () => {
  assert.deepEqual(
    ordered(c).map((x) => x.id),
    ['E0', 'E1', 'E4'],
  )
  assert.deepEqual(
    c.cards.map((x) => x.id),
    ['E0', 'E4', 'E1'],
  )
})
test('只显示当前案卷已有的标题，图片路径绑定本局', () => {
  assert.equal(cardTitle(c, 'E2'), '')
  assert.equal(cardTitle(c, 'E4'), '记录')
  assert.equal(photo(c, 'E0'), '/api/cases/session/evidence/E0')
})
