import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import WebSocket from 'ws'
import { attachRelay, openCourtLog } from '../remote/relay.mjs'

test('private append-only JSONL outside served directory', async () => {
  const scratch = resolve('.test-output')
  mkdirSync(scratch, { recursive: true })
  const dir = mkdtempSync(scratch + '/diag-')
  const root = dir + '/dist'
  mkdirSync(root)
  symlinkSync(root, dir + '/alias')
  assert.throws(() => openCourtLog('relative', root))
  assert.throws(() => openCourtLog(dir + '/alias/test', root))
  const file = dir + '/court.jsonl'
  writeFileSync(file, '{}\n')
  const log = openCourtLog(file, root)
  log.write({ event: 'paired' })
  await log.close()
  assert.equal(statSync(file).mode & 0o777, 0o600)
  assert.equal(readFileSync(file, 'utf8'), '{}\n{"event":"paired"}\n')
})

const send = (socket, message) => socket.send(JSON.stringify(message))
const read = async socket => JSON.parse((await once(socket, 'message'))[0].toString())

async function pair(t, debug, enabled) {
  const rows = []
  const server = createServer()
  const { promise: disconnected, resolve: finish } = Promise.withResolvers()
  const log = {
    active: true,
    write(row) {
      rows.push(row)
      if (rows.filter(r => r.event === 'disconnect').length === 2) finish()
    },
    close() {},
  }
  attachRelay(server, { log: enabled ? log : undefined })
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
  send(host, { type: 'host', debug })
  const { token } = await read(host)
  const phone = await connect()
  send(phone, { type: 'join', token })
  const expected = enabled && debug ? { paired: true, debug: true } : { paired: true }
  assert.deepEqual(await Promise.all([read(host), read(phone)]), [expected, expected])
  return { host, phone, rows, token, disconnected }
}

const sample = { type: 'diag', event: 'sample', ms: 10, gate: 'holdFace', armed: false, peak: 2 }
const coach = { type: 'coach', hand: 'right', stage: 'ready' }

test('both opt-ins required', { timeout: 5000 }, async t => {
  for (const debug of [true, false]) {
    const { host, phone, rows } = await pair(t, debug, !debug)
    send(phone, sample)
    send(phone, coach)
    assert.deepEqual(await read(host), coach)
    assert.deepEqual(rows, [])
  }
})

test('diagnostics are filtered, rate limited, suppressed in Lab and never forwarded', { timeout: 5000 }, async t => {
  const { host, phone, rows, token, disconnected } = await pair(t, true, true)
  const result = { type: 'diag', event: 'result', ms: 24, outcome: 'hit', mode: 'live', msToContact: -7, aim: -.5 }
  send(host, sample)
  send(host, result)
  send(host, { ...result, aim: 2 })
  send(phone, result)
  for (const extra of [{ token }, { gate: 'unknown' }, { armed: 1 }, { ms: -1 }, { peak: [1] }]) {
    send(phone, { ...sample, ...extra })
  }
  send(phone, { type: 'lab', active: true })
  assert.equal((await read(host)).active, true)
  send(phone, { ...sample, peak: 99 })
  send(phone, { type: 'pose', q: [1,0,0,0], a: [1,2,3], g: [4,5,6], phase: 'still', ms: 1, hz: 30 })
  assert.equal((await read(host)).type, 'pose')
  send(phone, { type: 'lab', active: false })
  assert.equal((await read(host)).active, false)
  for (let i = 0; i < 10; i++) send(phone, sample)
  const shot = { type: 'swing', aim: 0, spin: 0, token }
  send(phone, shot)
  send(phone, { ...coach, stage: 'neutral' })
  assert.equal((await read(host)).stage, 'neutral')
  send(phone, coach)
  assert.deepEqual(await read(host), coach)
  send(phone, shot)
  send(phone, shot)
  assert.equal((await read(host)).stroke, 'forehand')
  const closed = Promise.all([once(host, 'close'), once(phone, 'close')])
  phone.close()
  await Promise.all([closed, disconnected])
  assert.ok(!JSON.stringify(rows).includes(token))
  assert.equal(new Set(rows.map(r => r.session)).size, 1)
  assert.ok(rows.every(r => r.serverMs >= 0))
  const events = name => rows.filter(r => r.event === name)
  assert.equal(events('paired').length, 2)
  assert.equal(events('disconnect').length, 2)
  assert.equal(events('sample').length, 5)
  assert.ok(events('sample').every(r => r.peak === 2))
  assert.equal(events('pose').length, 0)
  assert.deepEqual(events('result').map(row => row.aim), [-.5])
  assert.equal(events('coach').length, 2)
  assert.deepEqual(events('swing').map(r => r.reason ?? r.outcome), ['training', 'forwarded', 'cooldown'])
})
