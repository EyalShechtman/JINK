// DeviceOrientation Z-X'-Y'' in the browser's earth frame, with a fixed
// -90° X rotation into Y-up space. Equivalent to Y(alpha) X(beta-90) Y(gamma).
// Subtract only yaw so a flat or inverted start keeps its actual tilt.
function rotation(alpha, beta, gamma, heading) {
  const half = Math.PI / 360
  const a = (alpha - heading) * half
  const b = (beta - 90) * half
  const c = gamma * half
  const q = [
    Math.sin(b) * Math.cos(a - c),
    Math.cos(b) * Math.sin(a + c),
    -Math.sin(b) * Math.sin(a - c),
    Math.cos(b) * Math.cos(a + c),
  ]
  const length = Math.hypot(...q)
  return q.map(v => v / length)
}

// Unit quaternion in tracker coordinates. Project the phone's top, glass
// normal and right edge onto vertical, even when the phone is upside down.
export function devicePose([x, y, z, w]) {
  const east = 2 * (x*z + w*y)
  const north = 2 * (x*x + y*y) - 1
  const length = Math.hypot(east, north)
  return {
    // Horizontal projection of the long axis, in the same east/north
    // frame as heading. Keep its length so an upright tip projects to zero.
    tip: [2 * (x*y - w*z), -2 * (y*z + w*x)],
    up: 1 - 2 * (x*x + z*z),
    lift: 2 * (y*z - w*x),
    roll: 2 * (x*y + w*z),
    heading: length > 1e-8 ? [east / length, north / length] : undefined,
  }
}

const clamp = v => Math.max(-1, Math.min(1, v))

export function relativeGrip(position, reference) {
  const a = position.heading, b = reference.heading
  return {
    side: a && b ? clamp(-(a[0] * b[0] + a[1] * b[1])) : 0,
    lift: clamp(position.lift - reference.lift),
    roll: clamp(position.roll - reference.roll),
  }
}

function initialHeading([x, y, z, w]) {
  const right = 2 * (x*z + w*y)
  const front = 1 - 2 * (x*x + y*y)
  // When the glass points vertically, use the phone's right edge instead.
  const yaw = Math.hypot(right, front) > .1
    ? Math.atan2(right, front)
    : Math.atan2(2 * (w*y - x*z), 1 - 2 * (y*y + z*z))
  return yaw * 180 / Math.PI
}

function filter(values, previous, weight, floor) {
  const filtered = values.map((v, i) => {
    if (!Number.isFinite(v)) return 0
    return previous ? previous[i] + weight * (v - previous[i]) : v
  })
  return Math.hypot(...filtered) < floor ? [0, 0, 0] : filtered
}

export function createMotionTracker() {
  let heading, previous, last, interval, phase, quiet

  function reset() {
    heading = previous = last = interval = quiet = undefined
    phase = 'still'
  }
  reset()

  function sample(event, now, orientation) {
    const { alpha, beta, gamma, timeStamp } = orientation ?? {}
    if (![now, alpha, beta, gamma].every(Number.isFinite) || now < last ||
        (timeStamp !== undefined && (!Number.isFinite(timeStamp) ||
          now - timeStamp > 200 || timeStamp - now > 50))) {
      previous = undefined
      return null
    }
    const dt = now - last
    last = now
    if (!previous || dt > 200) {
      previous = interval = quiet = undefined
      phase = 'still'
    } else if (dt > 0) {
      interval = interval ? .85 * interval + .15 * dt : dt
    }

    heading ??= initialHeading(rotation(alpha, beta, gamma, 0))
    let q = rotation(alpha, beta, gamma, heading)
    // q and -q are the same rotation. Stay in the nearest hemisphere.
    const dot = previous ? q.reduce((sum, v, i) => sum + v * previous.q[i], 0) : q[3]
    if (dot < 0)
      q = q.map(v => -v)

    const linear = event?.acceleration
    const rate = event?.rotationRate
    const weight = previous ? 1 - Math.exp(-dt / 18) : 1
    const a = filter([linear?.x, linear?.y, linear?.z], previous?.a, weight, .12)
    // DeviceMotionEventRotationRate getters, W3C orientation-event §6.3.2.
    const g = filter([rate?.alpha, rate?.beta, rate?.gamma], previous?.g, weight, 3)
    const activity = Math.max(Math.hypot(...a), Math.hypot(...g) / 40)
    if (activity >= 5) phase = 'peak'
    else if (phase === 'still' && activity >= 1.2) phase = 'moving'
    else if (phase === 'peak' && activity < 4) phase = 'recovery'
    else if (phase === 'moving' && activity < .75) phase = 'recovery'
    if (activity < .75) {
      quiet ??= now
      if (now - quiet >= 100) phase = 'still'
    } else quiet = undefined

    previous = { q, a, g, phase, ms: now, hz: interval ? 1000 / interval : 0 }
    return previous
  }
  return { reset, sample }
}
