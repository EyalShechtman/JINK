import test from 'node:test'
import assert from 'node:assert/strict'
import { createWrist } from '../public/wrist.js'

function phone(hand = 'right', heading = 0) {
  const shots = []
  const packets = []
  const wrist = createWrist(shot => {
    shots.push(shot.stroke)
    packets.push(shot)
  }, hand)
  let now = 0
  function feed(alpha, count = 1, z = 0, turn = 0, beta = 90, gamma = 0) {
    let state
    for (let i = 0; i < count; i++) {
      now += 16
      state = wrist.sample({
        acceleration: { x: 0, y: 0, z },
        accelerationIncludingGravity: { x: 0, y: 9.81, z },
        rotationRate: { alpha: turn, beta: 0, gamma: 0 },
      }, now, true, { alpha: (alpha + heading) % 360, beta, gamma, timeStamp: now })
    }
    return state
  }
  function train() {
    const first = hand === 'right' ? 1 : -1
    feed(0, 70)
    feed(270, 20)
    for (const dir of [first, -first]) {
      feed(270 - dir * 90, 5, dir * 8)
      feed(270, 35)
    }
    assert.equal(feed(270).stage, 'ready')
    assert.deepEqual(shots, [])
  }
  return { feed, train, shots, packets, wrist }
}

test('grip centers on calibration, follows tilt and stays out of serialized status', () => {
  const { feed, wrist } = phone()
  assert.equal(feed(30).grip, undefined)
  feed(30, 70)
  const edge = feed(300, 20)
  assert.ok(Math.abs(edge.grip.side) < 1e-6)
  assert.ok(!Object.keys(edge).includes('grip'))
  assert.ok(!JSON.stringify(edge).includes('grip'))
  assert.ok(feed(30).grip.side < -.99)
  assert.ok(feed(210).grip.side > .99)
  const up = feed(210, 1, 0, 0, 60, 30).grip
  const down = feed(210, 1, 0, 0, 120, 30).grip
  assert.ok(up.lift > 0 && down.lift < 0)
  assert.ok(up.roll * down.roll < 0)
  for (const v of Object.values(up)) assert.ok(Math.abs(v) <= 1)
  assert.equal(feed(210, 1, 0, 0, 0).grip, undefined)
  wrist.reset()
  assert.equal(feed(210).grip, undefined)
})

for (const hand of ['left', 'right']) {
  test(hand + ' accepts a brief rotating drive and a settled return before 700 ms', () => {
    const { feed, train, shots } = phone(hand)
    train()
    const first = hand === 'right' ? 1 : -1
    const drive = dir => feed(270 - dir * 90, 1, 9 * dir, -300 * dir)
    assert.equal(drive(first).gate, 'duration')
    assert.equal(drive(first).gate, 'swing')
    for (let i = 0; i < 26; i++) drive(-first)
    assert.equal(feed(270, 8).armed, false) // 544 ms, 112 ms at rest
    assert.equal(feed(270).armed, true)
    drive(-first)
    assert.equal(drive(-first).gate, 'swing')
    assert.deepEqual(shots, ['forehand', 'backhand'])
  })
}

test('brief pulses need a turn, two strong samples and the correct face', () => {
  for (const [face, turn, a, b] of [[180, 0, 9, 9], [180, 300, 14, 3],
    [180, 300, 9, -9], [0, 300, 9, 9], [270, 300, 9, 9]]) {
    const { feed, train, shots } = phone()
    train()
    feed(face, 1, a, turn)
    feed(face, 1, b, turn)
    feed(270, 50)
    assert.deepEqual(shots, [])
  }
})

test('a turning drive can reach contact just beyond 41 degrees from edge', () => {
  for (const dir of [1, -1]) {
    const { feed, train, shots } = phone()
    train()
    feed(270, 1, dir * 9, -dir * 300)
    assert.equal(feed(270 - dir * 40, 1, dir * 9, -dir * 300).gate, 'edge')
    assert.equal(feed(270 - dir * 42, 1, dir * 9, -dir * 300).gate, 'swing')
    assert.deepEqual(shots, [dir === 1 ? 'forehand' : 'backhand'])
  }
})

test('pointing the striking face steers either hand at constant power', () => {
  for (const hand of ['left', 'right']) for (const dir of [1, -1]) {
    const { feed, train, packets } = phone(hand, 350)
    train()
    for (const yaw of [30, 0, -30]) {
      feed(270 - dir * 90 + yaw, 5, dir * 8)
      feed(270, 45)
    }
    assert.equal(packets.length, 3)
    const [left, square, right] = packets
    assert.equal(left.power, square.power)
    assert.equal(right.power, square.power)
    assert.equal(square.aim, 0)
    assert.ok(left.aim < 0 && right.aim > 0)
    assert.ok(left.aim < square.aim && square.aim < right.aim)
    assert.ok(packets.every(p => Math.abs(p.aim) <= 1 && p.stroke === square.stroke))
  }
})
