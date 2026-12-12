import test from 'node:test'
import assert from 'node:assert/strict'
import { createWrist } from '../public/wrist.js'

// Yaw around world up with the right edge uppermost. At beta=0 and
// gamma=-90, phone +Y points downcourt, +X up, +Z left.
function phone(hand = 'right', sign = 1, portrait = false) {
  const shots = []
  const corrections = []
  const wrist = createWrist(packet => shots.push(packet), hand, aim => corrections.push(aim))
  let now = 0
  function feed(yaw, count, { beta = 0, gamma = -90, x = 0, y = 0, z = 0, turn = 0,
    gravity = 9.81, display = portrait, age = 0 } = {}) {
    const b = beta * Math.PI / 180, c = gamma * Math.PI / 180
    const gx = -gravity * Math.cos(b) * Math.sin(c)
    const gy = gravity * Math.sin(b)
    const gz = gravity * Math.cos(b) * Math.cos(c)
    let state
    for (let i = 0; i < count; i++) {
      now += 20
      state = wrist.sample({
        acceleration: { x: sign*x, y: sign*y, z: sign*z },
        accelerationIncludingGravity: { x: sign*(x+gx), y: sign*(y+gy), z: sign*(z+gz) },
        rotationRate: { alpha: 0, beta: turn, gamma: 0 },
      }, now, display, { alpha: (352 + yaw + 360) % 360, beta, gamma, timeStamp: now - age })
    }
    return state
  }
  function drive(dir, angle = 0) {
    // Turn first, accelerating through the last part of the sweep.
    const target = -90 * dir - angle
    for (let i = 1; i <= 9; i++)
      feed(target * i / 10, 1, { turn: target * 5, z: i === 9 ? dir*4 : 0 })
    return feed(target, 2, { turn: target * 5, x: dir*3, y: -2, z: dir*9 })
  }
  // Hold a striking
  // face, then start the drive immediately on reaching the ready edge.
  function faceReady() {
    feed(-90, 38)
    const edge = feed(0, 1)
    assert.equal(edge.armed, true)
    assert.ok(!('aim' in edge.grip))
  }
  function train() {
    const edge = feed(0, 16)
    assert.equal(edge.stage, 'forehand')
    assert.ok(Math.abs(edge.grip.side) < 1e-6)
    const first = hand === 'right' ? 1 : -1
    assert.equal(drive(first).stage, 'backhand')
    assert.equal(feed(0, 32).armed, true)
    assert.equal(drive(-first).stage, 'ready')
    assert.equal(feed(0, 32).armed, true)
    assert.deepEqual(shots, [])
  }
  assert.equal(feed(0, 55, { beta: 90, gamma: 0, display: true }).stage, 'edge')
  return { wrist, corrections, feed, drive, train, shots, faceReady }
}

test('forward ready through both contacts, steering and spin across display and gravity signs', () => {
  for (const hand of ['right', 'left']) for (const sign of [-1, 1]) for (const portrait of [true, false]) {
    const { train, drive, feed, shots, faceReady } = phone(hand, sign, portrait)
    train()
    for (const dir of [1, -1]) for (const angle of [-20, 0, 20]) {
      faceReady()
      assert.equal(drive(dir, angle).gate, 'swing')
      const shot = shots.at(-1)
      assert.equal(shot.stroke, (dir > 0) === (hand === 'right') ? 'forehand' : 'backhand')
      assert.ok(Math.abs(shot.aim - angle * .04) < .02)
      assert.ok(shot.spin * dir > .3)
      feed(0, 32, { display: !portrait })
    }
    assert.equal(shots.length, 6)
  }
})

test('backward tip, flat glass, inverted grip and conflicting gravity cannot train or rearm', () => {
  const { train, feed, shots } = phone()
  const invalid = [[180, {}], [180, { gamma: 90 }], [0, { gamma: 0 }],
    [0, { beta: -90 }], [0, { gravity: -9.81 }]]
  for (const [yaw, pose] of invalid) assert.equal(feed(yaw, 20, pose).stage, 'edge')
  train()
  for (const [yaw, pose] of invalid) {
    assert.equal(feed(yaw, 20, pose).armed, false)
    assert.equal(feed(-90, 6, { z: 9 }).armed, false)
    assert.equal(feed(0, 32).armed, true)
  }
  assert.deepEqual(shots, [])
})

test('forward grip rejects vertical jolts, spikes and follow-through but allows a turning lateral drive', () => {
  const { train, feed, shots } = phone()
  train()
  assert.equal(feed(-90, 6, { x: 9, turn: -300 }).gate, 'vertical')
  feed(-90, 1, { z: 10 })
  feed(0, 35)
  assert.deepEqual(shots, [])
  feed(-45, 1, { y: -8, turn: -300 })
  feed(-60, 1, { y: -8, turn: -300 })
  feed(90, 10, { z: -8 })
  assert.deepEqual(shots.map(s => s.stroke), ['forehand'])
})

test('continuous closing turns lead by 65 ms at detection, bounded to 35 degrees on either face', () => {
  for (const hand of ['left', 'right']) for (const dir of [-1, 1]) {
    const { train, feed, shots, faceReady } = phone(hand)
    feed(0, 16)
    for (const side of hand === 'right' ? [1, -1] : [-1, 1]) {
      feed(-90 * side, 12)
      feed(-90 * side, 4, { z: side * 9 })
      feed(0, 35)
    }
    for (const [step, end, expected] of [
      [8, 64, 0],      // 400°/s closes the remaining 26°.
      [12, 60, .124],  // 600°/s capped at 35° finishes 5° past square.
      [7, 56, -.384],  // 350°/s leaves 11.25° on the original side.
    ]) {
      faceReady()
      for (let yaw = step; yaw < end - step; yaw += step)
        feed(-dir * yaw, 1, { turn: -dir * step * 50 })
      const impulse = { turn: -dir * step * 50, z: dir * 9 }
      assert.equal(feed(-dir * (end - step), 1, impulse).gate, end - step < 50 ? 'edge' : 'duration')
      assert.equal(feed(-dir * end, 1, impulse).gate, 'swing')
      assert.ok(Math.abs(shots.at(-1).aim - dir * expected) < .01)
      feed(0, 35)
    }
    assert.equal(shots.length, 3)
  }
})

test('held, jumping, reversing and opening headings keep measured steering despite a fast gyro', () => {
  for (const dir of [-1, 1]) {
    const { train, feed, shots, faceReady } = phone()
    train()
    for (const path of [
      [20, 40, 55, 70, 70],
      [10, 20, 30, 70],
      [15, 30, 45, 60, 75, 70],
      [20, 40, 60, 80, 100, 110],
    ]) {
      faceReady()
      for (const [i, yaw] of path.entries())
        feed(-dir * yaw, 1, { turn: -dir * 600, z: i >= path.length - 2 ? dir * 9 : 0 })
      const signed = shots.at(-1).aim * dir
      if (path.at(-1) === 70) assert.ok(Math.abs(signed + .795) < .01)
      else assert.ok(signed > .5 && signed <= 1)
      feed(0, 35)
    }
    assert.equal(shots.length, 4)
  }
})

test('early sweeps use independent practice centers without changing detection or held faces', () => {
  for (const hand of ['left', 'right']) {
    const { feed, shots, faceReady } = phone(hand)
    const first = hand === 'right' ? 1 : -1
    function sweep(dir, step) {
      let state
      for (let yaw = step; yaw <= 48; yaw += step)
        state = feed(-dir * yaw, 1, { turn: -dir * step * 50, z: yaw >= 48 - step ? dir * 9 : 0 })
      return state.gate
    }
    feed(0, 16)
    for (const [i, dir] of [first, -first, first, -first].entries()) {
      if (i >= 2) faceReady()
      assert.equal(sweep(dir, dir === first ? 8 : 12), i >= 2 ? 'swing' : 'practice')
      feed(0, 36)
      if (i >= 2) assert.equal(shots.at(-1).aim, 0)
    }
    for (const dir of [first, -first]) {
      faceReady()
      for (const yaw of [15, 30, 45, 60, 75, 90])
        feed(-dir * yaw, 1, { turn: -dir * 750, z: yaw >= 75 ? dir * 9 : 0 })
      // A moving face that closes farther than practice can cross center.
      assert.ok(shots.at(-1).aim * dir > .18)
      feed(0, 36)
      feed(-dir * 70, 12)
      feed(-dir * 70, 4, { z: dir * 9 })
      assert.ok(Math.abs(shots.at(-1).aim + dir * .795) < .01)
      feed(0, 36)
    }
    assert.equal(shots.length, 6)
  }
})

function moving(feed, dir, across = 0) {
  for (const yaw of [10, 20, 30, 40, 50, 60]) {
    const drive = yaw >= 50
    const state = feed(-dir * yaw, 1, { turn: -500 * dir, z: drive ? dir * 9 : 0,
      y: drive ? across : 0 })
    if (yaw === 60) return state.gate
  }
}

test('practice learns peak face and travel per stroke, with one correction at 60 ms', () => {
  for (const hand of ['left', 'right']) {
    const { feed, shots, corrections } = phone(hand)
    const first = hand === 'right' ? 1 : -1
    feed(0, 16)
    for (const offset of [undefined, -15, 15]) for (const dir of [first, -first]) {
      const center = dir === first ? 85 : 95
      const before = corrections.length
      assert.equal(moving(feed, dir), offset === undefined ? 'practice' : 'swing')
      if (offset !== undefined) assert.equal(shots.at(-1).aim, 0)
      const peak = center + (offset ?? 0)
      feed(-dir * (60 + peak) / 2, 1, { z: dir * 10 })
      feed(-dir * peak, 1, { z: dir * 15 })
      assert.equal(corrections.length, before)
      feed(-dir * (peak + 5), 1, { z: dir * 8 })
      if (offset !== undefined) {
        assert.equal(corrections.length, before + 1)
        assert.ok(corrections.at(-1) * dir * Math.sign(offset) > .45)
      }
      feed(-dir * 115, 3, { z: dir * 20 })
      feed(0, 36)
    }
    assert.equal(corrections.length, 4)
    for (const dir of [first, -first]) for (const across of [-8, 8]) {
      assert.ok(!('aim' in feed(18, 12).grip))
      assert.equal(moving(feed, dir, across), 'swing')
      assert.ok(shots.at(-1).aim * dir * Math.sign(across) > .25)
      feed(0, 36)
    }
  }
})

test('reset, stale poses and reversal cannot supply a late correction', () => {
  for (const mode of ['reset', 'stale', 'reverse']) {
    const { feed, train, wrist, corrections, shots } = phone()
    train()
    assert.equal(moving(feed, 1), 'swing')
    assert.equal(shots.length, 1)
    if (mode === 'reset') wrist.reset()
    if (mode === 'stale') feed(-70, 1, { z: 12, age: 80 })
    if (mode === 'reverse') feed(-50, 1, { z: 12 })
    for (const yaw of [70, 80, 100, 115, 120]) feed(-yaw, 1, { z: 14 })
    assert.deepEqual(corrections, [])
  }
})

test('opening backhands from square use practice even without a recent edge', () => {
  for (const hand of ['left', 'right']) for (const start of [0, 85]) {
    const { feed, drive, shots, corrections } = phone(hand)
    const dir = hand === 'right' ? -1 : 1
    feed(0, 16)
    drive(-dir)
    feed(0, 36)

    function open(start, end) {
      feed(-dir * start, 10)
      let state
      for (let yaw = start + 5; yaw <= end; yaw += 5)
        state = feed(-dir * yaw, 1, { turn: -dir * 250, z: yaw >= end - 5 ? dir * 9 : 0 })
      return state.gate
    }
    assert.equal(open(start, 105), 'practice')
    feed(0, 36)
    for (const end of [105, 95, 115]) {
      assert.equal(open(85, end), 'swing')
      const shot = shots.at(-1)
      assert.equal(shot.stroke, 'backhand')
      if (end === 105) {
        assert.equal(shot.aim, 0)
        for (const yaw of [108, 111, 115]) feed(-dir * yaw, 1, { z: dir * 15 })
        assert.deepEqual(corrections, [])
      } else assert.ok(shot.aim * dir * Math.sign(end - 105) > .25)
      feed(0, 36)
    }
    feed(-dir * 105, 12)
    feed(-dir * 105, 4, { z: dir * 9 })
    assert.ok(shots.at(-1).aim * dir > .55)
  }
})
