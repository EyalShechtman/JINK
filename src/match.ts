import { clamp, initial, strokeSide, type Frame } from './rally.ts'

type Player = 0 | 1
const other = (p: Player) => p === 0 ? 1 : 0
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

// Each flight is solved in the receiver's coordinates. Rotate the court
// half a turn for the hitter, keeping each player's grip and pose local.
export class Match {
  frames: [Frame, Frame] = [initial(), initial()]
  scores: [number, number] = [0, 0]
  turn: Player = 0
  phase: 'rally' | 'point' | 'over' = 'rally'
  winner: Player | null = null
  rally = 0
  private table: boolean
  private solo: boolean
  private elapsed = 0
  private duration = 0
  private origin = 0
  private start = { x: 0, y: 1.25, z: -9.4 }
  private target = 0
  private queued?: { aim: number; spin: number; lead: number }
  private correction = 0
  private correctionTime = 0
  private reach = Infinity
  private recovery = 0
  private botMiss = false
  private missAge = 0
  private missStart = { x: 0, y: 0, z: 0 }

  constructor(sport: 'tennis' | 'table', solo = false) {
    this.table = sport === 'table'
    this.solo = solo
    this.serve()
  }

  private get remaining() { return this.duration - this.elapsed }
  get ready() {
    return this.phase === 'rally' && !this.queued && this.remaining <= (this.table ? 0.48 : 0.65)
  }

  private mirror() {
    const a = this.frames[this.turn]
    const b = this.frames[other(this.turn)]
    b.x = -a.x
    b.z = -a.z
    b.y = a.y
    b.spin = a.spin
    a.cpuX = -b.playerX
    b.cpuX = -a.playerX
    a.cpuSwing = b.playerSwing
    b.cpuSwing = a.playerSwing
  }

  private serve() {
    const point = this.scores[0] + this.scores[1]
    this.turn = point % 2 === 0 ? 0 : 1
    this.phase = 'rally'
    this.rally = 0
    this.botMiss = false
    this.queued = undefined
    for (const f of this.frames) {
      Object.assign(f, initial(), { time: f.time, hand: f.hand, impact: undefined })
      f.playerX = -0.95 * strokeSide(f)
    }
    const receiver = this.frames[this.turn]
    receiver.effect = 'cpu'
    this.frames[other(this.turn)].playerSwing = 1
    this.target = Math.sin(point * 2.4) * 2.6
    this.launch(this.table ? 1.12 : 1.62)
  }

  private launch(duration: number) {
    const { x, y, z, playerX } = this.frames[this.turn]
    this.start = { x, y, z }
    this.correction = 0
    this.origin = playerX
    this.recovery = this.frames[other(this.turn)].playerX
    this.duration = duration
    this.elapsed = 0
    // Give the CPU a reaction delay and a finite lateral travel budget.
    // A late aim refinement must still be able to wrong-foot it.
    this.reach = this.solo && this.turn === 1 && this.table
      ? (duration - .16) * (4 + Math.random() * 10) : Infinity
    this.mirror()
  }

  swing(player: Player, aim: number, spin: number, power: number,
        stroke: Frame['stroke'], hand: Frame['hand']) {
    if (this.solo && player === 1) return
    this.prepare(player, aim, spin, power, stroke, hand)
  }

  private prepare(player: Player, aim: number, spin: number, power: number,
                  stroke: Frame['stroke'], hand: Frame['hand']) {
    if (this.phase !== 'rally' || player !== this.turn || this.queued) return
    const f = this.frames[player]
    f.stroke = stroke
    f.hand = hand
    f.power = Math.max(0, Math.min(1, power))
    if (!this.ready) {
      f.effect = 'early'
      f.playerSwing = 0.7
    } else {
      this.queued = { aim: clamp(aim), spin: clamp(spin), lead: this.remaining }
      f.playerSwing = 0
      f.windup = this.table ? 0 : 0.55
      if (this.remaining <= 0) this.hit()
    }
    this.mirror()
  }

  refine(player: Player, aim: number) {
    if (this.phase !== 'rally' || (this.solo && player === 1)) return
    if (player === this.turn && this.queued) this.queued.aim = clamp(aim)
    else if (player !== this.turn && this.rally && this.elapsed < 0.12) {
      const before = this.target
      this.aim(clamp(aim))
      // A phone can refine direction after launch. Preserve the ball's
      // current position and ease onto the corrected line before the net.
      if (this.table) {
        this.correction = this.offset() + (before - this.target) * this.elapsed / this.duration
        this.correctionTime = this.elapsed
      }
    }
  }

  private offset() {
    return this.correction * (1 - smooth((this.elapsed - this.correctionTime) / .14))
  }

  private aim(aim: number) {
    // Straight stays in the same lane. Hitter's right is receiver's left.
    this.target = this.start.x * (1 - Math.abs(aim)) - 4.6 * aim
  }

  private hit() {
    const { aim, spin, lead } = this.queued!
    this.queued = undefined
    const f = this.frames[this.turn]
    const perfect = Math.abs(lead - 0.09) < 0.13
    f.effect = perfect ? 'perfect' : 'hit'
    f.windup = f.approach = 0
    f.playerSwing = 1
    f.impact = { x: f.x, y: f.y, z: f.z, playerX: f.playerX }
    this.turn = other(this.turn)
    const receiver = this.frames[this.turn]
    receiver.effect = 'cpu'
    receiver.impact = undefined
    receiver.spin = spin
    f.score = receiver.score = ++this.rally
    const pace = (this.table ? 0.98 : 1.37) - Math.min(10, this.rally) * 0.014
    this.launch(pace - spin * 0.07 - (perfect ? 0.06 : 0) - (f.power - 0.5) * 0.2)
    this.aim(aim)
    this.botMiss = !this.table && this.solo && this.turn === 1 && Math.random() <
      Math.min(0.65, 0.025 * this.rally + 0.12 * Math.abs(aim) + 0.06 * f.power)
  }

  step(dt: number) {
    // Bound contact overshoot on slow frames and after a network stall.
    while (dt > 0) {
      if (this.phase === 'over') {
        if (this.table && this.missAge < .55) {
          for (const f of this.frames) f.time += dt
          this.playMiss(dt)
        }
        return
      }
      const slice = Math.min(dt, 1 / 60)
      this.advance(slice)
      dt -= slice
    }
  }

  // Carry the ball off the table during the score banner, including match point.
  private playMiss(dt: number) {
    const f = this.frames[this.turn]
    this.missAge += dt
    const t = Math.min(.55, this.missAge)
    f.z = this.missStart.z + 18.8 * t / this.duration
    f.x = this.missStart.x + (this.target - this.start.x) * t / this.duration
    f.y = Math.max(-2.43, this.missStart.y - 19 * t*t)
    this.mirror()
  }

  private advance(dt: number) {
    this.elapsed += dt
    for (const f of this.frames) {
      f.time += dt
      f.playerSwing = Math.max(0, f.playerSwing - dt / 0.35)
    }
    if (this.phase === 'point') {
      if (this.elapsed >= 1) this.serve()
      else if (this.table) this.playMiss(dt)
      else this.mirror()
      return
    }
    const bot = this.solo && this.turn === 1
    if (this.table) {
      // Recover towards centre after the drive, leaving the follow-through intact.
      const hitter = this.frames[other(this.turn)]
      hitter.playerX = this.recovery * (1 - .7 * smooth((this.elapsed-.25)/.55))
      if (bot && this.elapsed >= .16) {
        this.frames[1].stroke = this.target < 0 ? 'backhand' : 'forehand'
      }
    }
    const travel = this.target - this.origin
    const reachable = Math.abs(travel) <= this.reach
    if (bot && reachable && !this.botMiss && !this.queued && this.remaining <= 0.25) {
      this.prepare(1, Math.random() * 1.6 - 0.8, Math.random() - 0.5, 0.5,
        this.target < 0 ? 'backhand' : 'forehand', 'right')
    }

    const f = this.frames[this.turn]
    // Ease past contact while waiting for a delayed phone gesture.
    const t = (this.elapsed - Math.max(0, -this.remaining) * 0.82) / this.duration
    const first = this.table && !this.rally ? 0.24 : 0
    const bounce = (this.table ? 0.7 : 0.75) - 0.04 * f.spin
    const crossed = (at: number) => this.elapsed - dt < at * this.duration && this.elapsed >= at * this.duration
    if ((first && crossed(first)) || crossed(bounce)) {
      for (const frame of this.frames) frame.effect = 'bounce'
    }
    f.x = this.start.x + (this.target - this.start.x) * t + f.spin * Math.sin(Math.PI * t) * 0.55
    f.z = this.start.z + (9.4 - this.start.z) * t
    if (this.table) {
      // Solve each flight through its endpoints. The same curvature on
      // both sides of a bounce keeps gravity consistent within the shot.
      const from = t < first ? 0 : t < bounce ? first : bounce
      const to = t < first ? first : t < bounce ? bounce : 1
      const u = (t - from) / (to - from)
      const height = from === 0 ? this.start.y - .18 : 0
      // Late contact moves the launch point behind the edge. Keep the
      // bottom of the ball clear of the net even on a flat topspin drive.
      const net = -this.start.z / (9.4 - this.start.z)
      const clearance = (1.15 - (this.start.y-.18)*(1-net/bounce)) / (net*(bounce-net))
      const gravity = first ? 23 : Math.max(clearance, 12.6 - 2.4 * f.spin)
      f.y = .18 + height * (1-u) + (to === 1 ? 1.07*u : 0) + gravity * (t-from) * (to-t)
      // Keep sidespin inside the sideline even on consecutive wide shots.
      f.x = clamp(f.x + this.offset(), 4.8)
    } else if (t < bounce) {
      const p = t / bounce
      f.y = 0.18 + (1 - p) * (this.start.y - 0.18) + (8.6 - f.spin * 1.3) * p * (1 - p)
    } else {
      const p = (t - bounce) / (1 - bounce)
      f.y = 0.18 + 1.07 * p + (1.55 + f.spin * 0.76) * p * (1 - p)
    }

    const reaction = bot && this.table ? .16 / this.duration : 0
    f.playerX = this.origin + clamp(travel, this.reach) * smooth((t-reaction) / (.89-reaction))
    if (this.queued) {
      const age = this.queued.lead - this.remaining
      f.playerX -= 0.95 * strokeSide(f) * smooth(age / Math.max(0.18, this.queued.lead))
      f.approach = smooth(1 - this.remaining / Math.min(0.12, this.queued.lead))
      f.windup = this.table
        ? smooth(age / .09) * (1 - f.approach)
        : (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, age / 0.16))) * (1 - f.approach)
    }
    this.mirror()
    if (this.remaining > 0) return
    if (this.queued) this.hit()
    else if (this.remaining < -0.24 || (this.table && bot)) {
      this.missAge = 0
      this.missStart = { x: f.x, y: f.y, z: f.z }
      f.effect = 'miss'
      this.winner = other(this.turn)
      this.phase = ++this.scores[this.winner] === 5 ? 'over' : 'point'
      this.elapsed = 0
    }
  }
}
