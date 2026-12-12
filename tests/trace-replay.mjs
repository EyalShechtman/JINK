import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createWrist } from '../public/wrist.js'

const cli = fileURLToPath(new URL('../tools/replay.mjs', import.meta.url))
function run(rows, ...args) {
  const input = rows.map(row => JSON.stringify({ session: 'private', ...row })).join('\n') + '\n{"private"'
  const result = spawnSync(process.execPath, [cli, '-', ...args], { input, encoding: 'utf8' })
  assert.doesNotMatch(result.stdout + result.stderr, /private|9\.81|timeStamp/)
  assert.equal(result.status, 0, result.stderr)
  const report = JSON.parse(result.stdout)
  assert.equal(report.malformed, 1)
  return report.sessions
}

test('replays practice and a left-handed swing, compares gates and keeps summary counts separate', () => {
  const rows = []
  const wrist = createWrist(() => {}, 'left')
  let seq = 0
  function hold(alpha, frames, z = 0) {
    for (let i = 0; i < frames; i++) {
      const ms = ++seq * 20
      const state = wrist.sample({
        acceleration: { x: 0, y: 0, z }, accelerationIncludingGravity: { x: 0, y: 9.81, z },
      }, ms, true, { alpha, beta: 90, gamma: 0, timeStamp: ms - 5 })
      rows.push({ event: 'trace', seq, ms, age: 5, hand: 'left', portrait: true,
        a: [0, 0, z], b: [0, 9.81, z], g: [null, null, null], o: [alpha, 90, 0],
        gate: state.gate, face: state.face })
    }
  }
  hold(0, 60)
  hold(270, 20)
  hold(0, 6, -8)
  hold(270, 40)
  hold(180, 6, 8)
  hold(270, 40)
  rows.push({ role: 'host', event: 'setup', outcome: 'start' })
  hold(0, 6, -8)
  rows.push({ event: 'sample', gate: 'swing', stroke: 'forehand' },
    { event: 'swing', outcome: 'forwarded' }, { event: 'receive', outcome: 'queued' },
    ...['hit', 'perfect', 'miss', 'early'].map(outcome => ({ event: 'result', outcome })))
  for (const outcome of ['reset', 'start']) {
    rows.push({ role: 'phone', event: 'setup', outcome })
    wrist.reset()
    hold(0, 60)
  }
  const [s] = run(rows)
  assert.equal(s.gateMismatches, 0)
  assert.deepEqual(s.trace, s.replay)
  assert.equal(s.replay.forehand, 1)
  assert.equal(s.replay.detected, 1)
  assert.equal(s.summary.detected, 1)
  assert.equal(s.replay.gates.practice, 2)
  assert.deepEqual(s.delivery, { forwarded: 1, dropped: 0, received: 1, hit: 1, perfect: 1, miss: 1, early: 1 })
})

test('reports lost samples, duplicate sequence, stale orientation and malformed trace', () => {
  const frame = { event: 'trace', ms: 400, age: 300, gate: 'orientation', portrait: true, hand: 'right',
    a: [0, 0, 0], b: [0, 9.81, 0], g: [0, 0, 0], o: [0, 90, 0] }
  const [s] = run([{ ...frame, seq: 1 }, { ...frame, seq: 4, gate: 'private' },
    { ...frame, seq: 4 }, { ...frame, seq: 5, a: null }])
  assert.deepEqual([s.samples, s.gaps, s.missing, s.outOfOrder, s.invalid], [2, 1, 2, 1, 1])
  assert.equal(s.replay.gates.orientation, 2)
  assert.equal(s.gateMismatches, 1)
})

test('isolates legacy summary windows by session without claiming replay', () => {
  const rows = [{ event: 'sample', gate: 'rearm', count: 12 },
    { session: 'other', event: 'sample', gate: 'swing', stroke: 'backhand' },
    { event: 'sample', gate: 'rearm' }]
  const [first, second] = run(rows)
  assert.deepEqual(first.summary.gates, { rearm: 2 })
  assert.equal(first.replay, undefined)
  assert.equal(second.summary.backhand, 1)
  assert.deepEqual(run(rows, 'other'), [second])
})
