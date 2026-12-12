import * as T from 'three'
import { createArt } from './art'
import type { Frame } from './rally'

export function court(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(46, 1, 0.2, 150)
  const art = createArt(scene)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let resolution = 1,
    slowFrames = 0
  function resize() {
    const w = innerWidth,
      h = innerHeight
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.8, Math.sqrt(2300000 / (w * h))) * resolution,
    )
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const extra = Math.max(0, 1 / camera.aspect - 1)
    camera.position.set(0, 8 + extra * 5, 23 + extra * 11)
    camera.fov = 46
    camera.lookAt(0, 0.65 + Math.min(1, extra) * 1.15, 3)
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize', () => {
    resize()
    renderer.render(scene, camera)
  })
  const sphere = new T.SphereGeometry(1, 24, 16)
  const ball = new T.Mesh(
    sphere,
    new T.MeshStandardMaterial({ color: 0xeaff24, emissive: 0x676400 }),
  )
  ball.scale.setScalar(0.19)
  const seam = new T.Mesh(
    new T.TorusGeometry(1, 0.055, 6, 48),
    new T.MeshBasicMaterial({ color: 0xffffff }),
  )
  ball.add(seam)
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.24, 24),
    new T.MeshBasicMaterial({ color: 0x20153f, transparent: true, opacity: 0.42 }),
  )
  shadow.rotation.x = -Math.PI / 2
  scene.add(ball, shadow)
  const trail = Array.from({ length: 11 }, (_, i) => {
    const dot = new T.Mesh(
      sphere,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.56 - i * 0.046, depthWrite: false }),
    )
    dot.scale.setScalar(0.15 - i * 0.012)
    scene.add(dot)
    return dot
  })
  const sparks = Array.from({ length: 14 }, (_, i) => {
    const spark = new T.Mesh(
      sphere,
      new T.MeshBasicMaterial({ color: i % 2 ? 0xffec60 : 0xffffff }),
    )
    spark.visible = false
    scene.add(spark)
    return spark
  })
  let fresh = true
  let burst = 1,
    kick = 0
  const origin = new T.Vector3()
  function reset() {
    fresh = true
    trail.forEach((dot) => (dot.visible = false))
    burst = 1
    kick = 0
  }
  reset()
  function draw(f: Frame, dt: number, active: boolean) {
    // Reduce GPU load on sustained slow frames, ignoring background throttling.
    if (dt < 0.1 && dt > 0.022) slowFrames++
    else slowFrames = Math.max(0, slowFrames - 1)
    if (slowFrames >= 45 && resolution > 0.7) {
      resolution *= 0.82
      slowFrames = 0
      resize()
    }
    // A late phone hit happens between ticks. A slow display can also skip
    // the impact tick. Show the actual launch once, including in replay.
    if (f.impact && (f.effect === 'hit' || f.effect === 'perfect')) {
      f = { ...f, ...f.impact, playerSwing: 1 }
    }
    // The athlete reads this scene's input once per draw, including recorded frames.
    scene.userData.playerGrip = f.grip
    scene.userData.resetGrip = fresh
    if (fresh) ball.position.set(f.x, f.y, f.z)
    fresh = false
    for (let i = trail.length - 1; i >= 0; i--) {
      const dot = trail[i]
      dot.visible = active && (i === 0 || trail[i - 1].visible)
      dot.position.copy(i === 0 ? ball.position : trail[i - 1].position)
      dot.material.color.setHex(f.spin > 0.3 ? 0xff8a24 : f.spin < -0.3 ? 0xb8bcff : 0xfff85a)
    }
    ball.position.set(f.x, f.y, f.z)
    ball.rotation.x = f.time * (9 + f.spin * 24)
    ball.rotation.y = 0.6
    shadow.position.set(f.x, 0.035, f.z)
    shadow.material.opacity = 0.54 - f.y * 0.09
    art.update({ ...f, dt, ball: ball.position })
    if (['hit', 'perfect', 'bounce', 'cpu'].includes(f.effect ?? '')) {
      burst = 0
      origin.copy(ball.position)
      if (f.effect === 'perfect' || f.effect === 'hit') kick = (f.effect === 'perfect' ? 1.8 : 0.9) * (0.7 + 0.6 * f.power)
    }
    burst += dt * 3.8
    sparks.forEach((spark, i) => {
      spark.visible = burst < 1 && !reduced
      if (!spark.visible) return
      const a = i * 2.4,
        r = (0.45 + i * 0.07) * Math.sqrt(burst)
      spark.position.copy(origin)
      spark.position.x += Math.cos(a) * r
      spark.position.y += Math.sin(a) * r
      spark.position.z += Math.sin(3 * a) * r
      spark.scale.set(0.045 * (1 - burst), 0.13 * (1 - burst), 0.045 * (1 - burst))
      spark.rotation.z = a - Math.PI / 2
    })
    kick *= Math.exp(-dt * 14)
    // Track only wide returns on narrow displays, including replay seeks.
    const edge = Math.max(0, Math.abs(f.playerX) - 3)
    camera.position.x = Math.sign(f.playerX) * edge * .67 *
      (1 - T.MathUtils.smoothstep(camera.aspect, .45, .8))
    camera.fov = 46 - (reduced ? 0 : kick)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  // Read the matrices from the last render, including the corrected impact pose.
  // Both rackets share a name. The human plays on the positive Z baseline.
  let racket: T.Object3D | undefined
  function positions() {
    racket ??= scene.getObjectsByProperty('name', 'racket').find(r => r.parent!.position.z > 0)
    if (!racket) return
    const xyz = (v: T.Vector3) => v.toArray().map(n => Math.round(n * 1000) / 1000)
    return {
      ball: xyz(ball.position),
      player: xyz(new T.Vector3().setFromMatrixPosition(racket.parent!.matrixWorld)),
      racket: xyz(new T.Vector3(0, 1, 0).applyMatrix4(racket.matrixWorld)),
    }
  }
  return { draw, reset, positions }
}
