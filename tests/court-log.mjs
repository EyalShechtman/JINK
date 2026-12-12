import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { Rally, initial } from '../src/rally.ts'

const script = stripTypeScriptTypes(['remote', 'main'].map(name =>
  readFileSync(new URL('../src/' + name + '.ts', import.meta.url), 'utf8')
).join('\n').replace(/^import .*$/gm, '').replace(/^export /gm, ''))

async function pair(request, enabled) {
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
  runInNewContext(script, {
    Rally, initial, WebSocket, URL, URLSearchParams,
    document: { body: element('body'), getElementById: element, createElement: element,
      querySelector: element, addEventListener() {} },
    window: Object.assign(new EventTarget(), { isSecureContext: true }),
    location: new URL('https://example.org/?seed=42' + (request ? '&debug=1' : '')),
    QRCode: { toCanvas(_, href) { qr = href } },
    createLab: () => ({ clear() {}, tick() {}, sample() {} }),
    createStats() {}, playSound() {}, unlock() {}, court: () => ({ draw() {}, reset() {} }),
    performance: { now: () => now }, requestAnimationFrame(fn) { animate = fn },
  })
  element('phone').onclick()
  socket.onopen()
  assert.deepEqual(sent.shift(), request ? { type: 'host', debug: true } : { type: 'host' })
  const send = msg => socket.onmessage({ data: JSON.stringify(msg) })
  await send({ token: 'secret' })
  assert.equal(qr, 'https://example.org/controller.html' + (request ? '?debug=1' : '') + '#secret')
  assert.equal(element('a').href, qr)
  assert.equal(element('p').textContent.includes('log motion'), request)
  await send({ paired: true, debug: enabled })
  const swing = () => send({ aim: 0, spin: 0, power: 1, stroke: 'forehand', hand: 'right' })
  await send({ type: 'coach', stage: 'ready', hand: 'right' })
  await swing()
  function advance(n) {
    for (let i = 0; i < n; i++) animate(now += 1000 / 60)
  }
  return { sent, send, swing, advance, element }
}

test('court needs both debug request and paired acknowledgement', async () => {
  for (const flags of [[false, false], [false, true], [true, false]]) {
    const ui = await pair(...flags)
    ui.advance(65)
    await ui.swing()
    ui.advance(200)
    assert.equal(ui.element('court').child, undefined)
    assert.deepEqual(ui.sent, [1, 0].map(id => ({ type: 'retryPrompt', id })))
  }
})

test('court separates arrival from scoring and records a missed window only once', async () => {
  const { sent, advance, swing, element, send } = await pair(true, true)
  assert.match(element('court').child.textContent, /Diagnostics active/)
  await swing()
  advance(90)
  await swing()
  await swing()
  advance(260)
  assert.deepEqual(sent.filter(d => d.event === 'receive').map(d => d.outcome),
    ['serve', 'early', 'queued', 'duplicate'])
  assert.deepEqual(sent.filter(d => d.event === 'result').map(d => [d.outcome, d.score]),
    [['early', 0], ['perfect', 1], ['miss', 1]])
  assert.equal(sent.find(d => d.outcome === 'queued').msToContact, 150)
  assert.equal(sent.filter(d => d.event === 'cue' && d.outcome === 'ready').length, 2)
  assert.ok(sent.some(d => d.event === 'frame' && d.fps === 60 && d.gap === 17))
  assert.deepEqual(sent.filter(p => p.type === 'retryPrompt'),
    [1, 0, 2].map(id => ({ type: 'retryPrompt', id })))
  for (const packet of sent.filter(p => p.type !== 'retryPrompt')) {
    assert.equal(packet.type, 'diag')
    assert.ok(Buffer.byteLength(JSON.stringify(packet)) < 512)
    const { aim, ...other } = packet
    if (aim !== undefined) assert.equal(packet.event, 'result')
    assert.doesNotMatch(JSON.stringify(other), /secret|token|power|spin/)
  }
  await send({ type: 'lab', active: true })
  const count = sent.length
  await send({ type: 'pose', q: [1, 0, 0, 0] })
  await swing()
  advance(120)
  assert.equal(sent.length, count)
  element('labDisconnect').onclick()
  assert.ok(element('court').child.removed)
})

test('negative contact time can still produce a hit during grace', async () => {
  const { sent, advance, swing } = await pair(true, true)
  advance(105)
  await swing()
  advance(2)
  assert.equal(sent.find(d => d.outcome === 'late').msToContact, -100)
  assert.ok(sent.some(d => d.event === 'result' && d.outcome === 'hit' && d.score === 1))
})

test('expired swings and replay cannot produce a second result', async () => {
  const { sent, advance, swing, element } = await pair(true, true)
  advance(118)
  await swing()
  assert.equal(sent.at(-1).outcome, 'expired')
  advance(10)
  element('replay').onclick()
  await swing()
  assert.equal(sent.at(-1).outcome, 'replay')
  advance(150)
  assert.deepEqual(sent.filter(d => d.event === 'result').map(d => d.outcome), ['miss'])
})
