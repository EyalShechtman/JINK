import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { Match } from '../src/match.ts'
import { athlete } from '../src/art/athlete.ts'

test('table drives clear the tape and bounce within the surface even after late returns', () => {
  for (const spin of [-1, 0, 1]) {
    const m = new Match('table')
    let passes = 0, bounces = 0
    for (let i = 0; i < 24000 && m.rally < 14; i++) {
      const f = m.frames[m.turn]
      const z = f.z
      if (m.ready && (m.rally % 2 === 0 || f.z > 10)) {
        m.swing(m.turn, m.turn ? -1 : 1, spin, 1, 'forehand', 'right')
      }
      m.step(.001)
      assert.equal(m.phase, 'rally')
      if (z < 0 && f.z >= 0) passes++
      if (Math.abs(f.z*.34) <= .096) {
        // Bottom of the ball relative to the tabletop, including the ball radius.
        assert.ok((f.y-.18)*.39 > .4075)
      }
      if (f.effect === 'bounce') {
        assert.ok(Math.abs(.4*f.x) < 2.05 && Math.abs(.34*f.z) < 2.92)
        assert.ok(Math.abs(f.y-.18) < .03)
        bounces++
      }
      for (const frame of m.frames) frame.effect = null
    }
    assert.equal(passes, 14)
    assert.equal(bounces, 15)
  }
})

test('same CPU reaction can cover the centre but falls short after a wide refinement', t => {
  t.mock.method(Math, 'random', () => .1)
  for (const wide of [false, true]) {
    const m = new Match('table', true)
    m.step(.9)
    m.swing(0, 0, 1, 1, 'forehand', 'right')
    const start = m.frames[1].playerX
    m.step(.3)
    if (wide) m.refine(0, -1)
    const cpu = m.frames[1]
    assert.equal(cpu.playerX, start)
    m.step(.75)
    if (wide) {
      assert.equal(m.winner, 0)
      assert.ok(cpu.playerX < cpu.x - 1)
    } else assert.equal(m.rally, 2)
  }
})

test('the missed ball carries past the receiver without changing the winner', () => {
  const m = new Match('table')
  m.scores[1] = 4
  m.step(1.37)
  assert.equal(m.phase, 'over')
  const { z, y } = m.frames[0]
  m.step(.2)
  assert.ok(m.frames[0].z > z && m.frames[0].y < y)
  assert.equal(m.frames[0].z, -m.frames[1].z)
  m.step(2)
  assert.deepEqual(m.scores, [0, 5])
})

test('both paddle faces meet the ball at contact for either hand and stroke', () => {
  for (const near of [true,false]) {
    const scene = new T.Scene()
    const draw = athlete(scene, near, new T.Texture(), {fox:near,table:true})
    const racket = scene.getObjectByName('racket')
    for (const hand of ['left','right']) for (const backhand of [true,false]) {
      const side = (hand === 'right' ? 1 : -1)*(backhand ? -1 : 1)
      const ball = new T.Vector3(1.7,1.46,near ? 3.38 : -3.38)
      scene.userData[near ? 'playerGrip' : 'opponentGrip'] = {hand,side,lift:.4,roll:.7}
      draw(0,1/60,1,0,ball,side,.6,.4,.8,backhand)
      draw(.1,1/60,1,1,ball,side,0,0,.8,backhand)
      const contact = racket.localToWorld(new T.Vector3(0,.56,.0565+.096))
      assert.ok(contact.distanceTo(ball) < 1e-6)
    }
  }
})

test('refining aim after launch redirects the ball without a sideways jump', () => {
  const m = new Match('table')
  m.step(.95)
  m.swing(0, -1, 0, .5, 'forehand', 'right')
  m.step(.27)
  const hitter = m.frames[0]
  const before = hitter.x
  m.refine(0, 1)
  m.step(.001)
  assert.ok(Math.abs(hitter.x - before) < .02)
  m.step(.75)
  assert.ok(hitter.x > 4)
})
