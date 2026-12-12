import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { Rally, initial } from '../src/rally.ts'

// Run the real court loop with a deterministic clock and fake browser/relay boundaries.
const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8')
const lab = readFileSync(new URL('../src/lab.ts', import.meta.url), 'utf8')
const script = stripTypeScriptTypes((lab + '\n' + main).replace(/^import .*$/gm, '').replace(/^export /gm, ''))

function court({ legacy = false, secure = true } = {}) {
  const elements = {}
  for (const id of 'court lab labReplay labSource labEnd labDownload labDisconnect labPhone labPhase labHz labReason labOrientation acceleration rotation accelerationTrace rotationTrace accelerationScale rotationScale coach instruction step fix observed detail poster liveFix canvas best hint status menu phone pause result exit cue clip link share audio waves replay headline total score'.split(' ')) {
    elements[id] = {
      style: { setProperty(key, value) { this[key] = value } }, hidden: id === 'lab',
      classList: { toggle() {} },
      querySelector() { return this },
      setAttribute(key, value) { this[key] = value },
    }
  }
  elements.pause.hidden = true
  if (legacy) {
    elements.play = { ...elements.menu }
    elements.cam = { ...elements.menu }
  }
  const downloads = []
  const document = Object.assign(new EventTarget(), {
    createElement: () => ({ click() { downloads.push(this) } }),
    getElementById: id => elements[id],
    querySelector: selector => selector === 'canvas' ? elements.canvas : null,
  })
  const window = Object.assign(new EventTarget(), { isSecureContext: secure })
  let now = 0, animate
  const frames = [], phones = [], shots = [], links = [], sounds = []
  class ObservedRally extends Rally {
    swing(...args) {
      shots.push(args)
      super.swing(...args)
    }
  }
  runInNewContext(script, {
    document, window, URLSearchParams, Blob,
    URL: class extends URL {
      static createObjectURL(blob) { return blob }
      static revokeObjectURL() {}
    },
    setTimeout(fn) { fn() },
    location: { origin: 'https://court.example', pathname: '/', search: '?seed=42&beat=3' },
    navigator: { clipboard: { writeText: url => links.push(url) } },
    performance: { now: () => now },
    requestAnimationFrame(fn) { animate = fn },
    Rally: ObservedRally, initial, createStats() {}, unlock() {}, playSound(effect) { sounds.push(effect) },
    court: () => ({ reset() {}, draw(frame) { frames.push(frame) } }),
    openRemote(send, status, coach, motion, grip, cloud, contact) {
      const phone = { swing: (a, s, p = 1, stroke = 'forehand', hand = 'left', seq) =>
        send(a, s, p, stroke, hand, seq), status, coach, motion, grip, contact }
      phones.push(phone)
      return () => { phone.closed = true }
    },
  })
  function advance(frames) {
    for (let i = 0; i < frames; i++) animate(now += 1000 / 60)
  }
  function localInput() {
    const pointer = { isPrimary: true, button: 0, pointerId: 1 }
    elements.canvas.onpointerdown?.(pointer)
    elements.canvas.onpointerup?.(pointer)
    for (const code of ['Space', 'Escape']) window.dispatchEvent(Object.assign(new Event('keydown'), { code }))
  }
  return { ...elements, frames, document, downloads, phones, shots, links, sounds, advance, localInput }
}

test('only a paired phone starts, returns, resumes and retries', () => {
  const ui = court()
  assert.match(ui.hint.textContent, /Beat 3.*QR.*practice/)
  ui.localInput()
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.swing(1, 0)
  assert.equal(ui.pause.hidden, true)
  phone.status('Phone connected')
  phone.coach({ stage: 'ready', hand: 'left' })
  assert.match(ui.status.textContent, /Swing to start/)
  ui.localInput()
  assert.match(ui.status.textContent, /Swing to start/)
  phone.swing(0, 0)
  assert.equal(ui.pause.hidden, false)
  ui.advance(75)
  assert.equal(ui.cue.textContent, 'Swing!')
  ui.localInput()
  phone.swing(-0.6, 0.5, 0.8, 'backhand', 'left')
  assert.deepEqual(ui.shots, [[-0.6, 0.5, 0.8, 'backhand', 'left']])
  ui.advance(30)
  assert.equal(ui.score.textContent, '1')
  ui.pause.onclick()
  ui.localInput()
  assert.match(ui.status.textContent, /Swing to resume/)
  phone.swing(0, 0)
  ui.advance(250)
  assert.equal(ui.total.textContent, '1 return')
  ui.replay.onclick()
  phone.swing(0, 0)
  assert.equal(ui.exit.hidden, false)
  ui.exit.onclick()
  ui.localInput()
  assert.match(ui.status.textContent, /Swing to play again/)
  phone.swing(0, 0)
  ui.advance(2)
  assert.equal(ui.score.textContent, '0')
  assert.equal(ui.shots.length, 1)
})

test('expiry, hidden court and lost pairing require deliberate recovery', () => {
  const ui = court({ legacy: true })
  assert.equal(ui.play.hidden, '')
  assert.equal(ui.cam.hidden, '')
  ui.phone.onclick()
  ui.phones[0].status('Code expired')
  assert.equal(ui.status.textContent, 'Code expired')
  ui.phone.onclick()
  const phone = ui.phones[1]
  phone.status('Phone connected')
  phone.coach({ stage: 'ready', hand: 'left' })
  phone.swing(0, 0)
  ui.document.hidden = true
  ui.document.dispatchEvent(new Event('visibilitychange'))
  phone.swing(0, 0)
  assert.equal(ui.pause.hidden, true)
  ui.document.hidden = false
  phone.swing(0, 0)
  phone.status('Phone disconnected')
  assert.equal(phone.closed, true)
  phone.swing(0, 0)
  assert.equal(ui.pause.hidden, true)
  ui.phone.onclick()
  ui.phones[2].status('Phone connected')
  ui.phones[2].coach({ stage: 'ready', hand: 'left' })
  phone.swing(0, 0)
  phone.status('Phone disconnected')
  assert.match(ui.status.textContent, /Swing to resume/)
  ui.phones[2].swing(0, 0)
  assert.equal(ui.pause.hidden, false)
})

test('insecure LAN does not offer a fallback controller', () => {
  const ui = court({ secure: false })
  ui.phone.onclick()
  assert.match(ui.status.textContent, /HTTPS/)
  assert.equal(ui.phones.length, 0)
})

test('sound and challenge controls remain independent of swings', async () => {
  const ui = court()
  ui.audio.onclick()
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.status('Phone connected')
  phone.coach({ stage: 'ready', hand: 'left' })
  phone.swing(0, 0)
  ui.advance(75)
  assert.deepEqual(ui.sounds, [])
  ui.audio.onclick()
  phone.swing(0, 0)
  ui.advance(285)
  assert.ok(ui.sounds.includes('hit'))
  await ui.share.onclick()
  assert.deepEqual(ui.links, ['https://court.example/?seed=42&beat=1'])
  assert.equal(ui.shots.length, 1)
  ui.phone.onclick()
  assert.equal(phone.closed, true)
  assert.match(ui.hint.textContent, /QR/)
})

test('recognized swing appears before contact and replays with the same pose and flight', () => {
  const ui = court()
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.status('Phone connected')
  phone.coach({ stage: 'ready', hand: 'left' })
  assert.doesNotMatch(ui.hint.textContent, /tilt/i)
  phone.swing(0, 0)
  ui.advance(75)
  phone.swing(0.65, -0.8, 0.92, 'backhand', 'left')
  ui.advance(1)
  assert.match(ui.cue.textContent, /Backhand · 92%/)
  assert.ok(ui.frames.at(-1).windup > 0)
  ui.advance(30)
  assert.match(ui.cue.textContent, /Slice · Backhand · 92%/)
  ui.advance(250)
  const live = ui.frames.splice(0)
  assert.ok(live.some(f => f.hand === 'left' && f.stroke === 'backhand' && f.playerSwing === 1))
  ui.replay.onclick()
  phone.swing(-1, 1, 0.1, 'forehand', 'right')
  ui.advance(live.length)
  assert.deepEqual(ui.frames, live)
})

for (const hand of ['left', 'right']) {
  test(hand + ' coaching guides each face and suspends play during recenter', () => {
    const ui = court()
    ui.phone.onclick()
    const [phone] = ui.phones
    const swing = () => phone.swing(0, 0, 1, 'forehand', hand)
    phone.status('Phone connected')
    swing()
    assert.equal(ui.pause.hidden, true)
    phone.coach({ stage: 'neutral', hand })
    assert.match(ui.detail.textContent, /1 second/)
    phone.coach({ stage: 'edge', hand })
    assert.match(ui.detail.textContent, /top edge toward the laptop.*glass to your left/)
    for (const stage of ['forehand', 'backhand']) {
      phone.coach({ stage, hand, face: 'edge', reason: 'weak' })
      const screen = (hand === 'right') === (stage === 'forehand')
      assert.equal(ui.coach['data-pose'], screen ? 'screen' : 'case')
      assert.match(ui.detail.textContent, /straight ahead/)
      assert.match(ui.detail.textContent, screen ? /right.*screen/ : /left.*case/)
      assert.match(ui.observed.textContent, /edge/)
      assert.match(ui.fix.textContent, /firmer/)
      swing()
      assert.equal(ui.pause.hidden, true)
    }
    phone.coach({ stage: 'ready', hand })
    assert.equal(ui.coach.hidden, true)
    assert.match(ui.hint.textContent, /One short swing.*Any phone angle/)
    assert.doesNotMatch(ui.hint.textContent, /tip|target|hold/i)
    swing()
    ui.advance(50)
    phone.coach({ stage: 'ready', hand, reason: 'face' })
    assert.equal(ui.pause.hidden, false)
    phone.coach({ stage: 'neutral', hand })
    swing()
    ui.advance(50)
    assert.equal(ui.frames.length, 50)
    assert.equal(ui.coach.hidden, false)
    assert.equal(phone.closed, undefined)
    phone.coach({ stage: 'ready', hand })
    assert.match(ui.status.textContent, /Swing to resume/)
    swing()
    ui.advance(1)
    assert.equal(ui.frames.length, 51)
  })
}

const pose = { type: 'pose', ms: 0, hz: 60, q: [0, 0, 0, 1], a: [3, 4, 0], g: [0, 90, 0], phase: 'moving' }

test('lab requires pairing, freezes the rally and discards stale readiness on exit', () => {
  const ui = court()
  ui.phone.onclick()
  const [phone] = ui.phones
  const lab = active => phone.motion({ type: 'lab', active })
  const ready = () => phone.coach({ stage: 'ready', hand: 'left' })
  lab(true)
  assert.equal(ui.lab.hidden, true)
  phone.status('Phone connected')
  ready()
  phone.swing(0, 0)
  ui.advance(50)
  lab(true)
  assert.equal(ui.court.hidden, true)
  assert.equal(ui.lab.hidden, false)
  ready()
  phone.swing(0, 0)
  ui.advance(150)
  assert.equal(ui.frames.length, 50)
  assert.equal(ui.shots.length, 0)
  lab(false)
  assert.equal(ui.court.hidden, false)
  ready()
  phone.swing(0, 0)
  assert.equal(ui.pause.hidden, true)
  phone.coach({ stage: 'neutral', hand: 'left' })
  assert.equal(ui.coach.hidden, false)
  ready()
  assert.match(ui.status.textContent, /resume/)
  phone.swing(0, 0)
  ui.advance(1)
  assert.equal(ui.frames.length, 51)
  lab(true)
  ui.labDisconnect.onclick()
  lab(true)
  assert.equal(ui.lab.hidden, true)
  assert.equal(phone.closed, true)
})

test('lab before training mirrors pose, plots timed magnitudes and clears stale samples', () => {
  const ui = court()
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.status('Phone connected')
  phone.motion({ type: 'lab', active: true })
  assert.equal(ui.labPhone.hidden, true)
  phone.motion({ ...pose, reason: 'weak' })
  phone.motion({ ...pose, ms: 50 })
  assert.match(ui.labReason.textContent, /firmer/)
  assert.equal(ui.labHz.textContent, '60')
  assert.equal(ui.labPhase.textContent, 'moving')
  assert.equal(ui.acceleration.textContent, '5.0')
  assert.equal(ui.rotation.textContent, '90')
  assert.match(ui.rotationTrace.d, /^M495.*L500/)
  phone.motion({ ...pose, ms: 5200 })
  assert.match(ui.rotationTrace.d, /^M500/)
  ui.advance(62)
  assert.equal(ui.labPhone.hidden, true)
  assert.equal(ui.labHz.textContent, '—')
  assert.equal(ui.rotationTrace.d, '')
  phone.motion(pose)
  assert.equal(ui.labPhone.hidden, false)
  phone.status('Phone disconnected')
  phone.motion(pose)
  assert.equal(ui.lab.hidden, true)
  assert.equal(ui.labPhone.hidden, true)
})

test('brief corrections persist through a quiet sample and clear on timeout or success', () => {
  const ui = court()
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.status('Phone connected')
  const coach = reason => phone.coach({ stage: 'ready', hand: 'left', reason })
  coach('weak')
  assert.equal(ui.liveFix.textContent, '')
  phone.swing(0, 0)
  coach('weak')
  coach('rest')
  ui.advance(50)
  assert.match(ui.liveFix.textContent, /firmer/)
  ui.advance(40)
  assert.equal(ui.liveFix.textContent, '')
  coach('face')
  phone.swing(0, 0)
  assert.equal(ui.liveFix.textContent, '')
})

test('lab cancels replay and ignores poses after returning to training', () => {
  const ui = court()
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.status('Phone connected')
  phone.coach({ stage: 'ready', hand: 'left' })
  phone.swing(0, 0)
  ui.advance(250)
  ui.replay.onclick()
  assert.equal(ui.exit.hidden, false)
  phone.motion({ type: 'lab', active: true })
  assert.equal(ui.exit.hidden, true)
  phone.motion({ type: 'lab', active: false })
  phone.motion(pose)
  assert.equal(ui.labPhone.hidden, true)
  phone.coach({ stage: 'neutral', hand: 'left' })
  assert.equal(ui.coach.hidden, false)
  assert.equal(ui.result.hidden, true)
})

test('lab replay loops at half speed, preserves a private snapshot and resumes the latest pose', async () => {
  const ui = court()
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.status('Phone connected')
  phone.motion({ type: 'lab', active: true })
  assert.equal(ui.labReplay.disabled, true)
  assert.equal(ui.labDownload.disabled, true)
  for (let i = 0; i <= 55; i++) {
    phone.motion({ ...pose, ms: 123400 + i * 100, a: [i, 0, 0], token: 'private', reason: 'weak' })
  }
  assert.equal(ui.labReplay.disabled, false)
  ui.labReplay.onclick()
  assert.equal(ui.acceleration.textContent, '5.0')
  assert.equal(ui.labSource.textContent, 'Replay · ½×')
  phone.motion({ ...pose, ms: 130000, a: [88, 0, 0] })
  ui.advance(61)
  assert.equal(ui.acceleration.textContent, '10.0')
  assert.equal(ui.downloads.length, 0)
  ui.labDownload.onclick()
  const [file] = ui.downloads
  assert.equal(file.download, 'motion-trace.json')
  const data = JSON.parse(await file.href.text())
  assert.equal(data.length, 51)
  assert.deepEqual(data[0], { ms: 0, q: pose.q, a: [5, 0, 0], g: pose.g, phase: 'moving', hz: 60 })
  assert.equal(data.at(-1).ms, 5000)
  assert.equal(data.at(-1).a[0], 55)
  ui.advance(545)
  assert.equal(ui.acceleration.textContent, '55.0')
  ui.advance(14)
  assert.equal(ui.acceleration.textContent, '5.0')
  phone.motion({ ...pose, ms: 140000, a: [99, 0, 0] })
  ui.labReplay.onclick()
  assert.equal(ui.labSource.textContent, 'Live')
  assert.equal(ui.acceleration.textContent, '99.0')
  assert.equal(ui.labReplay.disabled, true)
  assert.equal(ui.shots.length, 0)
})

test('lab replay survives stopped readings but exit clears both buffers', () => {
  const ui = court()
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.status('Phone connected')
  phone.motion({ type: 'lab', active: true })
  phone.motion(pose)
  phone.motion({ ...pose, ms: 100 })
  ui.advance(100)
  assert.equal(ui.labSource.textContent, 'Waiting')
  ui.labReplay.onclick()
  assert.equal(ui.labPhone.hidden, false)
  ui.labReplay.onclick()
  assert.equal(ui.labPhone.hidden, true)
  ui.labReplay.onclick()
  phone.motion({ type: 'lab', active: false })
  phone.motion({ type: 'lab', active: true })
  assert.equal(ui.labDownload.disabled, true)
  assert.equal(ui.labReplay.disabled, true)
  ui.labDownload.onclick()
  assert.equal(ui.downloads.length, 0)
  assert.equal(ui.labPhone.hidden, true)
})

test('still only coaches the neutral hold and sensor warnings clear on recovery', () => {
  const ui = court()
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.status('Phone connected')
  const coach = (stage, reason) => phone.coach({ stage, hand: 'right', reason })
  coach('neutral', 'still')
  assert.match(ui.fix.textContent, /bar fills/)
  coach('neutral')
  assert.doesNotMatch(ui.fix.textContent, /bar fills/)
  coach('forehand', 'still')
  assert.doesNotMatch(ui.fix.textContent, /bar fills/)
  coach('ready', 'still')
  assert.equal(ui.liveFix.textContent, '')
  phone.swing(0, 0, 1, 'forehand', 'right')
  for (const reason of ['sensor', 'upright', 'orientation', 'weak', 'face']) {
    coach('ready', reason)
    assert.ok(ui.liveFix.textContent)
    coach('ready')
    assert.equal(ui.liveFix.textContent, '')
  }
})

test('only the matching queued swing can change direction before launch', () => {
  for (const [ticks, refine, expected, outcome] of [
    [75, true, -.8, 'hit'], [93, true, -.8, 'perfect'],
    [93, false, .5, 'perfect'], [98, true, .5, 'perfect'], [103, true, .5, 'hit'],
  ]) {
    const ui = court()
    const logs = []
    ui.phone.onclick()
    const [phone] = ui.phones
    phone.status('Phone connected', data => logs.push(data))
    phone.coach({ stage: 'ready', hand: 'left' })
    phone.grip({ hand: 'left', side: 0, lift: 0, roll: 0, aim: 1 })
    ui.advance(1)
    phone.swing(0, 0)
    ui.advance(ticks)
    phone.swing(.5, 0, 1, 'backhand', 'left', 42)
    phone.swing(.1, 0, 1, 'backhand', 'left', 43)
    phone.contact(-1, 43)
    ui.advance(3)
    if (refine) {
      phone.contact(-.8, 42)
      phone.contact(.3, 42)
    }
    ui.advance(30)
    phone.contact(1, 42)
    ui.advance(10)
    const result = logs.find(log => log.event === 'result')
    assert.equal(result.outcome, outcome)
    assert.equal(result.aim, expected)
    assert.ok(ui.frames.every(f => !('target' in f)))
    const last = ui.frames.at(-1)
    assert.equal(Math.sign(last.x - last.impact.x), Math.sign(expected))
  }
})

test('only the current visible loss accepts a motion retry, once, without calibration', () => {
  const ui = court(), prompts = []
  ui.phone.onclick()
  const [phone] = ui.phones
  phone.status('Phone connected', undefined, undefined, undefined, id => prompts.push(id))
  phone.coach({ stage: 'ready', hand: 'left' })
  const retry = id => phone.motion({ type: 'retry', id })
  retry(1)
  ui.pause.onclick()
  retry(2)
  assert.match(ui.status.textContent, /resume/)
  phone.swing(0, 0)
  ui.advance(250)
  assert.match(ui.hint.textContent, /Any phone angle/)
  assert.deepEqual(prompts, [1, 0, 2])
  ui.replay.onclick()
  retry(2)
  assert.equal(ui.exit.hidden, false)
  ui.exit.onclick()
  retry(2)
  assert.equal(ui.result.hidden, false)
  ui.document.hidden = true
  ui.document.dispatchEvent(new Event('visibilitychange'))
  retry(3)
  ui.document.hidden = false
  ui.document.dispatchEvent(new Event('visibilitychange'))
  assert.deepEqual(prompts, [1, 0, 2, 0, 3, 0, 4])
  retry(4)
  retry(4)
  assert.equal(ui.pause.hidden, false)
  assert.equal(prompts.at(-1), 0)
  assert.deepEqual(ui.shots, [])
  ui.advance(250)
  phone.status('Phone disconnected')
  retry(5)
  assert.equal(ui.result.hidden, false)
})
