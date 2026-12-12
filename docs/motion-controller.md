# Calibrated phone motion

Use [motion-core.js](../public/motion-core.js) for continuous controls such as a steering wheel or a racket face. The module runs locally without a renderer or network connection. Each controller needs its own tracker and calibration reference. The game decides which poses are playable and what counts as a gesture.

## Read a control

After [motion permission](phone.md), keep the latest `deviceorientation` event. Call the following function on each `devicemotion` event. Set `capture` once while the player holds a comfortable reference pose.

```js
import { createMotionTracker, devicePose, relativeGrip } from '/motion-core.js'

const tracker = createMotionTracker()
let reference

function readControl(event, orientation, capture = false) {
  const sample = tracker.sample(event, performance.now(), orientation)
  if (!sample) return null
  const position = devicePose(sample.q)
  if (capture && position.heading) reference = position
  return reference ? relativeGrip(position, reference) : null
}

function recenter() {
  tracker.reset()
  reference = undefined
}
```

The tracker centers yaw on the first valid sample and preserves tilt. Capture the reference in the same tracker frame as subsequent samples. Clear both on recenter. A null sample means the input is unavailable. Drop it and expire stale controls instead of replaying the last movement. Use elapsed milliseconds for gesture timing because sensor cadence varies.

## Interpret the axes

`devicePose(q)` accepts a unit quaternion in tracker order `[x, y, z, w]`. The three vertical projections range from −1 to +1. They describe orientation. They cannot measure distance traveled.

| Field | Meaning |
| --- | --- |
| `up` | +1 with the top edge up, −1 upside down |
| `lift` | +1 with glass facing up, −1 with glass facing down |
| `roll` | Positive when the right edge rises |
| `heading` | Horizontal glass direction as normalized `[east, north]` in the tracker frame, using +X and −Z |

When the horizontal length is at most `1e-8`, heading is undefined. Tilt remains available even for a flat reference. The example requires a heading for calibration because it uses the side control. For tilt alone, capture any valid position.

`relativeGrip(position, reference)` subtracts the reference lift and roll and clamps each result to [−1, 1]. Side is the negative dot product of the two headings, also clamped. The reference direction gives −1, a quarter turn in either direction gives 0 and a half turn gives +1. If either heading is missing, side falls back to 0. Check both headings separately when a game needs to distinguish an edge-on hold from missing direction. Use the quaternion for full 3D rotation.

## Browser and transport limits

- The [phone page](../public/controller.html) requires a secure context and motion and orientation access. Keep it visible. Orientation readings older than 200 ms are rejected by the tracker when timestamps are available. A faster render loop cannot supply missing sensor readings.
- Court sends derived grip only during ready play. It targets up to 60 updates per second over the [optional WebRTC data channel](../public/fast.js) or about 20 over the paired WebSocket. Small changes below 0.01 on all axes trigger a refresh after about 250 ms. These are send targets. Browser scheduling, network queues and packet loss affect delivery. The host expires grip after 750 ms without an update.
- The WebSocket owns pairing and signaling. The direct link uses no external ICE servers and carries no audio or video. If local connectivity fails, the relay remains available. The direct channel allows reordering and skips retransmissions. Treat grip as replaceable state. Court also sends swings through the relay when its queue permits and tracks swing and grip sequence numbers separately.
- Normal play keeps raw sensor readings on the phone. Motion Lab explicitly shares live readings through the relay and pauses gameplay. Local diagnostics can log summaries or detailed traces when enabled. Keep raw samples out of gameplay packets.

Run `node --test tests/controller-pose.mjs` for synthetic orientation and timing checks. Measure end-to-end delay separately on the target phones and networks.
