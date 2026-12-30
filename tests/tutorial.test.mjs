import test from 'node:test'
import assert from 'node:assert/strict'
import { remaining } from '../src/play.mjs'
import { tutorialStep } from '../src/tutorial.mjs'

test('처음 한 장을 뺀 뒤 취소를 직접 해야 나머지 원고를 고를 수 있다', () => {
  const start = tutorialStep(undefined, 'tutorial')
  assert.equal(start.stage, 1)
  for (const action of ['tutor-undo', 'tutor-seal', 'tutor-remove-AB', 'tutor-remove-reset']) {
    assert.deepEqual(tutorialStep(start, action), start)
  }
  const removed = tutorialStep(start, 'tutor-remove-C')
  assert.equal(removed.stage, 2)
  assert.equal(remaining(removed), 'ABDEF')
  assert.deepEqual(tutorialStep(removed, 'tutor-remove-D'), removed)
  const restored = tutorialStep(removed, 'tutor-undo')
  assert.equal(restored.stage, 3)
  assert.equal(remaining(restored), 'ABCDEF')
  assert.equal(remaining(start), 'ABCDEF')
})

test('네 장을 뺀 뒤에도 조합을 고칠 수 있고 확정 후 반복하면 처음부터 시작한다', () => {
  const start = tutorialStep(undefined, 'tutorial')
  const ready = ['tutor-remove-A', 'tutor-undo', 'tutor-remove-D', 'tutor-remove-D',
    'tutor-remove-B', 'tutor-remove-F'].reduce(tutorialStep, start)
  assert.equal(remaining(ready), 'ACE')
  assert.deepEqual(tutorialStep(ready, 'tutor-seal'), ready)
  const pair = tutorialStep(ready, 'tutor-remove-A')
  assert.equal(pair.stage, 4)
  assert.equal(remaining(pair), 'CE')
  assert.deepEqual(tutorialStep(pair, 'tutor-remove-E'), pair)
  assert.deepEqual(tutorialStep(pair, 'tutor-undo'), ready)
  const done = tutorialStep(pair, 'tutor-seal')
  assert.equal(done.stage, 5)
  assert.equal(done.sealed, true)
  assert.equal(remaining(done), 'CE')
  assert.deepEqual(tutorialStep(done, 'tutor-undo'), done)
  assert.deepEqual(tutorialStep(done, 'tutor-repeat'), start)
  assert.deepEqual(tutorialStep(pair, 'tutorial'), start)
})
