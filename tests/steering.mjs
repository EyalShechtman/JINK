import test from 'node:test'
import assert from 'node:assert/strict'
import { steer } from '../public/steering.js'
import { Rally } from '../src/rally.ts'

test('either striking face has a quiet center and reaches both sidelines gradually', () => {
  for (const face of ['screen', 'case']) {
    const normal = face === 'screen' ? 1 : -1
    for (const direction of [-1, 1]) {
      const aim = degrees => steer(normal * direction * Math.sin(degrees * Math.PI / 180), face)
      assert.equal(aim(0), 0)
      assert.equal(aim(2), 0)
      assert.ok(Math.abs(aim(10) - direction * .35) < .02)
      assert.ok(Math.abs(aim(20) - direction * .8) < .02)
      assert.equal(aim(35), direction)
    }
  }
})

for (const hand of ['left', 'right']) for (const stroke of ['forehand', 'backhand']) {
  test(`${hand} ${stroke} keeps the launch angle through the bounce from either side`, () => {
    const screen = (hand === 'right') === (stroke === 'forehand')
    for (const contact of [-3, 3]) for (const spin of [-1, 0, 1]) {
      for (const direction of [-1, 0, 1]) {
        const game = new Rally(42)
        game.target = contact
        game.step(game.duration)
        const glassRight = (screen ? 1 : -1) * direction * Math.sin(Math.PI / 9)
        const aim = steer(glassRight, screen ? 'screen' : 'case')
        game.swing(aim, spin, .5, stroke, hand)
        assert.equal(game.start, contact)
        const end = game.target
        assert.equal(Math.sign(end - contact), direction)
        assert.ok(Math.abs(end) < 5)
        if (direction) assert.equal(Math.sign(end), direction)
        // Check the same horizontal heading before, at and after the bounce.
        for (const fraction of [.25, game.bounce, .95]) {
          game.step(game.duration * fraction - game.elapsed)
          const depth = (game.startZ - game.frame.z) / (game.startZ + 9.4)
          assert.ok(Math.abs(game.frame.x - contact - (end - contact) * depth) < 1e-8)
          if (fraction === game.bounce) assert.ok(Math.abs(game.frame.y - .18) < 1e-8)
        }
      }
    }
  })
}
