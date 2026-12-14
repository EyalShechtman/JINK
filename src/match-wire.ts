import type { Frame } from './rally'

export type Seat = 0 | 1
export type Sport = 'tennis' | 'table'
export type Stage = 'scan' | 'neutral' | 'edge' | 'forehand' | 'backhand' | 'ready' | 'away' | 'again'
export type Shot = { type: 'swing'; aim: number; spin: number; power: number; hand: Frame['hand']; stroke: Frame['stroke']; seq: number }
export type Input = Shot | { type: 'refine'; aim: number; seq: number }
export type Presence = { type: 'seat'; stage: Stage; grip?: Frame['grip'] }
export type Snapshot = {
  type: 'court'; sport: Sport; stage: Stage; countdown: number; frames: [Frame, Frame]
  turn: Seat; ready: boolean; scores: [number, number]; rally: number
  phase: 'lobby' | 'rally' | 'point' | 'over'; winner: Seat | null
}

const num = (x: unknown, max = 1): x is number => typeof x === 'number' && Math.abs(x) <= max
const dict = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const hand = (x: unknown) => x === 'left' || x === 'right'
const stroke = (x: unknown) => x === 'forehand' || x === 'backhand'
const seat = (x: unknown) => x === 0 || x === 1
const stage = (x: unknown) => typeof x === 'string' && ['scan','neutral','edge','forehand','backhand','ready','away','again'].includes(x)
const grip = (x: unknown) => x === undefined || (dict(x) && hand(x.hand) && num(x.side) && num(x.lift) && num(x.roll))

export function isInput(d: unknown): d is Input | Presence {
  if (!dict(d)) return false
  if (d.type === 'seat') return stage(d.stage) && grip(d.grip)
  if (!num(d.aim) || typeof d.seq !== 'number' || !Number.isSafeInteger(d.seq) || d.seq < 0) return false
  return d.type === 'refine' || (d.type === 'swing' && hand(d.hand) && stroke(d.stroke)
    && num(d.spin) && num(d.power) && d.power >= 0)
}

function frame(f: unknown) {
  if (!dict(f) || !hand(f.hand) || !stroke(f.stroke) || !grip(f.grip)) return false
  const impact = f.impact
  if (impact !== undefined && !(dict(impact) && ['x','y','z','playerX'].every(k => num(impact[k], 32)))) return false
  return ['playerX','cpuX','playerSwing','windup','approach','power','cpuSwing','x','y','z','spin'].every(k => num(f[k],32))
    && num(f.time, 100000) && num(f.score, 100000)
    && (f.effect === null || ['hit','perfect','cpu','bounce','miss','early'].includes(f.effect as string))
}

export function isSnapshot(d: unknown): d is Snapshot {
  return dict(d) && d.type === 'court' && (d.sport === 'tennis' || d.sport === 'table')
    && stage(d.stage) && num(d.countdown, 4) && d.countdown >= 0 && seat(d.turn) && typeof d.ready === 'boolean'
    && (d.winner === null || seat(d.winner)) && num(d.rally, 100000)
    && ['lobby','rally','point','over'].includes(d.phase as string)
    && Array.isArray(d.frames) && d.frames.length === 2 && d.frames.every(frame)
    && Array.isArray(d.scores) && d.scores.length === 2 && d.scores.every(x => Number.isInteger(x) && x >= 0 && x <= 5)
}

// Smooth the guest's display between authoritative snapshots. Never interpolate
// a point reset or delay the swing cue and score with the visual interpolation.
export function blend(a: Frame, b: Frame, amount: number): Frame {
  if (amount >= 1 || Math.abs(a.z - b.z) > 5 || a.time > b.time) return b
  const f = { ...b }
  for (const k of ['time','x','y','z','playerX','cpuX','windup','approach','playerSwing','cpuSwing'] as const)
    f[k] = a[k] + (b[k] - a[k]) * amount
  return f
}

// The guest's own phone is already paired to this laptop. Keep the pose
// local while the host remains authoritative for swings, flight and score.
export function tableGuestView(previous: Snapshot | undefined, current: Snapshot,
                               amount: number, grip: Frame['grip']): [Frame, Frame] {
  const [host, guest] = current.frames
  // Do not interpolate a paddle through contact or rewind a bounce after
  // playing its sound. Both athletes must use the same point in time.
  if (!previous || host.effect || guest.effect || previous.phase !== current.phase)
    return [host, { ...guest, grip }]
  return [blend(previous.frames[0], host, amount),
    { ...blend(previous.frames[1], guest, amount), grip }]
}
