import test from 'node:test'
import assert from 'node:assert/strict'
import { createWrist } from '../public/wrist.js'

function phone(hz = 50, source = 'both', hand = 'right', direction = 1) {
  let now = 0, state
  const shots = []
  const wrist = createWrist(packet => shots.push({ ...packet, now }), hand)
  let alpha = 0
  function tick(k = 0, lift = 1, noise = 0, dt = 1000 / hz) {
    now += dt
    if (k) alpha = k * direction > 0 ? 180 : 0
    const acceleration = { x: 2*k + noise, y: lift*Math.abs(k), z: 9*k*direction - noise }
    const rotationRate = { gamma: 220*k, beta: 45*Math.abs(k) + noise*30, alpha: -60*k }
    state = wrist.sample({
      accelerationIncludingGravity: { ...acceleration, y: 9.81 + acceleration.y },
      acceleration,
      rotationRate: source === 'linear' ? null : rotationRate,
    }, now, true, { alpha, beta: 90, gamma: 0 })
    return state
  }
  function settle(ms = 700) {
    for (let i = 0; i < hz*ms/1000; i++) tick()
  }
  function arc(scale, duration = 200, lift = 1, jitter = 0) {
    const start = now
    while (now - start < duration) {
      const phase = Math.PI * (now - start) / duration
      tick(scale*Math.sin(phase), lift, jitter*Math.cos(phase*7),
        (1 + jitter*Math.sin(phase*5))*1000/hz)
    }
    return shots.at(-1)?.now - start
  }
  settle(1200)
  alpha = 270
  settle(400)
  const practice = direction * (hand === 'left' ? -1 : 1)
  arc(practice)
  settle()
  arc(-practice)
  settle()
  assert.equal(state.stage, 'ready')
  assert.equal(shots.length, 0)
  return { shots, tick, arc, settle }
}

test('perturbed strokes across rates, grip signs, hands and sensor availability', t => {
  const delays = []
  for (const hz of [20, 30, 50, 60, 100, 120]) {
    for (const source of ['both', 'linear']) {
      for (const hand of ['left', 'right']) {
        for (const sign of [-1, 1]) {
          const { arc, settle, shots } = phone(hz, source, hand, sign * (hand === 'left' ? -1 : 1))
          delays.push(arc(.95*sign, 210, 1.3, .12))
          settle()
          delays.push(arc(-1.25*sign, 180, -.8, .12))
          assert.equal(shots.length, 2, [hz, source, hand, sign].join('/'))
          assert.deepEqual(shots.map(s => s.stroke), ['forehand', 'backhand'])
          assert.deepEqual(shots.map(s => s.aim), [0, 0])
          for (const s of shots) {
            assert.equal(s.type, 'swing')
            assert.equal(s.hand, hand)
            assert.ok(s.power > 0 && s.power <= 1 && Math.abs(s.spin) <= 1 && Math.abs(s.aim) <= 1)
          }
        }
      }
    }
  }
  t.diagnostic(`${delays.length} synthetic strokes, onset to send ${Math.round(Math.min(...delays))}–${Math.round(Math.max(...delays))} ms`)
  assert.ok(delays.every(ms => ms > 0 && ms < 190))
})

test('strength scales relative to practice, vertical impulse changes spin', () => {
  const { tick, shots, settle } = phone()
  for (const k of [.65, 1, 1.6]) {
    for (let i = 0; i < 8; i++) tick(k, k === 1 ? -3 : 3)
    settle()
  }
  const [soft, medium, hard] = shots
  assert.ok(soft.power < medium.power && medium.power < hard.power)
  assert.deepEqual(shots.map(s => s.aim), [0, 0, 0])
  assert.ok(soft.spin > 0 && medium.spin < 0)
})

test('spikes, slow ramps, pickups, shakes, gaps and follow-through', () => {
  for (const hz of [20, 60, 120]) {
    const { tick, settle, arc, shots } = phone(hz)
    tick(4)
    settle()
    arc(.3, 1300)
    settle()
    for (let i = 0; i < hz; i++) tick(i/hz)
    settle()
    for (let i = 0; i < hz; i++) tick(.1, 85)
    settle()
    for (let i = 0; i < hz; i++) tick(i%2 ? 1 : -1)
    settle()
    tick(1, 0, 0, 300)
    arc(1)
    assert.equal(shots.length, 0)
    settle()
    arc(1)
    settle(80)
    arc(-1)
    arc(1)
    assert.equal(shots.length, 1)
    settle()
    arc(-1)
    assert.equal(shots.length, 2)
  }
})

test('moderate backswing reverses into one decisive stroke, delayed return stays silent', () => {
  for (const hz of [20, 30, 60, 100]) {
    for (const sign of [-1, 1]) {
      const { arc, settle, shots } = phone(hz)
      arc(-.45 * sign, 180)
      settle(40)
      arc(sign, 225)
      const expected = sign > 0 ? 'forehand' : 'backhand'
      assert.deepEqual(shots.map(s => s.stroke), [expected], `${hz} Hz ${expected}`)
      settle(330)
      arc(-.8 * sign, 225)
      assert.equal(shots.length, 1)
      settle()
      arc(-sign, 225)
      assert.equal(shots.length, 2)
    }
  }
})

function turningPhone(hz, hand) {
  let now = 0
  const shots = []
  const wrist = createWrist(packet => shots.push(packet), hand)
  const step = 1000 / hz

  function tick(alpha, beta = 90, z = 0, gamma = 0, x = 0) {
    now += step
    return wrist.sample({
      accelerationIncludingGravity: { x, y: 9.81, z },
      acceleration: { x, y: 0, z },
      rotationRate: { alpha: 0, beta: 0, gamma },
    }, now, true, { alpha, beta, gamma: 0, timeStamp: now })
  }
  function hold(alpha, ms) {
    let state
    for (let t = 0; t < ms; t += step) state = tick(alpha)
    return state
  }
  function sweep(dir, duration, turn, beta, phase = 0, acceleration = Math.sin, rate = 1.3) {
    let state
    for (let elapsed = phase * step; elapsed < duration; elapsed += step) {
      const f = elapsed / duration
      const alpha = 270 - dir * turn * Math.min(1, f * rate)
      const gamma = f * rate < 1 ? -dir * turn * rate * 1000 / duration : 0
      const before = shots.length
      state = tick(alpha, beta, dir * 8 * acceleration(Math.PI * f), gamma)
      if (shots.length > before) {
        assert.equal(state.face, dir > 0 ? 'screen' : 'case')
      }
    }
    return state
  }
  assert.equal(hold(0, 1200).stage, 'edge')
  assert.equal(hold(270, 400).stage, 'forehand')
  const first = hand === 'right' ? 1 : -1
  assert.equal(sweep(first, 135, 90, 90).stage, 'backhand', hand + ' ' + hz + ' Hz')
  hold(270, 800)
  assert.equal(sweep(-first, 135, 90, 90).stage, 'ready')
  assert.deepEqual(shots, [])
  hold(270, 800)
  return { shots, sweep, hold, first, tick }
}

for (const hz of [20, 30, 60, 100]) {
  test('turning contact during practice and play at ' + hz + ' Hz', () => {
    for (const hand of ['right', 'left']) {
      const { shots, sweep, hold, first } = turningPhone(hz, hand)
      for (const [duration, turn, beta, rate] of [[135, 90, 90, 1.3], [260, 69, 73, 1.3], [260, 69, 73, 1]]) {
        for (const phase of [0, .25, .5, .75]) {
          for (const dir of [first, -first]) {
            const before = shots.length
            sweep(dir, duration, turn, beta, phase, Math.sin, rate)
            assert.equal(shots.length, before + 1, [hand, duration, rate, phase, dir].join('/'))
            assert.equal(shots.at(-1).stroke, dir === first ? 'forehand' : 'backhand')
            hold(270, 800)
          }
        }
      }
    }
  })
}

test('turning alone, isolated spikes, opposite impulses and sign changes stay silent', () => {
  for (const hz of [20, 30, 60, 100]) {
    const { shots, sweep, hold } = turningPhone(hz, 'right')
    for (const dir of [1, -1]) {
      for (const acceleration of [
        () => 0,
        angle => -Math.sin(angle),
        angle => angle < .4 * Math.PI ? -Math.sin(angle) : 0,
      ]) {
        sweep(dir, 135, 90, 90, 0, acceleration)
        hold(270, 800)
      }
      for (let spike = 0; spike < .135 * hz; spike++) {
        let frame = 0
        sweep(dir, 135, 90, 90, 0, () => frame++ === spike ? 1 : 0)
        hold(270, 800)
      }
      let frame = 0
      sweep(dir, 135, 90, 90, 0, () => ++frame % 2 ? 1 : -1)
      hold(270, 800)
    }
    assert.deepEqual(shots, [])
    sweep(1, 135, 90, 90)
    hold(270, 300)
    sweep(-1, 135, 90, 90)
    assert.deepEqual(shots.map(s => s.stroke), ['forehand'])
    hold(270, 800)
    sweep(-1, 135, 90, 90)
    assert.deepEqual(shots.map(s => s.stroke), ['forehand', 'backhand'])
  }
})

test('short lateral drives and braking as the correct face appears', () => {
  for (const hand of ['right', 'left']) for (const dir of [-1, 1]) {
    const { tick, shots, hold, first } = turningPhone(50, hand)
    const contact = 270 - dir * 85
    const stroke = dir === first ? 'forehand' : 'backhand'
    for (const brake of [false, true]) {
      tick(270, 70, 2*dir, -240*dir, 6*dir)
      tick(270 - dir * 28, 65, 2*dir, -320*dir, 9*dir)
      assert.equal(shots.length, Number(brake))
      tick(contact, 57, (brake ? -5 : 2)*dir, -210*dir, (brake ? -3 : 8)*dir)
      assert.equal(shots.length, Number(brake) + 1)
      assert.equal(shots.at(-1).stroke, stroke)
      for (let i = 0; i < 6; i++) tick(270 + dir * 90, 90, -8*dir, 300*dir, -6*dir)
      hold(270, 800)
    }
    assert.equal(shots.length, 2)
  }
})

test('sideways shakes, wrong face and idle rotation with noise stay silent', () => {
  const { tick, shots, hold } = turningPhone(50, 'right')
  for (const [x, z, turn] of [[8, 0, 0], [8, -2, 250], [.42, .3, 450]]) {
    for (let i = 0; i < 8; i++) tick(180, 90, z, turn, x)
    hold(270, 800)
  }
  for (let i = 0; i < 8; i++) tick(180, 90, 0, 250, i % 2 ? 8 : -8)
  assert.deepEqual(shots, [])
})

test('a drive ending at zero still needs the matching face at contact', () => {
  for (const face of [180, 0, 270]) {
    const { tick, shots } = turningPhone(50, 'right')
    tick(270, 90, 2, -260, 6)
    tick(245, 90, 2, -260, 8)
    tick(face)
    assert.equal(shots.length, face === 180 ? 1 : 0)
  }
})

test('rotating lateral sweeps tolerate minor opposing Z but reject backward drives', () => {
  for (const hz of [20, 30, 50, 60, 100, 120]) for (const hand of ['right', 'left']) {
    const { tick, shots, first, hold } = turningPhone(hz, hand)
    for (const ratio of [0, -.15, -.3, -1.5]) for (const dir of [1, -1]) {
      for (const offset of [0, .25, .5, .75]) {
        const before = shots.length
        const step = 1000 / hz
        for (let ms = offset * step; ms < 260; ms += step) {
          const x = dir * 8 * Math.sin(Math.PI * ms / 260)
          tick(270 - dir * Math.min(90, .45 * ms), 90, ratio * x, -450 * dir, x)
        }
        const expected = ratio === -1.5 ? [] : [dir === first ? 'forehand' : 'backhand']
        assert.deepEqual(shots.slice(before).map(s => s.stroke), expected,
          [hz, hand, ratio, dir, offset].join('/'))
        hold(270, 800)
      }
    }
  }
})
