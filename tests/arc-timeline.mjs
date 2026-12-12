import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import * as T from 'three'
import { athlete } from '../src/art/athlete.ts'
import { Rally, initial, strokeSide } from '../src/rally.ts'

const script = stripTypeScriptTypes(['view', 'main'].map(name =>
  readFileSync(new URL('../src/' + name + '.ts', import.meta.url), 'utf8')
).join('\n').replace(/^import .*$/gm, '').replace(/^export /gm, ''))

// Keep the real simulation, draw loop and athlete transforms without a GPU.
function play(archive) {
  const elements = new Map(), rows = []
  let animate, swing, motion, now = 0, lookups = 0
  function element(id) {
    if (!elements.has(id)) elements.set(id, { querySelector: element, classList: { toggle() {} }, setAttribute() {} })
    return elements.get(id)
  }
  class WebGLRenderer {
    shadowMap = {}
    setSize() {}
    setPixelRatio() {}
    render(scene) { scene.updateMatrixWorld() }
  }
  runInNewContext(script, {
    Rally, initial, URLSearchParams, T: { ...T, WebGLRenderer },
    createArt(scene) {
      scene.getObjectsByProperty = (...args) => {
        lookups++
        return T.Scene.prototype.getObjectsByProperty.call(scene, ...args)
      }
      athlete(scene, false, new T.Texture())
      const player = athlete(scene, true, new T.Texture())
      return { update(f) {
        player(f.time, f.dt, f.playerX, f.playerSwing, f.ball, strokeSide(f),
          f.windup, f.approach, f.power, f.stroke === 'backhand')
      } }
    },
    innerWidth: 800, innerHeight: 600, devicePixelRatio: 1, matchMedia: () => ({}), addEventListener() {},
    document: { getElementById: element, querySelector: element, addEventListener() {} },
    window: Object.assign(new EventTarget(), { isSecureContext: true }),
    location: new URL('https://example.org/?seed=42'),
    createLab: () => ({ clear() {}, tick() {} }), createStats() {}, playSound() {}, unlock() {},
    performance: { now: () => now }, requestAnimationFrame(fn) { animate = fn },
    openRemote(onSwing, status, coach, onMotion) {
      swing = () => onSwing(0, 0, 1, 'forehand', 'right')
      motion = onMotion
      status('Phone connected', () => {}, undefined, archive ? row => rows.push(row) : undefined)
      coach({ stage: 'ready', hand: 'right' })
    },
  })
  element('phone').onclick()
  animate(now += 10)
  swing()
  for (let i = 0; i < 60; i++) animate(now += 1000 / 60)
  assert.equal(rows.length, archive ? 10 : 0)
  for (let i = 0; i < 6; i++) animate(now += 100)
  animate(now += 33)
  const beforeHit = rows.length
  swing()
  animate(now += 67)
  assert.equal(rows.length, beforeHit + Number(archive))
  const count = rows.length
  motion({ type: 'lab', active: true })
  animate(now += 200)
  assert.equal(rows.length, count)
  return { rows, lookups }
}

test('timeline samples live draws and the impact between scheduled samples', () => {
  const { rows } = play(true)
  const hit = rows.at(-1)
  assert.equal(hit.event, 'timeline')
  assert.equal(hit.mode, 'live')
  assert.ok(['hit', 'perfect'].includes(hit.outcome))
  assert.deepEqual(hit.ball, hit.racket)
  assert.ok(hit.player[2] > 0)
  assert.equal(hit.incoming, false)
  assert.equal(hit.simMs, 1700)
  assert.ok(rows[0].msToContact > 0)
})

test('ordinary and local play never look up scene coordinates', () => {
  assert.equal(play(false).lookups, 0)
})
