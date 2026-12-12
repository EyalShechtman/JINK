import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/fast.js', import.meta.url), 'utf8')
const tick = () => new Promise(resolve => setImmediate(resolve))
const sdp = 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n' +
  'a=candidate:1 1 UDP 1 local.test 1234 typ host\r\n'.repeat(20)
const grip = { type: 'grip', hand: 'left', seq: 1, side: -1, lift: 0, roll: 1 }
const swing = { type: 'swing', hand: 'right', seq: 2, aim: 1, spin: -.2, power: .8, stroke: 'forehand' }

function endpoint(role, { unsupported = false, description = sdp } = {}) {
  const signals = [], packets = [], status = [], sent = []
  let peer, expire
  const socket = Object.assign(new EventTarget(), {
    readyState: 1, send: data => signals.push(JSON.parse(data)),
  })
  const channel = {
    label: 'motion', ordered: false, maxRetransmits: 0, readyState: 'connecting',
    bufferedAmount: 0, send: data => sent.push(data), close() { this.readyState = 'closed' },
  }
  class Peer {
    constructor(options) { peer = this; this.options = options }
    createDataChannel(label, options) { this.created = { label, ...options }; return channel }
    createOffer() { return { type: 'offer', sdp: description } }
    createAnswer() { return { type: 'answer', sdp: description } }
    setLocalDescription(value) { this.localDescription = value }
    setRemoteDescription(value) { this.remoteDescription = value }
    gather() { this.iceGatheringState = 'complete'; this.onicegatheringstatechange() }
    close() { this.closed = true }
  }
  const context = { RTCPeerConnection: unsupported ? undefined : Peer, atob, btoa,
    setTimeout(fn) { expire = fn }, clearTimeout() { expire = undefined } }
  runInNewContext(source, context)
  const direct = context.courtDirect(role, socket,
    data => packets.push(structuredClone(data)), value => status.push(value))
  return { direct, peer, channel, socket, packets, signals, sent, status, expire: () => expire?.() }
}

test('one data channel, ordered SDP including ICE, validated motion only from phone', async () => {
  const host = endpoint('host'), phone = endpoint('phone')
  await tick()
  assert.deepEqual(structuredClone(host.peer.options), { iceServers: [] })
  assert.deepEqual(host.peer.created, { label: 'motion', ordered: false, maxRetransmits: 0 })
  assert.equal(phone.peer.created, undefined)
  assert.equal(phone.direct.send(grip), false)
  for (const [from, to, type] of [[host, phone, 'offer'], [phone, host, 'answer']]) {
    assert.equal(from.signals.length, 0)
    from.peer.gather()
    from.peer.gather()
    assert.ok(from.signals.length > 1 && from.signals.length <= 120)
    for (const msg of from.signals) {
      assert.equal(msg.type, 'signal')
      assert.ok(msg.data.length <= 400 && Buffer.byteLength(JSON.stringify(msg)) <= 512)
      to.direct.signal(msg)
    }
    await tick()
    assert.deepEqual(structuredClone(to.peer.remoteDescription), { type, sdp })
  }
  phone.channel.readyState = 'open'
  phone.peer.ondatachannel(phone)
  host.channel.readyState = 'open'
  host.channel.onopen()
  assert.equal(phone.channel.onmessage, undefined)
  assert.equal(host.direct.send(grip), false)
  const contact = { type: 'contact', hand: 'right', seq: 2, aim: -1 }
  const valid = [grip, swing, contact, { ...contact, aim: 0 }, { ...contact, aim: 1 }]
  assert.equal(phone.direct.send({ ...grip, aim: 1 }), true)
  assert.deepEqual(JSON.parse(phone.sent.shift()), grip)
  for (const packet of valid) {
    assert.equal(phone.direct.send({ ...packet, raw: [123] }), true)
    const data = phone.sent.shift()
    assert.deepEqual(JSON.parse(data), packet)
    host.channel.onmessage({ data })
  }
  for (const packet of [null, { ...grip, seq: 0 }, { ...grip, hand: 'other' },
    { ...grip, side: 2 }, { ...grip, lift: '0' }, { ...grip, roll: NaN },
    { ...contact, aim: null }, { ...contact, aim: '0' }, { ...contact, aim: -1.01 },
    { ...swing, power: -.1 }, { ...swing, spin: 2 }, { ...swing, stroke: 'other' },
    { ...swing, seq: 1.5 }, { ...swing, type: 'trace' }]) {
    assert.equal(phone.direct.send(packet), false)
    host.channel.onmessage({ data: JSON.stringify(packet) })
  }
  for (const data of ['{', new Uint8Array(), JSON.stringify(grip) + ' '.repeat(512)]) {
    host.channel.onmessage({ data })
  }
  assert.deepEqual(host.packets, valid)
  phone.channel.bufferedAmount = 1
  assert.equal(phone.direct.send(grip), false)
  phone.channel.bufferedAmount = 0
  phone.channel.send = () => { throw new Error() }
  assert.equal(phone.direct.send(swing), false)
  host.socket.dispatchEvent(new Event('close'))
  for (const side of [host, phone]) {
    side.direct.close()
    assert.equal(side.peer.closed, true)
    assert.deepEqual(side.status, [true, false])
  }
})

test('invalid order, excessive chunks and media SDP close only the optional transport', async () => {
  const host = endpoint('host')
  await tick()
  host.peer.gather()
  const [first, second] = host.signals
  const signal = data => ({ type: 'signal', data })
  for (const messages of [[second], [first, first], [signal('000121AAAA')],
    [signal('000001' + 'A'.repeat(396))], [signal('000001' + btoa('m=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nm=audio 9 RTP\r\n'))],
    [signal('000001' + btoa('m=video 9 RTP\r\n'))]]) {
    const phone = endpoint('phone')
    messages.forEach(phone.direct.signal)
    await tick()
    assert.equal(phone.peer.remoteDescription, undefined)
    assert.deepEqual(phone.status, [false])
    assert.equal(phone.socket.readyState, 1)
  }
})

test('unsupported WebRTC, timeout, oversized offer and early teardown leave relay usable', async () => {
  const missing = endpoint('phone', { unsupported: true })
  const idle = endpoint('phone')
  idle.expire()
  const stopped = endpoint('host')
  stopped.direct.close()
  const huge = endpoint('host', { description: sdp.repeat(40) })
  await tick()
  huge.peer.gather()
  for (const side of [missing, idle, stopped, huge]) {
    assert.deepEqual(side.status, [false])
    assert.equal(side.direct.send(grip), false)
    assert.deepEqual(side.signals, [])
    assert.equal(side.socket.readyState, 1)
  }
})

test('connection failure after opening falls back and ignores late channel events', () => {
  const phone = endpoint('phone')
  phone.peer.ondatachannel(phone)
  phone.channel.readyState = 'open'
  phone.channel.onopen()
  phone.peer.connectionState = 'failed'
  phone.peer.onconnectionstatechange()
  phone.channel.onclose()
  assert.equal(phone.direct.send(grip), false)
  assert.deepEqual(phone.status, [true, false])
  assert.equal(phone.socket.readyState, 1)
})
