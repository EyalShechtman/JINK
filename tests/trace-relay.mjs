import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, statSync, truncateSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import WebSocket from 'ws'
import { attachRelay, openCourtLog } from '../remote/relay.mjs'

const send = (socket, data) => socket.send(JSON.stringify(data))
const read = async socket => JSON.parse((await once(socket, 'message'))[0].toString())
async function flush(socket) {
  socket.ping()
  await once(socket, 'pong')
}

async function pair(t, { debug = true, hostTrace = true, phoneTrace = true, active = true } = {}) {
  const rows = []
  const server = createServer()
  attachRelay(server, { log: { active, write: row => rows.push(row), close() {} } })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const address = '127.0.0.1:' + server.address().port
  async function connect() {
    const socket = new WebSocket('ws://' + address + '/racket', { origin: 'http://' + address })
    t.after(() => socket.terminate())
    await once(socket, 'open')
    return socket
  }
  const host = await connect()
  send(host, { type: 'host', debug, trace: hostTrace })
  const { token } = await read(host)
  const phone = await connect()
  send(phone, { type: 'join', token, trace: phoneTrace })
  const expected = { paired: true }
  if (debug && active) {
    expected.debug = true
    if (hostTrace === true && phoneTrace === true) expected.trace = true
  }
  assert.deepEqual(await Promise.all([read(host), read(phone)]), [expected, expected])
  return { phone, host, rows }
}

const trace = { type: 'trace', seq: 1, ms: 43.1234, age: null, o: [null, null, null],
  a: [0, -1.2345, null], b: [0, 9.81, 0], g: [100, -10, 0], portrait: true,
  gate: 'holding', stage: 'neutral', armed: false, progress: 0.2, hand: 'right' }
const setup = { type: 'diag', event: 'setup', ms: 2, outcome: 'open' }
const coach = { type: 'coach', stage: 'neutral', hand: 'right' }

test('both trace requests, debug and active logging are required', async t => {
  for (const flags of [{ debug: false }, { active: false }, { hostTrace: false }, { phoneTrace: 'true' }]) {
    const { phone, host, rows } = await pair(t, flags)
    send(phone, trace)
    send(phone, setup)
    send(phone, coach)
    assert.deepEqual(await read(host), coach)
    assert.ok(rows.every(r => ['paired', 'coach'].includes(r.event)))
  }
})

test('trace and setup enforce exact fields and roles, preserve gaps and exclude Lab readings', async t => {
  const { phone, host, rows } = await pair(t)
  send(host, trace)
  send(host, { ...setup, outcome: 'qr' })
  await flush(host)
  for (const key of Object.keys(trace)) {
    if (key !== 'type') send(phone, { ...trace, [key]: undefined })
  }
  for (const extra of [{ token: 'secret' }, { seq: -1 }, { seq: 1.1 }, { ms: -1 }, { age: '0' },
    { o: [0, 1] }, { a: [0, 1, '2'] }, { b: [0, 0, 0, 0] }, { g: [0, 1, 0.00001] },
    { portrait: 1 }, { gate: 'unknown' }, { face: null }, { stage: 'lab' }, { armed: 0 },
    { progress: 2 }, { hand: 'other' }, { event: 'sample' }]) send(phone, { ...trace, ...extra })
  for (const extra of [{ outcome: undefined }, { outcome: 'secret' }, { hand: 1 }, { url: 'secret' }, { peak: 0 }])
    send(phone, { ...setup, ...extra })
  send(phone, { ...setup, hand: 'left' })
  phone.send(JSON.stringify(trace).padEnd(512))
  send(phone, trace)
  send(phone, trace)
  send(phone, { type: 'lab', active: true })
  assert.deepEqual(await read(host), { type: 'lab', active: true })
  send(host, { ...setup, outcome: 'labEnter' })
  send(host, { ...setup, outcome: 'start' })
  await flush(host)
  send(phone, { ...trace, seq: 2 })
  send(phone, { type: 'lab', active: false })
  assert.deepEqual(await read(host), { type: 'lab', active: false })
  send(phone, { ...trace, seq: 4, age: 1, face: 'edge' })
  send(phone, { ...trace, seq: 3 })
  send(phone, coach)
  assert.deepEqual(await read(host), coach)
  assert.deepEqual(rows.filter(r => r.event === 'setup').map(r => [r.role, r.outcome]),
    [['host', 'qr'], ['phone', 'open'], ['host', 'labEnter']])
  const samples = rows.filter(r => r.event === 'trace')
  assert.deepEqual(samples.map(r => r.seq), [1, 4])
  const { type, ...fields } = trace
  assert.deepEqual(samples[0], { ...fields, event: 'trace', role: 'phone', session: rows[0].session,
    serverMs: samples[0].serverMs })
  assert.equal(samples[1].face, 'edge')
  assert.doesNotMatch(JSON.stringify(rows), /secret/)
})

test('independent rolling budgets leave summaries and coaching available', async t => {
  const { phone, host, rows } = await pair(t)
  for (let seq = 0; seq < 165; seq++) send(phone, { ...trace, seq })
  for (let i = 0; i < 35; i++) send(phone, setup)
  send(phone, { type: 'diag', event: 'sample', ms: 5 })
  send(phone, coach)
  assert.deepEqual(await read(host), coach)
  const count = event => rows.filter(r => r.event === event).length
  assert.deepEqual(['trace', 'setup', 'sample'].map(count), [150, 30, 1])
})

test('64 MiB includes existing bytes and never writes a partial row', async () => {
  const scratch = resolve('.test-output')
  mkdirSync(scratch, { recursive: true })
  const dir = mkdtempSync(scratch + '/trace-')
  mkdirSync(dir + '/dist')
  const file = dir + '/private.jsonl'
  const cap = 64 * 1024 * 1024
  writeFileSync(file, '', { mode: 0o600 })
  truncateSync(file, cap - 4)
  const log = openCourtLog(file, dir + '/dist')
  log.write({})
  log.write({})
  assert.equal(log.active, false)
  await log.close()
  assert.equal(statSync(file).size, cap - 1)
})
