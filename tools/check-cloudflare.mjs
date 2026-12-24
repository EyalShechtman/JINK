// node tools/check-cloudflare.mjs http://127.0.0.1:8787 --local
// node tools/check-cloudflare.mjs https://<deployment>   (happy path only)
import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { isDeepStrictEqual } from 'node:util'
import WebSocket from 'ws'

const [url, mode, ...extra] = process.argv.slice(2)
const local = mode === '--local'
assert(url && (!mode || local) && !extra.length, 'Usage: node tools/check-cloudflare.mjs URL [--local]')
const base = new URL(url)
const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)
assert(!local || loopback, '--local requires a loopback URL')
assert(base.protocol === 'https:' || (loopback && base.protocol === 'http:'), 'Use HTTPS outside loopback')
assert(base.href === base.origin + '/', 'Supply only the origin')
const endpoint = new URL('/racket', base)
endpoint.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
const sockets = new Set()
const signal = AbortSignal.timeout(30000)

async function connect(room, origin = base.origin, party = false) {
  const target = new URL(endpoint)
  if (party) target.pathname='/party'
  if (room) target.searchParams.set(party?'code':'room', room)
  const ws = new WebSocket(target, { origin: origin ?? undefined, handshakeTimeout: 8000 })
  sockets.add(ws)
  ws.once('close', () => sockets.delete(ws))
  await once(ws, 'open', { signal })
  // Queue frames immediately so a burst or a fast disconnect cannot hide a leak.
  const messages = on(ws, 'message', { close: ['close'], signal })
  const closed = new Promise(resolve => ws.once('close', resolve))
  async function read() {
    const frame = await messages.next()
    assert(!frame.done, 'Socket closed before expected message')
    try { return JSON.parse(frame.value[0].toString()) }
    catch { assert.fail('Invalid relay JSON') }
  }
  return {
    send: data => ws.send(JSON.stringify(data)),
    close: () => ws.close(1000),
    read,
    async expect(expected) {
      // Never include received tokens or sensor frames in failure output.
      assert(isDeepStrictEqual(await read(), expected), 'Unexpected ' + (expected.type ?? 'relay') + ' response')
    },
    async expectEnd(code) {
      assert.equal(await closed, code)
      assert((await messages.next()).done, 'Unexpected frame before disconnect')
    },
  }
}

const diagnostics = { debug: true, trace: true }
async function invite(flags) {
  const host = await connect()
  host.send({ type: 'host', ...flags })
  const reply = await host.read()
  assert(typeof reply.token === 'string' && /^[a-f0-9]{80}$/.test(reply.token), 'Invalid token format')
  assert.equal(Object.keys(reply).length, 1)
  return { host, token: reply.token, room: reply.token.slice(0, 32) }
}

async function pair({ host, token, room }, flags, paired = { paired: true }) {
  const phone = await connect(room)
  phone.send({ type: 'join', token, ...flags })
  await Promise.all([host, phone].map(socket => socket.expect(paired)))
  return { host, phone }
}

const neutral = { type: 'coach', hand: 'right', stage: 'neutral' }
const ready = { ...neutral, stage: 'ready' }
const shot = { aim: 0.25, spin: -1, power: 0.7, hand: 'right', stroke: 'forehand' }
const swing = { type: 'swing', ...shot }
const grip = { type: 'grip', seq: 1, side: 1, lift: -1, roll: 0.5, hand: 'right' }
const chunk = { type: 'signal', data: 'x'.repeat(400) }
const enter = { type: 'lab', active: true }
const exit = { type: 'lab', active: false }
const pose = { type: 'pose', q: [0, 0, 0, 1], a: [1, 2, 3], g: [4, 5, 6], phase: 'peak', ms: 100, hz: 60 }

async function partyCheck(){
  const host=await connect(null,base.origin,true)
  host.send({role:'host'})
  const ticket=await host.read()
  assert.ok(/^[A-Z]{4}$/.test(ticket.code)&&ticket.secret?.length===32)
  await host.read()
  const phone=await connect(ticket.code,base.origin,true)
  phone.send({role:'phone',name:'Fox',animal:'Fox',secret:ticket.secret})
  const seat=await phone.read()
  assert.equal(seat.seat,1)
  await phone.read()
  await host.read()
  const event={type:'control',id:'brake',down:true,x:0,y:0}
  phone.send({to:0,id:1,event})
  await host.expect({from:1,id:1,event})
  await phone.expect({ack:1})
  host.send({ack:1})
  phone.close()
  await host.read()
  const back=await connect(ticket.code,base.origin,true)
  back.send({role:'phone',resume:seat.resume})
  assert.equal((await back.read()).seat,1)
  await back.read()
  await host.read()
  host.send({id:1,to:1,event:{type:'haptic',pattern:[20]}})
  await back.expect({from:0,id:1,event:{type:'haptic',pattern:[20]}})
  await host.expect({ack:1})
  const face={type:'face',state:{turn:2,ready:true}}
  host.send({id:2,to:1,event:face})
  await back.expect({from:0,id:2,event:face})
  const custom={type:'custom',id:'draw',value:.25}
  back.send({id:2,to:0,event:custom})
  await host.expect({ack:2})
  await host.expect({from:1,id:2,event:custom})
  if(local){
    const join=async()=>{
      const pad=await connect(ticket.code,base.origin,true)
      pad.send({role:'phone',name:'Guest',animal:'Fox',secret:ticket.secret})
      return pad
    }
    const pads=[]
    for(let i=2;i<=8;i++){
      const pad=await join()
      pads.push(pad)
      assert.equal((await pad.read()).seat,i)
      await host.read()
    }
    await (await join()).expectEnd(4005)
    pads.pop().close()
    await host.read()
    await (await join()).expectEnd(4006)
    pads.forEach(p=>p.close())
  }
  back.close();host.close()
  console.log('Passed party pairing, control delivery, resume and haptics')
}

async function happyPath() {
  for (const [path, marker] of [['/', 'Jink'], ['/court/', 'Rally challenge'], ['/tilthouse/', 'Tilt House'], ['/pad/', 'Jink'], ['/controller.html', 'Phone racket']]) {
    const response = await fetch(new URL(path, base), { signal, redirect: 'error' })
    assert(response.ok && (await response.text()).includes(marker), 'Missing asset ' + path)
  }
  const notices=await (await fetch(new URL('/licences.txt',base),{signal})).text()
  for(const name of ['three','qrcode','dijkstrajs','@fontsource-variable/nunito','@fontsource/lilita-one','Permission is hereby granted','SIL OPEN FONT LICENSE'])
    assert(notices.includes(name),'Missing third-party notice for '+name)
  const { host, phone } = await pair(await invite())
  host.send(chunk)
  await phone.expect(chunk)
  phone.send(chunk)
  await host.expect(chunk)
  for (const message of [enter, pose, exit, neutral, ready, grip]) {
    phone.send(message)
    await host.expect(message)
  }
  phone.send({ ...swing, seq: 2 })
  await host.expect({ ...shot, seq: 2 })
  phone.close()
  await host.expectEnd(1000)
  console.log('Passed assets, pairing, signaling, Lab, recalibration, grip, swing and disconnect')
}

async function rejectJoin(room, token) {
  const phone = await connect(room)
  phone.send({ type: 'join', token })
  await phone.expectEnd(1008)
}

async function recordingChecks() {
  const record = { record: true }
  const setup = { type: 'diag', event: 'setup', ms: 2, outcome: 'open', hand: 'right' }
  const trace = { type: 'trace', seq: 0, ms: 2.1234, age: null, o: [null, 1, 2],
    a: [0, -1, 2], b: [3, 4, 5], g: [6, 7, 8], portrait: true, armed: false,
    gate: 'holding', stage: 'neutral', progress: 0.5, hand: 'right' }
  for (const [hostFlags, phoneFlags] of [[undefined, undefined], [record, undefined],
    [undefined, record], [record, { record: 1 }], [{ record: 'true' }, record], [diagnostics, diagnostics]]) {
    const { host, phone } = await pair(await invite(hostFlags), phoneFlags)
    phone.send(setup)
    phone.send(trace)
    phone.send(ready)
    await host.expect(ready)
    phone.close()
    await host.expectEnd(1000)
  }

  const paired = { paired: true, record: true }
  const { host, phone } = await pair(await invite(record), record, paired)
  host.send(trace)
  host.send(setup)
  host.send(chunk)
  await phone.expect(chunk)
  for (const fields of [{ event: 'sample' }, { outcome: 'unknown' }, { hand: 'both' },
    { ms: -1 }, { ms: '2' }, { extra: true }]) phone.send({ ...setup, ...fields })
  phone.send(setup)
  await host.expect(setup)
  for (const fields of [{ seq: -1 }, { seq: 1.5 }, { age: -1 }, { ms: 1.23456 },
    { o: [1, 2] }, { a: [1, '2', 3] }, { b: [1, 2, 1e20] }, { g: undefined },
    { gate: 'bad' }, { stage: 'bad' }, { face: null }, { portrait: 1 }, { armed: 'true' },
    { progress: 2 }, { hand: 'both' }, { extra: 'private' }]) phone.send({ ...trace, ...fields })
  phone.send(trace)
  await host.expect(trace)
  phone.send(trace)
  phone.send(enter)
  phone.send(setup)
  phone.send({ ...trace, seq: 1 })
  phone.send(exit)
  const next = { ...trace, seq: 2, face: 'screen', age: 2.5 }
  phone.send(next)
  for (const msg of [enter, exit, next]) await host.expect(msg)
  phone.close()
  await host.expectEnd(1000)

  const burst = await pair(await invite(record), record, paired)
  for (let i = 0; i < 31; i++) burst.phone.send(setup)
  for (let seq = 0; seq < 151; seq++) burst.phone.send({ ...trace, seq })
  burst.phone.send(ready)
  burst.phone.send(swing)
  for (let i = 0; i < 30; i++) await burst.host.expect(setup)
  for (let seq = 0; seq < 150; seq++) await burst.host.expect({ ...trace, seq })
  await burst.host.expect(ready)
  await burst.host.expect(shot)
  burst.phone.close()
  await burst.host.expectEnd(1000)
  console.log('Passed recording consent, direction, schema, Lab exclusion and independent rate checks')
}

async function playChecks() {
  const line = { game: 'tilthouse', mode: 'arcade', players: 1, input: 'phone', seconds: 9, finished: false, score: null }
  for (const [body, code, origin = base.origin] of [[line, 204], [line, 403, 'https://other.invalid'],
    [{ ...line, game: 'other' }, 400], [{ ...line, name: 'x'.repeat(600) }, 413]]) {
    const response = await fetch(new URL('/play', base), { method: 'POST', body: JSON.stringify(body), signal,
      headers: { Origin: origin, 'Content-Type': 'application/json' } })
    assert.equal(response.status, code)
  }
  console.log('Passed play stats storage, origin, validation and size checks')
}

async function localChecks() {
  await recordingChecks()
  await playChecks()
  for (const origin of ['https://other.invalid', null]) {
    await assert.rejects(connect(undefined, origin), /Unexpected server response: 403/)
  }
  await assert.rejects(connect('bad-room'), /Unexpected server response: 400/)
  const a = await invite(diagnostics)
  const b = await invite()
  assert(a.room !== b.room, 'Room collision')
  const unauthenticated = await connect(a.room)
  unauthenticated.send(ready)
  await unauthenticated.expectEnd(1008)
  await rejectJoin(a.room, b.token)
  await rejectJoin(a.room, a.token.slice(0, -1) + (a.token.endsWith('0') ? '1' : '0'))
  const { host, phone } = await pair(a, diagnostics)
  await rejectJoin(a.room, a.token)
  const other = await pair(b)
  phone.send({ type: 'diag', event: 'setup', ms: 2, outcome: 'open' })
  phone.send({ type: 'trace', seq: 1 })
  phone.send(pose)
  phone.send(grip)
  phone.send(enter)
  phone.send(grip)
  phone.send(ready)
  phone.send(swing)
  phone.send(pose)
  phone.send(pose)
  phone.send(exit)
  phone.send(ready)
  phone.send(swing)
  phone.send(neutral)
  phone.send({ ...ready, extra: 1 })
  phone.send({ ...grip, hand: 'left' })
  phone.send({ ...swing, hand: 'left' })
  phone.send({ ...swing, extra: 1 })
  phone.send(swing)
  phone.send(neutral)
  for (const message of [enter, pose, exit, neutral, ready, shot, neutral]) await host.expect(message)
  host.close()
  await phone.expectEnd(1000)
  other.phone.send(ready)
  await other.host.expect(ready)
  other.phone.send({ ...swing, power: 2 })
  await other.phone.expectEnd(1008)
  await other.host.expectEnd(1000)
  const invalid = await pair(await invite())
  invalid.phone.send({ ...ready, hand: 'both' })
  await invalid.phone.expectEnd(1008)
  await invalid.host.expectEnd(1000)
  const fast = await pair(await invite())
  for (let i = 0; i < 121; i++) fast.phone.send({ ...chunk, extra: true })
  fast.phone.send(ready)
  fast.phone.send({ ...grip, extra: true })
  fast.phone.send({ ...swing, seq: 2 })
  for (let i = 0; i < 120; i++) await fast.host.expect(chunk)
  for (const msg of [ready, grip, { ...shot, seq: 2 }]) await fast.host.expect(msg)
  fast.host.send({ ...chunk, data: 'x'.repeat(401) })
  await fast.host.expectEnd(1008)
  await fast.phone.expectEnd(1000)
  for (const msg of [{ ...grip, roll: 2 }, { ...grip, seq: 0 }, { ...swing, seq: -1 }]) {
    const bad = await pair(await invite())
    bad.phone.send(ready)
    await bad.host.expect(ready)
    bad.phone.send(msg)
    await bad.phone.expectEnd(1008)
    await bad.host.expectEnd(1000)
  }
  const burst = await pair(await invite())
  for (let i = 0; i < 121; i++) burst.phone.send(neutral)
  await burst.host.expect(neutral)
  await burst.phone.expectEnd(1008)
  await burst.host.expectEnd(1000)
  console.log('Passed origin, room isolation, token, duplicate join, diagnostics, Lab gates, rate and validation checks')
}

const timer = setTimeout(() => {
  console.error('Cloudflare smoke check timed out')
  process.exit(1)
}, 30000)
try {
  const missing = await fetch(new URL('/unknown-game/', base), {headers:{Accept:'text/html'}})
  assert.equal(missing.status,404)
  assert.match(await missing.text(), /Wrong stop/)
  await happyPath()
  await partyCheck()
  if (local) await localChecks()
} finally {
  clearTimeout(timer)
  for (const socket of sockets) socket.terminate()
}
