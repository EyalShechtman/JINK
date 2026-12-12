import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const html = readFileSync(new URL('../public/controller.html', import.meta.url), 'utf8')
const script = html.split('<script type="module">')[1].split('</script>')[0].replace(/^import .*$/gm, '')

async function phone(trace = false, record = false) {
  const elements = {}, events = {}, relay = [], local = [], signals = []
  let now = 0, socket, status, closed = false, available = false
  const context = {
    navigator: {}, screen: {}, history: { replaceState() {} }, URLSearchParams,
    location: { hash: '#' + 'b'.repeat(record ? 80 : 48), search: record ? '?record=1' : trace ? '?debug=1&trace=1' : '' },
    isSecureContext: true, DeviceMotionEvent: {}, DeviceOrientationEvent: {},
    performance: { now: () => now },
    setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {},
    addEventListener(key, fn) { events[key] = fn },
    removeEventListener(key) { delete events[key] },
    document: {
      addEventListener() {}, removeEventListener() {},
      querySelectorAll: () => [],
      querySelector: key => elements[key] ??= { setAttribute() {}, classList: { toggle() {} } },
    },
    WebSocket: class {
      static OPEN = 1
      readyState = 1
      bufferedAmount = 0
      constructor() { socket = this }
      send(data) { relay.push(JSON.parse(data)); this.bufferedAmount += data.length }
      close() { this.onclose() }
    },
    courtDirect(role, ws, receive, update) {
      assert.equal(role, 'phone')
      assert.equal(ws, socket)
      status = update
      return {
        signal: msg => signals.push(msg.data),
        send(packet) { if (available) local.push(packet); return available },
        close() { closed = true },
      }
    },
    createMotionTracker: () => ({ reset() {}, sample() {} }),
    createWrist: (send, hand, refine) => ({
      reset() {},
      sample({ side, aim, stage, swing, reason, contact }) {
        if (contact !== undefined) refine(contact)
        if (swing) send({ aim: .2, power: .7, spin: 0, stroke: 'forehand' })
        return Object.defineProperty({ stage, reason, progress: 1 }, 'grip', {
          value: { side, aim, lift: -.2, roll: .4, raw: 'private' },
        })
      },
    }),
  }
  context.window = context
  runInNewContext(script, context)
  elements['#left'].onclick()
  await elements[record ? '#record' : '#motion'].onclick()
  socket.onopen()
  const reply = data => socket.onmessage({ data: JSON.stringify(data) })
  reply({ type: 'signal', data: 'early' })
  assert.equal(status, undefined)
  reply({ paired: true, debug: trace, trace, record })
  reply({ type: 'signal', data: 'offer' })
  assert.deepEqual(signals, ['offer'])
  return {
    relay, local, elements, screen: context.screen, closed: () => closed,
    link(active) { available = active; status(active) },
    tick(ms, side, fields = {}, backlog = 0) {
      now += ms
      socket.bufferedAmount = backlog
      events.devicemotion({ timeStamp: now, side, stage: 'ready', ...fields })
    },
  }
}

test('direct grip follows ready motion, refreshes at rest and stops for Lab and disconnect', async () => {
  assert.match(html, /<script src="\/fast.js"><\/script>\s*<script type="module">/)
  const p = await phone()
  p.link(true)
  p.tick(20, 0, { stage: 'backhand' })
  assert.equal(p.local.length, 0)
  p.tick(20, 0)
  assert.deepEqual(JSON.parse(JSON.stringify(p.local[0])),
    { type: 'grip', seq: 1, hand: 'left', side: 0, lift: -.2, roll: .4 })
  p.screen.orientation = { angle: 90 }
  p.tick(8, .5)
  p.tick(9, .8)
  p.tick(200, .801)
  p.tick(50, .8)
  p.tick(200, .1, { timeStamp: 0 })
  p.tick(20, .1, { reason: 'orientation' })
  assert.deepEqual(p.local.map(g => g.side), [0, .8, .8])
  assert.equal(p.relay.some(g => g.type === 'grip'), false)
  p.elements['#lab'].onclick()
  p.tick(30, 1)
  assert.equal(p.local.length, 3)
  p.elements['#leave'].onclick()
  assert.ok(p.closed())
})

test('steady grip ignores legacy aim and excludes raw readings on both routes', async () => {
  for (const direct of [true, false]) {
    const p = await phone()
    p.link(direct)
    for (const aim of [undefined, -.5, -.5, 0, 1, undefined, null, 2]) p.tick(55, 0, { aim })
    const packets = (direct ? p.local : p.relay).filter(g => g.type === 'grip')
    assert.equal(packets.length, 2)
    assert.ok(packets.every(g => !('raw' in g) && !('aim' in g)))
  }
})

test('swing goes immediately and one contact follows its sequence across intervening grips', async () => {
  for (const direct of [true, false]) {
    const p = await phone()
    p.link(direct)
    p.tick(20, 0)
    p.tick(50, .2, { swing: true })
    const swing = p.relay.find(g => g.type === 'swing')
    assert.equal(swing.aim, .2)
    assert.equal(p.elements['#cue'].textContent, '70% power')
    const route = direct ? p.local : p.relay
    assert.equal(route.at(-1).type, 'grip')
    assert.ok(route.at(-1).seq > swing.seq)
    assert.ok(!p.relay.some(g => g.type === 'contact'))
    p.tick(65, .5, { contact: -.6 })
    p.tick(10, .6, { contact: .4 })
    const expected = [{ type: 'contact', seq: swing.seq, hand: 'left', aim: -.6 }]
    assert.deepEqual(p.relay.filter(g => g.type === 'contact'), expected)
    assert.deepEqual(JSON.parse(JSON.stringify(p.local.filter(g => g.type === 'contact'))), direct ? expected : [])
  }
})

test('contact requires a recent delivered swing and respects relay congestion', async () => {
  const p = await phone()
  p.tick(20, 0)
  p.tick(60, 0, { contact: .3 })
  p.tick(60, 0, { swing: true }, 4097)
  p.tick(60, 0, { contact: .3 })
  p.tick(60, 0, { swing: true })
  p.tick(96, 0, { contact: .3 })
  p.link(true)
  p.tick(60, 0, { swing: true })
  p.tick(60, 0, { contact: 0 }, 4097)
  assert.ok(!p.relay.some(g => g.type === 'contact'))
  assert.deepEqual(p.local.filter(g => g.type === 'contact').map(g => g.aim), [0])
})

test('relay drops queued grip, sends fresh motion at 20 Hz and gives traces priority', async () => {
  const p = await phone(true)
  p.tick(20, 0)
  p.tick(25, .2)
  p.tick(25, .3, {}, 1)
  p.tick(10, .4)
  assert.deepEqual(p.relay.filter(g => g.type === 'grip').map(g => g.side), [0, .4])
  assert.equal(p.relay.filter(g => g.type === 'trace').length, 4)
  assert.equal(p.relay.at(-2).type, 'trace')
  p.link(true)
  p.tick(20, .6, { swing: true })
  const swing = p.relay.find(g => g.type === 'swing')
  assert.deepEqual(JSON.parse(JSON.stringify(p.local[0])), swing)
  assert.ok(swing.seq > 1 && p.local[1].seq > swing.seq)
  p.tick(20, .7, { swing: true }, 4097)
  assert.equal(p.local.filter(g => g.type === 'swing').length, 2)
  assert.equal(p.relay.filter(g => g.type === 'swing').length, 1)
  p.link(false)
  p.tick(50, .9)
  assert.equal(p.relay.at(-1).side, .9)
})

test('ready filters gravity noise and brief tilt, then clears a sustained warning on recovery', async () => {
  const p = await phone()
  p.tick(20, 0)
  p.tick(20, 0, { reason: 'still' })
  p.tick(20, 0, { reason: 'upright' })
  assert.equal(p.elements['#state'].textContent, 'Ready to play')
  assert.ok(!p.relay.some(packet => packet.reason))
  p.tick(160, 0, { reason: 'upright' })
  assert.equal(p.elements['#state'].textContent, 'Reset your grip')
  p.tick(20, 0)
  assert.equal(p.elements['#state'].textContent, 'Ready to play')
  assert.equal(p.relay.filter(packet => packet.type === 'coach').at(-1).reason, undefined)
})

test('cloud recording puts a swing and grip before the corresponding trace', async () => {
  const p = await phone(false, true)
  p.tick(20, 0)
  const start = p.relay.length
  p.tick(60, .5, { swing: true })
  assert.deepEqual(p.relay.slice(start).filter(packet => packet.type !== 'diag').map(packet => packet.type),
    ['swing', 'grip', 'trace'])
})
