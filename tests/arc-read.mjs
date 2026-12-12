import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

test('private D1 list and replay export with synthetic Wrangler and SQLite', () => {
  const root = '.test-output'
  mkdirSync(root, { recursive: true })
  const dir = mkdtempSync(join(root, 'arc-read-'))
  const wrangler = join(dir, 'mock wrangler.mjs')
  const file = join(dir, 'motion.jsonl')
  const id = '12345678-1234-4567-89ab-123456789abc'
  const older = 'aaaaaaaa-1234-4567-89ab-123456789abc'
  writeFileSync(wrangler, `#!/usr/bin/env node
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { gzipSync } from 'node:zlib'
const args = process.argv.slice(2)
const sql = args.pop()
assert.deepEqual(args, ['d1', 'execute', 'jink-court-replays',
  ...(process.env.TEST_LOCAL ? ['--local', '--persist-to', 'test db'] : ['--remote']), '--json', '--command'])
assert.doesNotMatch(sql, /token|select\\s+\\*/i)
assert.equal(process.env.WRANGLER_WRITE_LOGS, 'false')
const db = new DatabaseSync(':memory:')
db.exec("CREATE TABLE sessions(id TEXT PRIMARY KEY, started INTEGER, token TEXT);" +
  "CREATE TABLE parts(session TEXT, part INTEGER, data BLOB, samples INTEGER, swings INTEGER, hits INTEGER, misses INTEGER)")
for (const [session, started] of [['${older}', 0], ['${id}', 1000]]) {
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(session, started, 'secret')
  for (let part = started ? 9 : 0; part >= 0; part--) {
    if (part === 3) continue
    const row = { session, event:'result', outcome:'hit', hostMs:part }
    if (part === 9 && process.env.BAD_ROW) row.token = 'secret'
    db.prepare('INSERT INTO parts VALUES(?,?,?,2,1,1,0)').run(session, part, gzipSync(JSON.stringify(row)))
  }
}
console.log(JSON.stringify([{success:true, results:db.prepare(sql).all()}]))
`, { mode: 0o700 })
  function run(args, env = {}, status = 0) {
    const result = spawnSync(process.execPath, ['tools/cloud-replay.mjs', ...args], {
      encoding: 'utf8', env: { ...process.env, WRANGLER: wrangler, ...env },
    })
    assert.doesNotMatch(result.stdout + result.stderr, /secret|hostMs|token/)
    assert.equal(result.status, status, result.stderr)
    return result
  }
  const list = run(['list']).stdout.split('\n')
  assert.equal(list[1], [id, '1970-01-01T00:00:01.000Z', 9, 18, 9, 9, 0].join('\t'))
  assert.ok(list[2].startsWith(older))
  assert.match(run(['latest', file, '--local', '--persist-to', 'test db'], { TEST_LOCAL: '1' }).stderr, /missing/)
  assert.equal(statSync(file).mode & 0o777, 0o600)
  const rows = readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  assert.deepEqual(rows.map(r => r.hostMs), [0, 1, 2, 4, 5, 6, 7, 8, 9])
  assert.equal(JSON.parse(execFileSync(process.execPath, ['tools/replay.mjs', file])).sessions[0].delivery.hit, 9)
  run([older, file], {}, 1)
  assert.equal(readFileSync(file, 'utf8').trim().split('\n').length, 9)
  run([older, file + '.older'])
  assert.equal(JSON.parse(readFileSync(file + '.older', 'utf8')).session, older)
  run(['latest', file + '.bad'], { BAD_ROW: '1' }, 1)
  assert.ok(!existsSync(file + '.bad'))
  run(["' OR 1=1 --", file + '.invalid'], {}, 1)
  run(['list', '--persist-to', 'test db'], {}, 1)
})
