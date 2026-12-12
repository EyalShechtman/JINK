import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { gunzipSync } from 'node:zlib'

const source = readFileSync(new URL('../cloudflare/worker.mjs', import.meta.url), 'utf8')
  .replace("import { DurableObject } from 'cloudflare:workers'", 'class DurableObject {}')
  .replace('function relay(', 'export function relay(')
const { Court, default: worker, relay } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))

test('cloud relay forwards only validated grip fields and strips legacy aim', () => {
  const state = { readyHand: 'right', windowStart: 0, count: 0 }
  const sent = []
  const host = { send: data => sent.push(JSON.parse(data)) }
  const grip = { type: 'grip', seq: 1, hand: 'right', side: 0, lift: .1, roll: 0 }
  assert.ok(relay(host, state, { ...grip, aim: 1, raw: [1] }, 0))
  assert.ok(relay(host, state, { ...grip, seq: 2 }, 50))
  assert.deepEqual(sent, [grip, { ...grip, seq: 2 }])
})

test('cloud relay validates contacts and gates them on the last forwarded swing', () => {
  const state = { readyHand: 'right', windowStart: 0, count: 0, lastSwing: -Infinity }
  const sent = []
  const host = { send: data => sent.push(JSON.parse(data)) }
  const contact = { type: 'contact', seq: 1, hand: 'right', aim: 0 }
  const swing = { type: 'swing', seq: 1, aim: .2, spin: 0 }
  for (const bad of [{ aim: null }, { aim: '0' }, { aim: -1.01 }, { seq: 0 }, { hand: 'other' }])
    assert.equal(relay(host, state, { ...contact, ...bad }, 0), false)
  const send = (msg, now) => assert.ok(relay(host, state, msg, now))
  send(contact, 0)
  send(swing, 0)
  send({ ...contact, hand: 'left' }, 60)
  send({ ...contact, seq: 2 }, 61)
  send({ ...contact, raw: [1] }, 70)
  send(contact, 71)
  send(swing, 400)
  send({ ...swing, seq: 2 }, 401)
  send({ ...contact, seq: 2 }, 572)
  send({ ...swing, seq: 3 }, 800)
  for (const stage of ['neutral', 'ready']) send({ type: 'coach', stage, hand: 'right' }, 801)
  send({ ...contact, seq: 3 }, 802)
  assert.deepEqual(sent.filter(m => m.type === 'contact'), [contact])
  assert.deepEqual(sent.filter(m => !m.type).map(m => m.seq), [1, 2, 3])
})

function fixture(t) {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../cloudflare/replays.sql', import.meta.url), 'utf8'))
  t.after(() => db.close())
  const limiter = { limit: () => ({ success: true }) }
  const env = { UPLOADS: limiter, ARCHIVES: limiter, REPLAYS: {
    prepare(sql) {
      const stmt = db.prepare(sql)
      return { bind: (...args) => ({
        run: () => ({ meta: stmt.run(...args) }),
        first: () => stmt.get(...args),
      }) }
    },
  } }
  return { db, env }
}

const local = { record: true }
const cloud = { record: true, cloud: true }
async function pair(env, a = cloud, b = cloud) {
  function socket(role) {
    let state = { role, room: 'a'.repeat(32), until: Date.now() + 5000 }
    return {
      readyState: WebSocket.OPEN,
      deserializeAttachment: () => structuredClone(state),
      serializeAttachment(value) { state = value },
      send(message) { this.last = JSON.parse(message) },
    }
  }
  const host = socket('host'), phone = socket('join')
  const court = Object.assign(new Court(), { env, ctx: {
    getWebSockets: () => [host, phone], storage: { setAlarm() {} },
  } })
  await court.webSocketMessage(host, JSON.stringify({ type: 'host', ...a }))
  await court.webSocketMessage(phone, JSON.stringify({ type: 'join', token: host.last.token, ...b }))
  return [host.last, phone.last]
}

test('recording requires matching consent and only a cloud host receives credentials', async t => {
  const { env, db } = fixture(t)
  const off = { paired: true }
  for (const [a,b] of [[{},{}], [cloud,{}], [cloud,local], [local,cloud], [{},cloud]])
    assert.deepEqual(await pair(env,a,b), [off, off])
  const on = { paired: true, record: true }
  assert.deepEqual(await pair(env, local, local), [on, on])
  assert.equal(db.prepare('SELECT * FROM sessions').get(), undefined)
  const [{ archive, ...host }, phone] = await pair(env)
  assert.deepEqual([host, phone], [on, on])
  assert.match(archive.token, /^[0-9a-f]{64}$/)
  const stored = db.prepare('SELECT token_hash FROM sessions WHERE id=?').get(archive.id)
  assert.equal(stored.token_hash, Buffer.from(await crypto.subtle.digest('SHA-256', Buffer.from(archive.token))).toString('hex'))
  env.ARCHIVES = { limit: () => ({ success: false }) }
  assert.deepEqual(await pair(env), [off, off])
})

test('private bounded writes, gzip, counts, expiry and cascading retention', async t => {
  const { env, db } = fixture(t)
  const [{ archive: { id, token } }] = await pair(env)
  const origin = 'https://court.example'
  const url = origin + '/replay'
  const post = async (body, extra = {}) => (await worker.fetch(new Request(url, {
    method: 'POST', body, headers: { Origin: origin, Authorization: 'Bearer ' + token,
      'X-Session': id, 'X-Part': '0', 'Content-Type': 'application/x-ndjson', ...extra },
  }), env)).status
  const base = { session: id, role: 'host', hostMs: 4, ms: 42 }
  const host = { ...base, mode: 'live', score: 1 }
  const v = [0, 0, 1]
  const rows = [
    { ...base, role: 'phone', event: 'trace', seq: 2, age: null, o: v, a: v, b: v, g: v,
      portrait: true, gate: 'swing', stage: 'ready', armed: false, progress: 1, hand: 'right' },
    { ...host, event: 'receive', outcome: 'queued', route: 'direct', seq: 1, buffer: 0 },
    { ...host, event: 'receive', outcome: 'serve', aim: -1, spin: 1, power: 0 },
    { ...host, event: 'receive', outcome: 'early', aim: 1, spin: -1, power: 1 },
    { ...host, event: 'timeline', simMs: 15, ball: v, player: v, racket: v, incoming: true, outcome: 'hit' },
    { ...host, event: 'result', outcome: 'perfect', aim: -.6 },
    { ...host, event: 'result', outcome: 'miss' },
    { ...host, event: 'state', outcome: 'enabled', build: 'ABcd_-12' },
  ]
  const body = rows.map(row => JSON.stringify(row)).join('\n') + '\n'
  assert.equal((await worker.fetch(new Request(url), env)).status, 405)
  assert.equal(await post(body, { Origin: 'https://other.example' }), 403)
  assert.equal(await post(body, { Authorization: 'Bearer ' + 'f'.repeat(64) }), 403)
  assert.equal(await post(body, { 'X-Part': '-1' }), 400)
  assert.equal(await post(body, { 'X-Part': '100' }), 429)
  assert.equal(await post('é'.repeat(30001)), 413)
  for (const bad of [{token}, { session: 'other' }, { event: 'signal' }, { ball: [1,'x',3] }])
    assert.equal(await post(body + JSON.stringify({ ...rows[4], ...bad })), 400)
  for (const bad of [{ aim: -1.01 }, { aim: 1.01 }, { spin: -1.01 }, { spin: 1.01 },
    { power: -0.01 }, { power: 1.01 }, { aim: '0' }, { spin: null }, { power: true }])
    assert.equal(await post(JSON.stringify({ ...rows[1], ...bad })), 400)
  for (const aim of [null, '0', -1.01, 1.01])
    assert.equal(await post(JSON.stringify({ ...rows[5], aim })), 400)
  assert.equal(await post(JSON.stringify({ ...rows[4], aim: 0 })), 400)
  for (const build of [null, 12345678, 'ABcd_#12', token])
    assert.equal(await post(JSON.stringify({ ...rows.at(-1), build })), 400)
  assert.equal(await post(body), 204)
  assert.equal(await post(body), 204)
  const [{ data, samples, swings, hits, misses }] = db.prepare('SELECT * FROM parts').all()
  assert.deepEqual([samples, swings, hits, misses], [1,3,1,1])
  assert.equal(gunzipSync(data).toString(), body)
  db.exec('UPDATE sessions SET started=0')
  assert.equal(await post(body), 403)
  await worker.scheduled(null, env)
  assert.equal(db.prepare('SELECT * FROM parts').get(), undefined)
})

test('storage failure pairs without recording and logs only a fixed failure message', async t => {
  const { env } = fixture(t)
  env.REPLAYS = { prepare() { throw new Error('private detail') } }
  const errors = t.mock.method(console, 'error', () => {})
  const off = { paired: true }
  assert.deepEqual(await pair(env), [off, off])
  assert.deepEqual(errors.mock.calls.map(call => call.arguments), [['replay creation failed']])
})

test('cloud retry requires practice and a positive integer prompt id', () => {
  const state = { windowStart: 0, count: 0 }
  const sent = []
  const host = { send: data => sent.push(JSON.parse(data)) }
  const retry = id => relay(host, state, { type: 'retry', id, extra: true }, 0)
  retry(2)
  state.readyHand = 'left'
  retry(0)
  retry(1.5)
  retry(3)
  assert.deepEqual(sent, [{ type: 'retry', id: 3 }])
})
