import assert from 'node:assert/strict'
import test from 'node:test'
import { uploadRecording } from '../src/archive.ts'

const archive = { id: crypto.randomUUID(), token: 'c'.repeat(64) }
const settle = () => new Promise(resolve => setImmediate(resolve))

test('upload splits on UTF-8 line boundaries and flushes after two seconds', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, ...options })
    return { ok: true }
  })
  const upload = uploadRecording(archive, () => {})
  const line = JSON.stringify({ value: 'é'.repeat(16000) }) + '\n'
  upload.append(line)
  upload.append(line)
  assert.equal(requests.length, 1)
  t.mock.timers.tick(2000)
  assert.equal(requests.length, 2)
  upload.stop()
  await settle()
  for (const [part, request] of requests.entries()) {
    assert.equal(request.url, '/replay')
    assert.equal(request.method, 'POST')
    assert.equal(request.keepalive, true)
    assert.equal(request.body, line)
    assert.deepEqual(request.headers, {
      Authorization: 'Bearer ' + archive.token, 'X-Session': archive.id,
      'X-Part': String(part), 'Content-Type': 'application/x-ndjson',
    })
  }
})

test('retry preserves part and payload, then reports permanent failure', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const requests = []
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    requests.push([options.headers['X-Part'], options.body])
    if (requests.length === 1) throw Error()
    return { ok: false, status: requests.length === 2 ? 503 : 403 }
  })
  let status
  const upload = uploadRecording(archive, text => { status = text })
  upload.append('{}\n')
  upload.stop()
  await settle()
  assert.match(status, /retrying/)
  t.mock.timers.tick(1000)
  await settle()
  t.mock.timers.tick(2000)
  await settle()
  assert.deepEqual(requests, Array(3).fill(['0', '{}\n']))
  assert.match(status, /incomplete.*Save log/)
})
