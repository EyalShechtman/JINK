import test from 'node:test'
import assert from 'node:assert/strict'
import { createWrist } from '../public/wrist.js'

const upright = { alpha: 0, beta: 90, gamma: 0 }
const still = {
  accelerationIncludingGravity: { x: 0, y: 9.81, z: 0 },
  acceleration: { x: 0, y: 0, z: 0 },
}

function phone(hand = 'right', sign = 1) {
  let now = 0
  const shots = []
  const wrist = createWrist(packet => shots.push(packet), hand)
  function feed(alpha, n = 1, z = 0, beta = 90, gamma = 0) {
    let state
    for (let i = 0; i < n; i++) {
      state = wrist.sample({
        accelerationIncludingGravity: { x: 0, y: sign * 9.81, z: sign * z },
        acceleration: { x: 0, y: 0, z: sign * z },
      }, now += 25, true, { alpha, beta, gamma, timeStamp: now })
    }
    return state
  }
  return { wrist, feed, shots }
}

test('requires fresh finite orientation, linear acceleration, gravity and continuous upright rest', () => {
  const wrist = createWrist(assert.fail)
  for (const orientation of [null, {}, { ...upright, gamma: null }, { ...upright, alpha: NaN },
    { ...upright, timeStamp: 0 }]) {
    assert.equal(wrist.sample(still, 500, true, orientation).reason, 'orientation')
  }
  for (const event of [{}, { ...still, acceleration: null }, { ...still, accelerationIncludingGravity: still.acceleration },
    { ...still, acceleration: { x: 0, y: 0, z: Infinity } }]) {
    assert.equal(wrist.sample(event, 500, true, upright).reason, 'sensor')
  }
  assert.equal(wrist.sample(still, 500, false, upright).reason, 'upright')
  assert.equal(wrist.sample(still, 500, true, { ...upright, beta: 0 }).reason, 'upright')
  for (let t = 500; t <= 1800; t += 50)
    assert.equal(wrist.sample(still, t, true, { ...upright, alpha: t / 100 }).stage, 'neutral')
  assert.equal(wrist.sample(still, 2100, true, upright).progress, 0)
  assert.equal(wrist.sample({ ...still, rotationRate: { alpha: 0, beta: 0, gamma: 20 } }, 2150, true, upright).reason, 'still')
  for (let t = 2200; t < 3200; t += 50)
    assert.equal(wrist.sample(still, t, true, upright).stage, 'neutral')
  assert.equal(wrist.sample(still, 3200, true, upright).stage, 'edge')
})

test('glass left only, practice faces by hand, cooldown, reset and inverted sensor signs', () => {
  for (const hand of ['right', 'left']) for (const sign of [1, -1]) {
    const { feed, shots, wrist } = phone(hand, sign)
    const screen = [180, 3, 8], back = [0, 3, -8]
    const [fh, bh] = hand === 'right' ? [screen, back] : [back, screen]
    assert.equal(feed(0, 41).stage, 'edge')
    assert.equal(feed(90, 20).reason, 'face')
    assert.equal(feed(270, 12).stage, 'forehand')
    assert.equal(feed(...bh).reason, 'face')
    assert.equal(feed(...fh).stage, 'backhand')
    assert.equal(feed(...bh).reason, 'rest')
    feed(270, 24)
    assert.equal(feed(...fh).reason, 'face')
    assert.equal(feed(...bh).stage, 'ready')
    assert.deepEqual(shots, [])
    feed(270, 30)
    feed(...fh)
    assert.equal(shots[0].stroke, 'forehand')
    assert.deepEqual(Object.keys(shots[0]).sort(), ['aim', 'hand', 'power', 'spin', 'stroke', 'type'])
    wrist.reset()
    assert.equal(feed(...bh).stage, 'neutral')
    assert.equal(feed(0, 41).stage, 'edge')
  }
})

test('wrapped relative heading, inclined reference, and equivalent Euler representations', () => {
  const { feed } = phone()
  assert.equal(feed(359, 41, 0, 78).stage, 'edge')
  assert.equal(feed(1).face, 'case')
  assert.equal(feed(329, 12, 0, 90, -60).stage, 'forehand')
  assert.equal(feed(119, 3, 8, 90, 60).stage, 'backhand')
  feed(269, 30)
  assert.equal(feed(359, 3, -8, 103).stage, 'ready')
})

test('turns, wrong direction, edge impacts and stale orientation cannot count as hits', () => {
  const { feed, wrist, shots } = phone()
  feed(0, 41)
  feed(270, 15)
  feed(180, 3, 8)
  feed(270, 30)
  feed(0, 3, -8)
  for (let alpha = 0; alpha < 720; alpha += 10) feed(alpha)
  assert.equal(feed(270, 5, 9).reason, 'face')
  feed(180, 5, -9)
  feed(0, 5, 9)
  feed(180, 2, 9)
  assert.equal(wrist.sample(still, 5000, true, { ...upright, timeStamp: 4000 }).reason, 'orientation')
  assert.deepEqual(shots, [])
})

test('stale pose breaks a pending contact and requires quiet to rearm', () => {
  const { wrist, feed, shots } = phone()
  feed(0, 41)
  feed(270, 15)
  feed(180, 3, 8)
  feed(270, 30)
  feed(0, 3, -8)
  feed(270, 30)
  feed(180, 2, 8)
  const impact = { ...still, acceleration: { x: 0, y: 0, z: 8 } }
  const state = wrist.sample(impact, 3125, true, { ...upright, alpha: 180, timeStamp: 2850 })
  assert.equal(state.stage, 'ready')
  assert.equal(state.reason, 'orientation')
  assert.equal(state.face, undefined)
  assert.equal(feed(180, 4, 8).reason, 'rest')
  assert.deepEqual(shots, [])
  feed(270, 10)
  feed(180, 3, 8)
  assert.equal(shots.length, 1)
})

test('quaternion projection handles simultaneous inclination and roll near the edge', () => {
  const { feed } = phone()
  feed(0, 41)
  // alpha alone suggests case, but rotated glass points almost due west.
  assert.equal(feed(330, 14, 0, 75, -60).stage, 'forehand')
  assert.equal(feed(45).face, 'edge')
  assert.equal(feed(35).face, 'case')
  assert.equal(feed(45).face, 'case')
  assert.equal(feed(55).face, 'edge')
})
