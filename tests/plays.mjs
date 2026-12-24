import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import assert from 'node:assert/strict'
import { workerSource } from './fixtures/worker.mjs'
import { savePlay } from '../src/hub/stats.ts'

const source = workerSource()
  .replace("import { DurableObject } from 'cloudflare:workers'", 'class DurableObject {}')
  .replace('const playGames', 'export const playGames')
const { default: worker, playGames } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
const sql = name => readFileSync(new URL('../cloudflare/' + name, import.meta.url), 'utf8')
const origin = 'https://arcade.example'
const line = { game: 'southpaw', mode: 'arcade', players: 2, input: 'phone', seconds: 48, finished: true, score: 120 }
const left = { ...line, finished: false, score: null }

function fixture(t, files = ['replays.sql', 'plays.sql']) {
  const db = new DatabaseSync(':memory:')
  for (const f of files) db.exec(sql(f))
  t.after(() => db.close())
  const keys = []
  const env = {
    PLAYS: { limit: async ({ key }) => ({ success: keys.push(key) <= 30 }) },
    REPLAYS: { prepare: q => ({ bind: (...args) => ({ run: async () => ({ meta: db.prepare(q).run(...args) }) }) }) },
  }
  const post = async (body, headers = {}, init = {}) => (await worker.fetch(new Request(origin + '/play', { method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body), ...init,
    headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.7', 'User-Agent': 'secret-agent', ...headers } }), env)).status
  return { db, env, keys, post, rows: () => db.prepare('SELECT * FROM plays').all() }
}

test('the Worker knows every arcade game and its player limit', async () => {
  const expected = {}
  for (const slug of readdirSync(new URL('../src/games', import.meta.url))) {
    if (slug === 'court') continue
    const { default: meta } = await import('../src/games/' + slug + '/meta.ts')
    expected[slug] = meta.players[1]
  }
  assert.deepEqual(playGames, expected)
})

test('a play stores exactly the validated fields and a day', async t => {
  const { post, rows } = fixture(t)
  assert.equal(await post(line), 204)
  assert.equal(await post(left), 204)
  const day = new Date().toISOString().slice(0, 10)
  const stored = rows().map(({ id, ...row }) => row).sort((a, b) => b.finished - a.finished)
  assert.deepEqual(stored, [{ day, ...line, finished: 1 }, { day, ...left, finished: 0 }])
})

test('foreign, malformed, oversized and frequent posts store nothing', async t => {
  const { post, rows, keys, env } = fixture(t)
  assert.equal((await worker.fetch(new Request(origin + '/play'), env)).status, 405)
  assert.equal(await post(line, { Origin: 'https://other.example' }), 403)
  assert.equal(await post(line, { 'Content-Type': 'text/plain' }), 415)
  assert.equal(await post({ ...line, name: 'x'.repeat(600) }), 413)
  const stream = new Blob([JSON.stringify(line) + ' '.repeat(600)]).stream()
  assert.equal(await post(null, {}, { body: stream, duplex: 'half' }), 413)
  assert.equal(await post(line, { DNT: '1' }), 204)
  assert.equal(await post(line, { 'Sec-GPC': '1' }), 204)
  const { score, ...short } = line
  for (const bad of ['', '{', 'null', '[]', short, { ...line, room: 'ABCD' }, { ...line, game: 'court' }, { ...line, game: 'toString' },
    { ...line, game: ['southpaw'] }, { ...line, mode: 'x' }, { ...line, players: 0 }, { ...line, players: 3 }, { ...line, players: '2' },
    { ...line, input: 'keyboard' }, { ...line, seconds: -1 }, { ...line, seconds: 1.5 }, { ...line, seconds: 86401 },
    { ...line, finished: 1 }, { ...line, score: null }, { ...line, score: 1e7 }, { ...left, score: 5 }])
    assert.equal(await post(bad), 400, JSON.stringify(bad))
  while (keys.length < 30) keys.push('')
  assert.equal(await post(line), 429)
  assert.deepEqual(rows(), [])
})

test('hourly cleanup drops lines older than 90 days and survives a missing table', async t => {
  const { env, db, rows } = fixture(t)
  const day = n => new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10)
  for (const n of [0, 90, 91, 400])
    db.prepare("INSERT INTO plays(day,game,mode,players,input,seconds,finished) VALUES (?,'updraft','arcade',1,'phone',1,0)").run(day(n))
  t.mock.method(console, 'log', () => {})
  const errors = t.mock.method(console, 'error', () => {})
  await worker.scheduled(null, env)
  assert.deepEqual(rows().map(r => r.day).sort(), [day(90), day(0)].sort())
  assert.equal(errors.mock.callCount(), 0)
  db.exec("DROP TABLE plays; INSERT INTO sessions VALUES ('old',0,'x')")
  await worker.scheduled(null, env)
  assert.equal(db.prepare('SELECT * FROM sessions').get(), undefined)
  assert.deepEqual(errors.mock.calls.map(c => c.arguments), [['play cleanup failed']])
})

test('a missing table or binding only fails the save and logs no detail', async t => {
  const errors = t.mock.method(console, 'error', () => {})
  const { env, post } = fixture(t, ['replays.sql'])
  assert.equal(await post(line), 503)
  delete env.PLAYS
  assert.equal(await post(line), 503)
  assert.deepEqual(errors.mock.calls.map(c => c.arguments), [['play save failed'], ['play save failed']])
})

test('the page sends only for a real visitor who has not opted out', t => {
  const keep = ['navigator', 'location', 'localStorage'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)])
  t.after(() => keep.forEach(([k, d]) => d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k]))
  function sent({ nav = {}, search = '', hostname = 'arcade.example', stored = null, storage }) {
    let count = 0
    const set = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true })
    set('navigator', { sendBeacon: () => ++count, ...nav })
    set('location', { search, hostname })
    set('localStorage', storage ?? { getItem: () => stored })
    savePlay(line)
    return count
  }
  assert.equal(sent({}), 1)
  for (const quiet of [{ stored: 'off' }, { nav: { doNotTrack: '1' } }, { nav: { globalPrivacyControl: true } },
    { nav: { webdriver: true } }, { search: '?harness' }, { search: '?capture&seconds=8' }, { search: '?harness&stats' },
    { storage: { getItem() { throw Error('blocked') } } }, { nav: { sendBeacon() { throw Error('blocked') } } }])
    assert.equal(sent(quiet), 0, JSON.stringify(quiet))
  const local = { hostname: '127.0.0.1', search: '?harness&stats', nav: { webdriver: true } }
  assert.equal(sent(local), 1)
  assert.equal(sent({ ...local, stored: 'off' }), 0)
  assert.equal(sent({ ...local, nav: { webdriver: true, doNotTrack: '1' } }), 0)
})
