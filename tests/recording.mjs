import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const script = stripTypeScriptTypes(['archive', 'recording', 'remote'].map(name =>
  readFileSync(new URL('../src/' + name + '.ts', import.meta.url), 'utf8')
).join('\n').replace(/^import .*$/gm, '').replace(/^export /gm, ''))

const token = 'a'.repeat(80)
async function pair(search, ack, invite = token, { optIn = false, failure = false } = {}) {
  let flush, socket, log, setup, timeline, qr, download, direct, now = 100
  const sent = [], uploads = [], contacts = [], sequences = []
  class WebSocket {
    static OPEN = 1
    readyState = 1
    bufferedAmount = 0
    constructor() { socket = this }
    send(data) { sent.push(JSON.parse(data)) }
    close() { this.readyState = 3 }
  }
  const nodes = {}
  function element(tag) {
    return nodes[tag] ??= {
      setAttribute(key, value) { this[key] = value }, close() {}, remove() {}, showModal() {}, replaceChildren() {},
      append() {}, querySelector: element, click() {},
    }
  }
  class DownloadURL extends URL {
    static createObjectURL(blob) { download = blob; return 'blob:test' }
    static revokeObjectURL() {}
  }
  const context = {
    WebSocket, URL: DownloadURL, URLSearchParams, Blob, crypto, TextEncoder, AbortController,
    setTimeout: (fn, ms) => { if (ms === 1000) fn() }, clearTimeout() {},
    setInterval(fn) { flush = fn }, clearInterval() {},
    async fetch(url, options) { uploads.push({ url, ...options }); return failure ? { ok: false, status: 403 } : { ok: true } },
    location: new URL('https://example.org/?' + search),
    QRCode: { toCanvas(_, href) { qr = href } },
    performance: { now: () => now },
    window: new EventTarget(),
    document: Object.assign(new EventTarget(), {
      body: element('body'), createElement: element, getElementById: element,
    }),
    courtDirect(_, ws, packet, route) { direct = packet; route(true); return { close() {}, signal() {} } },
  }
  runInNewContext(script, context)
  const stop = context.openRemote((...args) => {
    sequences.push(args[5])
    log?.({ event: 'receive', outcome: 'serve' })
  },
    (_, l, s, t) => { log = l; setup = s; timeline = t }, () => {}, undefined, undefined, false,
    (aim, seq) => contacts.push([aim, seq]))
  socket.onopen()
  const send = msg => socket.onmessage({ data: JSON.stringify(msg) })
  await send({ token: invite })
  if (optIn) {
    assert.equal(nodes['.cloudInvite'].hidden, false)
    assert.equal(qr, 'https://example.org/controller.html#' + token)
    const first = socket
    nodes['.cloudInvite'].onclick()
    assert.equal(first.readyState, 3)
    assert.notEqual(first, socket)
    await first.onmessage({ data: JSON.stringify({ paired: true, ...ack }) })
    assert.equal(log, undefined)
    socket.onopen()
    await send({ token: 'c'.repeat(80) })
  }
  now = 140
  await send({ paired: true, ...ack })
  return { contacts, sequences, advance(ms) { now += ms }, stop, flush, nodes, sent, uploads, timeline, window: context.window, socket, qr, log, setup, send, direct, save() {
    nodes.button.onclick()
    return download.text()
  } }
}

test('recording requires a cloud invitation, host request and relay confirmation', async () => {
  for (const ui of [await pair('', { record: true }), await pair('record=1', {}),
    await pair('record=1', { record: true }, token.slice(0, 48))]) {
    assert.equal(ui.log, undefined)
    assert.equal(ui.nodes.div, undefined)
    assert.equal(ui.sent.length, 1)
  }
})

test('download survives disconnect and replays phone samples alongside host events', async () => {
  const ui = await pair('record=1&debug=1&trace=1', { record: true })
  assert.equal(ui.qr, 'https://example.org/controller.html?record=1#' + token)
  assert.match(ui.nodes.p.textContent, /recording/)
  const v = [0, 0, 0]
  const trace = { type: 'trace', seq: 1, ms: 23.4, age: null, o: v, a: v, b: v, g: v,
    hand: 'right', portrait: true, stage: 'neutral', gate: 'sensor', armed: false, progress: 0 }
  await ui.send({ type: 'diag', event: 'setup', outcome: 'start', ms: 12, url: 'secret' })
  await ui.send({ type: 'diag', event: 'sample', outcome: 'secret' })
  await ui.send({ type: 'signal', data: 'secret' })
  await ui.send({ ...trace, sdp: 'secret' })
  await ui.send({ type: 'lab', active: true })
  await ui.send({ ...trace, seq: 2 })
  await ui.send({ type: 'lab', active: false })
  await ui.send({ type: 'coach', stage: 'ready', hand: 'right' })
  ui.log({ event: 'cue', outcome: 'ready' })
  ui.direct({ type: 'swing', seq: 8, hand: 'right', aim: 0, spin: 0, power: 1, stroke: 'forehand' })
  ui.log({ event: 'result', outcome: 'hit' })
  ui.socket.onclose({})
  assert.deepEqual(ui.sent, [{ type: 'host', record: true }])
  const file = await ui.save()
  assert.doesNotMatch(file, /secret|token|https|sdp|sample|a{80}/)
  const rows = file.trim().split('\n').map(JSON.parse)
  assert.equal(new Set(rows.map(r => r.session)).size, 1)
  assert.equal(rows.find(r => r.event === 'trace').hostMs, 40)
  assert.equal(rows.find(r => r.event === 'receive').route, 'direct')
  assert.ok(rows.every(row => !('aim' in row || 'spin' in row || 'power' in row)))
  assert.equal(rows.at(-1).outcome, 'disconnect')
  const report = JSON.parse(execFileSync(process.execPath, ['tools/replay.mjs', '-'], { input: file }))
  assert.equal(report.malformed, 0)
  assert.equal(report.sessions[0].samples, 1)
  assert.equal(report.sessions[0].delivery.hit, 1)
})

test('only authorized cloud pairing archives motion and gameplay, including pagehide', async () => {
  const archive = { id: crypto.randomUUID(), token: 'b'.repeat(64) }
  const declined = await pair('record=cloud', { archive })
  assert.equal(declined.log, undefined)
  assert.equal(declined.timeline, undefined)
  for (const ack of [{ record: true }, { record: true, archive: { ...archive, token: 'bad' } }]) {
    const ui = await pair('record=cloud', ack)
    assert.equal(ui.log, undefined)
    assert.equal(ui.nodes.div, undefined)
    assert.equal(ui.timeline, undefined)
    assert.equal(ui.uploads.length, 0)
  }
  const local = await pair('record=1', { record: true, archive })
  local.socket.onclose({})
  assert.equal(local.timeline, undefined)
  assert.equal(local.uploads.length, 0)
  for (const pagehide of [true, false]) {
    const ui = await pair('record=cloud&debug=1', { record: true, archive })
    assert.deepEqual(ui.sent, [{ type: 'host', record: true, cloud: true }])
    assert.equal(ui.qr, 'https://example.org/controller.html?record=cloud#' + token)
    assert.match(ui.nodes.p.textContent, /7 days/)
    await ui.send({ type: 'coach', stage: 'ready', hand: 'right' })
    const swing = { aim: -0.75, spin: 0, power: 0.8, hand: 'right', stroke: 'forehand', seq: 3 }
    if (pagehide) ui.direct({ type: 'swing', ...swing })
    else await ui.send(swing)
    ui.timeline({ event: 'timeline', score: 1 })
    await ui.send({ type: 'lab', active: true })
    ui.timeline({ event: 'timeline', score: 2 })
    if (pagehide) ui.window.dispatchEvent(new Event('pagehide'))
    else ui.socket.onclose({})
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(ui.uploads.length, 1)
    const [request] = ui.uploads
    assert.equal(request.body, await ui.save())
    assert.ok(!request.body.includes(archive.token))
    const rows = request.body.trim().split('\n').map(JSON.parse)
    assert.ok(rows.every(row => row.session === archive.id))
    const received = rows.find(row => row.event === 'receive')
    assert.equal(received.route, pagehide ? 'direct' : 'relay')
    for (const field of ['aim', 'spin', 'power']) {
      assert.equal(received[field], swing[field])
      assert.ok(rows.every(row => row === received || !(field in row)))
    }
    assert.deepEqual(rows.filter(row => row.event === 'timeline').map(row => row.score), [1])
    assert.equal(rows.at(-1).outcome, 'disconnect')
    assert.match(ui.nodes.span.textContent, /Saved to cloud/)
  }
})

test('default cloud court stays off until a new QR and phone approval', async () => {
  const archive = { id: crypto.randomUUID(), token: 'b'.repeat(64) }
  const plain = await pair('', { record: true, archive })
  assert.deepEqual(plain.sent, [{ type: 'host' }])
  assert.match(plain.nodes.small.textContent, /Cloud recording off/)
  assert.equal(plain.log, undefined)
  plain.nodes['.cloudInvite'].onclick()
  assert.equal(plain.socket.readyState, 1)
  plain.stop()
  assert.equal(plain.uploads.length, 0)

  for (const ack of [{}, { record: true }, { record: true, archive }]) {
    const ui = await pair('', ack, token, { optIn: true })
    assert.deepEqual(ui.sent, [{ type: 'host' }, { type: 'host', record: true, cloud: true }])
    assert.equal(ui.qr, 'https://example.org/controller.html?record=cloud#' + 'c'.repeat(80))
    await ui.send({ type: 'coach', stage: 'ready', hand: 'right' })
    if (ack.archive) {
      assert.match(ui.nodes.span.textContent, /Saving to cloud/)
      assert.equal(ui.nodes.div['data-state'], 'active')
    } else {
      assert.match(ui.nodes.small.textContent, /Cloud recording off.*Disconnect.*pair again/)
      assert.equal(ui.timeline, undefined)
    }
    ui.stop()
    assert.equal(ui.socket.readyState, 3)
    assert.equal(ui.uploads.length, ack.archive ? 1 : 0)
  }
})

test('failed cloud upload highlights Save log and retains the local copy', async () => {
  const archive = { id: crypto.randomUUID(), token: 'd'.repeat(64) }
  const ui = await pair('record=cloud', { record: true, archive }, token, { failure: true })
  ui.flush()
  await new Promise(resolve => setImmediate(resolve))
  assert.match(ui.nodes.span.textContent, /incomplete.*Save log/)
  assert.equal(ui.nodes.div['data-state'], 'warning')
  ui.stop()
  await new Promise(resolve => setImmediate(resolve))
  assert.match(ui.nodes.span.textContent, /incomplete.*Save log/)
  assert.equal(await ui.save(), ui.uploads.map(part => part.body).join(''))
})

test('replacement QR keeps contact callback, ordering, deadline and reset gates across routes', async () => {
  const ui = await pair('', {}, token, { optIn: true })
  const ready = { type: 'coach', hand: 'left', stage: 'ready' }
  const swing = { hand: 'left', aim: 1, power: .7, spin: 0, stroke: 'backhand' }
  const contact = seq => ({ type: 'contact', hand: 'left', aim: 0, seq })
  await ui.send(ready)
  ui.direct(contact(1))
  await ui.send({ ...swing, seq: 1 })
  ui.advance(170)
  for (const bad of [{ hand: 'right' }, { seq: 2 }, { aim: NaN }, { aim: 2 }, { aim: '0' }])
    ui.direct({ ...contact(1), ...bad })
  assert.deepEqual(ui.contacts, [])
  ui.direct(contact(1))
  await ui.send({ ...contact(1), aim: 1 })
  for (let seq = 2; seq <= 6; seq++) {
    ui.advance(400)
    ui.direct({ ...swing, type: 'swing', seq })
    if (seq === 2) ui.advance(171)
    if (seq === 3) await ui.send({ ...ready, stage: 'neutral' })
    if (seq === 4) {
      await ui.send({ type: 'lab', active: true })
      await ui.send({ type: 'lab', active: false })
    }
    await ui.send(ready)
    if (seq === 6) ui.stop()
    await ui.send({ ...contact(seq), aim: -.5 })
    ui.direct(contact(seq))
  }
  assert.deepEqual(ui.sequences, [1, 2, 3, 4, 5, 6])
  assert.deepEqual(ui.contacts, [[0, 1], [-.5, 5]])
})
