import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createMotionTracker } from '../public/motion-core.js'
import { createWrist } from '../public/wrist.js'

const html = readFileSync(new URL('../public/controller.html', import.meta.url), 'utf8')
const script = html.split('<script type="module">')[1].split('</script>')[0]

async function phone(search = '?debug=1', debug = true) {
  const elements = { '#privacy': { textContent: html.match(/<small id="privacy">([^<]+)</)[1] } }
  const listeners = {}, packets = []
  let now = 0, socket, check, timer, due
  const context = {
    createMotionTracker, createWrist, URLSearchParams, screen: {}, navigator: {},
    DeviceMotionEvent: {}, DeviceOrientationEvent: {}, isSecureContext: true,
    location: { search, hash: '#' + 'a'.repeat(48) }, history: { replaceState() {} },
    performance: { now: () => now },
    document: {
      querySelector: id => elements[id] ??= { setAttribute() {}, classList: { toggle() {} } },
      querySelectorAll: () => [], addEventListener() {}, removeEventListener() {},
    },
    addEventListener: (key, fn) => listeners[key] = fn,
    removeEventListener: key => delete listeners[key],
    setInterval(fn) { check = fn }, clearInterval() { check = undefined },
    setTimeout(fn, delay) { timer = fn; due = now + delay }, clearTimeout() { timer = undefined },
    WebSocket: class {
      static OPEN = 1
      readyState = 1
      bufferedAmount = 0
      constructor() { socket = this }
      send(data) { packets.push(JSON.parse(data)) }
      close() {}
    },
  }
  context.window = context
  runInNewContext(script.replace(/^import .*$/gm, ''), context)
  const notice = elements['#logging']
  if (search) assert.match(notice.textContent, /motion summaries/)
  await elements['#motion'].onclick()
  socket.onopen()
  const logs = () => packets.filter(p => p.type === 'diag')
  assert.equal(logs().length, 0)
  socket.onmessage({ data: JSON.stringify({ paired: true, debug }) })
  function feed(duration, alpha, z = 0, turn = 0) {
    for (let i = 0; i < duration; i += 20) {
      now += 20
      if (alpha != null) listeners.deviceorientation?.({ alpha, beta: 90, gamma: 0, timeStamp: now - 5 })
      if (alpha !== undefined) listeners.devicemotion?.({
        acceleration: { x: 0, y: 0, z }, accelerationIncludingGravity: { x: 0, y: 9.81, z },
        rotationRate: { alpha: turn, beta: 0, gamma: 0 },
      })
      if (timer && now >= due) {
        const fn = timer
        timer = undefined
        fn()
      }
      if (now % 500 === 0) check?.()
    }
  }
  return { feed, logs, notice, elements, context }
}

test('both the debug link and paired confirmation are required', async () => {
  for (const options of [['', true], ['?debug=1', false]]) {
    const { feed, logs, notice, elements } = await phone(...options)
    assert.match(elements['#privacy'].textContent, /Otherwise they stay on this phone/)
    feed(3200, 0)
    assert.equal(notice.hidden, true)
    assert.deepEqual(logs(), [])
  }
})

test('summaries survive unchanged coaching, retain decisions and exclude raw fields', async () => {
  const { feed, logs, notice } = await phone()
  assert.match(notice.textContent, /Diagnostics active/)
  feed(1200, 0)
  feed(400, 270)
  feed(20, 270, 10)
  feed(180, 270, 0, 123)
  feed(800, 270)
  for (const [alpha, z] of [[180, 8], [0, -8], [180, 8]]) {
    feed(100, alpha, z)
    feed(100, 270, 15)
    feed(800, 270)
  }
  const samples = logs().filter(p => p.event === 'sample')
  assert.equal(samples.length, 28)
  assert.equal(samples[8].gate, 'edge')
  assert.equal(samples[8].face, 'edge')
  assert.equal(samples[8].peak, 10)
  assert.equal(samples[8].turn, 123)
  assert.deepEqual(samples.filter(p => p.stroke).map(p => [p.gate, p.stroke, p.peak]), [
    ['practice', 'forehand', 15], ['practice', 'backhand', 15], ['swing', 'forehand', 15],
  ])
  const allowed = 'type event ms stage face reason gate hand armed hz peak turn age buffer gap count portrait stroke'.split(' ')
  for (const p of samples) {
    assert.ok(Object.keys(p).every(key => allowed.includes(key)))
    assert.ok(Buffer.byteLength(JSON.stringify(p)) < 512)
    assert.equal(p.count, 10)
    assert.equal(p.hz, 50)
    assert.equal(p.age, 5)
    assert.equal(p.gap, 20)
    assert.equal(typeof p.armed, 'boolean')
  }
})

test('watchdog reports missing streams and blocked retries', async () => {
  for (const [alpha, outcome] of [[undefined, 'noMotion'], [null, 'noOrientation']]) {
    const { feed, logs, context, elements } = await phone()
    feed(3200, alpha)
    assert.equal(logs().at(-1).outcome, outcome)
    context.DeviceMotionEvent.requestPermission = async () => 'denied'
    await elements['#motion'].onclick()
    assert.equal(logs().at(-1).outcome, 'blocked')
  }
})

test('Lab and disconnect cancel outstanding summaries', async () => {
  const { feed, logs, elements, notice } = await phone()
  assert.match(elements['#privacy'].textContent, /live readings to your laptop.*logging pauses in Lab/)
  feed(100, 0)
  elements['#lab'].onclick()
  feed(1000, 0)
  assert.equal(notice.hidden, true)
  assert.equal(logs().length, 1)
  elements['#exitLab'].onclick()
  assert.equal(notice.hidden, false)
  feed(100, 0)
  elements['#leave'].onclick()
  feed(500, 0)
  assert.equal(notice.hidden, true)
  assert.equal(logs().length, 2)
})
