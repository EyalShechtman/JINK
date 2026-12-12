import test from 'node:test'
import assert from 'node:assert/strict'
import { Euler, Quaternion, Vector3 } from 'three'
import { createMotionTracker, devicePose, relativeGrip } from '../public/motion-core.js'

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9,
  `${actual} differs from ${expected}`)
const rotation = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z))

test('pose projects all three device axes at arbitrary inclinations and either quaternion sign', () => {
  for (const angles of [[.73, 1.63, -.4], [-2.31, .19, 2], [0, 0, Math.PI],
    [Math.PI / 2 - .001, 0, 0], [1.9, -2, 3.1]]) {
    const rotationQ = rotation(...angles)
    const glass = new Vector3(0, 0, 1).applyQuaternion(rotationQ)
    const length = Math.hypot(glass.x, glass.z)
    for (const sign of [1, -1]) {
      const pose = devicePose(rotationQ.toArray().map(n => n * sign))
      const tip = new Vector3(0, 1, 0).applyQuaternion(rotationQ)
      close(pose.up, tip.y)
      close(pose.tip[0], tip.x)
      close(pose.tip[1], -tip.z)
      close(pose.lift, glass.y)
      close(pose.roll, new Vector3(1, 0, 0).applyQuaternion(rotationQ).y)
      close(pose.heading[0], glass.x / length)
      close(pose.heading[1], -glass.z / length)
    }
  }
})

test('flat glass has no heading in either direction and preserves bounded tilt', () => {
  const up = devicePose(rotation(-Math.PI / 2, 0, 0).toArray())
  const down = devicePose(rotation(Math.PI / 2, 0, 0).toArray())
  const upright = devicePose([0, 0, 0, 1])
  assert.equal(up.heading, undefined)
  assert.equal(down.heading, undefined)
  assert.equal(relativeGrip(up, upright).side, 0)
  assert.equal(relativeGrip(upright, down).side, 0)
  assert.deepEqual(relativeGrip(up, down), { side: 0, lift: 1, roll: 0 })
  assert.equal(relativeGrip(down, up).lift, -1)
  const left = devicePose(rotation(0, 0, Math.PI / 2).toArray())
  const right = devicePose(rotation(0, 0, -Math.PI / 2).toArray())
  assert.equal(relativeGrip(left, right).roll, 1)
  assert.equal(relativeGrip(right, left).roll, -1)
})

test('a calibrated turn keeps the same grip across yaw wrap, uneven sampling and different rates', () => {
  for (const intervals of [[1000 / 20], [1000 / 60], [1000 / 120], [7, 23, 46, 10, 14]]) {
    const { sample } = createMotionTracker()
    let reference, now = 0
    for (let i = 0; i <= 36; i++) {
      now += intervals[i % intervals.length]
      const turn = 5 * i
      const { q } = sample({}, now, { alpha: (350 + turn) % 360, beta: 70, gamma: 12, timeStamp: now })
      const position = devicePose(q)
      reference ??= position
      const grip = relativeGrip(position, reference)
      close(grip.side, -Math.cos(turn * Math.PI / 180))
      close(grip.lift, 0)
      close(grip.roll, 0)
    }
  }
})
