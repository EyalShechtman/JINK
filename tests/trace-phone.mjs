import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createMotionTracker } from '../public/motion-core.js'
import { createWrist } from '../public/wrist.js'

const html = readFileSync(new URL('../public/controller.html', import.meta.url), 'utf8')
const script = html.split('<script type="module">')[1].split('</script>')[0].replace(/^import .*$/gm, '')
const flags = '?trace=1&debug=1'

function phone(search = flags, tokenLength = 48) {
  const elements = {}, listeners = {}, packets = []
  let now = 0, socket, timer, due
  const listen = (key, fn) => listeners[key] = fn
  const remove = key => delete listeners[key]
  const context = {
    createMotionTracker, createWrist, URLSearchParams, screen: {}, navigator: {},
    DeviceMotionEvent: {}, DeviceOrientationEvent: {}, isSecureContext: true,
    location: { search, hash: '#' + 'a'.repeat(tokenLength) }, history: { replaceState() {} },
    performance: { now: () => now },
    document: {
      querySelector: id => elements[id] ??= { setAttribute() {}, classList: { toggle() {} } },
      querySelectorAll: () => [], addEventListener: listen, removeEventListener: remove,
    },
    addEventListener: listen, removeEventListener: remove,
    setInterval() {}, clearInterval() {},
    setTimeout(fn, delay) { timer = fn; due = now + delay }, clearTimeout() { timer = undefined },
    WebSocket: class {
      static OPEN = 1
      readyState = 1
      bufferedAmount = 0
      constructor() { socket = this }
      send(data) {
        packets.push(JSON.parse(data))
        this.bufferedAmount += data.length
      }
      close() { this.readyState = 3 }
    },
  }
  context.window = context
  runInNewContext(script, context)
  const tap = id => elements['#' + id].onclick()
  async function pair(debug = true, trace = true, button = 'motion', record = false) {
    await tap(button)
    socket.onopen()
    assert.deepEqual(packets.map(p => p.type), ['join'])
    socket.onmessage({ data: JSON.stringify({ paired: true, debug, trace, record }) })
  }
  function tick(alpha, z = 0, dt = 20, backlog = 0) {
    now += dt
    socket.bufferedAmount = backlog
    if (alpha != null) listeners.deviceorientation({ alpha, beta: 90, gamma: 0, timeStamp: now - 2.123456 })
    listeners.devicemotion(alpha == null ? {} : {
      acceleration: { x: Number.isInteger(alpha) ? 0 : NaN, y: 0, z },
      accelerationIncludingGravity: { x: 0, y: 9.81, z },
      rotationRate: { alpha: 1, beta: 2, gamma: 3 },
    })
    if (timer && now >= due) {
      const fn = timer
      timer = undefined
      fn()
    }
  }
  const traces = () => packets.filter(p => p.type === 'trace')
  const outcomes = () => packets.filter(p => p.event === 'setup').map(p => p.outcome)
  return { elements, context, packets, pair, tap, tick, traces, outcomes }
}

test('trace requires both flags and relay confirmation', async () => {
  for (const [search, debug, trace] of [['', true, true], ['?trace=1', true, true],
    ['?debug=1', true, true], [flags, false, true], [flags, true, false]]) {
    const p = phone(search)
    await p.pair(debug, trace)
    assert.equal(p.packets[0].trace, search === flags ? true : undefined)
    p.tick(0)
    assert.deepEqual(p.traces(), [])
    assert.deepEqual(p.outcomes(), [])
  }
})

test('notice precedes permission and setup retains denial and retry without URL or token', async () => {
  const p = phone()
  assert.equal(p.elements['#logging'].hidden, false)
  assert.match(p.elements['#logging'].textContent, /detailed orientation and motion samples.*relay.*Mac.*pauses in Lab/)
  p.tap('left')
  p.context.DeviceMotionEvent.requestPermission = async () => 'denied'
  await p.tap('motion')
  assert.deepEqual(p.packets, [])
  p.context.DeviceMotionEvent.requestPermission = async () => 'granted'
  await p.pair()
  assert.deepEqual(p.outcomes(), ['open', 'scan', 'left', 'enable', 'denied', 'retry', 'granted', 'join', 'paired', 'start'])
  for (const packet of p.packets.filter(p => p.event === 'setup'))
    assert.deepEqual(Object.keys(packet).sort(), ['event', 'hand', 'ms', 'outcome', 'type'])
})

test('trace preserves nulls, precision, sequence gaps and Lab boundaries', async () => {
  const p = phone()
  await p.pair()
  p.tick(null, 0, 20, 1024)
  p.tick(0, 0, 20, 1025)
  p.tick(3.123456, -2.345678, 20.123456)
  const [first, last] = p.traces()
  assert.equal(first.age, null)
  assert.equal('face' in first, false)
  for (const key of ['o', 'a', 'b', 'g']) assert.deepEqual(first[key], [null, null, null])
  assert.equal(last.seq, first.seq + 2)
  assert.equal(last.ms, 60.1235)
  assert.equal(last.age, 2.1235)
  assert.deepEqual(last.o, [3.1235, 90, 0])
  assert.deepEqual(last.a, [null, 0, -2.3457])
  assert.deepEqual(last.b, [0, 9.81, -2.3457])
  assert.deepEqual(last.g, [1, 2, 3])
  p.tap('lab')
  const start = p.packets.length
  for (let i = 0; i < 30; i++) p.tick(0)
  assert.ok(p.packets.slice(start).every(p => p.type === 'pose'))
  p.tap('exitLab')
  p.tick(null)
  assert.equal(p.traces().length, 3)
  assert.equal(p.traces().at(-1).age, null)
  assert.deepEqual(p.outcomes().slice(-3), ['labEnter', 'labExit', 'start'])
})

test('keeps summaries and sends the swing before its trace with 128 bytes queued', async () => {
  const p = phone()
  await p.pair()
  for (const [alpha, z, count] of [[0,0,60], [270,0,25], [180,8,5], [270,0,40], [0,-8,5], [270,0,40], [180,8,5]])
    for (let i = 0; i < count; i++) p.tick(alpha, z, 20, 128)
  assert.equal(p.traces().length, 180)
  assert.equal(p.packets.filter(p => p.event === 'sample').length, 18)
  const swing = p.packets.findIndex(p => p.type === 'swing')
  assert.ok(swing > 0)
  const trigger = p.packets.slice(swing + 1).find(packet => packet.type === 'trace')
  assert.equal(trigger.gate, 'swing')
  assert.equal(trigger.ms, p.packets.find(packet => packet.outcome === 'sent').ms)
  assert.equal(trigger.a[2], 8)
  for (const row of p.traces()) {
    assert.ok(JSON.stringify(row).length < 512)
    assert.equal(typeof row.armed, 'boolean')
    assert.equal(typeof row.progress, 'number')
    assert.equal(row.hand, 'right')
    assert.equal(row.portrait, true)
    assert.ok(row.stage && row.gate)
  }
})

test('sends 120 Hz at native cadence and limits faster sensors', async () => {
  for (const hz of [120, 240, 1000]) {
    const p = phone()
    await p.pair()
    for (let i = 0; i < hz; i++) p.tick(0, 0, 1000 / hz)
    assert.equal(p.traces().length, 120)
  }
})

test('cloud recording needs the offer, player choice and paired confirmation', async () => {
  for (const [search, button, ack] of [[flags, 'motion', true],
    ['?record=1', 'motion', true], ['?record=1', 'record', false]]) {
    const p = phone(search, 80)
    if (search === flags) assert.equal(p.elements['#record'].onclick, undefined)
    await p.pair(true, true, button, ack)
    assert.deepEqual(p.packets[0], { type: 'join', token: 'a'.repeat(80),
      ...(button === 'record' && { record: true }) })
    for (let i = 0; i < 20; i++) p.tick(0)
    assert.ok(p.packets.slice(1).every(packet => packet.type === 'coach'))
    assert.equal(p.elements['#logging'].hidden, search === flags)
    if (search !== flags) assert.match(p.elements['#logging'].textContent, /Recording OFF/)
  }
  const local = phone('?record=1')
  assert.equal(local.elements['#record'].onclick, undefined)
})

test('after denied recording permission the ordinary retry sends no logs', async () => {
  const p = phone('?record=1', 80)
  p.context.DeviceMotionEvent.requestPermission = async () => 'denied'
  await p.tap('record')
  assert.equal(p.elements['#record'].hidden, false)
  assert.match(p.elements['#motion'].textContent, /without recording/)
  delete p.context.DeviceMotionEvent.requestPermission
  await p.pair(false, false, 'motion', true)
  p.tick(0)
  assert.deepEqual(p.packets[0], { type: 'join', token: 'a'.repeat(80) })
  assert.deepEqual(p.outcomes(), [])
  assert.deepEqual(p.traces(), [])
})

test('cloud recording sends only setup and trace diagnostics and pauses in Lab', async () => {
  const p = phone('?record=1', 80)
  assert.match(p.elements['#logging'].textContent, /motion and orientation.*relay.*save/)
  await p.pair(false, false, 'record', true)
  assert.deepEqual(p.packets[0], { type: 'join', token: 'a'.repeat(80), record: true })
  assert.match(p.elements['#logging'].textContent, /Recording active/)
  assert.match(p.elements['#privacy'].textContent, /pauses in Lab/)
  for (let i = 0; i < 20; i++) p.tick(0)
  assert.equal(p.traces().length, 20)
  assert.deepEqual(p.outcomes(), ['enable', 'granted', 'join', 'paired', 'start'])
  p.tap('lab')
  const start = p.packets.length
  for (let i = 0; i < 20; i++) p.tick(0)
  assert.ok(p.packets.slice(start).every(packet => packet.type === 'pose'))
  p.tap('exitLab')
  p.tick(0)
  assert.equal(p.traces().length, 21)
  assert.ok(p.packets.filter(packet => packet.type === 'diag').every(packet => packet.event === 'setup'))
})

test('cloud storage needs an explicit recording tap and relay confirmation', async () => {
  for (const [button, ack] of [['motion', true], ['record', false], ['record', true]]) {
    const p = phone('?record=cloud', 80)
    assert.match(p.elements['#record'].textContent, /with cloud recording/)
    assert.match(p.elements['#motion'].textContent, /without recording/)
    assert.match(p.elements['#logging'].textContent, /private cloud storage for 7 days/)
    await p.pair(false, false, button, ack)
    assert.deepEqual(p.packets[0], { type: 'join', token: 'a'.repeat(80),
      ...(button === 'record' && { record: true, cloud: true }) })
    p.tick(0)
    assert.equal(p.traces().length, Number(button === 'record' && ack))
  }
})
