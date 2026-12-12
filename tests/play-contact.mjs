import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { athlete } from '../src/art/athlete.ts'
import { Rally, strokeSide } from '../src/rally.ts'

function rig() {
  const scene = new T.Scene()
  const update = athlete(scene, true, new T.Texture())
  const racket = scene.getObjectByName('racket')
  return (f, dt, grip) => {
    scene.userData.playerGrip = grip
    const ball = new T.Vector3(f.x, f.y, f.z)
    update(f.time, dt, f.playerX, f.playerSwing, ball, strokeSide(f),
      f.windup, f.approach, f.power, f.stroke === 'backhand')
    const arm = scene.getObjectByName((grip?.hand ?? f.hand) + 'Forearm')
    const wrist = arm.localToWorld(new T.Vector3(0, (arm.scale.y - .11) / (2 * arm.scale.y), 0))
    assert.ok(wrist.distanceTo(racket.getWorldPosition(new T.Vector3())) < 1e-6)
    const strings = racket.localToWorld(new T.Vector3(0, 1, 0))
    if (f.playerSwing === 1) assert.ok(strings.distanceTo(ball) < 1e-6)
    return strings
  }
}

test('both strokes meet the moving ball without teleporting the feet, with and without grip', () => {
  const draw = rig()
  const dt = 1/120
  for (const hand of ['right','left']) for (const stroke of ['forehand','backhand']) {
    for (const lead of [.6, .12, .04, 0, -.14, -.275]) {
      for (const grip of [undefined, { hand, side: -.65, lift: .62, roll: -.3 }]) {
        const game = new Rally(43)
        const f = game.frame
        game.step(game.duration - lead)
        draw(f, dt, grip)
        let x = f.playerX
        game.swing(.5, -.5, .85, stroke, hand)
        let hits = 0
        for (let i = 0; i < 125; i++) {
          assert.ok(Math.abs(x - f.playerX) < .075)
          x = f.playerX
          draw(f, dt, grip)
          if (f.playerSwing === 1) hits++
          game.step(dt)
        }
        assert.equal(hits, 1)
      }
    }
  }
})

test('idle strings remain steady and respond to lift on the next frame', () => {
  const draw = rig()
  const f = new Rally(1).frame
  for (const hand of ['right', 'left']) {
    const grip = { hand, side: 0, lift: 0, roll: 0 }
    f.time = 0
    const rest = draw(f, 1/60, grip)
    for (let i = 0; i < 120; i++) {
      f.time += 1/60
      assert.ok(draw(f, 1/60, grip).distanceTo(rest) < 1e-6)
    }
    f.time += 1/60
    assert.ok(draw(f, 1/60, { ...grip, lift: .8 }).y > rest.y + .05)
  }
})

test('score five accepts a 579 ms lead but still rejects 600 ms', () => {
  const game = new Rally(1)
  game.frame.score = 5
  game.step(game.duration - .6)
  game.swing(0, 0)
  assert.equal(game.frame.effect, 'early')
  game.step(.021)
  game.swing(0, 0)
  assert.ok(game.queued)
  game.step(.58)
  assert.equal(game.frame.effect, 'hit')
})

test('late impact survives a batched draw and stays aligned on fast spinning returns', () => {
  const game = new Rally(14)
  const draw = rig()
  const f = game.frame
  const dt = 1/60
  for (let i = 0; i < 24; i++) {
    const hand = i % 2 ? 'right' : 'left'
    const stroke = i % 4 < 2 ? 'backhand' : 'forehand'
    const grip = { hand, side: 1, lift: -.5, roll: .2 }
    while (!game.incoming || game.remaining > -.15) {
      game.step(dt)
      draw(f, dt, grip)
      assert.ok(!game.missed)
    }
    const { x, y, z, playerX } = f
    game.swing(i%2 ? 1 : -1, i%2 ? -1 : 1, 1, stroke, hand)
    game.step(2*dt)
    assert.deepEqual(f.impact, { x, y, z, playerX })
    assert.ok(f.z < z)
    draw({ ...f, ...f.impact, playerSwing: 1 }, 2*dt, grip)
  }
})
