import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { Rally, initial } from '../src/rally.ts'

const script = stripTypeScriptTypes(['remote', 'main'].map(name =>
  readFileSync(new URL('../src/' + name + '.ts', import.meta.url), 'utf8')
).join('\n').replace(/^import .*$/gm, '').replace(/^export /gm, ''))

const ready = { type: 'coach', stage: 'ready', hand: 'right' }
const swing = seq => ({ type: 'swing', seq, aim: 0, spin: 0, power: 1, stroke: 'forehand', hand: 'right' })
const grip = (seq, side) => ({ type: 'grip', seq, side, lift: 0.2, roll: -0.4, hand: 'right' })

function host(failDirect = false) {
  const elements = new Map()
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      hidden: false, classList: { toggle() {} }, setAttribute(k, v) { this[k] = v }, removeAttribute(k) { delete this[k] },
      showModal() {}, close() {}, append() {}, remove() {}, querySelector: element,
    })
    return elements.get(id)
  }
  const frames = [], shots = [], sent = [], signals = []
  let now = 0, socket, animate, direct, status, closed = false
  class WebSocket {
    static OPEN = 1
    readyState = 1
    bufferedAmount = 0
    constructor() { socket = this }
    send(data) { sent.push(JSON.parse(data)) }
    close() { this.readyState = 3 }
  }
  runInNewContext(script, {
    Rally: class extends Rally {
      swing(...args) { shots.push(args); super.swing(...args) }
    },
    initial, WebSocket, URL, URLSearchParams,
    document: { body: element('body'), getElementById: element, createElement: element,
      querySelector: element, addEventListener() {} },
    window: Object.assign(new EventTarget(), { isSecureContext: true }),
    location: new URL('https://example.org/?seed=42&stats=1'),
    createLab: () => ({ clear() {}, tick() {}, sample() {} }),
    createStats() {}, playSound() {}, unlock() {}, court: () => ({ draw(f) { frames.push(f) }, reset() {} }),
    performance: { now: () => now }, requestAnimationFrame(fn) { animate = fn },
    courtDirect(role, ws, packet, route) {
      if (failDirect) throw new Error('Direct unavailable')
      assert.equal(role, 'host')
      assert.equal(ws, socket)
      direct = packet
      status = route
      return { signal(msg) { signals.push({ ...msg }) }, close() { closed = true } }
    },
  })
  element('phone').onclick()
  socket.onopen()
  const relay = msg => socket.onmessage({ data: JSON.stringify(msg) })
  assert.equal(direct, undefined)
  relay({ paired: true })
  function advance(n) {
    for (let i = 0; i < n; i++) animate(now += 1000 / 60)
  }
  return { element, relay, direct, status, advance, frames, shots, sent, signals, closed: () => closed }
}

test('host routes signaling after pairing, updates stats and retires callbacks on disconnect', async () => {
  const ui = host()
  const signal = { type: 'signal', data: 'chunk' }
  await ui.relay(signal)
  assert.deepEqual(ui.signals, [signal])
  const stats = ui.element('stats')
  assert.equal(stats['data-route'], 'Relay')
  ui.status(true)
  assert.equal(stats['data-route'], 'Direct')
  ui.status(false)
  assert.equal(stats['data-route'], 'Relay')
  await ui.relay(ready)
  ui.element('phone').onclick()
  assert.ok(ui.closed())
  ui.status(true)
  ui.direct(swing(1))
  assert.equal(stats['data-route'], undefined)
  assert.equal(ui.element('menu').hidden, false)
  assert.deepEqual(ui.sent, [{ type: 'host' }, { type: 'retryPrompt', id: 1 }])
})

test('ready hand only, with cooldown and delayed duplicate rejection on both paths', async () => {
  const { direct, relay, advance, element, shots } = host()
  const copy = seq => relay({ ...swing(seq), type: undefined })
  direct(swing(1))
  await relay(ready)
  await copy(1)
  direct({ ...swing(2), hand: 'left' })
  direct(swing(2.5))
  assert.equal(element('menu').hidden, false)
  direct(swing(3))
  assert.equal(element('menu').hidden, true)
  direct(swing(4))
  advance(30)
  await copy(3)
  await copy(4)
  assert.equal(shots.length, 0)
  await copy(6)
  advance(30)
  direct(swing(6))
  direct(swing(5))
  assert.equal(shots.length, 1)
  await relay({ type: 'lab', active: true })
  direct(swing(7))
  await relay({ type: 'lab', active: false })
  await relay({ ...ready, stage: 'neutral' })
  await relay(ready)
  await copy(7)
  assert.equal(element('menu').hidden, false)
})

test('fresh grips reach idle and live frames, expire and remain intact in replay', async () => {
  const { direct, relay, advance, element, frames, sent } = host()
  await relay(ready)
  direct(grip(2, 1))
  await relay(grip(1, -1))
  direct(grip(3, 2))
  direct({ ...grip(4, 0), hand: 'left' })
  advance(1)
  assert.deepEqual({ ...frames.pop().grip }, { side: 1, lift: 0.2, roll: -0.4, hand: 'right' })
  await relay(grip(6, -1))
  direct(swing(5))
  advance(1)
  assert.equal(frames[0].grip.side, -1)
  direct(grip(7, 0))
  advance(160)
  assert.equal(frames[1].grip.side, 0)
  assert.equal(frames.at(-1).grip, undefined)
  const live = frames.splice(0)
  element('replay').onclick()
  direct(grip(8, 1))
  advance(live.length)
  assert.deepEqual(frames, live)
  assert.deepEqual(sent, [{ type: 'host' }, ...[1, 0, 2, 0].map(id => ({ type: 'retryPrompt', id }))])
})

test('relay-only pairing still supports sequenced swings and grips after direct setup fails', async () => {
  const { relay, advance, frames, element } = host(true)
  await relay(ready)
  await relay(grip(1, 0.5))
  await relay({ ...swing(2), type: undefined })
  advance(1)
  assert.equal(element('stats')['data-route'], 'Relay')
  assert.equal(element('menu').hidden, true)
  assert.equal(frames[0].grip.side, 0.5)
})

test('legacy grip aim is stripped from both paths', async () => {
  const { direct, relay, advance, frames } = host()
  await relay(ready)
  direct({ ...grip(1, 1), aim: 0 })
  advance(1)
  await relay({ ...grip(2, 0), aim: -1 })
  advance(1)
  for (const frame of frames) {
    assert.equal(frame.target, undefined)
    assert.equal('aim' in frame.grip, false)
  }
})

test('only a matching contact before launch changes the bounce', async () => {
  for (const before of [true, false]) {
    const { direct, relay, advance, frames } = host()
    await relay(ready)
    direct(swing(1))
    advance(before ? 75 : 98)
    direct({ ...swing(2), aim: .5 })
    advance(5)
    await relay({ type: 'contact', hand: 'right', seq: 2, aim: -.75 })
    advance(95)
    const bounce = frames.find(f => f.effect === 'bounce' && f.impact)
    assert.ok(bounce)
    assert.equal(Math.sign(bounce.x - bounce.impact.x), before ? -1 : 1)
  }
})

test('relay-only retry consumes its prompt once and leaves no queued shot', async () => {
  const { relay, advance, element, sent, shots } = host(true)
  await relay(ready)
  await relay({ ...swing(1), type: undefined })
  advance(250)
  assert.deepEqual(sent.at(-1), { type: 'retryPrompt', id: 2 })
  await relay({ type: 'retry', id: 2 })
  await relay({ type: 'retry', id: 2 })
  assert.equal(element('menu').hidden, true)
  assert.deepEqual(sent.at(-1), { type: 'retryPrompt', id: 0 })
  assert.deepEqual(shots, [])
})
