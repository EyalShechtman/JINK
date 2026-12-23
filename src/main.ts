import './style.css'
import { createLab } from './lab'
import { Rally, initial, type Frame } from './rally'
import { court } from './view'
import { playSound, unlock } from './sound'
import { record } from './clip'
import { createStats } from './perf'
import { openRemote, type Coach, type Grip, type CourtLog, type SetupLog } from './remote'

const el = (id: string) => document.getElementById(id)!
const canvas = document.querySelector('canvas')!
const view = court(canvas)
const idle = initial()
const params = new URLSearchParams(location.search)
const stats = createStats(params)
const seed = params.has('seed')
  ? Number(params.get('seed')) >>> 0
  : crypto.getRandomValues(new Uint32Array(1))[0]
const target = Number(params.get('beat')) >>> 0
let best = 0
try {
  best = Number(localStorage.getItem('jink-best')) >>> 0
} catch {}
el('best').textContent = String(best)
for (const id of ['play', 'cam']) document.getElementById(id)?.setAttribute('hidden', '')
type Phone = {
  grip?: Grip
  gripUntil?: number
  log?: CourtLog
  timeline?: (data: object) => void
  setup?: SetupLog
  promptRetry?: (id: number) => void
  retryId?: number
  connected: boolean
  recalibrate?: boolean
  coach?: Coach
  stop?: () => void
}
let retrySequence = 0
let phone: Phone | undefined
let mode: 'home' | 'live' | 'paused' | 'end' | 'replay' = 'home'
let game = new Rally(seed)
let muted = false
let feedback = '',
  until = 0
let history: Frame[] = []
let cursor = 0
let finishClip: ReturnType<typeof record> | undefined
const canRecord = typeof MediaRecorder !== 'undefined' && typeof canvas.captureStream === 'function'
el('clip').hidden = !canRecord
function contactMs() {
  return game.incoming ? Math.round(game.remaining * 1000) : undefined
}

// Measure actual draws, including stalls longer than the simulation's dt cap.
let draws = 0, drawStart = 0, lastDraw = 0, maxGap = 0
let nextSample = 0
function logDraw(now: number, log: CourtLog) {
  if (!draws) drawStart = lastDraw = now
  maxGap = Math.max(maxGap, now - lastDraw)
  lastDraw = now
  draws++
  const elapsed = now - drawStart
  if (elapsed < 1000) return
  log({ event: 'frame', mode, score: game.frame.score,
    fps: Math.round((draws - 1) * 1000 / elapsed), gap: Math.round(maxGap) })
  drawStart = now
  draws = 1
  maxGap = 0
}
function screen(next: typeof mode) {
  stats?.reset()
  mode = next
  draws = maxGap = 0
  nextSample = 0
  if (next === 'paused' || next === 'replay') {
    phone?.log?.({ event: 'state', outcome: next, mode, score: game.frame.score })
  }
  el('menu').hidden = mode === 'live' || mode === 'replay'
  el('pause').hidden = mode !== 'live'
  el('exit').hidden = mode !== 'replay'
  el('cue').hidden = mode !== 'live'
  el('status').hidden = el('menu').hidden
  phonePrompt()
}
function start() {
  if (!muted) unlock()
  if (mode !== 'paused') {
    game = new Rally(seed)
    view.reset()
    history = []
    until = 0
    el('link').hidden = true
    el('share').textContent = 'Copy challenge'
  }
  phone?.setup?.('start', phone.coach?.hand)
  screen('live')
  updateCue()
}
function pause() {
  if (mode !== 'live') return
  view.reset()
  screen('paused')
}
function end() {
  const score = game.frame.score
  screen('end')
  el('headline').textContent =
    score > best ? 'New personal best!' : target && score > target ? 'Challenge won!' : 'Rally over'
  el('total').textContent = score + (score === 1 ? ' return' : ' returns')
  if (score > best) {
    best = score
    el('best').textContent = String(best)
    try {
      localStorage.setItem('jink-best', String(best))
    } catch {}
  }
}
el('pause').onclick = pause
el('audio').onclick = () => {
  muted = !muted
  if (!muted) unlock()
  el('audio').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
  el('waves').setAttribute('d', muted ? 'M17 9l5 6m0-6-5 6' : 'M16 9q3 3 0 6m3-9q6 6 0 12')
}
el('share').onclick = async () => {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('seed', String(seed))
  url.searchParams.set('beat', String(game.frame.score))
  try {
    await navigator.clipboard.writeText(url.href)
    el('share').textContent = 'Link copied!'
  } catch {
    const input = el('link') as HTMLInputElement
    input.hidden = false
    input.value = url.href
    input.select()
  }
}
function replay(save: boolean) {
  const failed = () => {
    el('clip').hidden = true
    el('status').textContent = 'Clip recording unavailable'
  }
  if (save) {
    try {
      finishClip = record(canvas, failed)
    } catch {
      failed()
      return
    }
  }
  cursor = 0
  view.reset()
  screen('replay')
  el('exit').textContent = save ? 'Cancel recording' : 'End replay'
}
function leaveReplay(save = false) {
  finishClip?.(save)
  finishClip = undefined
  view.reset()
  screen('end')
  el('score').textContent = String(game.frame.score)
}
el('replay').onclick = () => replay(false)
el('clip').onclick = () => replay(true)
el('exit').onclick = () => leaveReplay()
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (phone) phone.grip = undefined
    pause()
    if (mode === 'replay') leaveReplay()
  }
  phonePrompt()
})
const corrections = {
  sensor: 'Check motion access on your phone.',
  orientation: 'Check orientation access on your phone.',
  upright: 'Point the top edge at the laptop, glass left.',
  still: 'Hold steady until the bar fills on your phone.',
  weak: 'Make a short, firmer swing.',
  similar: 'Swing across from the opposite side.',
  rest: 'Return to the starting grip, glass left.',
  face: 'Turn the screen or case toward the laptop at contact.',
}
const lab = createLab(corrections)
let inLab = false
function setLab(active: boolean) {
  if (inLab === active) return
  if (active) {
    if (mode === 'replay') leaveReplay()
    pause()
  }
  phone?.setup?.(active ? 'labEnter' : 'labExit')
  inLab = active
  lab.clear()
  el('lab').hidden = !active
  el('court').hidden = active
  if (phone) {
    phone.grip = undefined
    phone.coach = undefined
    phone.recalibrate = true
  }
  phonePrompt()
}
el('labDisconnect').onclick = () => disconnect()

let fixUntil = 0
let fixStage = ''
function guide({ stage, hand, face }: Coach, reason: Coach['reason']) {
  if (stage === 'ready') return
  const fromRight = (stage === 'forehand') === (hand === 'right')
  const side = fromRight ? 'right' : 'left'
  const targetFace = fromRight ? 'screen' : 'case'
  const step = ['neutral', 'edge', 'forehand', 'backhand'].indexOf(stage) + 1
  const title = { neutral: 'Screen toward you', edge: 'Tip toward laptop',
    forehand: 'Forehand', backhand: 'Backhand' }
  el('coach').setAttribute('data-pose', stage === 'neutral' || stage === 'edge' ? stage : targetFace)
  el('step').textContent = (mode === 'paused' ? 'Paused · ' : '') + step + ' / 4 · ' + hand + ' hand'
  el('instruction').textContent = title[stage]
  el('detail').textContent = stage === 'neutral'
    ? 'Face the laptop. Hold upright for about 1 second, case toward the laptop. Watch the bar on your phone.'
    : stage === 'edge'
      ? 'Lower the top edge toward the laptop, glass to your left. Hold steady.'
      : 'Practice hitting straight ahead. Swing from your ' + side + ' with the ' +
        targetFace + ' facing the laptop at contact.'
  el('observed').textContent = face ? 'Facing laptop · ' + face : ''
  if ((!reason || reason === 'rest') && performance.now() < fixUntil) return
  el('fix').textContent = reason === 'face'
    ? stage === 'edge' ? 'Turn the glass to your left and hold steady.'
      : 'Turn the ' + targetFace + ' toward the laptop as you swing.'
    : reason === 'upright' && stage === 'neutral' ? 'Hold upright with the top edge up.'
    : reason ? corrections[reason]
    : stage === 'neutral' ? 'If prompted, choose Start practice on your phone.'
    : stage === 'edge' ? 'Keep a firm grip and give yourself room.'
    : 'Swing naturally through the ball.'
}
function phonePrompt(message = '', fresh = false) {
  const connected = phone?.connected ?? false
  const coach = phone?.coach
  // Only a fresh, visible start or results screen accepts the simpler gesture.
  const retry = connected && coach?.stage === 'ready' && (mode === 'home' || mode === 'end') && !document.hidden && !inLab
  if (phone && retry !== !!phone.retryId) {
    phone.retryId = retry ? ++retrySequence : undefined
    phone.promptRetry?.(phone.retryId ?? 0)
  }
  const training = connected && !!coach && coach.stage !== 'ready' && mode !== 'replay'
  el('coach').hidden = !training
  el('result').hidden = mode !== 'end' || training
  el('poster').hidden = mode !== 'home' || connected
  el('hint').hidden = training
  el('phone').querySelector('span')!.textContent = connected ? 'Disconnect' : 'Pair phone'
  el('phone').setAttribute('aria-pressed', String(connected))
  const prefix = mode === 'paused' ? 'Paused · ' : target ? 'Beat ' + target + ' returns · ' : ''
  const action = mode === 'paused' ? 'resume' : mode === 'end' ? 'play again' : 'start'
  el('hint').textContent = prefix + (!connected
    ? 'Laptop or desktop + phone required. Scan the QR code to practice.'
    : retry ? 'One short swing, either direction. Any phone angle.'
    : 'Swing as you practiced to hit straight. As you swing, turn the striking face left or right at contact.')
  el('status').textContent = !connected ? message : !coach ? 'Waiting for phone…' : training ? '' : 'Swing to ' + action
  const stage = coach ? coach.stage + coach.hand : ''
  if (stage !== fixStage || mode === 'replay') {
    fixUntil = 0
    fixStage = stage
    el('liveFix').textContent = ''
  }
  const reason = coach?.reason === 'still' && coach.stage !== 'neutral' ? undefined : coach?.reason
  // Keep a rejected stroke readable through rearming. Sensor warnings clear on recovery.
  if (fresh && reason !== 'rest') {
    const rejected = reason === 'weak' || reason === 'similar' ||
      (reason === 'face' && coach?.stage !== 'edge')
    fixUntil = rejected ? performance.now() + 1300 : 0
  }
  if (training && coach) guide(coach, reason)
  if (coach?.stage === 'ready' && mode !== 'replay' && (!retry || reason === 'sensor' || reason === 'orientation')) {
    if (reason && reason !== 'rest') el('liveFix').textContent = corrections[reason]
    else if (performance.now() >= fixUntil) el('liveFix').textContent = ''
  } else el('liveFix').textContent = ''
}
function disconnect(message = '') {
  if (!inLab) phone?.log?.({ event: 'state', outcome: 'disconnected', mode, score: game.frame.score })
  pause()
  setLab(false)
  const previous = phone
  phone = undefined
  previous?.stop?.()
  phonePrompt(message)
}
el('phone').onclick = () => {
  if (phone) return disconnect()
  if (!window.isSecureContext) {
    phonePrompt('Open the court over trusted HTTPS to use phone motion.')
    return
  }
  if (!muted) unlock()
  const current: Phone = { connected: false }
  phone = current
  phonePrompt('Allow motion and hold your phone upright and still.')
  let pending: { seq: number; shot: NonNullable<Rally['queued']> } | undefined
  current.stop = openRemote((aim, spin, power, stroke, hand, seq) => {
    if (inLab || current !== phone) return
    const blocked = current.coach?.stage !== 'ready' ? 'training'
      : current.coach.hand !== hand ? 'wrongHand' : document.hidden ? 'hidden'
      : mode === 'replay' ? 'replay' : undefined
    current.log?.({ event: 'receive', mode, score: game.frame.score, hand, stroke,
      msToContact: mode === 'live' ? contactMs() : undefined,
      outcome: blocked ?? (mode === 'paused' ? 'resume' : mode !== 'live' ? 'serve'
        : game.missed ? 'expired' : !game.incoming ? 'outgoing' : game.queued ? 'duplicate'
        : !game.ready ? 'early' : game.remaining <= 0 ? 'late' : 'queued') })
    if (blocked || !current.coach) return
    current.coach = { ...current.coach, reason: undefined }
    fixUntil = 0
    el('liveFix').textContent = ''
    if (mode === 'live') {
      const accepting = game.ready
      game.swing(aim, spin, power, stroke, hand)
      if (accepting && game.queued && seq !== undefined) pending = { seq, shot: game.queued }
    } else start()
  }, (message, log, setup, timeline, promptRetry) => {
    if (current !== phone) return
    if (message !== 'Phone connected') return disconnect(message)
    current.connected = true
    current.promptRetry = promptRetry
    current.log = log
    current.timeline = timeline
    current.setup = setup
    log?.({ event: 'state', outcome: 'enabled', mode, score: game.frame.score })
    phonePrompt()
  }, coach => {
    if (current !== phone || !current.connected || inLab) return
    if (current.recalibrate && coach.stage !== 'neutral') return
    current.recalibrate = false
    if (coach.stage !== 'ready' || coach.hand !== current.grip?.hand) current.grip = undefined
    current.coach = coach
    if (coach.stage !== 'ready') pause()
    phonePrompt('', true)
  }, message => {
    if (current !== phone || !current.connected) return
    if (message.type === 'retry') {
      if ((mode !== 'end' && mode !== 'home') || inLab || document.hidden || current.coach?.stage !== 'ready' ||
          !current.retryId || message.id !== current.retryId) return
      current.log?.({ event: 'receive', mode, score: game.frame.score, outcome: 'serve' })
      start()
    } else if (message.type === 'lab') setLab(message.active)
    else if (inLab) lab.sample(message)
  }, grip => {
    if (current !== phone || !current.connected || inLab || document.hidden || mode === 'replay'
      || current.coach?.stage !== 'ready' || current.coach.hand !== grip.hand) return
    current.grip = grip
    // Allow two missed 250 ms refreshes before returning to the default pose.
    current.gripUntil = performance.now() + 750
  }, false, (aim, seq) => {
    if (current !== phone || mode !== 'live' || inLab || document.hidden ||
        current.coach?.stage !== 'ready' || current.coach.hand !== game.frame.hand ||
        !pending || pending.seq !== seq || pending.shot !== game.queued) return
    pending.shot.aim = aim
    pending = undefined
  })
}
phonePrompt()
window.addEventListener('pagehide', () => disconnect())

function strokeLabel(f: Frame) {
  return (f.stroke === 'backhand' ? 'Backhand' : 'Forehand') + ' · ' + Math.round(f.power * 100) + '%'
}
function updateCue() {
  const f = game.frame
  const cue = el('cue')
  const message = game.missed
    ? 'Miss'
    : game.queued
      ? strokeLabel(f)
      : game.ready
        ? 'Swing!'
        : f.time < until
          ? feedback
          : game.incoming
            ? 'Get ready…'
            : 'Nice return!'
  if (cue.textContent !== message) {
    cue.textContent = message
    if (game.ready || message === 'Get ready…') {
      phone?.log?.({ event: 'cue', outcome: game.ready ? 'ready' : 'incoming',
        mode, score: f.score, msToContact: contactMs() })
    }
  }
  cue.classList.toggle('hot', game.ready)
}
function effects(f: Frame) {
  if (!muted && f.effect) playSound(f.effect, f.score)
  if (f.effect === 'early' || f.effect === 'hit' || f.effect === 'perfect') {
    const result = f.effect === 'early' ? 'Too early' : f.effect === 'perfect' ? 'Perfect!' :
      f.spin > 0.3 ? 'Topspin' : f.spin < -0.3 ? 'Slice' : ''
    feedback = result ? result + ' · ' + strokeLabel(f) : strokeLabel(f)
    until = f.time + 0.85
  }
  if (el('score').textContent !== String(f.score)) el('score').textContent = String(f.score)
}
const tick = 1 / 60
// Allow for rAF timestamp rounding. Subtract the full tick so any debt carries over.
const tickThreshold = tick - 0.0005
let last = performance.now(),
  bank = 0
function animate(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  requestAnimationFrame(animate)
  if (inLab) return lab.tick(now)
  if (fixUntil && now >= fixUntil) {
    fixUntil = 0
    phonePrompt()
  }
  if (mode === 'paused' || mode === 'end') return
  if (phone?.gripUntil && now >= phone.gripUntil) {
    phone.grip = undefined
    phone.gripUntil = undefined
  }
  if (mode === 'home') {
    idle.time += dt
    idle.y = 1.32 + Math.sin(idle.time * 3) * 0.14
    view.draw({ ...idle, grip: phone?.grip }, dt, false)
    stats?.rendered(now)
    return
  }
  bank += dt
  if (bank < tickThreshold) return
  let simulated = 0
  let frame: Frame | undefined,
    effect: Frame['effect'] = null
  while (bank >= tickThreshold) {
    bank -= tick
    simulated += tick
    if (mode === 'replay') {
      if (cursor >= history.length) {
        leaveReplay(true)
        return
      }
      frame = history[cursor++]
    } else {
      game.step(tick)
      frame = { ...game.frame, grip: phone?.grip }
      history.push(frame)
      if (history.length > 480) history.shift()
      game.frame.effect = null
      const outcome = frame.effect
      if (outcome === 'miss' || outcome === 'hit' || outcome === 'perfect' || outcome === 'early') {
        phone?.log?.({ event: 'result', outcome, mode, score: frame.score,
          aim: outcome === 'hit' || outcome === 'perfect' ? game.lastAim : undefined,
          msToContact: contactMs(), hand: outcome === 'miss' ? undefined : frame.hand,
          stroke: outcome === 'miss' ? undefined : frame.stroke })
      }
    }
    effects(frame)
    effect = frame.effect ?? effect
  }
  if (frame) {
    view.draw({ ...frame, effect }, simulated, true)
    stats?.rendered(now)
    if (phone?.log && mode === 'live') logDraw(now, phone.log)
    if (phone?.timeline && mode === 'live' && (effect || now >= nextSample)) {
      const positions = view.positions()
      if (positions) phone.timeline({
        event: 'timeline', mode, score: frame.score, simMs: Math.round(frame.time * 1000),
        incoming: game.incoming, msToContact: contactMs(), outcome: effect ?? undefined, ...positions,
      })
      // Extra impact draws leave the regular cadence intact. Skip missed intervals after stalls.
      if (now >= nextSample) {
        if (!nextSample || now - nextSample >= 100) nextSample = now
        nextSample += 100
      }
    }
  }
  if (mode === 'live') {
    updateCue()
    if (game.missed && game.remaining < -0.38) end()
  }
}
requestAnimationFrame(animate)
