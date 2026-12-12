import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createMotionTracker } from '../public/motion-core.js'
import { createWrist } from '../public/wrist.js'

// Run the shipped controller module with the actual detector and a fake phone.
function phone(permission = 'granted', token = 'a'.repeat(48), search = '') {
  const html = readFileSync(new URL('../public/controller.html', import.meta.url), 'utf8')
  const script = html.split('<script type="module">')[1].split('</script>')[0]
  const elements = {}, listeners = {}, sockets = [], packets = []
  let time = 0, check
  const labels = ['Hold', 'Edge', 'Forehand', 'Backhand'].map(name => ({
    name, classList: {
      toggle(key, value) { this[key] = value },
    },
  }))
  const requests = []
  const context = {
    createMotionTracker, createWrist, navigator: {}, isSecureContext: true, screen: { orientation: { angle: 0 } },
    DeviceMotionEvent: { requestPermission: async () => { requests.push('motion'); return permission } },
    DeviceOrientationEvent: { requestPermission: async () => { requests.push('orientation'); return 'granted' } },
    URLSearchParams,
    location: { protocol: 'https:', host: 'court.test', pathname: '/controller.html', hash: '#' + token, search },
    history: { replaceState(_state, _title, url) { this.url = url } },
    performance: { now: () => time },
    document: {
      addEventListener: (key, fn) => listeners[key] = fn,
      removeEventListener: key => delete listeners[key],
      querySelector: id => elements[id] ??= { setAttribute(key, value) { this[key] = value }, classList: { toggle(key, value) { this[key] = value } } },
      querySelectorAll: () => labels,
    },
    addEventListener: (key, fn) => listeners[key] = fn,
    removeEventListener: key => delete listeners[key],
    setInterval(fn) { check = fn }, clearInterval() { check = undefined },
    WebSocket: class {
      static OPEN = 1
      readyState = 1
      bufferedAmount = 0
      constructor(url) { this.url = url; sockets.push(this) }
      send(data) { packets.push(JSON.parse(data)) }
      close() { this.onclose() }
    },
  }
  context.window = context
  runInNewContext(script.replace(/^import .*$/gm, ''), context)
  function feed(alpha, z = 0, duration = 100, missingMotion = false, beta = 90, gamma = 0, spin = 0) {
    for (let i = 0; i < duration; i += 20) {
      time += 20
      if (alpha !== null) listeners.deviceorientation?.({ alpha, beta, gamma, timeStamp: time })
      listeners.devicemotion?.(missingMotion ? {} : {
        acceleration: { x: 0, y: 0, z },
        accelerationIncludingGravity: { x: 0, y: 9.81, z },
        rotationRate: { alpha: 0, beta: 0, gamma: spin },
      })
      check?.()
    }
  }
  function practice() {
    feed(0, 0, 1100)
    feed(270, 0, 400)
    feed(180, 8)
    feed(270, 0, 800)
    feed(0, -8)
    feed(270, 0, 800)
  }
  function pair() {
    const [ws] = sockets
    ws.onopen()
    ws.onmessage({ data: '{"paired":true}' })
    return ws
  }
  return { sockets, packets, elements, requests, listeners, context, labels, feed, practice, pair,
    click: () => elements['#motion'].onclick() }
}

for (const hand of ['left', 'right']) {
  test(hand + ' hand pairs before practice, coaches on changes and gates shots until ready', async () => {
    const { sockets, packets, elements, feed, practice, click, pair, labels, requests, listeners } = phone()
    elements['#' + hand].onclick()
    const permission = click()
    assert.deepEqual(requests, ['motion', 'orientation'])
    await permission
    assert.equal(sockets.length, 1)
    assert.equal(sockets[0].url, 'wss://court.test/racket')
    assert.equal(listeners.devicemotion, undefined)
    const ws = pair()
    const neutral = { type: 'coach', stage: 'neutral', hand }
    assert.deepEqual(packets, [{ type: 'join', token: 'a'.repeat(48) }, neutral])
    const shots = () => packets.filter(packet => packet.type === 'swing')
    const fore = hand === 'right' ? [180, 8] : [0, -8]
    const back = hand === 'right' ? [0, -8] : [180, 8]
    feed(0, 0, 800)
    assert.equal(packets.length, 2)
    assert.equal(elements['#state'].textContent, 'Screen toward you')
    feed(0, 0, 300)
    assert.equal(labels[1].classList.current, true)
    assert.equal(elements['#state'].textContent, 'Glass to your left')
    assert.match(elements['#hint'].textContent, /top edge toward the laptop/)
    assert.equal(elements['#face'].textContent, 'Facing laptop · case')
    feed(270, 0, 400)
    assert.equal(labels[2].classList.current, true)
    assert.match(elements['#hint'].textContent, /naturally.*straight shot/)
    assert.ok(elements['#hint'].textContent.includes(hand + ' to'))
    assert.equal(elements['#poster'].classList.screen, hand === 'right')
    feed(...back)
    assert.equal(packets.at(-1).reason, 'face')
    feed(270, 0, 800)
    feed(...fore)
    feed(270, 0, 800)
    assert.equal(elements['#state'].textContent, 'Backhand')
    assert.ok(elements['#hint'].textContent.includes('to ' + hand))
    assert.equal(elements['#poster'].classList.screen, hand === 'left')
    feed(...back)
    feed(270, 0, 800)
    assert.deepEqual(packets.at(-1), { type: 'coach', stage: 'ready', hand, face: 'edge' })
    assert.equal(elements['#state'].textContent, 'Ready to play')
    assert.match(elements['#hint'].textContent, /face and swing path at contact/)
    for (const [i, packet] of packets.entries()) {
      if (!i) continue
      assert.notDeepEqual(packet, packets[i - 1])
      assert.ok(Object.keys(packet).every(key => ['type', 'stage', 'hand', 'reason', 'face'].includes(key)))
    }
    feed(180)
    feed(0)
    assert.equal(shots().length, 0)
    feed(...back)
    const [shot] = shots()
    assert.deepEqual(Object.keys(shot).sort(), ['aim', 'hand', 'power', 'seq', 'spin', 'stroke', 'type'])
    assert.ok(Number.isSafeInteger(shot.seq) && shot.seq > 0)
    assert.equal(shot.hand, hand)
    assert.equal(shot.stroke, 'backhand')
    assert.equal(shot.aim, 0)
    assert.ok(Number.isFinite(shot.spin) && shot.power > 0 && shot.power <= 1)
    assert.match(elements['#cue'].textContent, /% power/)
    ws.bufferedAmount = 1
    await click()
    assert.deepEqual(packets.at(-1), neutral)
    ws.bufferedAmount = 0
    assert.equal(listeners.deviceorientation, undefined)
    feed(...fore)
    elements['#right'].onclick()
    await click()
    feed(...fore)
    practice()
    assert.equal(shots().length, 1)
    feed(180, 8)
    assert.equal(shots()[1].stroke, 'forehand')
    assert.equal(shots()[1].hand, 'right')
    assert.equal(sockets.length, 1)
    elements['#leave'].onclick()
    assert.equal(elements['#state'].textContent, 'Disconnected')
    assert.equal(listeners.devicemotion, undefined)
    assert.equal(listeners.deviceorientation, undefined)
  })
}

test('queued coaching allows swings through 4096 bytes and drops congested shots without replay', async () => {
  const { click, pair, practice, feed, packets } = phone()
  await click()
  const ws = pair()
  practice()
  const coachBytes = JSON.stringify(packets.at(-1)).length
  for (const [bytes, expected] of [[coachBytes, 1], [4096, 2], [4097, 2], [0, 3]]) {
    ws.bufferedAmount = bytes
    feed(180, 8)
    feed(270, 0, 800)
    assert.equal(packets.filter(packet => packet.type === 'swing').length, expected)
  }
})

test('either permission denial blocks joining, expiry and pagehide stop setup', async () => {
  const { sockets, packets, elements, click, context } = phone('denied')
  await click()
  assert.equal(elements['#state'].textContent, 'Motion blocked')
  context.DeviceMotionEvent.requestPermission = async () => 'granted'
  context.DeviceOrientationEvent.requestPermission = async () => 'denied'
  await click()
  assert.equal(sockets.length, 0)
  delete context.DeviceOrientationEvent.requestPermission
  await click()
  sockets[0].onopen()
  sockets[0].onclose()
  assert.equal(packets.length, 1)
  assert.equal(elements['#state'].textContent, 'Pairing ended')
  const pending = phone()
  const permission = pending.click()
  pending.listeners.pagehide()
  await permission
  assert.equal(pending.sockets.length, 0)
})

for (const reason of ['orientation', 'sensor']) {
  test(reason + ' loss closes shot gate and requires retraining on the same socket', async () => {
    const { sockets, packets, elements, click, practice, pair, feed, context } = phone()
    await click()
    pair()
    context.screen.orientation.angle = 90
    feed(0)
    assert.equal(elements['#state'].textContent, 'Hold upright')
    context.screen.orientation.angle = 0
    practice()
    assert.equal(packets.at(-1).stage, 'ready')
    feed(reason === 'orientation' ? null : 0, 0, 3400, reason === 'sensor')
    assert.deepEqual(packets.at(-1), { type: 'coach', stage: 'neutral', hand: 'right', reason })
    assert.equal(elements['#motion'].textContent, 'Retry motion')
    await click()
    feed(180, 8)
    practice()
    assert.ok(!packets.some(packet => packet.type === 'swing'))
    feed(180, 8)
    assert.equal(packets.filter(packet => packet.type === 'swing').length, 1)
    assert.equal(sockets.length, 1)
  })
}

test('Lab before grip shares all orientations, skips backlog and resumes from fresh data', async () => {
  const { pair, click, context, elements, packets, feed, listeners } = phone()
  await click()
  const ws = pair()
  assert.equal(elements['#labOffer'].hidden, false)
  elements['#lab'].onclick()
  assert.deepEqual(packets.at(-1), { type: 'lab', active: true })
  const start = packets.length
  context.screen.orientation.angle = 90
  for (const [beta, gamma] of [[90, 0], [0, 0], [45, 20], [180, 0], [0, 89]]) {
    const before = packets.length
    feed(40, 8, 200, false, beta, gamma)
    assert.ok(packets.length > before)
    assert.ok(Math.abs(Math.hypot(...packets.at(-1).q) - 1) < 1e-6)
  }
  const poses = packets.slice(start)
  assert.ok(poses.length <= 24)
  for (const [i, pose] of poses.entries()) {
    assert.equal(pose.type, 'pose')
    assert.deepEqual(Object.keys(pose).sort(), ['a', 'g', 'hz', 'ms', 'phase', 'q', 'type'])
    if (i) assert.ok(pose.ms - poses[i - 1].ms >= 1000 / 24)
  }
  ws.bufferedAmount = 1
  const sent = packets.length
  feed(200, 8, 500)
  assert.equal(packets.length, sent)
  ws.bufferedAmount = 0
  elements['#resetHeading'].onclick()
  feed(null)
  assert.equal(packets.length, sent)
  feed(120, 0, 20)
  assert.equal(packets.length, sent + 1)
  assert.ok(Math.abs(packets.at(-1).q[3]) > .999)
  feed(null, 0, 2000)
  assert.equal(elements['#phase'].textContent, 'Paused')
  const stale = packets.length
  feed(null)
  assert.equal(packets.length, stale)
  feed(120)
  assert.ok(packets.length > stale)
  listeners.pagehide()
  assert.deepEqual(packets.at(-1), { type: 'lab', active: false })
  assert.equal(listeners.devicemotion, undefined)
  assert.equal(listeners.deviceorientation, undefined)
})

test('Lab interrupts play, suppresses shots and requires both strokes on exit', async () => {
  const { click, pair, practice, packets, elements, feed } = phone()
  await click()
  pair()
  practice()
  assert.equal(packets.at(-1).stage, 'ready')
  assert.ok(packets.every(packet => !['lab', 'pose'].includes(packet.type)))
  elements['#lab'].onclick()
  const start = packets.length
  practice()
  feed(180, 8)
  assert.ok(packets.slice(start).every(packet => packet.type === 'pose'))
  elements['#exitLab'].onclick()
  assert.deepEqual(packets.slice(-2), [
    { type: 'lab', active: false },
    { type: 'coach', stage: 'neutral', hand: 'right' },
  ])
  const end = packets.length
  feed(180, 8)
  practice()
  assert.equal(packets.at(-1).stage, 'ready')
  assert.ok(packets.slice(end).every(packet => packet.type === 'coach'))
  feed(180, 8)
  assert.equal(packets.filter(packet => packet.type === 'swing').length, 1)
})

test('screen lock follows visibility and is released even if granted after disconnect', async () => {
  const { click, pair, listeners, elements, context } = phone()
  let releases = 0, grant, released
  const lock = {
    addEventListener(name, fn) { assert.equal(name, 'release'); released = fn },
    async release() { releases++; released?.() },
  }
  context.navigator.wakeLock = { request: async type => {
    assert.equal(type, 'screen')
    return lock
  } }
  await click()
  pair()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(typeof released, 'function')
  await lock.release()
  context.navigator.wakeLock.request = () => new Promise(resolve => { grant = resolve })
  const pending = listeners.visibilitychange()
  elements['#leave'].onclick()
  grant(lock)
  await pending
  assert.equal(releases, 2)
  assert.equal(listeners.visibilitychange, undefined)
})

test('an edge-on sweep gives a readable correction then clears without sending a shot', async () => {
  const { click, pair, practice, elements, feed, packets } = phone()
  await click()
  pair()
  practice()
  feed(270, 8)
  feed(270, 0, 400)
  assert.match(elements['#hint'].textContent, /during the sweep|through contact/)
  assert.ok(!packets.some(packet => packet.type === 'swing'))
  feed(270, 0, 1400)
  assert.equal(elements['#state'].textContent, 'Ready to play')
})

test('Cloudflare routes by room, sends the full token only in join and disables diagnostics', async () => {
  const room = '0123456789abcdef'.repeat(2)
  const token = room + 'b'.repeat(48)
  const { context, sockets, packets, click, feed } = phone('granted', token, '?debug=1&trace=1')
  assert.equal(context.history.url, '/controller.html')
  await click()
  const [ws] = sockets
  assert.equal(ws.url, 'wss://court.test/racket?room=' + room)
  ws.onopen()
  assert.deepEqual(packets, [{ type: 'join', token }])
  ws.onmessage({ data: '{"paired":true,"debug":true,"trace":true}' })
  feed(0, 0, 1100)
  assert.ok(packets.slice(1).every(packet => packet.type === 'coach'))
})

test('malformed fragments never enable pairing', () => {
  for (const token of ['', 'a'.repeat(32), 'a'.repeat(79), 'A'.repeat(80), 'a'.repeat(80) + '&']) {
    const { elements, sockets } = phone('granted', token)
    assert.equal(elements['#state'].textContent, 'Scan to play')
    assert.equal(elements['#motion'].onclick, undefined)
    assert.equal(sockets.length, 0)
  }
})

test('retry needs a fresh dip and steady raise after loss, independent of swing qualification', async () => {
  const { click, pair, feed, practice, elements, packets } = phone()
  await click()
  const ws = pair()
  practice()
  const prompt = id => ws.onmessage({ data: JSON.stringify({ type: 'retryPrompt', id }) })
  const retries = () => packets.filter(p => p.type === 'retry')
  const dip = () => feed(0, 0, 100, false, 10)
  prompt(7)
  assert.match(elements['#hint'].textContent, /any angle/)
  dip()
  feed(0, 0, 900)
  feed(0, 9, 300, false, 10)
  feed(0, 0, 600)
  dip()
  feed(0, 0, 200)
  feed(null, 0, 600)
  feed(0, 0, 600)
  assert.deepEqual(retries(), [])
  dip()
  feed(0, 0, 1000)
  assert.deepEqual(retries(), [{ type: 'retry', id: 7 }])
  prompt(0)
  dip()
  feed(0, 0, 600)
  assert.equal(retries().length, 1)
  assert.equal(elements['#state'].textContent, 'Ready to play')
})

test('a short swing at either angle can start play without a trained stroke or rearm', async () => {
  for (const [tilt, spin] of [[90, 180], [-25, -180]]) {
    const { click, pair, feed, practice, elements, packets } = phone()
    await click()
    const ws = pair()
    practice()
    const prompt = id => ws.onmessage({ data: JSON.stringify({ type: 'retryPrompt', id }) })
    const move = (z, ms, rate) => feed(0, z, ms, false, tilt, 0, rate)
    prompt(6)
    assert.equal(elements['#state'].textContent, 'Swing to play')
    move(6, 500, spin) // practice follow-through spanning the initial delay
    move(0, 600, 0)
    move(6, 20, spin) // bump
    move(0, 200, spin) // rotation alone
    move(6, 200, 0) // translation alone
    const retries = () => packets.filter(p => p.type === 'retry')
    assert.deepEqual(retries(), [])
    move(6, 100, spin)
    prompt(0)
    move(6, 600, spin)
    assert.deepEqual(retries(), [{ type: 'retry', id: 6 }])
  }
})

test('a reversal between fast swings can start play while the phone is still accelerating', async () => {
  const { click, pair, feed, practice, packets } = phone()
  await click()
  const ws = pair()
  practice()
  ws.onmessage({ data: JSON.stringify({ type: 'retryPrompt', id: 8 }) })
  const move = (rate, ms) => feed(20, 11, ms, false, -30, 0, rate)
  move(320, 520)
  move(78, 60)
  assert.ok(!packets.some(p => p.type === 'retry'))
  move(-190, 80)
  assert.deepEqual(packets.filter(p => p.type === 'retry'), [{ type: 'retry', id: 8 }])
})
