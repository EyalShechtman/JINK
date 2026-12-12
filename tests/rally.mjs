import test from 'node:test'
import assert from 'node:assert/strict'
import { Rally } from '../src/rally.ts'
function advance(r, until) {
  for (let i = 0; i < 400; i++) {
    if (until()) return
    r.step(1 / 120)
  }
  assert.fail('timed out')
}
test('early swings can recover, late grace works and misses end scoring', () => {
  const r = new Rally(42)
  r.swing(0, 0)
  assert.equal(r.frame.effect, 'early')
  advance(r, () => r.remaining < -0.1)
  r.swing(1, 1)
  assert.equal(r.frame.score, 1)
  advance(r, () => r.missed)
  r.swing(0, 0)
  assert.equal(r.frame.score, 1)
})
test('same challenge, one bounce per shot, net clearance and faster rallies', () => {
  const r = new Rally(123)
  const copy = new Rally(123)
  let bounces = 0
  while (r.frame.score < 30) {
    for (const game of [r, copy]) {
      if (game.ready) game.swing(Math.cos(game.frame.score), game.frame.score % 2 ? 1 : -1)
      game.frame.effect = null
      game.step(1 / 120)
      assert.ok(!game.missed && game.frame.time < 100)
    }
    assert.deepEqual(r.frame, copy.frame)
    if (r.frame.effect === 'bounce') bounces++
    if (Math.abs(r.frame.z) < 0.2) assert.ok(r.frame.y > 1.18)
    assert.ok(Math.abs(r.frame.x) < 5 && r.frame.y >= 0.18)
  }
  assert.equal(bounces, 59)
  assert.ok(r.duration < 1.2)
})

test('spin changes pace, arc and kick while aim sets the receiving side', () => {
  function shot(spin) {
    const game = new Rally(7)
    advance(game, () => game.remaining < 0.1)
    game.swing(-1, spin)
    advance(game, () => game.frame.score === 1)
    assert.equal(game.frame.effect, 'perfect')
    const duration = game.duration
    game.step(duration * game.bounce / 2)
    const arc = game.frame.y
    game.step(duration / 2)
    const kick = game.frame.y
    advance(game, () => game.incoming)
    assert.ok(game.frame.x < -3)
    return { duration, arc, kick }
  }
  const top = shot(1)
  const slice = shot(-1)
  assert.ok(top.duration < slice.duration && top.arc < slice.arc && top.kick > slice.kick)
})

test('power and timing independently change return speed without changing aim', () => {
  function shot(power, lead) {
    const game = new Rally(12)
    advance(game, () => game.remaining < lead)
    game.swing(0.8, 0, power)
    advance(game, () => !game.incoming)
    assert.ok(Math.abs((game.target - game.start) / (4.6 - game.start) - .8) < 1e-6)
    return game.duration
  }
  assert.ok(shot(1, 0.1) < shot(0, 0.1))
  assert.ok(shot(1, 0.1) < shot(1, 0.4))
  assert.equal(shot(0.5, 0.1), shot(undefined, 0.1))
})

test('windup starts on receipt and automatic feet put the correct strings at contact', () => {
  for (const hand of ['left', 'right']) {
    for (const stroke of ['forehand', 'backhand']) {
      const game = new Rally(99)
      advance(game, () => game.ready)
      game.swing(0.6, -0.4, 0.9, stroke, hand)
      assert.ok(game.frame.windup > 0)
      game.swing(-1, 1, 0)
      advance(game, () => !game.incoming)
      const f = game.frame
      assert.equal(f.windup, 0)
      assert.equal(f.playerSwing, 1)
      assert.equal(f.power, 0.9)
      assert.equal(f.stroke, stroke)
      assert.equal(f.hand, hand)
      const right = (hand === 'right') === (stroke === 'forehand')
      assert.ok(Math.abs(f.playerX + (right ? 0.95 : -0.95) - f.x) < 1e-6)
    }
  }
})

test('opening assistance fades and a delayed hit launches from the moving ball', () => {
  const game = new Rally(17)
  game.step(game.duration - 0.65)
  assert.ok(game.ready)
  game.step(0.65)
  const contact = game.frame.z
  game.step(0.12)
  const middle = game.frame.z
  game.step(0.13)
  assert.ok(contact < middle && middle < game.frame.z)
  const { x, y, z } = game.frame
  game.swing(0, 0)
  assert.equal(game.frame.score, 1)
  assert.equal(game.frame.effect, 'hit')
  game.step(0)
  assert.deepEqual([game.frame.x, game.frame.y, game.frame.z], [x, y, z])
  game.step(0.01)
  assert.ok(game.frame.z < z)
  advance(game, () => game.incoming)
  while (game.frame.score < 5) {
    advance(game, () => game.ready)
    game.swing(0, 0)
    advance(game, () => game.incoming && !game.queued)
  }
  game.step(game.duration - 0.65)
  assert.ok(!game.ready)
  game.step(0.85)
  assert.ok(game.missed)
})

test('even opening grace expires and the missed ball continues past the player', () => {
  const game = new Rally(13)
  game.step(game.duration + 0.27)
  assert.ok(game.ready)
  const z = game.frame.z
  game.step(0.02)
  assert.ok(game.missed && game.frame.z > z)
  game.swing(0, 0)
  assert.equal(game.frame.score, 0)
})
