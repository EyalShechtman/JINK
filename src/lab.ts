import type { MotionMessage } from './remote'

type Pose = Extract<MotionMessage, { type: 'pose' }>
type Point = Pose & { ms: number; acceleration: number; rotation: number }
const span = 5000

// The viewer looks at the screen at reference. CSS points Y down, so reflect
// the rotation axis as an axial vector before applying the quaternion angle.
export function orientation([x, y, z, w]: number[]) {
  const up = 1 - 2 * (x*x + z*z)
  const faceUp = 2 * (y*z - x*w)
  const toward = 1 - 2 * (x*x + y*y)
  const face = toward > .5 ? 'Screen' : toward < -.5 ? 'Case' : 'Edge'
  const label = Math.abs(faceUp) > .92 ? (faceUp > 0 ? 'Flat · Screen up' : 'Flat · Case up')
    : (up > .85 ? 'Upright' : up < -.85 ? 'Upside down'
      : Math.abs(2 * (x*y + z*w)) > .85 ? 'Landscape' : 'Tilted') + ' · ' + face + ' toward you'
  const axis = Math.hypot(x, y, z)
  const transform = axis ? `rotate3d(${-x},${y},${-z},${2*Math.atan2(axis,w)}rad)` : 'none'
  return { label, transform, up, toward }
}

// Only sensor fields leave the page, on an explicit download. The first
// sample is time zero even if the device has been running for hours.
export function traceJSON(samples: Pose[]) {
  return JSON.stringify(samples.map(({ ms, q, a, g, phase, hz }) =>
    ({ ms: ms - samples[0].ms, q, a, g, phase, hz })))
}

export function createLab(corrections: Record<string, string>) {
  const get = (id: string) => document.getElementById(id)!
  const points: Point[] = []
  let last = -Infinity, hold = 0
  const model = get('labPhone')

  const replay = get('labReplay') as HTMLButtonElement
  const download = get('labDownload') as HTMLButtonElement
  const root = get('lab')
  let loop: Point[] | undefined
  let started = 0
  let shown: Point | undefined

  function controls() {
    replay.disabled = !loop && points.length < 2
    download.disabled = !loop && !points.length
    replay.textContent = loop ? 'Resume live' : 'Replay last 5s'
    get('labSource').textContent = loop ? 'Replay · ½×' : last === -Infinity ? 'Waiting' : 'Live'
    get('labEnd').textContent = loop ? 'End' : 'Now'
    root.classList.toggle('reviewing', !!loop)
  }

  function clear() {
    points.length = 0
    loop = undefined
    waiting()
  }

  function waiting() {
    shown = undefined
    hold = 0
    last = -Infinity
    controls()
    model.hidden = true
    model.style.transform = 'none'
    for (const id of ['labHz', 'labPhase', 'acceleration', 'rotation']) get(id).textContent = '—'
    for (const key of ['acceleration', 'rotation']) {
      get(key + 'Trace').setAttribute('d', '')
      get(key + 'Scale').textContent = ''
    }
    get('labReason').textContent = 'Check motion access on your phone.'
    get('labOrientation').textContent = 'Waiting for motion…'
  }

  function plot(key: 'acceleration' | 'rotation', series: Point[]) {
    const end = series[series.length - 1].ms
    const step = key === 'rotation' ? 90 : 5
    const max = step * Math.max(1, Math.ceil(Math.max(...series.map(p => p[key])) / step))
    get(key + 'Scale').textContent = String(max)
    get(key + 'Trace').setAttribute('d', series.map((p, i) => {
      const command = i && p.ms - series[i-1].ms < 250 ? 'L' : 'M'
      return command + (500 - (end - p.ms) * 500 / span).toFixed(1) + ' ' +
        (100 - 100 * p[key] / max).toFixed(1)
    }).join(' '))
  }

  function show(pose: Point) {
    shown = pose
    get('acceleration').textContent = pose.acceleration.toFixed(1)
    get('rotation').textContent = pose.rotation.toFixed(0)
    const { label, transform, up, toward } = orientation(pose.q)
    model.hidden = false
    model.style.transform = transform
    get('labOrientation').textContent = label
    get('labHz').textContent = pose.hz > 0 ? String(Math.round(pose.hz)) : '—'
    get('labPhase').textContent = pose.phase
    if (pose.reason && pose.reason !== 'rest') {
      get('labReason').textContent = Object.hasOwn(corrections, pose.reason)
        ? corrections[pose.reason] : pose.reason
      hold = performance.now() + 1300
    } else if (performance.now() >= hold) {
      get('labReason').textContent = pose.reason === 'rest' ? corrections.rest
        : up < .78 ? 'For Court practice, start with the top of the phone pointing up.'
        : Math.abs(toward) < .5 ? 'At contact, turn the screen or case toward the laptop.'
        : 'Try a short swing, then pause with the edge forward.'
    }
  }

  function draw(series: Point[]) {
    plot('acceleration', series)
    plot('rotation', series)
  }

  function sample(pose: Pose) {
    const point = { ...pose, acceleration: Math.hypot(...pose.a), rotation: Math.hypot(...pose.g) }
    if (points.length && point.ms <= points[points.length - 1].ms) points.length = 0
    while (points.length && (point.ms - points[0].ms > span || points.length >= 128)) points.shift()
    points.push(point)
    last = performance.now()
    if (loop) return
    if (points.length <= 2 || !shown) controls()
    draw(points)
    show(point)
  }

  function tick(now: number) {
    if (!loop) {
      if (last !== -Infinity && now - last > 1000) waiting()
      return
    }
    const end = loop[loop.length - 1].ms
    const start = loop[0].ms
    // Hold the final reading briefly so even a short clip shows its last pose.
    const elapsed = Math.max(0, now - started) / 2
    const position = Math.min(end, start + elapsed % (end - start + 150))
    root.style.setProperty('--playhead', (100 - (end - position) * 100 / span) + '%')
    const next = loop.findIndex(point => point.ms > position)
    const frame = loop[next < 0 ? loop.length - 1 : next - 1]
    if (frame === shown) return
    if (frame === loop[0]) hold = 0
    show(frame)
  }

  replay.onclick = () => {
    hold = 0
    if (loop) {
      loop = undefined
      if (performance.now() - last > 1000) return waiting()
      controls()
      draw(points)
      show(points[points.length - 1])
    } else if (points.length >= 2) {
      loop = points.slice()
      started = performance.now()
      controls()
      draw(loop)
      tick(started)
    }
  }

  download.onclick = () => {
    const series = loop ?? points
    if (!series.length) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([traceJSON(series)], { type: 'application/json' }))
    link.download = 'motion-trace.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  return { sample, clear, tick }
}
