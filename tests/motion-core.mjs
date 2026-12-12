import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { createMotionTracker } from '../public/motion-core.js'

const orientation = (alpha = 0, beta = 90, gamma = 0) => ({ alpha, beta, gamma })
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b)

test('device axes match Y-up space through arbitrary inclinations, wrap and recenter', () => {
  const tracker = createMotionTracker()
  const start = tracker.sample({}, 0, orientation(330, 90, 30))
  close(start.q[3], 1)
  let t = 0, previous = start.q
  for (const [alpha, beta, gamma, axis, expected] of [
    [0, 0, 0, [0,0,1], [0,1,0]],
    [0, 180, 0, [0,0,1], [0,-1,0]],
    [0, -90, 0, [0,1,0], [0,-1,0]],
    [90, 90, 0, [0,0,1], [1,0,0]],
    [90, 0, -90, [0,1,0], [-1,0,0]],
    [0, 45, 0, [0,0,1], [0,Math.SQRT1_2,Math.SQRT1_2]],
  ]) {
    const { q } = tracker.sample({}, t += 20, orientation(alpha, beta, gamma))
    close(Math.hypot(...q), 1)
    const actual = new Vector3(...axis).applyQuaternion(new Quaternion(...q))
    close(actual.distanceTo(new Vector3(...expected)), 0)
    previous = q
  }
  for (let angle = 0; angle < 720; angle += 3) {
    const { q } = tracker.sample({}, t += 20, orientation(angle % 360, 65, 23))
    assert.ok(new Quaternion(...previous).dot(new Quaternion(...q)) > .94)
    previous = q
  }
  tracker.reset()
  close(tracker.sample({}, 0, orientation(125)).q[3], 1)
  tracker.reset()
  close(tracker.sample({}, 0, orientation(42, 0)).q[0], -Math.SQRT1_2)
})

test('invalid, missing, stale and out-of-order poses cannot extend a segment', () => {
  const { sample } = createMotionTracker()
  const pose = orientation()
  const event = { acceleration: { x: 10 } }
  assert.equal(sample(event, 300, pose).phase, 'peak')
  for (const invalid of [null, {}, { ...pose, gamma: null }, { ...pose, alpha: Infinity },
    { ...pose, timeStamp: 0 }, { ...pose, timeStamp: 500 }])
    assert.equal(sample(event, 320, invalid), null)
  assert.equal(sample(event, 290, pose), null)
  const recovered = sample({}, 340, pose)
  assert.equal(recovered.phase, 'still')
  assert.deepEqual(recovered.a, [0,0,0])
  assert.equal(recovered.ms, 340)
})

test('local sensor channels, filtering, rate estimation and recovery across sample rates', () => {
  for (const hz of [20, 50, 120]) {
    const { sample } = createMotionTracker()
    let ms = 0
    const tick = (x, alpha = 0) => sample({
      acceleration: { x, y: 0, z: 0 }, rotationRate: { alpha, beta: 0, gamma: 0 },
    }, ms += 1000 / hz, orientation())
    assert.deepEqual(tick(.08, 2).a, [0,0,0])
    const phases = []
    for (const level of [2, 9, 0]) {
      for (let i = 0; i < hz / 3; i++) {
        const { phase } = tick(level)
        if (phase !== phases.at(-1) && (phase !== 'still' || phases.length)) phases.push(phase)
      }
    }
    assert.deepEqual([...phases], ['moving','peak','recovery','still'])
    close(tick(0).hz, hz)
    const moving = tick(8)
    assert.ok(moving.a[0] > 0 && moving.a[0] < 8)
    ms += 400
    const turn = sample({ rotationRate: { alpha: 240, beta: -13, gamma: 35 } }, ms, orientation())
    assert.deepEqual(turn.g, [240,-13,35])
    assert.equal(turn.phase, 'peak')
    assert.deepEqual(turn.a, [0,0,0])
  }
})
