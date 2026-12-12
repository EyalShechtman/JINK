import test from 'node:test'
import assert from 'node:assert/strict'
import { createWrist } from '../public/wrist.js'

function phone() {
  const shots = []
  const wrist = createWrist(packet => shots.push(packet))
  let now = 0, dt = 20
  function feed(alpha, z = 0, n = 1, x = 0, y = 0) {
    let state
    for (let i = 0; i < n; i++) {
      state = wrist.sample({
        acceleration: { x, y, z },
        accelerationIncludingGravity: { x, y: 9.81 + y, z },
      }, now += dt, true, { alpha, beta: 90, gamma: 0 })
      assert.equal(typeof state.armed, 'boolean')
      assert.ok(state.gate)
    }
    return state
  }
  function train(strength = 8) {
    assert.equal(feed(0, 0, 51).gate, 'trained')
    assert.equal(feed(270, 0, 14).armed, true)
    assert.equal(feed(0, -8).gate, 'wrongFace')
    assert.equal(feed(180, strength, 4).gate, 'practice')
    assert.equal(feed(270, 0, 22).gate, 'armed')
    assert.equal(feed(0, -strength, 4).gate, 'practice')
    assert.equal(feed(270, 0, 22).gate, 'armed')
    assert.equal(shots.length, 0)
  }
  return { feed, train, shots, setRate(hz) { dt = 1000 / hz } }
}

test('diagnostics preserve coach status and distinguish stillness from drift', () => {
  const { feed } = phone()
  const initial = feed(0)
  assert.deepEqual(initial, { stage: 'neutral', progress: 0 })
  assert.equal(initial.gate, 'holding')
  assert.equal(initial.armed, false)
  assert.equal(feed(8).gate, 'holdDrift')
  assert.equal(feed(0, 1).gate, 'holdStill')
  assert.equal(feed(0, 0, 51).gate, 'trained')
  assert.equal(feed(90).gate, 'holdFace')
  assert.equal(initial.gate, 'holding')
})

test('weak feedback distinguishes direction, sustained low peaks and practice strength', () => {
  const { train, feed, shots } = phone()
  train(18)
  assert.equal(feed(180, 0, 1, 0, 6).gate, 'vertical')
  assert.equal(feed(180, -6).gate, 'opposite')
  assert.equal(feed(270, -6).gate, 'edge')
  assert.equal(feed(180, 0, 1, 6).gate, 'direction')
  assert.equal(feed(180, 4).gate, 'duration')
  assert.equal(feed(180, 4, 3).gate, 'peak')
  assert.equal(feed(180, 4, 5).gate, 'timeout')
  assert.equal(feed(180, 0, 10).armed, true)
  const soft = feed(180, 6, 4)
  assert.equal(soft.reason, 'weak')
  assert.equal(soft.gate, 'relative')
  assert.equal(soft.armed, false)
  assert.equal(shots.length, 0)
})

test('continuous recovery motion prevents rearming even after cooldown', () => {
  const { train, feed, shots } = phone()
  train()
  assert.equal(feed(180, 8, 4).gate, 'swing')
  // 50 Hz follow-through and recovery with short pauses at each reversal.
  const gates = new Set()
  for (let i = 1; i <= 75; i++) {
    const phase = i * Math.PI / 15
    const state = feed(270 - 90 * Math.cos(phase), 2.5 * Math.sin(phase))
    gates.add(state.gate)
    assert.equal(state.armed, false)
  }
  assert.deepEqual(gates, new Set(['cooldown', 'rearm']))
  assert.equal(feed(0, -8, 4).gate, 'rearm')
  assert.equal(shots.length, 1)
  assert.equal(feed(0, 0, 9).gate, 'rearm') // 160 ms since first quiet sample
  assert.equal(feed(0).gate, 'armed')
  assert.equal(feed(0, -8, 4).gate, 'swing')
  assert.deepEqual(shots.map(s => s.stroke), ['forehand', 'backhand'])
})

test('pending pulses identify the first unsatisfied drive or strength check', () => {
  const { train, feed } = phone()
  train()
  assert.equal(feed(180, 0, 4, 6).gate, 'drive')
  assert.equal(feed(180).gate, 'weak')
  assert.equal(feed(180, 0, 9).armed, true)
  feed(180, 2, 3)
  assert.equal(feed(180, 5).gate, 'mean')
  assert.equal(feed(180, 9).gate, 'decay')
  assert.equal(feed(180, 9).gate, 'swing')
  assert.equal(feed(180, 0, 35).armed, true)
  feed(180, 18)
  assert.equal(feed(180, 3, 3).gate, 'decay')
})

for (const hz of [20, 30, 60, 100]) {
  test(`gentle edge movement permits the next stroke at ${hz} Hz`, () => {
    const { train, feed, shots, setRate } = phone()
    train()
    assert.equal(feed(180, 8, 4).gate, 'swing')
    setRate(hz)
    for (let i = 1; i * 1000 / hz <= 1620; i++) {
      const ms = i * 1000 / hz
      const state = feed(270, 2 * Math.sin(ms / 110))
      if (ms < 700) assert.equal(state.gate, 'cooldown')
    }
    assert.equal(shots.length, 1)
    feed(0, -8, Math.ceil(.1 * hz))
    assert.deepEqual(shots.map(s => s.stroke), ['forehand', 'backhand'])
  })
}

test('recovery still requires plausible gravity and a full 180 ms after interruption', () => {
  const { train, feed, shots } = phone()
  train()
  assert.equal(feed(180, 8, 4).gate, 'swing')
  assert.equal(feed(270, 2.5, 40).gate, 'rearm')
  assert.equal(feed(270, 2, 9).armed, false)
  assert.equal(feed(270, 0, 1, 0, 2).gate, 'restGravity')
  assert.equal(feed(270, 2, 9).armed, false)
  assert.equal(feed(270, 2).gate, 'armed')
  assert.equal(feed(270, 2).gate, 'edge')
  assert.equal(shots.length, 1)
})
