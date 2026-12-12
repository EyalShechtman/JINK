import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { once } from 'node:events'
import { createServer } from 'node:http'
import WebSocket from 'ws'
import { createWrist } from '../public/wrist.js'
import { attachRelay } from '../remote/relay.mjs'

async function setup(t, pairingMs, externalOrigin) {
  const server = createServer()
  attachRelay(server, { pairingMs, host: '127.0.0.1', externalOrigin })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = '127.0.0.1:' + server.address().port
  t.after(() => server.close())
  const defaults = externalOrigin
    ? { origin: externalOrigin, headers: { Host: new URL(externalOrigin).host, 'X-Forwarded-Proto': 'https' } }
    : { origin: 'http://' + address }
  async function client(options = defaults) {
    const ws = new WebSocket('ws://' + address + '/racket', options)
    t.after(() => ws.terminate())
    await once(ws, 'open')
    return ws
  }
  const host = await client()
  host.send('{"type":"host"}')
  const { token } = await read(host)
  assert.match(token, /^[a-f0-9]{48}$/)
  return { host, token, client, address }
}
async function read(ws) {
  const [data] = await once(ws, 'message')
  return JSON.parse(data.toString())
}

test('single-use pairing, stroke delivery, validation and disconnect', { timeout: 5000 }, async t => {
  const { host, token, client } = await setup(t)
  const phone = await client()
  const join = JSON.stringify({ type: 'join', token })
  phone.send(join)
  assert.deepEqual(await Promise.all([read(host), read(phone)]), [{ paired: true }, { paired: true }])
  const duplicate = await client()
  duplicate.send(join)
  assert.equal((await once(duplicate, 'close'))[0], 1008)
  await coach(host, phone, 'ready', 'left')
  const shot = { aim: -1, spin: 1, power: 0, stroke: 'backhand', hand: 'left' }
  phone.send(JSON.stringify({ type: 'swing', ...shot, extra: 'discard' }))
  assert.deepEqual(await read(host), shot)
  const closed = Promise.all([once(phone, 'close'), once(host, 'close')])
  phone.send('{"type":"swing","aim":2,"spin":0}')
  const [a, b] = await closed
  assert.equal(a[0], 1008)
  assert.equal(b[0], 1000)
})

async function coach(host, phone, stage, hand, extra = {}) {
  const message = { type: 'coach', stage, hand, ...extra }
  phone.send(JSON.stringify({ ...message, alpha: 123, acceleration: [1, 2, 3] }))
  assert.deepEqual(await read(host), message)
}

test('practice and recenter gate swings until the matching hand is ready', { timeout: 5000 }, async t => {
  const { host, token, client } = await setup(t)
  const phone = await client()
  phone.send(JSON.stringify({ type: 'join', token }))
  await Promise.all([read(host), read(phone)])
  const shot = { aim: 0, spin: 0, power: 1, stroke: 'forehand', hand: 'left' }
  const swing = (hand = 'left') => phone.send(JSON.stringify({ type: 'swing', ...shot, hand }))
  swing()
  await coach(host, phone, 'neutral', 'left')
  await coach(host, phone, 'edge', 'left', { reason: 'face', face: 'screen' })
  swing()
  await coach(host, phone, 'ready', 'left')
  swing('right')
  await coach(host, phone, 'neutral', 'left')
  swing()
  await coach(host, phone, 'ready', 'left')
  swing()
  assert.deepEqual(await read(host), shot)
})

test('a small coach backlog allows swings through the 4 KiB limit', { timeout: 5000 }, async t => {
  let backlog = 0
  t.mock.getter(WebSocket.prototype, 'bufferedAmount', () => backlog)
  for (const bytes of [80, 4096, 4097]) {
    const { host, token, client } = await setup(t)
    const phone = await client()
    phone.send(JSON.stringify({ type: 'join', token }))
    await Promise.all([read(host), read(phone)])
    const ready = { type: 'coach', stage: 'ready', hand: 'right' }
    const shot = { aim: 0, spin: 0, power: 1, stroke: 'forehand', hand: 'right' }
    const reset = { ...ready, stage: 'neutral' }
    const received = []
    const done = new Promise(resolve => host.on('message', data => {
      const message = JSON.parse(data.toString())
      received.push(message)
      if (message.stage === 'neutral') resolve()
    }))
    backlog = bytes
    phone.send(JSON.stringify(ready))
    phone.send(JSON.stringify({ type: 'swing', ...shot }))
    // The ordered reset marks the end of the batch, even when the shot was dropped.
    phone.send(JSON.stringify(reset))
    await done
    assert.deepEqual(received, bytes <= 4096 ? [ready, shot, reset] : [ready, reset], bytes + ' bytes')
  }
})

test('reject malformed coaching', { timeout: 5000 }, async t => {
  for (const invalid of [{ hand: 'both' }, { stage: 'play' }, { reason: null }, { face: ['edge'] }]) {
    const { host, token, client } = await setup(t)
    const phone = await client()
    phone.send(JSON.stringify({ type: 'join', token }))
    await Promise.all([read(host), read(phone)])
    phone.send(JSON.stringify({ type: 'coach', stage: 'ready', hand: 'left', ...invalid }))
    assert.equal((await once(phone, 'close'))[0], 1008)
  }
})

test('practice stays local and a trained stroke reaches the court', { timeout: 5000 }, async t => {
  const { host, token, client } = await setup(t)
  const phone = await client()
  phone.send(JSON.stringify({ type: 'join', token }))
  await Promise.all([read(host), read(phone)])
  const sent = []
  const wrist = createWrist(msg => sent.push(msg), 'left')
  let now = 0
  function feed(ms, alpha, z = 0) {
    const sample = {
      acceleration: { x: 0, y: 0, z }, accelerationIncludingGravity: { x: 0, y: 9.81, z },
      rotationRate: { alpha: 0, beta: 0, gamma: 0 },
    }
    let status
    for (const end = now + ms; now < end; now += 20)
      status = wrist.sample(sample, now, true, { alpha, beta: 90, gamma: 0 })
    return status.stage
  }
  await coach(host, phone, 'neutral', 'left')
  for (const stage of [feed(1100, 0), feed(400, 270), feed(100, 0, -8)])
    await coach(host, phone, stage, 'left')
  feed(800, 270)
  assert.equal(feed(100, 180, 8), 'ready')
  await coach(host, phone, 'ready', 'left')
  feed(800, 270)
  assert.deepEqual(sent, [])
  feed(100, 0, -8)
  assert.equal(sent.length, 1)
  phone.send(JSON.stringify(sent[0]))
  const shot = await read(host)
  assert.deepEqual({ type: 'swing', ...shot }, sent[0])
  assert.equal(shot.stroke, 'forehand')
  assert.equal(shot.hand, 'left')
  assert.ok(shot.power > 0)
})

test('reject malformed strokes before forwarding', { timeout: 5000 }, async t => {
  const valid = { type: 'swing', aim: 0, spin: 0, power: 1, stroke: 'forehand', hand: 'right' }
  for (const invalid of [
    { power: -0.01 }, { power: 1.01 }, { power: '1' }, { power: null }, { power: undefined },
    { hand: 'both' }, { hand: null }, { hand: undefined }, { stroke: 'serve' },
    { stroke: ['forehand'] }, { stroke: undefined }, { spin: -1.01 }, { aim: '0' },
  ]) {
    const { host, token, client } = await setup(t)
    const phone = await client()
    phone.send(JSON.stringify({ type: 'join', token }))
    await Promise.all([read(host), read(phone)])
    host.on('message', () => assert.fail('Invalid stroke reached court'))
    phone.send(JSON.stringify({ ...valid, ...invalid }))
    assert.equal((await once(phone, 'close'))[0], 1008, JSON.stringify(invalid))
  }
})

test('unpaired invitations expire', { timeout: 5000 }, async t => {
  const { host, token, client } = await setup(t, 60)
  assert.equal((await once(host, 'close'))[0], 4001)
  const late = await client()
  late.send(JSON.stringify({ type: 'join', token }))
  assert.equal((await once(late, 'close'))[0], 1008)
})

const proxyHost = 'court.example'
const proxyOrigin = 'https://' + proxyHost
const headers = { Host: proxyHost, 'X-Forwarded-Proto': 'https' }

test('proxy configuration requires loopback and one canonical HTTPS origin', () => {
  for (const host of ['0.0.0.0', '::', '192.168.1.42', 'localhost']) {
    assert.throws(() => attachRelay(createServer(), { host, externalOrigin: proxyOrigin }), /HOST=/)
  }
  for (const externalOrigin of ['', '*', 'https://*.example', 'http://court.example',
    'https://user@court.example', proxyOrigin + '/', proxyOrigin + '?a', proxyOrigin + '#b']) {
    assert.throws(() => attachRelay(createServer(), { host: '127.0.0.1', externalOrigin }))
  }
})

test('forwarded HTTPS alone cannot enable proxy mode', { timeout: 5000 }, async t => {
  const { client } = await setup(t)
  await assert.rejects(client({ origin: proxyOrigin, headers }), /socket hang up|ECONNRESET/)
})

test('proxy accepts only the configured origin and Host and relays swings', { timeout: 5000 }, async t => {
  const { host, token, client, address } = await setup(t, undefined, proxyOrigin)
  for (const options of [
    { headers },
    { origin: 'http://' + proxyHost, headers },
    { origin: 'http://' + address },
    { origin: proxyOrigin + '.example', headers },
    { origin: proxyOrigin + ':444', headers },
    { origin: proxyOrigin, headers: { Host: address, 'X-Forwarded-Host': proxyHost } },
  ]) await assert.rejects(client(options), /socket hang up|ECONNRESET/)

  await pairAndSwing(host, await client(), token)
})

async function pairAndSwing(host, phone, token) {
  phone.send(JSON.stringify({ type: 'join', token }))
  assert.deepEqual(await Promise.all([read(host), read(phone)]), [{ paired: true }, { paired: true }])
  await coach(host, phone, 'ready', 'right')
  phone.send('{"type":"swing","aim":0.25,"spin":-1}')
  assert.deepEqual(await read(host), { aim: 0.25, spin: -1, power: 0.5, stroke: 'forehand', hand: 'right' })
}

if (process.env.MEASURE_RELAY === '1') {
  test('loopback swing delivery', { timeout: 65_000 }, async t => {
    const { host, token, client } = await setup(t, undefined, proxyOrigin)
    const phone = await client()
    await pairAndSwing(host, phone, token)
    const times = []
    for (let i = 0; i < 100; i++) {
      await delay(450)
      const received = read(host)
      const start = performance.now()
      phone.send('{"type":"swing","aim":0.25,"spin":-1}')
      const swing = await received
      times.push(performance.now() - start)
      assert.deepEqual(swing, { aim: 0.25, spin: -1, power: 0.5, stroke: 'forehand', hand: 'right' })
    }
    times.sort((a, b) => a - b)
    for (const p of [50, 95, 99, 100]) t.diagnostic(`p${p} = ${times[p - 1].toFixed(3)} ms`)
  })
}

const pose = {
  type: 'pose', q: [0, 0, 0, 1], a: [1, 2, 3], g: [4, 5, 6],
  phase: 'peak', ms: 100, hz: 60, reason: 'weak',
}

async function labPair(t) {
  const { host, token, client } = await setup(t)
  const phone = await client()
  const send = message => phone.send(JSON.stringify(message))
  send({ type: 'join', token })
  await Promise.all([read(host), read(phone)])
  return { host, phone, send }
}

test('Lab isolates poses from play and requires fresh calibration after exit', { timeout: 5000 }, async t => {
  const { host, phone, send } = await labPair(t)
  const shot = { aim: 1, spin: 0, stroke: 'forehand', power: 1, hand: 'right' }
  const swing = { type: 'swing', ...shot }
  const ready = { type: 'coach', stage: 'ready', hand: 'right' }
  const enter = { type: 'lab', active: true }
  const exit = { type: 'lab', active: false }
  send(pose)
  await coach(host, phone, 'ready', 'right')
  send({ ...enter, extra: 1 })
  assert.deepEqual(await read(host), enter)
  send(enter)
  send(ready)
  send(swing)
  send({ ...pose, q: [0, 0, 0, 0.99], a: [-900, 2, 3], g: [4, 5000, 6], hz: 900, extra: 1 })
  assert.deepEqual(await read(host), { ...pose, a: [-200, 2, 3], g: [4, 4000, 6], hz: 240 })
  send(exit)
  assert.deepEqual(await read(host), exit)
  send({ ...pose, ms: 200 })
  send(ready)
  send(swing)
  await coach(host, phone, 'neutral', 'right')
  send(swing)
  await coach(host, phone, 'ready', 'right')
  send(swing)
  assert.deepEqual(await read(host), shot)
})

test('Lab preserves a 24 Hz stream with alternating short and long arrival gaps', { timeout: 5000 }, async t => {
  const { host, phone, send } = await labPair(t)
  let now = 0
  t.mock.method(performance, 'now', () => now)
  send({ type: 'lab', active: true })
  await read(host)
  const received = []
  const finished = new Promise(resolve => host.on('message', data => {
    const message = JSON.parse(data)
    if (message.type === 'lab' && !message.active) resolve()
    else received.push(message)
  }))
  const expected = []
  for (let i = 0; i < 48; i++) {
    const ms = i * 1000 / 24
    now = ms + (i % 2 ? -12 : 0)
    expected.push({ ...pose, ms })
    send({ ...pose, ms })
    // Keep the simulated arrival time fixed until the relay consumes this frame.
    const pong = once(phone, 'pong')
    phone.ping()
    await pong
  }
  send({ type: 'lab', active: false })
  await finished
  assert.deepEqual(received, expected)
})

test('Lab drops excess bursts, stale samples and backlogged frames', { timeout: 5000 }, async t => {
  const { host, phone, send } = await labPair(t)
  let now = 0
  let backlog = 0
  t.mock.method(performance, 'now', () => now)
  t.mock.getter(WebSocket.prototype, 'bufferedAmount', () => backlog)
  send({ type: 'lab', active: true })
  await read(host)
  send(pose)
  assert.deepEqual(await read(host), pose)
  send({ ...pose, ms: 110 })
  assert.deepEqual(await read(host), { ...pose, ms: 110 })
  send({ ...pose, ms: 120 })
  // Let the relay consume the phone frame, then drain any forwarded data.
  const unexpected = data => assert.fail('Unexpected pose ' + data)
  host.on('message', unexpected)
  const flush = async () => {
    for (const socket of [phone, host]) {
      const pong = once(socket, 'pong')
      socket.ping()
      await pong
    }
  }
  await flush()
  now = 40
  send({ ...pose, ms: 140 })
  await flush()
  now = 50
  backlog = 4097
  send({ ...pose, ms: 150 })
  await flush()
  backlog = 0
  send(pose)
  await flush()
  host.off('message', unexpected)
  send({ ...pose, ms: 160 })
  assert.deepEqual(await read(host), { ...pose, ms: 160 })
})

test('reject invalid Lab state, vectors, phases and metadata', { timeout: 5000 }, async t => {
  for (const invalid of [
    { type: 'lab', active: 1 }, { q: [0, 0, 0, 0] }, { q: [1, 0, 0] },
    { a: [null, 1, 1] }, { g: [1, 2, 3, 4] }, { phase: 'jump' },
    { ms: -1 }, { hz: '60' }, { reason: '<b>' },
  ]) {
    const { host, phone, send } = await labPair(t)
    send({ type: 'lab', active: true })
    await read(host)
    send({ ...pose, ...invalid })
    assert.equal((await once(phone, 'close'))[0], 1008)
  }
})

test('Lab works before training and accepts full precision readings', { timeout: 5000 }, async t => {
  const { host, phone, send } = await labPair(t)
  const enter = { type: 'lab', active: true }
  const exit = { type: 'lab', active: false }
  await coach(host, phone, 'neutral', 'left')
  send(enter)
  assert.deepEqual(await read(host), enter)
  const sample = {
    type: 'pose', q: [1, 2, 3, 4].map(n => n / Math.sqrt(30)),
    a: [Math.PI, -Math.SQRT2, Math.E], g: [-Math.PI, Math.E, Math.SQRT2],
    phase: 'moving', ms: 12345.67891234567, hz: 59.99999999999999,
  }
  assert.ok(JSON.stringify(sample).length > 256)
  send(sample)
  const received = await read(host)
  assert.deepEqual({ ...received, q: sample.q }, sample)
  assert.ok(received.q.every((v, i) => Math.abs(v - sample.q[i]) < 1e-12))
  send(exit)
  assert.deepEqual(await read(host), exit)
  await coach(host, phone, 'neutral', 'left')
})
