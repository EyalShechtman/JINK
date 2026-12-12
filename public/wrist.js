import { createMotionTracker, devicePose, relativeGrip } from './motion-core.js'
import { steer, contactAim } from './steering.js'

const valid = v => v.every(Number.isFinite)
const norm = v => Math.hypot(...v)
const xyz = v => [v?.x, v?.y, v?.z]
const distance = (a, b) => norm(a.map((x, i) => x - b[i]))

export function createWrist(send, hand = 'right', refine) {
  const tracker = createMotionTracker()
  let stage, last, lastValid, anchor, sign, quiet, armed, next, pulse
  const headings = []
  let centers, pending
  let grip, settled, driftUntil, reference, face, forehand, backhand

  function reset() {
    tracker.reset()
    stage = 'neutral'
    centers = {}
    pending = undefined
    disarm()
    grip = last = lastValid = forehand = backhand = reference = face = undefined
    next = driftUntil = -Infinity
  }
  reset()

  function status(gate, reason, progress = 0) {
    const state = { stage, progress: stage === 'ready' ? 1 : progress,
      ...(reason && { reason }), ...(face && { face }) }
    // Keep diagnostics out of coach comparisons and serialized status.
    return Object.defineProperties(state, {
      gate: { value: gate }, armed: { value: armed }, grip: { value: grip },
    })
  }

  function disarm() {
    headings.length = 0
    settled = anchor = quiet = pulse = undefined
    armed = false
  }

  function stop(gate, reason) {
    disarm()
    return status(gate, reason)
  }

  function hold(g, position, now, dt, speed, rotation) {
    const neutral = stage === 'neutral'
    const duration = neutral ? 1000 : 250
    const still = Math.abs(norm(g) - 9.81) <= 1.1 && speed <= .65 && rotation <= 12
    const headingChange = anchor && distance(anchor.position.heading, position.heading)
    const drift = anchor && (distance(anchor.g, g) > .48 || headingChange > .09)
    if (!still || drift) {
      const gate = still ? 'holdDrift' : 'holdStill'
      // Freeze progress against the original pose. Bound both a single
      // interruption and the total noise budget so shaking cannot train.
      if (!anchor || anchor.count < 2 || headingChange > .15 || speed > 3 || rotation > 60 ||
          now - anchor.good > 75 || anchor.paused + dt > duration * .2)
        return stop(gate, 'still')
      anchor.paused += dt
      return status(gate, undefined, anchor.progress)
    }
    if (!anchor) anchor = { g, position, start: now, paused: 0, count: 0 }
    anchor.good = now
    const elapsed = now - anchor.start - anchor.paused
    anchor.progress = Math.min(1, elapsed / duration, ++anchor.count / (neutral ? 10 : 3))
    if (anchor.progress < 1) return status('holding', undefined, anchor.progress)
    if (neutral) {
      reference = anchor.position
      sign = Math.sign(g[1])
      face = 'case'
      stage = 'edge'
    } else {
      stage = 'forehand'
      armed = true
    }
    anchor = undefined
    return status('trained')
  }

  // A continuous sweep can start near square. Require consecutive
  // headings to distinguish it from a hold, reversal or isolated jump.
  // Use orientation timestamps because several motion events can share a pose.
  function observeHeading(time, glassRight) {
    const angle = Math.atan2(glassRight, grip.side)
    const previous = headings.at(-1)
    let step = 0
    if (previous) {
      const dt = time - previous.time
      if (dt === 0 && angle === previous.angle) return
      const change = angle - previous.angle
      step = Math.atan2(Math.sin(change), Math.cos(change))
      const degrees = Math.abs(step) * 180 / Math.PI
      // Only keep consecutive steps in one direction at 100–1300°/s.
      if (dt <= 0 || dt > 60 || degrees > 35 || degrees < .1 * dt || degrees > 1.3 * dt) {
        headings.length = 0
        step = 0
      } else if (step * previous.step < 0) {
        headings.length = 0
        headings.push(previous)
      }
    }
    while (headings.length && headings[0].time < time - 220) headings.shift()
    headings.push({ time, angle, step, edge: face === 'edge' })
  }

  // Heading is measured on the glass. Flip both the normal and its
  // tangent for case hits so positive always means court right.
  function beginContact(now, stroke, glassRight, playing) {
    const side = Math.sign(grip.side)
    const angle = Math.atan2(side * glassRight, Math.abs(grip.side))
    const end = headings.at(-1)
    const travel = -side * pulse.recentAcross / pulse.recentWidth
    const fresh = end && now - end.time <= 40 && end.time <= now
    if (headings.length < 3 || !fresh || !end.step) {
      // Practice may slow to a stop at contact. A final turning step
      // can anchor an opening face, but cannot predict a closing sweep.
      if (!playing && fresh && end.step && pulse.turn >= 90)
        centers[stroke] = { opening: { angle, travel } }
      const fromEdge = headings.some(h => h.edge)
      // A single step off edge has too little history for extrapolation.
      // Avoid sending a full sideline shot on that uncertain first pose.
      const early = fromEdge && end?.step && angle * end.step < 0 && Math.abs(angle) > .45
      return steer(glassRight, face) * (early ? .55 : 1)
    }

    let i = headings.length - 3
    while (i > 0 && end.time - headings[i].time < 45) i--
    const start = headings[i]
    const delta = end.angle - start.angle
    const rate = Math.atan2(Math.sin(delta), Math.cos(delta)) / (end.time - start.time)
    // Predict only the closing part of the turn. Keep the prediction
    // separate from measured practice so sensor latency cancels like-for-like.
    const cap = Math.min(35 * Math.PI / 180, 1.5 * Math.abs(angle))
    const lead = angle * rate < 0 ? Math.sign(rate) * Math.min(cap, 65 * Math.abs(rate)) : 0
    const opening = angle * rate > 0
    const estimate = { angle: angle + lead, travel }
    if (!playing) centers[stroke] = { estimate }
    const practice = centers[stroke]
    const aim = contactAim(estimate, practice?.estimate ?? (opening ? practice?.opening : undefined))
    // Once the face is opening, later yaw moves away from square.
    // Without a measured practice peak, compare at trigger on both
    // strokes instead of treating normal follow-through as aim.
    if (!playing || (refine && (!opening || practice?.measured))) pending = {
      now, stroke, playing, side, aim, angle, time: end.time, direction: Math.sign(rate),
      peak: pulse.recentPeak, across: -side * pulse.recentAcross, total: pulse.recentWidth,
    }
    return aim
  }

  function measureContact(now, time, glassRight, width, x, z) {
    const c = pending
    const elapsed = now - c.now
    if (elapsed <= 0 || elapsed > 95 || time < c.time || time > now ||
        time - c.time > 55 || now - time > 40 || c.side * grip.side < .6) {
      pending = undefined
      return
    }
    if (time === c.time) return
    const angle = Math.atan2(c.side * glassRight, Math.abs(grip.side))
    const step = (angle - c.angle) * c.direction
    // Stop at braking, reversal or an implausible orientation jump.
    // Keep the strongest drive sample, never the last follow-through pose.
    if (step > .025 * (time - c.time)) {
      pending = undefined
      return
    }
    if (step < -.035 || c.side * z < -.35 * width || width < 3) c.finished = true
    if (!c.finished) {
      const decay = Math.exp((c.time - time) / 45)
      c.time = time
      c.angle = angle
      c.across = decay * c.across - c.side * x
      c.total = decay * c.total + width
      if (width >= c.peak && time > c.now && step > .005) {
        c.peak = width
        c.best = { angle, travel: c.across / c.total }
      }
    }
    if (elapsed < 55) return
    pending = undefined
    if (!c.best) return
    const practice = centers[c.stroke]
    if (!c.playing) practice.measured = c.best
    else {
      const aim = contactAim(c.best, practice?.measured ?? practice?.estimate)
      if (Math.abs(aim - c.aim) > .025) refine(aim)
    }
  }

  function recognize(now, stroke, glassRight) {
    const width = pulse.total / pulse.count
    const up = pulse.lift / pulse.count
    const playing = stage === 'ready'
    if (!playing) beginContact(now, stroke, glassRight, false)
    next = now + (playing ? 550 : 420)
    driftUntil = playing ? now + 700 : next
    if (stage === 'forehand') {
      forehand = width
      stage = 'backhand'
    } else if (stage === 'backhand') {
      backhand = width
      stage = 'ready'
    } else {
      const baseline = stroke === 'forehand' ? forehand : backhand
      const relative = width / baseline
      if (relative < .38) return stop('relative', 'weak')
      // Slowly follow changes in grip without letting a single outlier
      // move the next shot's reference by more than 5%.
      const learned = baseline * (1 + .1 * (Math.max(.5, Math.min(relative, 1.5)) - 1))
      if (stroke === 'forehand') forehand = learned
      else backhand = learned
      send({
        type: 'swing', hand, stroke,
        aim: beginContact(now, stroke, glassRight, true),
        power: Math.min(1, 1.26 * relative / (.75 + relative)),
        spin: Math.tanh(up / 5),
      })
    }
    return stop(playing ? 'swing' : 'practice', 'rest')
  }

  function sample(event, now, portrait = true, orientation) {
    grip = undefined
    const dt = now - last
    last = now
    if (dt > 150 || dt < 0) disarm()
    if (dt > 55 || dt <= 0) pending = undefined
    const motion = tracker.sample(event, now, orientation)
    const position = motion && devicePose(motion.q)
    // Discard all impulse evidence during a brief dip. A fresh drive can
    // start on return, but flat poses and prolonged dips still require rest.
    function tilt(gate) {
      pending = undefined
      headings.length = 0
      if (!armed || position.up < .25 || now - lastValid > 100)
        return stop(gate, 'upright')
      pulse = quiet = settled = undefined
      return status(gate, 'upright')
    }
    if (!position || (!reference && !portrait)) {
      pending = undefined
      face = undefined
      if (!position) return stop('orientation', 'orientation')
      return stop('portrait', 'upright')
    }
    const g = xyz(event?.accelerationIncludingGravity)
    const linear = xyz(event?.acceleration)
    const rate = event?.rotationRate
    const gyro = [rate?.alpha, rate?.beta, rate?.gamma]
    if (!valid(g) || !norm(g) || !valid(linear) || !Number.isFinite(norm(linear))) {
      pending = undefined
      return stop('sensor', 'sensor')
    }
    const magnitude = norm(g)
    const speed = norm(linear)
    // Top toward the laptop with glass left puts the right edge up.
    // The tip can sweep sideways and a little past square during a drive.
    // Sensor axes stay device-relative when the display auto-rotates.
    const { up, roll, lift, tip } = position
    const tipForward = reference && -(tip[0] * reference.heading[0] + tip[1] * reference.heading[1])
    const extended = reference && up >= -.3 && roll > .45 && tipForward >= -.45
    const horizontal = Math.hypot(up, roll)
    if (!position.heading || (up < .42 && !extended) || horizontal < .45) {
      face = undefined
      return tilt('tilt')
    }
    // At rest the measured gravity should agree with the rotated axes,
    // including the polarity learned in neutral.
    const supported = extended && sign * (roll * g[0] + up * g[1] + lift * g[2]) > magnitude * .85
    const [east, north] = position.heading
    let glassRight
    if (reference) {
      const [x, y] = reference.heading
      grip = relativeGrip(position, reference)
      // Hysteresis keeps the coach steady near the edge of a face.
      // A turning edge drive can make contact after about 41° of turn.
      const entering = pulse?.edgeOnly && pulse.turn >= 90 ? .66 : .76
      const threshold = face === 'edge' ? entering : .66
      face = grip.side > threshold ? 'screen' : grip.side < -threshold ? 'case' : 'edge'
      glassRight = x * north - y * east
      if (armed) observeHeading(orientation.timeStamp ?? now, glassRight)
    }
    if (stage === 'neutral' || stage === 'edge') {
      const upright = up >= .78 && Math.abs(g[1]) >= magnitude * .78 && Math.abs(g[0]) <= magnitude * .42
      const forward = supported && tipForward > .5
      if (!upright && !forward)
        return stop('holdTilt', 'upright')
      if (stage === 'edge' && glassRight >= -.9) return stop('holdFace', 'face')
      lastValid = now
      return hold(g, position, now, dt, speed, valid(gyro) ? norm(gyro) : 0)
    }

    // Resolve raw impulses along horizontal across, world up and horizontal
    // glass normal. At forward rest these axes are -Y, X and Z respectively.
    const [ax, ay, az] = linear.map(v => v * sign)
    const x = (up * ax - roll * ay) / horizontal
    const y = roll * ax + up * ay + lift * az
    const z = (az - lift * y) / horizontal
    const width = Math.hypot(x, z)
    if (pending) measureContact(now, orientation.timeStamp ?? now, glassRight, width, x, z)
    const toward = z > 0 ? 'screen' : 'case'
    const forward = Math.abs(z)
    const turn = norm(motion.g)
    const lateral = forward < .45 * width
    // Minor Z is ambiguous on a turning lateral sweep. Keep its signed
    // history for braking and for swings with no observed heading change.
    const faceSign = face === 'screen' ? 1 : face === 'case' ? -1 : 0
    const aligned = pulse && (pulse.toward ? pulse.toward === face : faceSign * pulse.z > 0)
    // A short brake can arrive as the glass turns into view. Only use a
    // sustained drive from the matching side, never the reverse impulse.
    const braking = pulse && pulse.count >= 2 && aligned &&
      (width < 3 || toward !== face) && pulse.turn >= 90 && now - pulse.start <= 200 &&
      pulse.peak >= 5 && pulse.total / pulse.count >= 3.5

    // A turn can lead directly into contact. Only linear acceleration
    // starts a pulse. Gravity includes the swing itself, so check it at rest.
    // Allow gentle recovery motion during rearming only. Once armed,
    // keep the original onset threshold for the next stroke.
    const resting = !braking && speed < (armed ? 1.25 : 2.1)
    if (resting && !supported && (up < .42 || sign * g[1] < magnitude * .65)) {
      if (sign * g[1] < magnitude * .25 || Math.abs(magnitude - 9.81) > 1.5)
        return stop('restTilt', 'upright')
      return tilt('restTilt')
    }
    if (resting && Math.abs(magnitude - 9.81) > 1.5) {
      // A noisy gravity sample cannot rearm or carry a drive across the
      // interruption. Give an already upright, armed phone a brief grace.
      if (!armed || now - lastValid > 100 || (pulse?.peak >= 5 && !pulse.edgeOnly))
        return stop('restGravity', 'rest')
      pulse = quiet = settled = undefined
      return status('restGravity')
    }
    lastValid = now
    if (resting) {
      const failed = !!pulse
      if (pulse?.peak >= 5 && !pulse.edgeOnly) disarm()
      pulse = undefined
      quiet ??= now
      // A still return can play sooner. Keep the longer guard against a
      // drifting follow-through, even if it passes the gentle rest test.
      settled = speed < 1.25 ? settled ?? now : undefined
      const rest = stage === 'ready' && face === 'edge' ? 120 : 180
      const still = settled !== undefined && now - settled >= rest
      const cooldown = still ? next : driftUntil
      if (now >= cooldown && (still || now - quiet >= 180)) armed = true
      if (failed) return status('weak', 'weak')
      if (armed) return status('armed')
      return status(now < cooldown ? 'cooldown' : 'rearm', 'rest')
    }
    if (!armed) return stop(now < next ? 'cooldown' : 'rearm', 'rest')
    if (!braking && (width < 1.25 || width < .5 * speed)) {
      pulse = undefined
      return status('vertical', 'weak')
    }

    if (!braking) {
      const side = forward <= .35 * width ? undefined : toward
      if (side && face !== 'edge' && face !== side) {
        pulse = undefined
        return status('opposite', 'weak')
      }
      if (!pulse || (side && pulse.toward && pulse.toward !== side) ||
          (lateral && pulse.across * x < 0)) {
        pulse = { start: now, edgeOnly: true, count: 0, strong: 0, peak: 0, total: 0, lift: 0,
          recentAcross: 0, recentWidth: 0, recentPeak: 0, turn: 0, across: 0, forward: 0, z: 0, heading: position.heading }
      }
      pulse.toward ??= side
      const elapsed = now - pulse.start
      if (elapsed > 230 || (elapsed > 150 && pulse.peak < 5)) {
        // A windup seen only on edge never had a playable face. Start
        // the next pulse from scratch without imposing post-shot rest.
        if (!pulse.edgeOnly) return stop('timeout', 'weak')
        pulse = undefined
        return status('timeout', 'weak')
      }
      // Discount windup for steering only. Detection and power still
      // use the full pulse, including the original onset and peak.
      const decay = pulse.count ? Math.exp(-dt / 45) : 0
      pulse.recentAcross = decay * pulse.recentAcross + x
      pulse.recentWidth = decay * pulse.recentWidth + width
      pulse.recentPeak = Math.max(width, decay * pulse.recentPeak)
      pulse.peak = Math.max(width, pulse.peak)
      pulse.turn = Math.max(turn, pulse.turn)
      pulse.count++
      if (width >= 5) pulse.strong++
      pulse.total += width
      pulse.lift += y
      pulse.across += x
      pulse.forward += forward
      pulse.z += z
    }
    if (face === 'edge') return status('edge', 'face')
    pulse.edgeOnly = false
    const rotating = pulse.turn >= 90
    // Chord length .25 on the unit circle is about 14 degrees.
    const swept = rotating && distance(pulse.heading, position.heading) >= .25
    const opposed = faceSign * pulse.z < -.1 * pulse.total
    if (pulse.toward ? pulse.toward !== face : opposed && !swept) {
      pulse = undefined
      return status('direction', 'weak')
    }
    const stroke = (face === 'screen') === (hand === 'right') ? 'forehand' : 'backhand'
    if (stage !== 'ready' && stage !== stroke) {
      pulse = undefined
      return status('wrongFace', 'face')
    }
    const elapsed = now - pulse.start
    const mean = pulse.total / pulse.count
    const drive = pulse.forward >= .45 * pulse.total ||
      (rotating && Math.abs(pulse.across) >= .55 * pulse.total)
    // A decisive turn may show its face for only two 60 Hz samples.
    // Require two strong impulses so a spike with a soft tail cannot qualify.
    const quick = rotating && pulse.strong >= 2 && mean >= 7
    // Report the first unmet condition while the pulse is still growing.
    const gate = !drive ? 'drive'
      : elapsed < (quick ? 14 : rotating ? 32 : 45) ? 'duration'
      : pulse.peak < 5 ? 'peak'
      : mean < 3.5 ? 'mean'
      : mean < .45 * pulse.peak || (!braking && width < 3) ? 'decay'
      : undefined
    if (!gate) return recognize(now, stroke, glassRight)
    return status(gate, undefined, Math.min(.95, elapsed / 100))
  }
  return { reset, sample }
}
