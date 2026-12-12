import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { athlete } from '../src/art/athlete.ts'
import { Rally, strokeSide } from '../src/rally.ts'

function rig() {
  const scene = new T.Scene()
  const player = athlete(scene, true, new T.Texture())
  const racket = scene.getObjectByName('racket')
  function draw(f, dt = 1/60) {
    scene.userData.playerGrip = f.grip
    player(f.time, dt, f.playerX, f.playerSwing, new T.Vector3(f.x, f.y, f.z),
      strokeSide(f), f.windup, f.approach, f.power, f.stroke === 'backhand')
    return racket.position.clone()
  }
  return { draw, racket }
}

test('grip responds on the first frame and settles at the same rate across displays', () => {
  const { draw, racket } = rig()
  const f = new Rally(1).frame
  const grip = { hand: 'right', side: 0, lift: 0, roll: 0 }
  const results = []
  for (const hz of [30, 60, 120]) {
    const start = draw({ ...f, time: -1, grip })
    const rotation = racket.quaternion.clone()
    const moved = { ...grip, side: 1, lift: 1, roll: .7 }
    for (let i = 0; i < hz/30; i++) {
      const p = draw({ ...f, time: i/hz, grip: moved }, 1/hz)
      assert.ok(p.x < start.x && p.x > start.x - .57 && p.y > start.y)
      assert.ok(rotation.angleTo(racket.quaternion) > .1)
    }
    results.push(racket.position.clone())
  }
  for (const p of results) assert.ok(p.distanceTo(results[0]) < 1e-6)
  const before = racket.rotation.z
  draw({ ...f, time: 1, grip: { ...grip, roll: -1 } })
  assert.ok(racket.rotation.z < before)
  const prior = racket.position.clone()
  assert.ok(draw({ ...f, time: 2 }).distanceTo(prior) < .4)
})

test('a 600 ms queue moves the wrist immediately, preserves hand and meets the ball', () => {
  const { draw, racket } = rig()
  for (const hand of ['right','left']) for (const stroke of ['forehand','backhand']) {
    const game = new Rally(99)
    game.step(game.duration - .6)
    const f = game.frame
    f.grip = { hand, side: 0, lift: .4, roll: -.1 }
    const before = draw(f)
    game.swing(0, 0, .8, stroke, hand)
    game.step(1/60)
    const distance = draw(f).distanceTo(before)
    assert.ok(distance > .05 && distance < .25)
    const forearm = racket.parent.getObjectByName(hand + 'Forearm')
    let checkedContact = false
    let prior = racket.position.clone()
    for (let i = 0; i < 60; i++) {
      game.step(1/60)
      const p = draw(f)
      assert.ok(p.distanceTo(prior) < .45)
      const wrist = new T.Vector3(0,(forearm.scale.y-.11)/2,0)
        .applyQuaternion(forearm.quaternion).add(forearm.position)
      assert.ok(wrist.distanceTo(p) < 1e-6)
      prior = p
      if (f.playerSwing === 1) {
        checkedContact = true
        const centre = racket.localToWorld(new T.Vector3(0,1,0))
        assert.ok(centre.distanceTo(new T.Vector3(f.x,f.y,f.z)) < 1e-6)
      }
    }
    assert.ok(checkedContact)
    assert.equal(f.score, 1)
  }
})

test('the entire hoop clears the head and ears at rest and on both faces', () => {
  const { draw, racket } = rig()
  const head = racket.parent.getObjectByName('head')
  const camera = new T.PerspectiveCamera(46, 1280/800, .2, 150)
  camera.position.set(0, 8, 23)
  camera.lookAt(0, .65, 3)
  camera.updateMatrixWorld()
  const point = new T.Vector3()
  function extent(group, direction, minY = -Infinity) {
    let max = -Infinity
    group.traverse(mesh => {
      if (!mesh.isMesh) return
      const vertices = mesh.geometry.attributes.position
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i)
        if (point.y < minY) continue
        point.applyMatrix4(mesh.matrixWorld).project(camera)
        max = Math.max(max, direction * point.x * 640)
      }
    })
    assert.ok(Number.isFinite(max))
    return max
  }
  let time = 0
  for (const hand of ['right','left']) for (const side of [-1,0,1]) {
    draw({ ...new Rally(7).frame, time: --time, grip: { hand, side, lift: 0, roll: 0 } })
    racket.parent.updateMatrixWorld()
    const direction = side || (hand === 'right' ? 1 : -1)
    const clearance = -extent(racket, -direction, .44) - extent(head, direction)
    assert.ok(clearance > 3, hand + ' side ' + side + ' clearance ' + clearance)
  }
})
