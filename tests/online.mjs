import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import WebSocket from 'ws'
import { Miniflare } from 'miniflare'
import { attachRelay } from '../remote/relay.mjs'
import { openMatch } from '../src/online.ts'

async function local(t, pairingMs) {
  const server = createServer()
  attachRelay(server, { pairingMs })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return new URL('http://127.0.0.1:' + server.address().port)
}

async function cloud(t) {
  const contents = readFileSync(new URL('../cloudflare/worker.mjs', import.meta.url), 'utf8')
  const mf = new Miniflare({ workers: [{ config: {
    name: 'match', compatibilityDate: '2026-04-01',
    manifest: { mainModule: 'worker.mjs', modules: { 'worker.mjs': { type: 'esm', contents } } },
    exports: { Court: { type: 'durable-object', storage: 'sqlite' } },
    env: { COURTS: { type: 'durable-object', worker: 'match', exportName: 'Court' } },
  } }] })
  t.after(() => mf.dispose())
  return mf.ready
}

function player(t, token) {
  const invite = Promise.withResolvers(), ready = Promise.withResolvers()
  const message = Promise.withResolvers(), closed = Promise.withResolvers()
  const player = openMatch(token, invite.resolve, ready.resolve, message.resolve, closed.resolve)
  t.after(player.close)
  return { ...player, invite: invite.promise, ready: ready.promise, message: message.promise, closed: closed.promise }
}

for (const server of [local, cloud]) {
  test(server.name + ' private match pairs once, exchanges JSON and disconnects', { timeout: 10000 }, async t => {
    const url = await server(t)
    globalThis.location = url
    globalThis.WebSocket = class extends WebSocket {
      constructor(address) {
        super(address, { origin: url.origin })
        assert.match(new URL(address).search, /^(?:\?room=[a-f0-9]{32})?$/)
      }
    }
    const host = player(t, null)
    const token = await host.invite
    assert.match(token, /^[a-f0-9]{80}$/)
    const invalid = player(t, token.slice(0, -1) + (token.endsWith('0') ? '1' : '0'))
    assert.match(await invalid.closed, /expired/)
    const guest = player(t, token)
    await Promise.all([host.ready, guest.ready])
    assert.match(await player(t, token).closed, /already used/)
    const snapshot = { type: 'trace', paired: true, state: 'x'.repeat(4950) }
    host.send({ tooLarge: '😃'.repeat(1500) })
    host.send(snapshot)
    guest.send({ ready: true })
    assert.deepEqual(await guest.message, snapshot)
    assert.deepEqual(await host.message, { ready: true })
    guest.close()
    assert.match(await host.closed, /disconnected/)
    const wrong = new WebSocket('ws://' + url.host + '/match', { origin: 'https://example.org' })
    await once(wrong, 'error')
  })
}

test('unclaimed match expires', { timeout: 3000 }, async t => {
  const url = await local(t, 50)
  const ws = new WebSocket('ws://' + url.host + '/match', { origin: url.origin })
  await once(ws, 'open')
  ws.send('{"type":"host"}')
  assert.equal((await once(ws, 'close'))[0], 4001)
})
