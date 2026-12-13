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
  private botMiss = false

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
    this.origin = playerX
    this.duration = duration
    this.elapsed = 0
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
      f.windup = 0.55
      if (this.remaining <= 0) this.hit()
    }
    this.mirror()
  }

  refine(player: Player, aim: number) {
    if (this.phase !== 'rally' || (this.solo && player === 1)) return
    if (player === this.turn && this.queued) this.queued.aim = clamp(aim)
    else if (player !== this.turn && this.rally && this.elapsed < 0.12) {
      this.aim(clamp(aim))
    }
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
    // Give the solo opponent a growing chance to miss a difficult shot.
    this.botMiss = this.solo && this.turn === 1 && Math.random() <
      Math.min(0.65, 0.025 * this.rally + 0.12 * Math.abs(aim) + 0.06 * f.power)
  }

  step(dt: number) {
    // Bound contact overshoot on slow frames and after a network stall.
    while (dt > 0 && this.phase !== 'over') {
      const slice = Math.min(dt, 1 / 60)
      this.advance(slice)
      dt -= slice
    }
  }

  private advance(dt: number) {
    this.elapsed += dt
    for (const f of this.frames) {
      f.time += dt
      f.playerSwing = Math.max(0, f.playerSwing - dt / 0.35)
    }
    if (this.phase === 'point') {
      if (this.elapsed >= 1) this.serve()
      else this.mirror()
      return
    }
    if (this.solo && this.turn === 1 && !this.botMiss && !this.queued && this.remaining <= 0.25) {
      this.prepare(1, Math.random() * 1.6 - 0.8, Math.random() - 0.5, 0.5,
        this.target < 0 ? 'backhand' : 'forehand', 'right')
    }

    const f = this.frames[this.turn]
    // Ease past contact while waiting for a delayed phone gesture.
    const t = (this.elapsed - Math.max(0, -this.remaining) * 0.82) / this.duration
    const first = this.table && !this.rally ? 0.24 : 0
    const bounce = (this.table ? 0.73 : 0.75) - 0.04 * f.spin
    const crossed = (at: number) => this.elapsed - dt < at * this.duration && this.elapsed >= at * this.duration
    if ((first && crossed(first)) || crossed(bounce)) {
      for (const frame of this.frames) frame.effect = 'bounce'
    }
    f.x = this.start.x + (this.target - this.start.x) * t + f.spin * Math.sin(Math.PI * t) * 0.55
    f.z = this.start.z + (9.4 - this.start.z) * t
    if (t < first) {
      const p = t / first
      f.y = 0.18 + (1 - p) * (this.start.y - 0.18 + 0.8 * p)
    } else if (t < bounce) {
      const p = (t - first) / (bounce - first)
      const arc = first ? 5 : (this.table ? 6.4 : 8.6) - f.spin * 1.3
      f.y = 0.18 + (first ? 0 : (1 - p) * (this.start.y - 0.18)) + arc * p * (1 - p)
    } else {
      const p = (t - bounce) / (1 - bounce)
      f.y = 0.18 + 1.07 * p + (1.55 + f.spin * 0.76) * p * (1 - p)
    }

    f.playerX = this.origin + (this.target - this.origin) * smooth(t / 0.89)
    if (this.queued) {
      const age = this.queued.lead - this.remaining
      f.playerX -= 0.95 * strokeSide(f) * smooth(age / Math.max(0.18, this.queued.lead))
      f.approach = smooth(1 - this.remaining / Math.min(0.12, this.queued.lead))
      f.windup = (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, age / 0.16))) * (1 - f.approach)
    }
    this.mirror()
    if (this.remaining > 0) return
    if (this.queued) this.hit()
    else if (this.remaining < -0.24) {
      f.effect = 'miss'
      this.winner = other(this.turn)
      this.phase = ++this.scores[this.winner] === 5 ? 'over' : 'point'
      this.elapsed = 0
    }
  }
}
