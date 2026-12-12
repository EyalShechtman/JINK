export const clamp = (x: number, limit = 1) => Math.max(-limit, Math.min(x, limit))
export type Sound = 'hit' | 'perfect' | 'cpu' | 'bounce' | 'miss' | 'early'
type Stroke = 'forehand' | 'backhand'
type Hand = 'right' | 'left'
export type Frame = {
  time: number
  impact?: { x: number; y: number; z: number; playerX: number }
  playerX: number
  cpuX: number
  playerSwing: number
  windup: number
  approach: number
  stroke: Stroke
  hand: Hand
  grip?: { side: number; lift: number; roll: number; hand: Hand }
  power: number
  cpuSwing: number
  x: number
  y: number
  z: number
  spin: number
  score: number
  effect: Sound | null
}
export const initial = (): Frame => ({
  time: 0,
  playerX: -0.95,
  cpuX: 0.95,
  playerSwing: 0,
  windup: 0,
  approach: 0,
  stroke: 'forehand',
  hand: 'right',
  power: 0.5,
  cpuSwing: 0,
  x: 0,
  y: 1.25,
  z: -9.4,
  spin: 0,
  score: 0,
  effect: null,
})

// From behind the player, positive X is a right-handed forehand.
export function strokeSide(f: Pick<Frame, 'hand' | 'stroke'>) {
  return (f.hand === 'right' ? 1 : -1) * (f.stroke === 'forehand' ? 1 : -1)
}

// Each shot has a fixed contact point on either end and one court bounce.
// Solve two parabolas through those points. Spin changes arc, kick and pace.
export class Rally {
  frame = initial()
  incoming = true
  missed = false
  elapsed = 0
  duration = 1.65
  bounce = 0.75
  startZ = -9.4
  startY = 1.25
  start = 0
  target = 0
  lastAim = 0
  origin = 0
  private stepLead = 0
  seed: number
  queued?: { aim: number; spin: number; perfect: boolean; lead: number }
  constructor(seed: number) {
    this.seed = seed
    this.serve()
  }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 2147483648 - 1
  }
  get remaining() {
    return this.duration - this.elapsed
  }
  get window() {
    // Allow a gesture completed just ahead of the cue. Perfect timing stays fixed.
    return Math.max(0.31, 0.59 - this.frame.score * 0.018) + this.assist + 0.085
  }
  // Fade the extra time over the first five returns.
  get assist() {
    return Math.max(0, 5 - this.frame.score) * 0.02
  }
  get grace() {
    return 0.18 + this.assist
  }
  get ready() {
    return this.incoming && !this.queued && this.remaining <= this.window && !this.missed
  }
  serve() {
    const f = this.frame
    const level = Math.min(1, f.score / 18)
    this.incoming = true
    f.impact = undefined
    this.target = this.random() * (2.5 + 1.25 * level) + 0.65
    this.origin = f.playerX
    f.spin = this.random() * level
    this.duration = 1.65 - 0.68 * level + this.random() * 0.12 * level
    f.cpuSwing = 1
    f.effect = 'cpu'
    this.launch()
  }
  launch() {
    this.elapsed = 0
    this.start = this.frame.x
    this.startZ = this.frame.z
    this.startY = this.frame.y
    this.bounce = 0.74 - 0.05 * this.frame.spin
  }
  swing(aim: number, spin: number, power = 0.5, stroke: Stroke = 'forehand', hand: Hand = 'right') {
    if (!this.incoming || this.missed || this.queued) return
    const f = this.frame
    f.hand = hand
    f.stroke = stroke
    f.power = Math.max(0, Math.min(1, power))
    if (!this.ready) {
      this.frame.playerSwing = 0.7
      this.frame.effect = 'early'
      return
    }
    f.playerSwing = 0
    f.windup = 0.55
    this.queued = {
      lead: this.remaining,
      aim: clamp(aim),
      spin: clamp(spin),
      perfect: Math.abs(this.remaining - 0.09) < 0.13,
    }
    if (this.remaining <= 0) this.returnBall()
  }
  // Give the last side step at least 180 ms. For very short leads the
  // player finishes moving through the stroke instead of jumping at receipt.
  private sideStep(age: number, lead: number) {
    const progress = Math.min(1, age / Math.max(0.18, lead))
    return -0.95 * strokeSide(this.frame) * progress ** 2 * (3 - 2 * progress)
  }
  returnBall() {
    const { aim, spin, perfect, lead } = this.queued!
    this.queued = undefined
    const f = this.frame
    this.incoming = false
    f.score++
    f.effect = perfect ? 'perfect' : 'hit'
    f.windup = 0
    f.approach = 0
    f.playerSwing = 1
    this.stepLead = Math.max(0, lead)
    if (lead > 0) f.playerX = f.x + this.sideStep(lead, lead)
    f.impact = { x: f.x, y: f.y, z: f.z, playerX: f.playerX }
    f.spin = spin
    this.lastAim = aim
    // Square goes straight down the line. Scale the angle by the room
    // from this impact to the chosen sideline, leaving the CPU in reach.
    this.target = f.x + (Math.sign(aim) * 4.6 - f.x) * Math.abs(aim)
    this.origin = f.cpuX
    const pace = 1.32 - 0.022 * Math.min(f.score, 15)
    this.duration = pace - spin * 0.12 - (perfect ? 0.09 : 0) - (f.power - 0.5) * 0.24
    this.launch()
  }
  step(dt: number) {
    const f = this.frame
    f.time += dt
    f.playerSwing = Math.max(0, f.playerSwing - dt / 0.35)
    f.cpuSwing = Math.max(0, f.cpuSwing - dt / 0.35)
    const last = this.elapsed / this.duration
    this.elapsed += dt
    const u = this.elapsed / this.duration
    // Slow through contact while a swing may be in transit. On a miss,
    // resume full speed without skipping the distance already travelled.
    const late = this.incoming && !this.queued ? Math.max(0, -this.remaining) : 0
    const t = Math.min(1, u) + (late - 0.8 * Math.min(late, this.grace)) / this.duration
    const b = this.bounce
    if (last < b && t >= b) f.effect = 'bounce'
    const run = Math.min(1, t / 0.89)
    // Approach centrally until the phone identifies the hitting side.
    let offset = this.incoming ? 0 : 0.95
    if (this.queued) {
      const lead = this.queued.lead
      offset = this.sideStep(lead - this.remaining, lead)
      // Blend into the contact pose over the last 120 ms, even for short leads.
      f.approach = 1 - Math.max(0, Math.min(1, this.remaining / Math.min(lead, 0.12)))
      // React on receipt, then relax the backswing while a long lead counts down.
      const age = lead - this.remaining
      f.windup = (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, age / 0.16))) * (1 - f.approach)
    }
    const feet = this.origin + (this.target + offset - this.origin) * run * run * (3 - 2 * run)
    if (this.incoming) f.playerX = feet
    else {
      f.cpuX = feet
      if (f.impact && this.stepLead < 0.18) {
        f.playerX = f.impact.playerX + this.sideStep(this.stepLead + this.elapsed, this.stepLead)
          - this.sideStep(this.stepLead, this.stepLead)
      }
    }
    // Keep the outgoing heading constant through the bounce.
    f.x = this.start + (this.target - this.start) * t
    if (this.incoming) f.x += f.spin * Math.sin(t * Math.PI) * 0.65
    // Launch from the actual point of a late hit, including depth and height.
    const endZ = this.incoming ? 9.4 : -9.4
    f.z = this.startZ + (endZ - this.startZ) * t
    const p = t < b ? t / b : (t - b) / (1 - b)
    f.y =
      0.18 +
      (t < b
        ? (1 - p) * (this.startY - 0.18) + (8.6 - f.spin * 1.3) * p * (1 - p)
        : 1.07 * p + (1.55 + f.spin * 0.76) * p * (1 - p))
    if (u < 1 || this.missed) return
    if (!this.incoming) this.serve()
    else if (this.queued) this.returnBall()
    else if (this.remaining < -this.grace) {
      this.missed = true
      f.effect = 'miss'
    }
  }
}
