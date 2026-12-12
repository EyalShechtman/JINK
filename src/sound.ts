import type { Sound } from './rally'

let ctx: AudioContext | undefined
let noise: AudioBuffer
export function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.15, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  void ctx.resume()
}
export function playSound(effect: Sound, score: number) {
  if (!ctx || ctx.state !== 'running') return
  const c = ctx
  function note(from: number, to: number, duration: number, volume: number, delay = 0) {
    const t = c.currentTime + delay
    const gain = c.createGain()
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    gain.connect(c.destination)
    const osc = c.createOscillator()
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + duration)
    osc.connect(gain)
    osc.start(t)
    osc.stop(t + duration)
  }
  if (effect === 'miss') {
    note(392, 330, 0.25, 0.18)
    note(294, 196, 0.45, 0.14, 0.12)
    return
  }
  const hit = effect === 'hit' || effect === 'perfect'
  const src = c.createBufferSource()
  src.buffer = noise
  const filter = c.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = effect === 'early' ? 700 : hit ? 3400 : 1600
  const snap = c.createGain()
  snap.gain.value = hit ? 0.54 : 0.18
  snap.gain.exponentialRampToValueAtTime(
    0.0001,
    c.currentTime + (effect === 'early' ? 0.15 : 0.085),
  )
  src.connect(filter).connect(snap).connect(c.destination)
  src.start()
  if (effect === 'early') return
  note(effect === 'bounce' ? 230 : hit ? 470 : 350, 78, 0.15, hit ? 0.46 : 0.24)
  if (hit) {
    const pitch = [523, 587, 659, 784, 880, 1047][(score - 1) % 6]
    note(pitch, pitch, 0.35, 0.11, 0.025)
    if (effect === 'perfect') note(pitch * 1.5, pitch * 1.5, 0.45, 0.075, 0.085)
  }
}
