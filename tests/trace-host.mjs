import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { Rally, initial } from '../src/rally.ts'

const script = stripTypeScriptTypes(['remote', 'main'].map(name =>
  readFileSync(new URL('../src/' + name + '.ts', import.meta.url), 'utf8')
).join('\n').replace(/^import .*$/gm, '').replace(/^export /gm, ''))

async function open(search = 'debug=1&trace=1') {
  const elements = new Map()
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      classList: { toggle() {} }, setAttribute() {}, showModal() {}, close() {},
      append(child) { this.child = child }, remove() { this.removed = true },
      querySelector: element, replaceChildren() {},
    })
    return elements.get(id)
  }
  const sent = []
  let now = 0, socket, animate, qr
  class WebSocket {
    static OPEN = 1
    readyState = 1
    bufferedAmount = 0
    constructor() { socket = this }
    send(data) { sent.push(JSON.parse(data)) }
    close() { this.readyState = 3 }
  }
  const document = Object.assign(new EventTarget(), {
    body: element('body'), getElementById: element, createElement: element, querySelector: element,
  })
  runInNewContext(script, {
    Rally, initial, WebSocket, URL, URLSearchParams,
    document,
    window: Object.assign(new EventTarget(), { isSecureContext: true }),
    location: new URL('https://example.org/?seed=42' + '&' + search),
    QRCode: { toCanvas(_, href) { qr = href } },
    createLab: () => ({ clear() {}, tick() {}, sample() {} }),
    createStats() {}, playSound() {}, unlock() {}, court: () => ({ draw() {}, reset() {} }),
    performance: { now: () => now }, requestAnimationFrame(fn) { animate = fn },
  })
  element('phone').onclick()
  socket.onopen()
  const host = sent.shift()
  const send = msg => socket.onmessage({ data: JSON.stringify(msg) })
  const swing = () => send({ aim: 0, spin: 0, power: 1, stroke: 'forehand', hand: 'right' })
  function advance(n) {
    for (let i = 0; i < n; i++) animate(now += 1000 / 60)
  }
  function visibility(hidden) {
    document.hidden = hidden
    document.dispatchEvent(new Event('visibilitychange'))
  }
  advance(3)
  await send({ token: 'secret' })
  assert.equal(element('a').href, qr)
  return { host, qr, sent, send, swing, advance, element, visibility, socket,
    outcomes: event => sent.filter(d => d.event === event).map(d => d.outcome) }
}

test('trace requires both URL flags and relay confirmation', async () => {
  const plain = await open('trace=1')
  assert.deepEqual(plain.host, { type: 'host' })
  assert.equal(plain.qr, 'https://example.org/controller.html#secret')
  await plain.send({ paired: true, debug: true, trace: true })
  assert.deepEqual(plain.sent, [])
  assert.equal(plain.element('court').child, undefined)

  for (const debug of [true, false]) {
    const ui = await open()
    ui.visibility(true)
    await ui.send({ paired: true, debug, trace: !debug })
    ui.visibility(false)
    assert.equal(ui.element('court').child.textContent,
      'Phone connected · Trace off · Diagnostics ' + (debug ? 'active' : 'off'))
    assert.deepEqual(ui.outcomes('setup'), [])
    assert.deepEqual(ui.outcomes('state'), debug ? ['enabled'] : [])
  }
})

test('trace records setup through scoring and excludes Lab samples', async () => {
  const { host, qr, sent, send, swing, advance, element, visibility, outcomes } = await open()
  assert.deepEqual(host, { type: 'host', debug: true, trace: true })
  assert.equal(qr, 'https://example.org/controller.html?debug=1&trace=1#secret')
  assert.match(element('p').textContent, /full-resolution phone motion/)
  visibility(true)
  advance(3)
  visibility(false)
  assert.deepEqual(sent, [])
  await send({ paired: true, debug: true, trace: true })
  assert.match(element('court').child.textContent, /trace active/)
  assert.deepEqual(outcomes('setup'), ['open', 'qr', 'hidden', 'visible', 'paired'])
  assert.deepEqual(sent.slice(0, 5).map(d => d.ms), [0, 50, 50, 100, 100])
  await send({ type: 'coach', stage: 'ready', hand: 'right' })
  await swing()
  assert.equal(sent.find(d => d.outcome === 'start').hand, 'right')
  await swing()
  advance(105)
  await swing()
  advance(260)
  assert.deepEqual(outcomes('receive'), ['serve', 'early', 'late'])
  assert.deepEqual(outcomes('result'), ['early', 'hit', 'miss'])
  assert.ok(outcomes('cue').includes('incoming'))
  assert.equal(outcomes('cue').filter(v => v === 'ready').length, 2)
  await send({ type: 'lab', active: true })
  const count = sent.length
  await send({ type: 'pose', q: [1, 0, 0, 0] })
  await swing()
  advance(60)
  assert.equal(sent.length, count)
  await send({ type: 'lab', active: false })
  element('phone').onclick()
  assert.deepEqual(outcomes('setup').slice(-3), ['labEnter', 'labExit', 'disconnect'])
  assert.ok(element('court').child.removed)
  assert.deepEqual(sent.filter(p => p.type === 'retryPrompt'),
    [1, 0, 2, 0].map(id => ({ type: 'retryPrompt', id })))
  for (const packet of sent.filter(p => p.type !== 'retryPrompt')) {
    assert.equal(packet.type, 'diag')
    assert.ok(Buffer.byteLength(JSON.stringify(packet)) < 512)
    assert.doesNotMatch(JSON.stringify(packet), /secret|token|https|controller/)
    if (packet.event === 'setup')
      assert.ok(Object.keys(packet).every(k => ['type', 'event', 'outcome', 'ms', 'hand'].includes(k)))
  }
})

test('pre-pair queue is bounded and skips congested sends', async () => {
  const ui = await open()
  for (let i = 0; i < 100; i++) ui.visibility(i % 2 === 0)
  assert.deepEqual(ui.sent, [])
  await ui.send({ paired: true, debug: true, trace: true })
  assert.equal(ui.outcomes('setup').length, 13)
  ui.socket.bufferedAmount = 5000
  ui.visibility(false)
  assert.equal(ui.outcomes('setup').length, 13)
})
