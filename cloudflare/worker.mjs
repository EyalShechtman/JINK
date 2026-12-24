import { Room, newCode } from '../remote/party.mjs'
import { DurableObject } from 'cloudflare:workers'

const handshakeMs = 5000
const pairingMs = 120_000
const sessionMs = 2 * 60 * 60 * 1000

function randomHex(bytes) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('')
}

export default {
  async scheduled(_, env) {
    try {
      const cutoff = Date.now() - 7 * 86400_000
      const result = await env.REPLAYS.prepare('DELETE FROM sessions WHERE started < ?').bind(cutoff).run()
      console.log('replay cleanup', result.meta.changes)
    } catch {
      console.error('replay cleanup failed')
    }
    try {
      const cutoff = new Date(Date.now() - 90 * 86400_000).toISOString().slice(0, 10)
      await env.REPLAYS.prepare('DELETE FROM plays WHERE day < ?').bind(cutoff).run()
    } catch {
      console.error('play cleanup failed')
    }
  },

  fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/replay') return upload(request, url, env).catch(() => {
      console.error('replay upload failed')
      return status(503)
    })
    if (url.pathname === '/play') return savePlay(request, url, env).catch(() => {
      console.error('play save failed')
      return status(503)
    })
    const match = url.pathname === '/match'
    if (url.pathname === '/party') return party(request,url,env)
    if (!match && url.pathname !== '/racket') {
      if (url.pathname.endsWith('/')) url.pathname += 'index.html'
      return env.ASSETS.fetch(new Request(url, request)).then(async response => {
        if (response.status !== 404 || request.method !== 'GET' || !request.headers.get('Accept')?.includes('text/html')) return response
        const page = await env.ASSETS.fetch(new URL('/404.html', url))
        return new Response(page.body, { status: 404, headers: { 'Content-Type': 'text/html;charset=utf-8' } })
      })
    }
    if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response(null, { status: 426 })
    if (request.headers.get('Origin') !== url.origin) return new Response(null, { status: 403 })
    if (url.search && !/^\?room=[0-9a-f]{32}$/.test(url.search)) return new Response(null, { status: 400 })

    // Only this entry point can allocate the host side of a room.
    const room = url.searchParams.get('room') ?? randomHex(16)
    url.pathname = url.search ? '/join' : '/host/' + room
    if (match) url.pathname = '/match' + url.pathname
    url.search = ''
    return env.COURTS.getByName(match ? 'match:' + room : room).fetch(new Request(url, request))
  },
}

function parse(data, max = 512) {
  if (typeof data !== 'string' || data.length > max || new TextEncoder().encode(data).length > max) return
  try { return JSON.parse(data) } catch { return }
}

// Attachments survive hibernation. Only the waiting host holds the join secret.
// One alarm covers the earliest deadline across the host and all candidates.
export class Court extends DurableObject {
  sockets() {
    return this.ctx.getWebSockets().filter(ws => ws.readyState === WebSocket.OPEN)
  }

  schedule() {
    const deadlines = this.sockets().map(ws => ws.deserializeAttachment().until)
    return deadlines.length ? this.ctx.storage.setAlarm(Math.min(...deadlines)) : this.ctx.storage.deleteAlarm()
  }

  async fetch(request) {
    const route = new URL(request.url).pathname
    const match = route.startsWith('/match/')
    const path = match ? route.slice(6) : route
    const host = path.startsWith('/host/')
    const sockets = this.sockets()
    const waiting = sockets.some(ws => ws.deserializeAttachment().role === 'waiting')
    const [client, ws] = Object.values(new WebSocketPair())
    if (host ? sockets.length !== 0 : !waiting || sockets.length >= 5) {
      ws.accept()
      ws.close(1008)
    } else {
      this.ctx.acceptWebSocket(ws)
      ws.serializeAttachment({ match, role: host ? 'host' : 'join', room: path.slice(6), until: Date.now() + handshakeMs })
      await this.schedule()
    }
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws, data) {
    if (ws.readyState !== WebSocket.OPEN) return
    const state = ws.deserializeAttachment()
    const now = Date.now()
    if (now >= state.until) return this.alarm()
    // Once paired, all object keys belong to the game, including type and token.
    if (state.role === 'player') {
      const msg = parse(data, 5120)
      if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return this.disconnect(ws, 1008)
      if (now - state.windowStart >= 1000) {
        state.windowStart = now
        state.count = 0
      }
      if (++state.count > 60) return this.disconnect(ws, 1008)
      ws.serializeAttachment(state)
      const peer = this.sockets().find(s => s !== ws && s.deserializeAttachment().role === 'player')
      if (!peer) return this.disconnect(ws, 1000)
      if (!(peer.bufferedAmount > 10240)) peer.send(data)
      return
    }
    const msg = parse(data)
    if (msg?.type === 'diag' || msg?.type === 'trace') {
      if (state.role !== 'phone' || !state.record || state.lab || data.length >= 512) return
      if (!allowRecording(state, msg, now)) return
      const host = this.sockets().find(s => s.deserializeAttachment().role === 'court')
      if (host && host.bufferedAmount <= 4096) {
        ws.serializeAttachment(state)
        host.send(JSON.stringify(msg))
      }
      return
    }
    if (state.role === 'host' && msg?.type === 'host') {
      const token = state.room + randomHex(24)
      ws.serializeAttachment({ role: 'waiting', match: state.match, record: msg.record === true, cloud: msg.cloud === true, token, until: now + pairingMs })
      ws.send(JSON.stringify({ token }))
      return this.schedule()
    }
    const sockets = this.sockets()
    if (state.role === 'join' && msg?.type === 'join') {
      const host = sockets.find(s => s.deserializeAttachment().role === 'waiting')
      const invite = host?.deserializeAttachment()
      if (!invite || now >= invite.until || invite.token !== msg.token) return this.disconnect(ws, 1008)

      const until = now + sessionMs
      if (invite.match) {
        for (const socket of sockets) {
          if (socket !== host && socket !== ws) {
            socket.close(1008)
            continue
          }
          socket.serializeAttachment({ role: 'player', until, windowStart: now, count: 0 })
          socket.send('{"paired":true}')
        }
        return this.schedule()
      }
      let record = invite.record === true && msg.record === true && !!invite.cloud === (msg.cloud === true)
      let archive
      if (record && invite.cloud) {
        // Reserve both sockets before yielding. Storage failure leaves gameplay available.
        host.serializeAttachment({ role: 'reserving', until: invite.until })
        ws.serializeAttachment({ role: 'reserving', until: state.until })
        try {
          archive = await createArchive(this.env, now)
        } catch {
          console.error('replay creation failed')
        }
        if (!archive) record = false
        if (host.readyState !== WebSocket.OPEN || ws.readyState !== WebSocket.OPEN) return this.disconnect(ws, 1000)
      }
      const paired = { paired: true, record: record || undefined }
      host.serializeAttachment({ role: 'court', until })
      ws.serializeAttachment({ role: 'phone', until, record, lab: false, poseTokens: 2, lastRefill: now,
        lastMs: -1, lastSwing: -Infinity, windowStart: now, count: 0 })
      for (const socket of sockets) {
        if (socket === host) socket.send(JSON.stringify({ ...paired, archive }))
        else if (socket === ws) socket.send(JSON.stringify(paired))
        else socket.close(1008)
      }
      return this.schedule()
    }
    if (state.role === 'court' && msg?.type === 'retryPrompt') {
      const phone = sockets.find(s => s.deserializeAttachment().role === 'phone')
      if (Number.isSafeInteger(msg.id) && msg.id >= 0)
        phone?.send(JSON.stringify({ type: 'retryPrompt', id: msg.id }))
      return
    }
    // Negotiation has a lifetime budget per sender, separate from the game window.
    if ((state.role === 'court' || state.role === 'phone') && msg?.type === 'signal') {
      if (typeof msg.data !== 'string' || !msg.data.length || msg.data.length > 400)
        return this.disconnect(ws, 1008)
      if (state.signals >= 120) return
      const target = state.role === 'court' ? 'phone' : 'court'
      const peer = sockets.find(s => s.deserializeAttachment().role === target)
      if (!peer) return this.disconnect(ws, 1008)
      state.signals = (state.signals ?? 0) + 1
      ws.serializeAttachment(state)
      peer.send(JSON.stringify({ type: 'signal', data: msg.data }))
      return
    }
    if (state.role === 'phone' && msg) {
      const host = sockets.find(s => s.deserializeAttachment().role === 'court')
      if (host && relay(host, state, msg, now)) {
        ws.serializeAttachment(state)
        return
      }
    }
    return this.disconnect(ws, 1008)
  }

  disconnect(ws, code) {
    const { role } = ws.deserializeAttachment()
    ws.close(code)
    if (role !== 'join') {
      for (const other of this.sockets()) other.close(1000)
    }
    return this.schedule()
  }

  webSocketClose(ws) { return this.disconnect(ws, 1000) }
  webSocketError(ws) { return this.disconnect(ws, 1011) }

  alarm() {
    const now = Date.now()
    for (const ws of this.sockets()) {
      const { role, until } = ws.deserializeAttachment()
      if (now < until) continue
      if (role === 'waiting') ws.close(4001, 'Pairing expired')
      else ws.close(role === 'host' || role === 'join' ? 1008 : 1000)
    }
    return this.schedule()
  }
}

// Mirror remote/relay.mjs without importing its Node server or diagnostic capture.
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

// Match remote/relay.mjs. Only counters and the sequence watermark survive hibernation.
const gates = ('orientation portrait tilt sensor holdTilt holdFace holdStill holdDrift holding trained restTilt restGravity ' +
  'rearm cooldown armed vertical opposite timeout edge direction wrongFace drive duration peak mean decay relative practice swing weak').split(' ')
const number = n => Number.isFinite(n) && Math.abs(n) <= Number.MAX_SAFE_INTEGER
const boolean = b => typeof b === 'boolean'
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

function allowRecording(state, msg, now) {
  if (msg.type === 'trace') {
    const { type, ...fields } = msg
    if (!Object.keys(traceFields).every(key => key === 'face' || Object.hasOwn(fields, key)) ||
      !validFields(traceFields, fields) || fields.seq <= (state.lastSeq ?? -1)) return false
    state.lastSeq = fields.seq
  } else {
    const { type, event, ms, ...fields } = msg
    if (event !== 'setup' || !number(ms) || ms < 0 || !Object.hasOwn(fields, 'outcome') ||
      !validFields(setupFields, fields)) return false
  }
  if (state.recordStart === undefined || now - state.recordStart >= 1000) {
    state.recordStart = now
    state.traces = state.setups = 0
  }
  return msg.type === 'trace' ? ++state.traces <= 150 : ++state.setups <= 30
}

// A valid but suppressed frame keeps the connection open.
function relay(host, state, msg, now) {
  if (now - state.windowStart >= 1000) {
    state.windowStart = now
    state.count = 0
  }
  if (++state.count > 120) return false
  switch (msg.type) {
    case 'retry':
      if (state.readyHand && !state.lab && Number.isSafeInteger(msg.id) && msg.id > 0)
        host.send(JSON.stringify({ type: 'retry', id: msg.id }))
      return true
    case 'grip': {
      if (state.lab) return true
      const { seq, side, lift, roll, hand } = msg
      if (!sequence(seq) || !hands.includes(hand) || ![side, lift, roll].every(axis)) return false
      if (hand !== state.readyHand || host.bufferedAmount > 0) return true
      state.gripTokens = Math.min(2, (state.gripTokens ?? 2) + (now - (state.gripRefill ?? now)) * 30 / 1000)
      state.gripRefill = now
      if (state.gripTokens < 1) return true
      state.gripTokens--
      host.send(JSON.stringify({ type: 'grip', seq, side, lift, roll, hand }))
      return true
    }
    case 'lab': {
      if (typeof msg.active !== 'boolean') return false
      if (state.lab === msg.active) return true
      state.contactSeq = undefined
      state.lab = msg.active
      state.needsNeutral = true
      state.readyHand = state.lastCoach = undefined
      state.lastMs = -1
      host.send(JSON.stringify({ type: 'lab', active: state.lab }))
      return true
    }
    case 'pose': {
      if (!state.lab) return true
      const sample = pose(msg)
      if (!sample) return false
      if (sample.ms <= state.lastMs || host.bufferedAmount > 4096) return true
      state.poseTokens = Math.min(2, state.poseTokens + (now - state.lastRefill) * 24 / 1000)
      state.lastRefill = now
      if (state.poseTokens < 1) return true
      state.poseTokens--
      state.lastMs = sample.ms
      host.send(JSON.stringify(sample))
      return true
    }
    case 'coach': {
      if (state.lab) return true
      const { stage, hand, reason, face } = msg
      if (!stages.includes(stage) || !hands.includes(hand) ||
        (face !== undefined && !faces.includes(face)) ||
        (reason !== undefined && !reasons.includes(reason))) return false
      if (state.needsNeutral && stage !== 'neutral') return true
      state.needsNeutral = false
      const coach = JSON.stringify({ type: 'coach', stage, hand, reason, face })
      if (coach === state.lastCoach) return true
      state.lastCoach = coach
      if (stage !== 'ready' || hand !== state.readyHand) state.contactSeq = undefined
      state.readyHand = stage === 'ready' ? hand : undefined
      host.send(coach)
      return true
    }
    case 'contact': {
      const { seq, hand, aim } = msg
      if (!sequence(seq) || !hands.includes(hand) || !axis(aim)) return false
      if (hand !== state.readyHand || seq !== state.contactSeq || now < state.lastSwing ||
        now - state.lastSwing > 170 || host.bufferedAmount > 4096) return true
      state.contactSeq = undefined
      host.send(JSON.stringify({ type: 'contact', seq, hand, aim }))
      return true
    }
    case 'swing': {
      const { aim, spin, seq } = msg
      if (!axis(aim) || !axis(spin) || (seq !== undefined && !sequence(seq))) return false
      const legacy = !('power' in msg || 'stroke' in msg || 'hand' in msg)
      const { power, stroke, hand } = legacy ? { power: 0.5, stroke: 'forehand', hand: 'right' } : msg
      if (!Number.isFinite(power) || power < 0 || power > 1 ||
        !strokes.includes(stroke) || !hands.includes(hand)) return false
      if (seq !== undefined) {
        if (seq <= (state.swingSeq ?? 0)) return true
        state.swingSeq = seq
      }
      state.contactSeq = undefined
      if (hand !== state.readyHand || now - state.lastSwing < 350 || host.bufferedAmount > 4096) return true
      state.lastSwing = now
      state.contactSeq = seq
      host.send(JSON.stringify({ aim, spin, power, stroke, hand, seq }))
      return true
    }
    default: return false
  }
}

const status = code => new Response(null, { status: code })
const encoder = new TextEncoder()
async function tokenHash(token) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(token))
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

async function createArchive(env, now) {
  if (!(await env.ARCHIVES.limit({ key: 'starts' })).success) {
    console.warn('replay creation limited')
    return
  }
  const id = crypto.randomUUID()
  const token = randomHex(32)
  await env.REPLAYS.prepare('INSERT INTO sessions(id, started, token_hash) VALUES (?, ?, ?)')
    .bind(id, now, await tokenHash(token)).run()
  return { id, token }
}

const natural = n => Number.isSafeInteger(n) && n >= 0
const point = v => vector(v, 3) && v.every(number)
const delivery = { route: ['direct', 'relay'], buffer: natural }
const contact = { msToContact: Number.isSafeInteger }
const shot = { ...contact, hand: hands, stroke: strokes }
const hostFields = {
  receive: { ...shot, seq: sequence, aim: axis, spin: axis, power: n => axis(n) && n >= 0,
    outcome: ('serve resume early late queued hidden replay training outgoing expired duplicate wrongHand').split(' ') },
  result: { ...shot, aim: axis, outcome: ['hit', 'perfect', 'miss', 'early'] },
  cue: { ...contact, outcome: ['ready', 'incoming'] },
  state: { build: v => typeof v === 'string' && /^[\w-]{8}$/.test(v), outcome: ['paused', 'replay', 'enabled', 'disconnected'] },
  frame: { fps: natural, gap: natural },
  timeline: { ...contact, simMs: natural, ball: point, player: point, racket: point, incoming: boolean,
    outcome: ['hit', 'perfect', 'miss', 'cpu', 'early', 'bounce'] },
}

function validRow(row, id) {
  if (!row || row.session !== id || !natural(row.hostMs) || !number(row.ms) || row.ms < 0) return false
  const { session, role, hostMs, event, ...fields } = row
  if (role === 'phone' && event === 'trace')
    return !Object.hasOwn(fields, 'type') && allowRecording({}, { type: 'trace', ...fields }, 0)
  const { ms, ...payload } = fields
  if (event === 'setup') return ['phone', 'host'].includes(role) && !!payload.outcome && validFields(setupFields, payload)
  if (role !== 'host' || typeof event !== 'string') return false
  if (event === 'route') return !!payload.route && validFields({ route: delivery.route }, payload)
  const { mode, score, ...detail } = payload
  if (!Object.hasOwn(hostFields, event) || !['home', 'live', 'paused', 'end', 'replay'].includes(mode) || !natural(score)) return false
  if (event === 'timeline') {
    if (mode !== 'live' || !['simMs', 'ball', 'player', 'racket', 'incoming'].every(k => Object.hasOwn(detail, k))) return false
  } else if (event === 'frame' ? !natural(detail.fps) || !natural(detail.gap) : !detail.outcome) return false
  return validFields({ ...delivery, ...hostFields[event] }, detail)
}

const maxBytes = 60_000
async function readBatch(body, id) {
  if (!body) return
  const bytes = new Uint8Array(maxBytes)
  let size = 0
  for await (const chunk of body) {
    if (chunk.length + size > maxBytes) return 413
    bytes.set(chunk, size)
    size += chunk.length
  }
  let samples = 0, swings = 0, hits = 0, misses = 0
  try {
    const lines = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)).split('\n')
    if (lines.at(-1) === '') lines.pop()
    if (!lines.length || lines.length > 600) return
    const validated = []
    for (const line of lines) {
      if (line.length > 1536) return
      const row = JSON.parse(line)
      if (!validRow(row, id)) return
      validated.push(JSON.stringify(row))
      if (row.event === 'trace') samples++
      if (row.event === 'receive') swings++
      if (row.event === 'result') {
        if (row.outcome === 'miss') misses++
        if (row.outcome === 'hit' || row.outcome === 'perfect') hits++
      }
    }
    // Re-serialize validated values so duplicate JSON keys cannot smuggle arbitrary text.
    const clean = validated.join('\n') + '\n'
    if (clean.length > maxBytes) return 413
    return { clean, samples, swings, hits, misses }
  } catch { return }
}

async function upload(request, url, env) {
  if (request.method !== 'POST') return status(405)
  const headers = request.headers
  if (headers.get('Origin') !== url.origin) return status(403)
  if (url.search) return status(400)
  if (!/^application\/x-ndjson(?:;\s*charset=utf-8)?$/i.test(headers.get('Content-Type')) || headers.has('Content-Encoding')) return status(415)
  if (Number(headers.get('Content-Length')) > maxBytes) return status(413)
  const id = headers.get('X-Session')
  const index = headers.get('X-Part')
  const token = /^Bearer ([a-f0-9]{64})$/.exec(headers.get('Authorization'))?.[1]
  if (!token) return status(401)
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) || !/^(0|[1-9]\d{0,3})$/.test(index)) return status(400)
  if (!(await env.UPLOADS.limit({ key: headers.get('CF-Connecting-IP') || 'local' })).success) return status(429)
  const session = await env.REPLAYS.prepare('SELECT started FROM sessions WHERE id = ? AND token_hash = ?')
    .bind(id, await tokenHash(token)).first()
  const age = Date.now() - session?.started
  if (!session || age >= sessionMs) return status(403)
  // One new part per second plus a burst allowance for retries and final flushes.
  if (+index > 10 + Math.floor(age / 1000)) return status(429)
  const batch = await readBatch(request.body, id)
  if (!batch || batch === 413) return status(batch || 400)
  const { clean, samples, swings, hits, misses } = batch
  const gzip = new Response(clean).body.pipeThrough(new CompressionStream('gzip'))
  const data = await new Response(gzip).arrayBuffer()
  if (Date.now() - session.started >= sessionMs) return status(403)
  const result = await env.REPLAYS.prepare(
    'INSERT INTO parts(session, part, data, samples, swings, hits, misses) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(session, part) DO NOTHING'
  ).bind(id, +index, data, samples, swings, hits, misses).run()
  if (result.meta.changes) console.log('replay counts', { samples, swings, hits, misses })
  return status(204)
}

// Most players each arcade game takes. tests/plays.mjs compares this with src/games.
const playGames = { dustup: 8, hairpin: 4, insidejob: 4, kitearrow: 4, lasttrain: 2, nightcatch: 4, nightlanes: 4,
  paperblade: 2, skylinks: 4, southpaw: 2, standoff: 4, tilthouse: 4, updraft: 2 }
const whole = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max
const playFields = {
  game: v => typeof v === 'string' && Object.hasOwn(playGames, v),
  mode: ['arcade', 'night'],
  players: n => whole(n, 1, 8),
  input: ['phone', 'keyboard'],
  seconds: n => whole(n, 0, 86400),
  finished: boolean,
  score: n => n === null || whole(n, -1e6, 1e6),
}
const maxPlay = 512

async function savePlay(request, url, env) {
  if (request.method !== 'POST') return status(405)
  const headers = request.headers
  if (headers.get('Origin') !== url.origin) return status(403)
  if (url.search) return status(400)
  if (headers.get('Content-Type') !== 'application/json' || headers.has('Content-Encoding')) return status(415)
  if (Number(headers.get('Content-Length')) > maxPlay) return status(413)
  if (headers.get('DNT') === '1' || headers.get('Sec-GPC') === '1') return status(204)
  // The address only keys the limiter. It is never stored or logged.
  if (!(await env.PLAYS.limit({ key: headers.get('CF-Connecting-IP') || 'local' })).success) return status(429)
  const decoder = new TextDecoder()
  let text = '', size = 0
  for await (const chunk of request.body ?? []) {
    if ((size += chunk.length) > maxPlay) return status(413)
    text += decoder.decode(chunk, { stream: true })
  }
  const play = parse(text)
  if (!play || typeof play !== 'object' || Object.keys(play).length !== Object.keys(playFields).length ||
    !validFields(playFields, play)) return status(400)
  const { game, mode, players, input, seconds, finished, score } = play
  if (players > playGames[game] || (input === 'keyboard' && players > 1) || finished === (score === null)) return status(400)
  // Only the day is kept, so a line cannot be matched to a visit.
  await env.REPLAYS.prepare('INSERT INTO plays(day, game, mode, players, input, seconds, finished, score) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(new Date().toISOString().slice(0, 10), game, mode, players, input, seconds, +finished, score).run()
  return status(204)
}

async function party(request,url,env){
  if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket') return status(426)
  if(request.headers.get('Origin')!==url.origin) return status(403)
  if(url.search&&!/^\?code=[A-Z]{4}$/.test(url.search)) return status(400)
  if(!(await env.JOINS.limit({key:request.headers.get('CF-Connecting-IP')||'local'})).success) return status(429)
  const code=url.searchParams.get('code')??newCode()
  url.pathname='/'+code
  return env.PARTIES.getByName(code).fetch(new Request(url,request))
}

// Active sockets keep this object resident. No names or inputs on disk.
export class Party extends DurableObject {
  fetch(request){
    const url=new URL(request.url), create=!url.search
    const [client,ws]=Object.values(new WebSocketPair())
    ws.accept()
    if(create===!!this.room) ws.close(create?4000:4004)
    else {
      this.room??=new Room(url.pathname.slice(1),()=>{this.room=null})
      const link=this.room.attach(ws,create)
      ws.addEventListener('message',e=>link.receive(e.data))
      ws.addEventListener('close',link.close)
      ws.addEventListener('error',link.close)
    }
    return new Response(null,{status:101,webSocket:client})
  }
}
