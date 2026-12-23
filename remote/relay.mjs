import { Room, newCode } from './party.mjs'
import { randomBytes } from 'node:crypto'
import { constants, openSync, closeSync, realpathSync, fstatSync, fchmodSync, createWriteStream } from 'node:fs'
import { basename, dirname, isAbsolute, join, sep } from 'node:path'
import { WebSocketServer } from 'ws'

const reasons = ['sensor', 'upright', 'still', 'weak', 'similar', 'rest', 'face', 'orientation']
const vector = (v, length) => Array.isArray(v) && v.length === length && v.every(Number.isFinite)
const bounded = (v, limit) => v.map(n => Math.max(-limit, Math.min(limit, n)))

function pose({ q, a, g, phase, ms, hz, reason }) {
  if (!vector(q, 4) || !vector(a, 3) || !vector(g, 3) ||
    !['still', 'moving', 'peak', 'recovery'].includes(phase) ||
    !Number.isFinite(ms) || ms < 0 || ms > Number.MAX_SAFE_INTEGER ||
    !Number.isFinite(hz) || (reason !== undefined && !reasons.includes(reason))) return
  const norm = Math.hypot(...q)
  if (Math.abs(norm - 1) > 0.05) return
  return { type: 'pose', q: q.map(n => n / norm), a: bounded(a, 200), g: bounded(g, 4000),
    phase, ms, hz: Math.max(0, Math.min(240, hz)), reason }
}

const stages = ['neutral', 'edge', 'forehand', 'backhand', 'ready']
const hands = ['left', 'right']
const sequence = n => Number.isSafeInteger(n) && n > 0
const axis = n => Number.isFinite(n) && Math.abs(n) <= 1
const strokes = ['forehand', 'backhand']
const faces = ['screen', 'case', 'edge']
const outcomes = ('serve resume early late queued hit perfect miss ignored hidden replay training ready paused live ' +
  'disconnected blocked noMotion noOrientation enabled lab incoming outgoing duplicate wrongHand expired waiting').split(' ')
const gates = ('orientation portrait tilt sensor holdTilt holdFace holdStill holdDrift holding trained restTilt restGravity ' +
  'rearm cooldown armed vertical opposite timeout edge direction wrongFace drive duration peak mean decay relative practice swing weak').split(' ')
const number = n => Number.isFinite(n) && Math.abs(n) <= Number.MAX_SAFE_INTEGER
const boolean = b => typeof b === 'boolean'
const phoneFields = { stage: stages, face: faces, reason: reasons, gate: gates, hand: hands, stroke: strokes,
  armed: boolean, portrait: boolean, hz: number, peak: number, turn: number, age: number, up: number,
  buffer: number, gap: number, count: number }
const hostFields = { outcome: outcomes, mode: ['home', 'live', 'paused', 'end', 'replay'], hand: hands,
  stroke: strokes, score: number, msToContact: number, fps: number, gap: number, buffer: number }

const setupOutcomes = ('open qr scan enable granted denied join paired retry reset hidden visible labEnter labExit ' +
  'start disconnect blocked buffered sent left right').split(' ')
const setupFields = { outcome: setupOutcomes, hand: hands }
const decimal = n => number(n) && Number(n.toFixed(4)) === n
const triple = v => Array.isArray(v) && v.length === 3 && v.every(n => n === null || decimal(n))
const traceFields = {
  seq: n => Number.isSafeInteger(n) && n >= 0,
  ms: n => decimal(n) && n >= 0,
  age: n => n === null || (decimal(n) && n >= 0),
  o: triple, a: triple, b: triple, g: triple,
  portrait: boolean, gate: gates, stage: stages, face: faces, armed: boolean,
  progress: n => decimal(n) && n >= 0 && n <= 1, hand: hands,
}

function validFields(schema, fields) {
  return Object.entries(fields).every(([key, value]) => {
    if (!Object.hasOwn(schema, key)) return false
    const rule = schema[key]
    return Array.isArray(rule) ? rule.includes(value) : rule(value)
  })
}

function traceSample({ type, ...fields }) {
  if (!Object.keys(traceFields).every(key => key === 'face' || Object.hasOwn(fields, key))) return
  if (validFields(traceFields, fields)) return { event: 'trace', ...fields }
}

function diagnostic(role, { type, event, ms, ...fields }) {
  if (!number(ms) || ms < 0) return
  const phone = role === 'phone'
  if (!(phone ? ['sample', 'state'] : ['receive', 'cue', 'result', 'frame', 'state']).includes(event)) return
  const schema = phone ? (event === 'state' ? { ...phoneFields, outcome: outcomes } : phoneFields)
    : event === 'result' ? { ...hostFields, aim: axis } : hostFields
  if (!validFields(schema, fields)) return
  return { event, ms, ...fields }
}

export function openCourtLog(path, root = 'dist') {
  if (!isAbsolute(path)) throw new Error('COURT_LOG requires an absolute path')
  const file = join(realpathSync(dirname(path)), basename(path))
  const dist = realpathSync(root)
  if (file === dist || file.startsWith(dist + sep)) throw new Error('COURT_LOG must be outside dist')
  const fd = openSync(file, constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND |
    constants.O_NOFOLLOW | constants.O_NONBLOCK, 0o600)
  try {
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.nlink !== 1) throw new Error('COURT_LOG requires a private regular file')
    fchmodSync(fd, 0o600)
    const stream = createWriteStream(file, { fd, highWaterMark: 64 * 1024 })
    stream.on('error', () => console.warn('Court diagnostics stopped after a write error'))
    let remaining = 64 * 1024 * 1024 - stat.size
    return {
      get active() { return stream.writable && remaining > 0 },
      write(row) {
        if (!this.active || stream.writableNeedDrain) return
        const line = JSON.stringify(row) + '\n'
        remaining -= Buffer.byteLength(line)
        if (remaining >= 0) stream.write(line)
      },
      close() { return new Promise(resolve => stream.end(resolve)) },
    }
  } catch (error) {
    closeSync(fd)
    throw error
  }
}

// Rolling limit per connection, independent of game traffic.
function limit(max) {
  const times = []
  return () => {
    const now = performance.now()
    while (times.length && now - times[0] >= 1000) times.shift()
    if (times.length >= max) return false
    times.push(now)
    return true
  }
}

export function attachRelay(server, { pairingMs = 120_000, host, externalOrigin, log, vite = false } = {}) {
  let externalHost
  if (externalOrigin !== undefined) {
    if (host !== '127.0.0.1' && host !== '::1') {
      throw new Error('EXTERNAL_ORIGIN requires HOST=127.0.0.1 or HOST=::1')
    }
    const url = new URL(externalOrigin)
    if (url.protocol !== 'https:' || url.origin !== externalOrigin || url.host.includes('*')) {
      throw new Error('EXTERNAL_ORIGIN must be one exact HTTPS origin without a trailing slash')
    }
    externalHost = url.host
  }

  if (log) server.once('close', () => log.close())
  const pending = new Map()
  const relay = new WebSocketServer({ noServer: true, maxPayload: 512 })
  const matches = new WebSocketServer({ noServer: true, maxPayload: 5120 })
  const parties = new WebSocketServer({ noServer:true, maxPayload:4096 })
  const rooms = new Map(), attempts = new Map()
  const cleanup = setInterval(()=>attempts.clear(),60000)
  cleanup.unref()
  server.once('close',()=>clearInterval(cleanup))
  const invites = new Map()
  server.on('upgrade', (req, socket, head) => {
    if (vite && !/^\/(party|racket|match)(?:\?|$)/.test(req.url)) return
    // Pin both values in proxy mode. Forwarding headers never select the origin.
    const { origin, host: requestHost } = req.headers
    const allowed = externalOrigin
      ? origin === externalOrigin && requestHost === externalHost && req.socket.localAddress === host
      : requestHost && origin === (req.socket.encrypted ? 'https://' : 'http://') + requestHost
    if (allowed && /^\/party(?:\?code=[A-Z]{4})?$/.test(req.url) && parties.clients.size<128) {
      const ip=req.socket.remoteAddress
      const count=(attempts.get(ip)??0)+1
      if(count>40) return socket.destroy()
      attempts.set(ip,count)
      const create=req.url==='/party'
      let code=create?newCode():req.url.slice(-4)
      while(create && rooms.has(code)) code=newCode()
      return parties.handleUpgrade(req,socket,head,ws=>{
        ws.on('error',()=>ws.terminate())
        if(create) rooms.set(code,new Room(code,()=>rooms.delete(code)))
        if(!rooms.has(code)) return ws.close(4004)
        const connection=rooms.get(code).attach(ws,create)
        ws.on('message',(data,binary)=>connection.receive(binary?null:data.toString()))
        ws.on('close',connection.close)
      })
    }
    if (allowed && /^\/match(?:\?room=[a-f0-9]{32})?$/.test(req.url) && matches.clients.size < 64) {
      const room = new URL(req.url, 'http://localhost').searchParams.get('room')
      return matches.handleUpgrade(req, socket, head, ws => connectMatch(ws, room, invites, pairingMs))
    }
    if (req.url !== '/racket' || !allowed || relay.clients.size >= 64) {
      return socket.destroy()
    }
    relay.handleUpgrade(req, socket, head, connect)
  })

  function connect(client) {
    let peer, token, role, readyHand, lastCoach, session
    const sampleAllowed = limit(5), stateAllowed = limit(3), hostAllowed = limit(20), relayAllowed = limit(30)
    const traceAllowed = limit(150), setupAllowed = limit(30)
    let lastSeq = -1
    function record(row) {
      if (session) log.write({ session: session.id, serverMs: Math.round(performance.now() - session.start), role, ...row })
    }
    let signals = 0
    let gripTokens = 2, gripRefill = 0
    let lab = false
    let needsNeutral = false
    // Allow two samples to arrive together without banking a larger burst.
    let poseTokens = 2
    let lastRefill = 0
    let lastMs = -Infinity
    let lastSwing = -Infinity, swingSeq = 0, contactSeq
    let alive = true
    let timeout = setTimeout(() => client.close(1008), 5000)
    const heartbeat = setInterval(() => {
      if (!alive) return client.terminate()
      alive = false
      client.ping()
    }, 10_000)
    client.on('pong', () => { alive = true })
    client.on('error', () => client.terminate())
    client.on('close', () => {
      clearInterval(heartbeat)
      clearTimeout(timeout)
      if (token) pending.delete(token)
      record({ event: 'disconnect' })
      peer?.close(1000)
    })
    client.on('message', (data, binary) => {
      const reject = () => client.close(1008)
      if (binary || client.readyState !== client.OPEN) return reject()
      let msg
      try { msg = JSON.parse(data.toString()) } catch { return reject() }
      if (msg?.type === 'diag' || msg?.type === 'trace') {
        if (!session || !log.active || data.length >= 512 || peer.readyState !== client.OPEN) return
        if (msg.type === 'trace') {
          if (!session.trace || role !== 'phone' || session.lab || !traceAllowed()) return
          const row = traceSample(msg)
          if (!row || row.seq <= lastSeq) return
          lastSeq = row.seq
          record(row)
          return
        }
        if (msg.event === 'setup') {
          if (!session.trace || !setupAllowed()) return
          if (session.lab && !['labEnter', 'labExit'].includes(msg.outcome)) return
          const { type, event, ms, ...fields } = msg
          if (number(ms) && ms >= 0 && Object.hasOwn(fields, 'outcome') && validFields(setupFields, fields))
            record({ event, ms, ...fields })
          return
        }
        if (session.lab) return
        const row = diagnostic(role, msg)
        if (!row) return
        const allowed = row.event === 'sample' ? sampleAllowed : row.event === 'state' ? stateAllowed : hostAllowed
        if (allowed()) record(row)
        return
      }
      if (!role && msg?.type === 'host') {
        role = 'host'
        token = randomBytes(24).toString('hex')
        pending.set(token, (phone, trace) => {
          pending.delete(token)
          clearTimeout(timeout)
          peer = phone
          if (msg.debug === true && log?.active && client.readyState === client.OPEN) {
            session = { id: randomBytes(8).toString('hex'), start: performance.now(), lab: false,
              trace: msg.trace === true && trace === true }
            record({ event: 'paired' })
          }
          return { client, session }
        })
        clearTimeout(timeout)
        timeout = setTimeout(() => {
          pending.delete(token)
          client.close(4001, 'Pairing expired')
        }, pairingMs)
        client.send(JSON.stringify({ token }))
      } else if (!role && msg?.type === 'join') {
        role = 'phone'
        const pair = pending.get(msg.token)?.(client, msg.trace)
        peer = pair?.client
        session = pair?.session
        if (peer?.readyState !== client.OPEN) return reject()
        clearTimeout(timeout)
        record({ event: 'paired' })
        if (session && !log.active) session.trace = false
        const paired = JSON.stringify({ paired: true, debug: session ? true : undefined, trace: session?.trace || undefined })
        for (const socket of [peer, client]) socket.send(paired)
      } else if (peer && role === 'host' && msg?.type === 'retryPrompt') {
        if (Number.isSafeInteger(msg.id) && msg.id >= 0 && peer.readyState === client.OPEN)
          peer.send(JSON.stringify({ type: 'retryPrompt', id: msg.id }))
      } else if (peer && role === 'phone' && msg?.type === 'retry') {
        if (readyHand && !lab && Number.isSafeInteger(msg.id) && msg.id > 0 && peer.readyState === client.OPEN)
          peer.send(JSON.stringify({ type: 'retry', id: msg.id }))
      } else if (peer && msg?.type === 'signal') {
        if (typeof msg.data !== 'string' || !msg.data.length || msg.data.length > 400) return reject()
        if (signals >= 120 || peer.readyState !== client.OPEN) return
        signals++
        peer.send(JSON.stringify({ type: 'signal', data: msg.data }))
      } else if (role === 'phone' && msg?.type === 'grip') {
        if (lab) return
        const { seq, side, lift, roll, hand } = msg
        if (!sequence(seq) || !hands.includes(hand) || ![side, lift, roll].every(axis)) return reject()
        if (hand !== readyHand || peer.readyState !== client.OPEN || peer.bufferedAmount > 0) return
        const now = performance.now()
        gripTokens = Math.min(2, gripTokens + (now - gripRefill) * 30 / 1000)
        gripRefill = now
        if (gripTokens < 1) return
        gripTokens--
        peer.send(JSON.stringify({ type: 'grip', seq, side, lift, roll, hand }))
      } else if (role === 'phone' && msg?.type === 'lab') {
        if (typeof msg.active !== 'boolean') return reject()
        if (lab === msg.active || peer.readyState !== client.OPEN) return
        contactSeq = undefined
        lab = msg.active
        if (session) session.lab = lab
        needsNeutral = true
        readyHand = lastCoach = undefined
        lastMs = -Infinity
        peer.send(JSON.stringify({ type: 'lab', active: lab }))
      } else if (role === 'phone' && msg?.type === 'pose') {
        if (!lab) return
        const sample = pose(msg)
        if (!sample) return reject()
        if (sample.ms <= lastMs || peer.readyState !== client.OPEN || peer.bufferedAmount > 4096) return
        const now = performance.now()
        poseTokens = Math.min(2, poseTokens + (now - lastRefill) * 24 / 1000)
        lastRefill = now
        if (poseTokens < 1) return
        poseTokens--
        lastMs = sample.ms
        peer.send(JSON.stringify(sample))
      } else if (role === 'phone' && msg?.type === 'coach') {
        if (lab) return
        const { stage, hand, reason, face } = msg
        if (!stages.includes(stage) ||
          !hands.includes(hand) ||
          (face !== undefined && !faces.includes(face)) ||
          (reason !== undefined && !reasons.includes(reason))) return reject()
        if (needsNeutral && stage !== 'neutral') return
        needsNeutral = false
        const coach = JSON.stringify({ type: 'coach', stage, hand, reason, face })
        if (coach === lastCoach || peer.readyState !== client.OPEN) return
        lastCoach = coach
        if (stage !== 'ready' || hand !== readyHand) contactSeq = undefined
        readyHand = stage === 'ready' ? hand : undefined
        if (session && relayAllowed()) record({ event: 'coach', stage, hand, reason, face })
        peer.send(coach)
      } else if (role === 'phone' && msg?.type === 'contact') {
        const { seq, hand, aim } = msg
        if (!sequence(seq) || !hands.includes(hand) || !axis(aim)) return reject()
        if (hand !== readyHand || seq !== contactSeq || performance.now() - lastSwing > 170 ||
          peer.readyState !== client.OPEN || peer.bufferedAmount > 4096) return
        contactSeq = undefined
        peer.send(JSON.stringify({ type: 'contact', seq, hand, aim }))
      } else if (role === 'phone' && msg?.type === 'swing') {
        const invalid = () => {
          if (session && !lab && relayAllowed()) record({ event: 'swing', outcome: 'dropped', reason: 'invalid' })
          reject()
        }
        const { aim, spin, seq } = msg
        if (!axis(aim) || !axis(spin) || (seq !== undefined && !sequence(seq))) return invalid()
        // Only the original two-axis format may omit stroke metadata.
        const legacy = !('power' in msg || 'stroke' in msg || 'hand' in msg)
        const { power, stroke, hand } = legacy
          ? { power: 0.5, stroke: 'forehand', hand: 'right' }
          : msg
        if (!Number.isFinite(power) || power < 0 || power > 1 ||
          !strokes.includes(stroke) || !hands.includes(hand)) return invalid()
        const now = performance.now()
        if (seq !== undefined) {
          if (seq <= swingSeq) return
          swingSeq = seq
        }
        contactSeq = undefined
        // A coach update can still be queued when the matching swing arrives.
        const reason = !readyHand ? 'training' : hand !== readyHand ? 'wrongHand'
          : now - lastSwing < 350 ? 'cooldown' : peer.readyState !== client.OPEN ? 'disconnected'
          : peer.bufferedAmount > 4096 ? 'backpressure' : undefined
        if (session && !lab && relayAllowed()) {
          record({ event: 'swing', outcome: reason ? 'dropped' : 'forwarded', reason, aim, spin, power, stroke, hand })
        }
        if (reason) return
        lastSwing = now
        contactSeq = seq
        peer.send(JSON.stringify({ aim, spin, power, stroke, hand, seq }))
      } else reject()
    })
  }
}

function connectMatch(ws, room, invites, pairingMs) {
  let token, peer
  const allowed = limit(60)
  let timer = setTimeout(() => ws.close(1008), 5000)
  ws.on('error', () => ws.terminate())
  ws.on('close', () => {
    clearTimeout(timer)
    if (token) invites.delete(token)
    peer?.close(1000)
  })

  function pair(other) {
    clearTimeout(timer)
    token = undefined
    peer = other
    timer = setTimeout(() => ws.close(1000), 2 * 60 * 60 * 1000)
    ws.send('{"paired":true}')
  }

  ws.on('message', (data, binary) => {
    if (ws.readyState !== ws.OPEN) return
    if (binary || (!peer && data.length > 512)) return ws.close(1008)
    const raw = data.toString()
    let msg
    try { msg = JSON.parse(raw) } catch { return ws.close(1008) }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return ws.close(1008)
    if (peer) {
      if (!allowed()) return ws.close(1008)
      if (peer.readyState === peer.OPEN && peer.bufferedAmount <= 10240) peer.send(raw)
      return
    }
    if (!room && !token && msg.type === 'host') {
      token = randomBytes(40).toString('hex')
      invites.set(token, { ws, pair, until: Date.now() + pairingMs })
      clearTimeout(timer)
      timer = setTimeout(() => ws.close(4001, 'Pairing expired'), pairingMs)
      ws.send(JSON.stringify({ token }))
      return
    }
    const host = invites.get(msg.token)
    if (!room || msg.type !== 'join' || !host || !msg.token.startsWith(room) ||
        host.ws.readyState !== ws.OPEN || Date.now() >= host.until) return ws.close(1008)
    invites.delete(msg.token)
    host.pair(ws)
    pair(host.ws)
  })
}
