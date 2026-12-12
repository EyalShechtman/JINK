import test from 'node:test'
import assert from 'node:assert/strict'
import { createWrist } from '../public/wrist.js'

function phone(hand = 'right', hz = 60) {
  const shots = []
  const wrist = createWrist(packet => shots.push(packet.stroke), hand)
  const step = 1000 / hz
  let now = 0
  function tick(alpha, z = 0, beta = 90, gamma = 0) {
    now += step
    const tilt = beta * Math.PI / 180
    return wrist.sample({
      acceleration: { x: 0, y: 0, z },
      accelerationIncludingGravity: { x: 0, y: 9.81 * Math.sin(tilt), z: z + 9.81 * Math.cos(tilt) },
      rotationRate: { alpha: 0, beta: 0, gamma },
    }, now, true, { alpha, beta, gamma: 0, timeStamp: now })
  }
  function hold(ms, ...args) {
    let state
    for (let i = 0; i * step < ms; i++) state = tick(...args)
    return state
  }
  function arc(dir, duration, degrees, phase = 0, sign = 1) {
    for (let t = phase * step; t < duration; t += step) {
      const f = t / duration
      tick(270 - dir * degrees * f, sign * dir * 8 * Math.sin(Math.PI * f),
        90 - 30 * Math.sin(Math.PI * f), -dir * degrees * 1000 / duration)
    }
  }
  const first = hand === 'right' ? 1 : -1
  assert.equal(hold(1200, 0).stage, 'edge')
  assert.equal(hold(400, 270).stage, 'forehand')
  for (const dir of [first, -first]) {
    hold(100, 270 - dir * 90, dir * 8)
    assert.equal(hold(600, 270).armed, true)
  }
  assert.equal(tick(270).stage, 'ready')
  assert.deepEqual(shots, [])
  return { shots, tick, hold, arc, first }
}

test('edge windup can die away or time out immediately before the drive', () => {
  for (const hand of ['right', 'left']) for (const dir of [1, -1]) {
    for (const [samples, strength, gate] of [[4, 7, 'weak'], [11, 3, 'timeout'], [15, 7, 'timeout']]) {
      const { tick, arc, shots, first } = phone(hand)
      let state
      for (let i = 0; i < samples; i++) state = tick(270, -dir * strength)
      if (gate === 'weak') state = tick(270)
      assert.equal(state.gate, gate)
      assert.equal(state.armed, true)
      arc(dir, 240, 90)
      arc(-dir, 640, 90)
      assert.deepEqual(shots, [dir === first ? 'forehand' : 'backhand'])
    }
  }
})

test('brief tilt clears a pulse but permits a fresh drive, sustained or flat tilt disarms', () => {
  for (const [beta, ms, recover] of [[23, 50, true], [38, 50, true], [23, 200, false], [0, 20, false]]) {
    const { tick, hold, shots } = phone()
    tick(270, 8, 80, -300)
    tick(250, 8, 65, -300)
    const state = hold(ms, 240, 0, beta)
    assert.equal(state.gate, beta === 38 ? 'restTilt' : 'tilt')
    tick(210, 8, 60, -300)
    assert.deepEqual(shots, [])
    hold(120, 190, 8, 70, -300)
    assert.deepEqual(shots, recover ? ['forehand'] : [])
  }
})

test('inclined turning drives include long arcs and partial turns without reversing faces', () => {
  for (const hz of [20, 30, 60, 120]) for (const hand of ['left', 'right']) {
    for (const dir of [1, -1]) for (const phase of [0, .25, .5, .75]) {
      const { arc, shots, first, hold } = phone(hand, hz)
      for (const [duration, turn, sign] of [[640, 90, -1], [260, 40, 1], [640, 90, 1], [260, 58, 1]]) {
        const before = shots.length
        arc(dir, duration, turn, phase, sign)
        const expected = sign < 0 || turn === 40 ? [] : [dir === first ? 'forehand' : 'backhand']
        assert.deepEqual(shots.slice(before), expected, [hz, hand, dir, phase, duration, turn, sign].join('/'))
        hold(900, 270)
      }
    }
  }
})

test('edge impacts cannot accumulate into a hit across quiet, timeout or a shake', () => {
  const { tick, hold, shots } = phone()
  hold(300, 270, 9)
  tick(180)
  for (let i = 0; i < 90; i++) tick(270 - i, i % 2 ? 8 : -8, 70, -180)
  assert.deepEqual(shots, [])
})

test('a pulse that already reached a face still needs rest after rejection', () => {
  for (const timeout of [false, true]) {
    const { tick, hold, shots } = phone()
    tick(180, 8)
    const state = timeout ? hold(250, 270, 8) : tick(270)
    assert.equal(state.armed, false)
    assert.equal(hold(120, 180, 8).gate, 'rearm')
    assert.deepEqual(shots, [])
  }
})
