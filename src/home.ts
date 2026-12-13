import './home.css'
import * as T from 'three'
import { lightCourt } from './art'
import { athlete, contactMap } from './art/athlete'
import { court } from './art/court'
import { rooftop } from './art/rooftop'
import { addTable } from './art/table'

export function home() {
  const root = document.createElement('div')
  root.id = 'home'
  const logo = document.querySelector('#poster svg')!
  const mark = document.querySelector('#serve')!
  root.innerHTML = `
    <canvas id="city" aria-hidden="true"></canvas>
    <h1 aria-label="Jink Court"></h1>
    <div class="picks">
      <a class="sport tennis" href="?play=rally">
        <svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="24" fill="#eaff48"/><path d="M5 22Q23 27 22 51M51 34Q33 31 34 5" stroke="#fff" stroke-width="4"/></svg>
        Tennis
      </a>
      <a class="sport table" href="?play=solo&amp;sport=table">
        <svg viewBox="0 0 56 56" aria-hidden="true"><g transform="rotate(35 26 27)"><path fill="#ffd488" d="M21 29H32V54H21Z"/><ellipse cx="26" cy="20" rx="18" ry="19" fill="#ff513a"/><path d="M13 33H39" stroke="#fff" stroke-width="3"/></g><circle fill="#fff" cx="46" cy="41" r="8"/></svg>
        Table tennis
      </a>
    </div>
    <div class="party">
      <a href="?play=local&amp;sport=tennis"><svg viewBox="0 0 30 22" aria-hidden="true"><circle cx="8" cy="6" r="5"/><circle cx="22" cy="6" r="5"/><path d="M0 21a8 8 0 0 1 16 0zm17 0q0-4-2-6a9 9 0 0 1 15 6z"/></svg>Play with friends</a>
      <span>Same screen or online</span>
    </div>
    <div class="device"><svg viewBox="0 0 26 26" aria-hidden="true"><g transform="rotate(22 13 13)"><rect x="7" y="2" width="13" height="22" rx="3"/><path d="M12 20h3"/></g></svg>Use your phone as the racket</div>`
  logo.insertAdjacentHTML('afterbegin','<defs></defs>')
  logo.querySelector('defs')!.append(mark)
  root.querySelector('h1')!.append(logo)
  document.body.replaceChildren(root)
  showcase(root)
}

function showcase(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!
  const renderer = new T.WebGLRenderer({canvas, antialias:true})
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(38, 1, .1, 135)
  lightCourt(scene)
  const train = rooftop(scene)
  const floor = new T.Scene()
  court(floor)
  floor.position.z = -3
  scene.add(floor)
  const table = new T.Scene()
  addTable(table)
  scene.add(table)
  const shade = contactMap()
  const players = [true, false].map((fox, index) => {
    const link = root.querySelectorAll('.sport')[index]
    let hover = false, focus = false
    const active = () => hover || focus
    link.addEventListener('pointerenter', () => hover = true)
    link.addEventListener('pointerleave', () => hover = false)
    link.addEventListener('focus', () => focus = true)
    link.addEventListener('blur', () => focus = false)
    const team = new T.Scene()
    scene.add(team)
    const pose = athlete(team, false, shade, { fox, table: !fox })
    const ball = new T.Mesh(new T.SphereGeometry(fox ? .165 : .096, 24, 16),
      new T.MeshStandardMaterial({color: fox ? 0xf3ff2f : 0xfffbea}))
    scene.add(ball)
    const shadow = new T.Mesh(new T.PlaneGeometry(.6,.6),
      new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}))
    shadow.rotation.x = -Math.PI/2
    scene.add(shadow)
    return { team, ball, pose, fox, active, shadow, lift:0, origin:new T.Vector3() }
  })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let time = 0, last = 0
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7, Math.sqrt(1800000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect = w/h
    const distance = Math.max(10, 12 / camera.aspect)
    camera.position.set(0, 2.85, distance)
    camera.lookAt(0, 1.06, 0)
    // Move in for a landscape poster while keeping both rackets on screen.
    camera.zoom = camera.aspect >= 1.2 ? Math.min(1.19, camera.aspect * .785) : 1
    camera.updateProjectionMatrix()
    const spread = Math.min(2.62, distance * camera.aspect * .146)
    for (const {team,fox,origin} of players) {
      origin.set(fox ? -spread : spread, 0, 0)
      team.rotation.y = fox ? .2 : -.2
      team.position.set(0,0,fox ? 10 : 3.88).applyEuler(team.rotation).add(origin)
    }
    table.position.set(spread,0,3.67)
    table.rotation.y = -.12
    draw(0)
  }
  function draw(dt:number) {
    train(time + 2.5)
    for (const player of players) {
      const {team,ball,pose,fox,shadow,origin} = player
      player.lift = T.MathUtils.damp(player.lift, player.active() ? 1 : 0, 14, dt)
      team.position.y = .13 * Math.sin(Math.PI * player.lift)
      const phase = (time * (fox ? .65 : .88) + (fox ? .26 : .42)) % 1
      const bounce = 4 * phase * (1 - phase)
      ball.position.set(origin.x + (fox ? .89 : -1.03),
        (fox ? .165 : 1.116) + (fox ? 1.74 : 1.15) * bounce + player.lift * .4 * bounce,
        fox ? .5 : 1.2)
      shadow.position.set(ball.position.x, fox ? .025 : 1.03, ball.position.z)
      shadow.material.opacity = .85 - bounce * .55
      pose(time,dt,0,0,ball.position,fox ? 1 : -1,player.lift * .45)
    }
    renderer.render(scene,camera)
  }
  function tick(now:number) {
    requestAnimationFrame(tick)
    if (reduced.matches || document.hidden || now-last < 1000/30 - .5) return
    const dt = Math.min((now-last)/1000, .08)
    last = now
    time += dt
    draw(dt)
  }
  resize()
  window.addEventListener('resize',resize)
  requestAnimationFrame(tick)
}
