import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { createWrist } from '../public/wrist.js'

// Only known labels and aggregate counts may leave the private log.
const gates = new Set(('orientation portrait tilt sensor holdTilt holdFace holdStill holdDrift holding trained restTilt restGravity ' +
  'rearm cooldown armed vertical opposite timeout edge direction wrongFace drive duration peak mean decay relative practice swing weak').split(' '))
const xyz = ([x, y, z]) => ({ x, y, z })
const angles = ([alpha, beta, gamma]) => ({ alpha, beta, gamma })
const triple = v => Array.isArray(v) && v.length === 3 && v.every(n => n === null || Number.isFinite(n))
const counts = () => ({ detected: 0, forehand: 0, backhand: 0, gates: {} })

function detect(stats, stroke) {
  stats.detected++
  if (stroke === 'forehand' || stroke === 'backhand') stats[stroke]++
}

function record(stats, gate) {
  const key = gates.has(gate) ? gate : 'unknown'
  stats.gates[key] = (stats.gates[key] ?? 0) + 1
}

function session() {
  const summary = counts(), trace = counts(), replay = counts()
  const delivery = { forwarded: 0, dropped: 0, received: 0, hit: 0, perfect: 0, miss: 0, early: 0 }
  let wrist, hand, lastSeq
  let samples = 0, windows = 0, gaps = 0, missing = 0, outOfOrder = 0, gateMismatches = 0, invalid = 0

  function sample(row) {
    const { seq, ms, age, a, b, g, o, portrait, gate } = row
    if (!Number.isSafeInteger(seq) || seq < 0 || !Number.isFinite(ms) ||
        !(age === null || Number.isFinite(age)) || ![a, b, g, o].every(triple) ||
        typeof portrait !== 'boolean' || !['left', 'right'].includes(row.hand)) {
      invalid++
      return
    }
    // The phone's sequence continues across calibration resets.
    if (seq <= lastSeq) {
      outOfOrder++
      return
    }
    const skipped = seq - (lastSeq ?? 0) - 1
    if (skipped > 0) {
      gaps++
      missing += skipped
    }
    lastSeq = seq
    samples++
    if (!wrist || hand !== row.hand) {
      hand = row.hand
      wrist = createWrist(shot => detect(replay, shot.stroke), hand)
    }
    const state = wrist.sample({
      acceleration: xyz(a), accelerationIncludingGravity: xyz(b), rotationRate: angles(g),
    }, ms, portrait, { ...angles(o), timeStamp: age === null ? undefined : ms - age })
    record(trace, gate)
    if (gate === 'swing') {
      const side = (row.face === 'screen') === (hand === 'right') ? 'forehand' : 'backhand'
      detect(trace, row.face ? side : undefined)
    }
    record(replay, state.gate)
    if (state.gate !== gate) gateMismatches++
  }

  function add(row) {
    const { event, outcome } = row
    if (event === 'setup' && row.role !== 'host' && ['start', 'reset'].includes(outcome)) wrist = undefined
    if (event === 'trace') sample(row)
    if (event === 'sample') {
      windows++
      record(summary, row.gate)
      if (row.gate === 'swing') detect(summary, row.stroke)
    }
    if (event === 'swing' && ['forwarded', 'dropped'].includes(outcome)) delivery[outcome]++
    if (event === 'receive') delivery.received++
    if (event === 'result' && ['hit', 'perfect', 'miss', 'early'].includes(outcome)) delivery[outcome]++
  }

  function report() {
    return {
      windows, summary, samples, invalid, delivery,
      ...(samples && { trace, replay, gateMismatches, gaps, missing, outOfOrder }),
    }
  }
  return { add, report }
}

async function main(file, selected) {
  const sessions = new Map()
  let malformed = 0
  const lines = createInterface({ input: file === '-' ? process.stdin : createReadStream(file), crlfDelay: Infinity })
  for await (const line of lines) {
    if (!line.trim()) continue
    let row
    try {
      row = JSON.parse(line)
    } catch {
      malformed++
      continue
    }
    if (typeof row?.session !== 'string' || typeof row.event !== 'string') {
      malformed++
      continue
    }
    if (selected !== undefined && row.session !== selected) continue
    if (!sessions.has(row.session)) sessions.set(row.session, session())
    sessions.get(row.session).add(row)
  }
  if (!sessions.size) throw new Error('No matching session')
  console.log(JSON.stringify({ malformed, sessions: Array.from(sessions.values(), s => s.report()) }, null, 2))
}

if (!process.argv[2] || process.argv.length > 4) {
  console.error('Usage: node tools/replay.mjs FILE [session]')
  process.exitCode = 1
} else {
  try {
    await main(process.argv[2], process.argv[3])
  } catch {
    console.error('Could not replay log. Check the file and session selection.')
    process.exitCode = 1
  }
}
