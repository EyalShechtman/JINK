import * as T from 'three'
import { lightCourt } from '../art'
import { strokeSide, type Frame } from '../rally'
import { athlete, contactMap } from './athlete'
import { court } from './court'
import { rooftop } from './rooftop'
import { halfLength, halfWidth, tableCourt, tableHeight } from './table'

export function matchView(canvas:HTMLCanvasElement, sport:'tennis'|'table', player:0|1) {
  const table = sport === 'table'
  const renderer = new T.WebGLRenderer({canvas, antialias:true})
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(46,1,.1,150)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const map = contactMap()
  lightCourt(scene)
  if (table) tableCourt(scene,map)
  else court(scene)
  const train = rooftop(scene)
  const near = athlete(scene,true,map,{fox:player===0,table})
  const far = athlete(scene,false,map,{fox:player===1,table})
  const sx = table ? .4 : 1, sz = table ? .34 : 1
  const radius = table ? .096 : .2
  const sphere = new T.SphereGeometry(1,16,12)
  const ball = new T.Mesh(sphere,new T.MeshStandardMaterial({
    color:table ? 0xfff9d6 : 0xeaff24, emissive:table ? 0x66401a : 0x676400,
    depthTest:false, depthWrite:false,
  }))
  // Keep the ball legible even as it passes behind the near athlete.
  ball.renderOrder = 10
  ball.scale.setScalar(radius)
  scene.add(ball)
  const shadow = new T.Mesh(new T.CircleGeometry(radius*1.3,20),
    new T.MeshBasicMaterial({color:0x120d32,transparent:true,depthWrite:false}))
  shadow.rotation.x = -Math.PI/2
  scene.add(shadow)
  const trail = Array.from({length:8},(_,i)=>{
    const dot = new T.Mesh(sphere,new T.MeshBasicMaterial({
      transparent:true,opacity:.52-.06*i,depthWrite:false,
    }))
    dot.scale.setScalar(radius*(.8-.085*i))
    scene.add(dot)
    return dot
  })
  const flash = new T.Mesh(new T.RingGeometry(.87,1,32),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}))
  scene.add(flash)
  let width = 0, height = 0
  function resize(w:number,h:number) {
    width = w
    height = h
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(1300000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect = w/h
    const extra = Math.max(0,(table ? .77 : .94)/camera.aspect-1)
    if (table) {
      camera.zoom = 1 + .15*T.MathUtils.smoothstep(camera.aspect,.95,1.4)
      camera.position.set(0,5.3+extra*2.4,10.9+extra*6)
      camera.lookAt(0,1.35,1.65)
    } else {
      camera.position.set(0,8+extra*5,23+extra*11)
      camera.lookAt(0,.65+Math.min(1,extra)*1.15,3)
    }
    camera.updateProjectionMatrix()
  }

  let lastTime = -1, flashTime = -1, farSide = 1
  let nearOffset = 0, farOffset = 0
  let previousEffect:Frame['effect'] = null
  function draw(f:Frame, opponent?:Frame) {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    if (width!==w || height!==h) resize(w,h)
    const fresh = lastTime<0 || f.time<lastTime || f.time-lastTime>.25
    const dt = fresh ? 1/60 : f.time-lastTime
    lastTime = f.time
    const effect = f.effect!==previousEffect ? f.effect : null
    previousEffect = f.effect
    const hit = effect==='perfect' || effect==='hit'
    // A slow frame can contain contact plus part of the next flight.
    // Show both seats the same impact before drawing the outgoing ball.
    const remote = table && effect==='cpu' ? opponent?.impact : undefined
    const point = hit && f.impact ? f.impact : remote
      ? { x:-remote.x, y:remote.y, z:-remote.z, playerX:f.playerX } : f
    const resetTrail = fresh || (table && (f.score===0 && effect==='cpu' || Math.abs(point.z)>17))
      || Math.abs(point.z*sz-ball.position.z)>6*sz
    const y = table ? tableHeight+radius+(point.y-.18)*.39 : point.y
    for(let i=trail.length-1;i>=0;i--) {
      const dot = trail[i]
      dot.visible = !resetTrail && !reduced && (i===0 || trail[i-1].visible)
      dot.position.copy(i===0 ? ball.position : trail[i-1].position)
      dot.material.color.setHex(f.spin<-.3 ? 0xb8bcff : table || f.spin>.3 ? 0xff9327 : 0xfff85a)
    }
    ball.position.set(point.x*sx,y,point.z*sz)
    if (table) ball.visible = Math.abs(point.z) < 17
    const {x,z} = ball.position
    const onTable = table && Math.abs(z)<halfLength && Math.abs(x)<halfWidth
    shadow.visible = ball.visible
    shadow.position.set(x,onTable ? tableHeight+.012 : .028,z)
    shadow.material.opacity = Math.max(.12,.54-(y-shadow.position.y)*(table ? .38 : .09))
    scene.userData.playerGrip = f.grip
    scene.userData.opponentGrip = opponent?.grip
    scene.userData.resetGrip = fresh
    train(f.time)
    if (opponent) farSide = strokeSide(opponent)
    else if (f.cpuSwing===1 || effect==='cpu' ||
        (!f.cpuSwing && point.z < -7 && Math.abs(f.cpuX-point.x)>.3)) {
      farSide = f.cpuX>=point.x ? 1 : -1
    }
    // Shrink the court, but preserve room beside the head for the paddle.
    const side = strokeSide(f)
    if (table) {
      const ease = fresh ? 1 : 1-Math.exp(-22*dt)
      nearOffset += (-.68*side-nearOffset)*ease
      farOffset += (.68*farSide-farOffset)*ease
    }
    near(f.time,dt,point.playerX*sx+nearOffset,hit ? 1 : f.playerSwing,ball.position,
      side,f.windup,f.approach,f.power,f.stroke==='backhand')
    far(f.time,dt,(remote ? -remote.playerX : f.cpuX)*sx+farOffset,effect==='cpu' ? 1 : f.cpuSwing,ball.position,
      farSide,opponent?.windup,opponent?.approach,opponent?.power,opponent?.stroke==='backhand')
    if (hit || effect==='cpu' || effect==='bounce') {
      flashTime = f.time
      flash.position.copy(ball.position)
      flash.material.color.setHex(effect==='perfect' ? 0xffdf33 : 0xffffff)
      if (effect==='bounce') {
        flash.rotation.set(-Math.PI/2,0,0)
        if (table) flash.position.y = tableHeight + .013
      }
      else flash.quaternion.copy(camera.quaternion)
    }
    const age = (f.time-flashTime)*4.8
    flash.visible = !reduced && age>=0 && age<1
    flash.scale.setScalar(radius*(1+4*age))
    flash.material.opacity = 1-age
    const tracking = 1-T.MathUtils.smoothstep(camera.aspect,.4,table ? 1 : 1.1)
    camera.position.x = tracking*(sx*f.playerX+nearOffset)*(table ? .44 : .56)
    renderer.render(scene,camera)
  }
  function dispose() {
    const materials = new Set<T.Material>()
    scene.traverse(obj=>{
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose()
        materials.add(obj.material)
      }
      if (obj instanceof T.DirectionalLight) obj.dispose()
    })
    for(const mat of materials) {
      if ('map' in mat && mat.map instanceof T.Texture) mat.map.dispose()
      mat.dispose()
    }
    renderer.dispose()
  }
  return { draw, dispose }
}
