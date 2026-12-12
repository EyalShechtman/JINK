import test from 'node:test'
import assert from 'node:assert/strict'
import { createWrist } from '../public/wrist.js'

function phone(hand = 'right', sign = 1) {
  const shots = []
  const wrist = createWrist(shot => shots.push(shot.stroke), hand)
  let now = 0
  function feed(alpha, count = 1, { gravity = 9.81, z = 0, rotation = 0 } = {}) {
    let state
    for (let i = 0; i < count; i++) {
      now += 25
      state = wrist.sample({
        acceleration: { x: 0, y: 0, z: sign * z },
        accelerationIncludingGravity: { x: 0, y: sign * gravity, z: sign * z },
        rotationRate: { alpha: rotation, beta: 0, gamma: 0 },
      }, now, true, { alpha, beta: 90, gamma: 0, timeStamp: now })
    }
    return state
  }
  function train() {
    feed(0, 41)
    feed(270, 11)
    const first = hand === 'right' ? 1 : -1
    for (const dir of [first, -first]) {
      assert.equal(feed(270 - 90 * dir, 3, { z: 8 * dir }).gate, 'practice')
      assert.equal(feed(270, 25).armed, true)
    }
    assert.deepEqual(shots, [])
  }
  return { feed, train, shots }
}

for (const [stage, alpha, frames] of [['neutral', 0, 40], ['edge', 270, 10]]) {
  test(stage + ' pauses for tremor and a transient spike without crediting noisy time', () => {
    const { feed } = phone()
    if (stage === 'edge') feed(0, 41)
    const progress = feed(alpha, frames / 2 + 1).progress
    assert.equal(progress, .5)
    for (const noise of [{ rotation: 21 }, { z: 1.2 }]) {
      const paused = feed(alpha, 1, noise)
      assert.equal(paused.reason, undefined)
      assert.equal(paused.progress, progress)
    }
    assert.equal(feed(alpha, frames / 2 - 1).stage, stage)
    assert.equal(feed(alpha).gate, 'trained')
  })

  test(stage + ' resets on sustained drift, sustained shaking or a decisive turn', () => {
    for (const [offset, noise, count] of [[7, {}, stage === 'edge' ? 3 : 4], [0, { z: 1 }, 4], [20, {}, 1]]) {
      const { feed } = phone()
      if (stage === 'edge') feed(0, 41)
      feed(alpha, frames)
      assert.equal(feed(alpha + offset, count, noise).progress, 0)
      assert.equal(feed(alpha).progress, 0)
      assert.equal(feed(alpha, frames - 1).stage, stage)
      assert.equal(feed(alpha).gate, 'trained')
    }
  })
}

test('repeated isolated tremors cannot accumulate enough quiet time', () => {
  const { feed } = phone()
  for (let i = 0; i < 30; i++) {
    assert.equal(feed(0, 2).stage, 'neutral')
    assert.equal(feed(0, 1, { rotation: 18 }).stage, 'neutral')
  }
})

for (const hand of ['left', 'right']) for (const sign of [-1, 1]) {
  test(hand + ' with gravity sign ' + sign + ' stays armed through brief gravity noise', () => {
    const { feed, train, shots } = phone(hand, sign)
    train()
    feed(270, 2, { z: 9, rotation: 200 })
    const noise = feed(270, 2, { gravity: 11.6 })
    assert.equal(noise.gate, 'restGravity')
    assert.equal(noise.reason, undefined)
    assert.equal(noise.armed, true)
    assert.equal(feed(180, 1, { z: 9, rotation: 200 }).gate, 'duration')
    assert.deepEqual(shots, [])
    assert.equal(feed(180, 1, { z: 9, rotation: 200 }).gate, 'swing')
    assert.deepEqual(shots, [hand === 'right' ? 'forehand' : 'backhand'])
  })
}

test('persistent gravity error disarms without a calibration prompt and cannot rearm', () => {
  const { feed, train, shots } = phone()
  train()
  for (let i = 1; i <= 40; i++) {
    const state = feed(270, 1, { gravity: 8 })
    assert.notEqual(state.reason, 'still')
    if (i > 4) assert.equal(state.armed, false)
  }
  feed(180, 4, { z: 8 })
  assert.deepEqual(shots, [])
  assert.equal(feed(270, 5).armed, false)
  assert.equal(feed(270).armed, true)
})

test('gravity noise after a strong face impulse still requires a fresh rest', () => {
  const { feed, train, shots } = phone()
  train()
  assert.equal(feed(180, 1, { z: 9 }).gate, 'duration')
  const interrupted = feed(180, 1, { gravity: 11.6 })
  assert.equal(interrupted.armed, false)
  assert.equal(interrupted.reason, 'rest')
  feed(180, 4, { z: 9 })
  assert.deepEqual(shots, [])
})
