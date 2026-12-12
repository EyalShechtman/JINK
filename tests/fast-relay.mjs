import test from 'node:test'
import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { createServer } from 'node:http'
import WebSocket from 'ws'
import { attachRelay } from '../remote/relay.mjs'

async function pair(t) {
  const rows = []
  const server = createServer()
  attachRelay(server, { log: { active: true, write: row => rows.push(row), close() {} } })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const address = '127.0.0.1:' + server.address().port
  async function connect() {
    const ws = new WebSocket('ws://' + address + '/racket', { origin: 'http://' + address })
    t.after(() => ws.terminate())
    await once(ws, 'open')
    const frames = on(ws, 'message', { close: ['close'] })
    return {
      send: msg => ws.send(JSON.stringify(msg)),
      async read() {
        const frame = await frames.next()
        return frame.done ? undefined : JSON.parse(frame.value[0].toString())
      },
      closed: once(ws, 'close'),
    }
  }
  const host = await connect()
  host.send({ type: 'host', debug: true, trace: true })
  const { token } = await host.read()
  const phone = await connect()
  phone.send({ type: 'join', token, trace: true })
  for (const peer of [host, phone]) assert.equal((await peer.read()).paired, true)
  return { host, phone, rows }
}

const ready = { type: 'coach', hand: 'left', stage: 'ready' }
const grip = { type: 'grip', hand: 'left', seq: 1, side: -1, lift: 1, roll: 0.25 }
const shot = { aim: 0, spin: 1, power: 0.6, hand: 'left', stroke: 'backhand', seq: 99 }

test('each peer can signal 120 times without logging or blocking gameplay', { timeout: 5000 }, async t => {
  const { host, phone, rows } = await pair(t)
  const signal = { type: 'signal', data: 'x'.repeat(400) }
  for (const peer of [host, phone]) {
    for (let i = 0; i < 121; i++) peer.send({ ...signal, extra: true })
  }
  for (const peer of [host, phone]) {
    for (let i = 0; i < 120; i++) assert.deepEqual(await peer.read(), signal)
  }
  assert.deepEqual(rows.map(r => r.event), ['paired', 'paired'])
  phone.send(ready)
  phone.send({ type: 'swing', ...shot })
  assert.deepEqual(await host.read(), ready)
  assert.deepEqual(await host.read(), shot)
  host.send({ ...signal, data: 'x'.repeat(401) })
  assert.equal((await host.closed)[0], 1008)
  assert.equal((await phone.closed)[0], 1000)
  assert.equal(await phone.read(), undefined)
})

test('grip follows calibration, Lab and hand gates, limits bursts and leaves room for shots', { timeout: 5000 }, async t => {
  const { host, phone, rows } = await pair(t)
  let now = 0
  t.mock.method(performance, 'now', () => now)
  let backlog = 0
  t.mock.getter(WebSocket.prototype, 'bufferedAmount', () => backlog)
  const enter = { type: 'lab', active: true }
  const exit = { type: 'lab', active: false }
  const neutral = { ...ready, stage: 'neutral' }
  for (const msg of [grip, ready, enter, grip, exit, ready, grip, neutral, ready, { ...grip, hand: 'right' }])
    phone.send(msg)
  for (const msg of [ready, enter, exit, neutral, ready]) assert.deepEqual(await host.read(), msg)
  for (let seq = 1; seq <= 50; seq++) phone.send({ ...grip, seq, acceleration: [1, 2, 3] })
  phone.send({ type: 'signal', data: 'end' })
  assert.deepEqual(await host.read(), grip)
  assert.deepEqual(await host.read(), { ...grip, seq: 2 })
  assert.deepEqual(await host.read(), { type: 'signal', data: 'end' })
  now = 34
  phone.send({ ...grip, seq: 51, aim: -.7 })
  assert.deepEqual(await host.read(), { ...grip, seq: 51 })
  now = 100
  backlog = 1
  phone.send({ ...grip, seq: 52 })
  phone.send({ type: 'swing', ...shot })
  assert.deepEqual(await host.read(), shot)
  assert.deepEqual(rows.map(r => r.event), ['paired', 'paired', 'coach', 'coach', 'coach', 'swing'])
})

const contact = { type: 'contact', seq: shot.seq, hand: shot.hand, aim: -.8 }

test('relay forwards one matching contact within 170ms and forgets it on reset', { timeout: 5000 }, async t => {
  const { host, phone } = await pair(t)
  let now = 0
  t.mock.method(performance, 'now', () => now)
  phone.send(ready)
  phone.send(contact)
  phone.send({ type: 'swing', ...shot })
  assert.deepEqual(await host.read(), ready)
  assert.deepEqual(await host.read(), shot)
  now = 170
  phone.send({ ...contact, hand: 'right' })
  phone.send({ ...contact, seq: 100 })
  phone.send({ ...contact, raw: [1] })
  phone.send(contact)
  assert.deepEqual(await host.read(), contact)
  for (const seq of [100, 101]) {
    now += 400
    phone.send({ type: 'swing', ...shot, seq })
    assert.deepEqual(await host.read(), { ...shot, seq })
    if (seq === 100) now += 171
    else {
      phone.send({ ...ready, stage: 'neutral' })
      phone.send(ready)
      assert.equal((await host.read()).stage, 'neutral')
      assert.deepEqual(await host.read(), ready)
    }
    phone.send({ ...contact, seq })
    phone.send(grip)
    assert.deepEqual(await host.read(), grip)
  }
})

test('malformed signals, axes and sequences fail validation', { timeout: 5000 }, async t => {
  for (const msg of [{ type: 'signal', data: 1 }, { ...grip, side: 1.1 }, { ...grip, lift: null },
    { ...contact, aim: null }, { ...contact, aim: '0' }, { ...contact, aim: 1.01 },
    { ...grip, roll: '0' }, { ...grip, seq: 0 }, { ...grip, seq: 1.5 },
    { type: 'swing', ...shot, seq: Number.MAX_SAFE_INTEGER + 1 }]) {
    const { phone } = await pair(t)
    phone.send(ready)
    phone.send(msg)
    assert.equal((await phone.closed)[0], 1008)
  }
})

test('retry prompt and response pass only the id after practice', { timeout: 3000 }, async t => {
  const { host, phone } = await pair(t)
  const prompt = { type: 'retryPrompt', id: 4 }
  host.send({ ...prompt, extra: true })
  assert.deepEqual(await phone.read(), prompt)
  phone.send({ type: 'retry', id: 3 })
  phone.send(ready)
  assert.deepEqual(await host.read(), ready)
  phone.send({ type: 'retry', id: 0 })
  phone.send({ type: 'retry', id: 4, extra: true })
  assert.deepEqual(await host.read(), { type: 'retry', id: 4 })
})
