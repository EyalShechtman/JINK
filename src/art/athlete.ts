import * as T from 'three'
import { Batch, cream, gold, ink, orange, sides, texture } from './shapes.ts'
import type { Frame } from '../rally'

function racket(parent:T.Group, skin:number, accent:number) {
  const b = new Batch()
  b.rod(ink,.067,[0,-.26,0],[0,.37,0])
  b.oval(accent,0,-.26,0,.087,.044,.087)
  for (const side of sides) {
    b.rod(cream,.04,[0,.22,0],[side*.21,.54,0])
    for(let i=1;i<=5;i++) {
      const a = i/6, edge = Math.sqrt(1-a*a)
      b.rod(cream,.008,[side*a*.43,1-edge*.53,0],[side*a*.43,1+edge*.53,0])
      b.rod(cream,.008,[-edge*.43,1+side*a*.53,0],[edge*.43,1+side*a*.53,0])
    }
  }
  b.rod(cream,.008,[0,.47,0],[0,1.53,0])
  b.rod(cream,.008,[-.43,1,0],[.43,1,0])
  b.add(new T.TorusGeometry(.48,.052,10,48),ink,0,1,0,.91,1.1,1)
  b.add(new T.TorusGeometry(.48,.055,10,32,Math.PI),accent,0,1,0,.91,1.1,1)
  b.oval(skin,0,0,0,.23,.207,.22)
  b.oval(skin,.143,.076,.126,.1,.127,.098,.55)
  return b.build(parent)
}

export function contactMap() {
  return texture(128,128,ctx=>{
    const fade = ctx.createRadialGradient(64,64,0,64,64,64)
    fade.addColorStop(0,'rgba(13,24,55,.65)')
    fade.addColorStop(.48,'rgba(13,24,55,.31)')
    fade.addColorStop(1,'rgba(13,24,55,0)')
    ctx.fillStyle = fade
    ctx.fillRect(0,0,128,128)
  })
}

function paddle(parent:T.Group, skin:number, accent:number) {
  const b = new Batch()
  b.box(0xbc6841,0,.055,0,.16,.52,.13,.055)
  b.box(accent,0,-.18,0,.17,.055,.14,.02)
  const face = new T.CylinderGeometry(1,1,1,40)
  b.add(face,0xffd18c,0,.56,0,.325,.078,.37,0,0,Math.PI/2)
  for (const s of sides) {
    b.add(face,s>0 ? ink : 0xf51d35,0,.56,s*.047,.319,.019,.362,0,0,Math.PI/2)
    b.box(cream,0,.29,s*.059,.13,.025,.009)
  }
  b.oval(skin,0,0,0,.207,.175,.19)
  b.oval(skin,.12,.075,.105,.097,.116,.083,.55)
  return b.build(parent)
}

export function athlete(scene:T.Scene, player:boolean, map:T.Texture,
  match?: { fox:boolean; table:boolean }) {
  const fox = match?.fox ?? player
  const table = match?.table ?? false
  const baseline = table ? 3.88 : 10
  const root = new T.Group(), pose = new T.Group()
  scene.add(root)
  root.add(pose)
  const dir = player ? -1 : 1
  root.rotation.y = player ? Math.PI : 0
  root.position.z = -baseline*dir
  const shirt = fox ? 0x20204b : 0xe62728
  const skin = fox ? 0xff571e : cream
  const shadow = new T.Mesh(new T.PlaneGeometry(2.65,1.65),
    new T.MeshBasicMaterial({map, transparent:true, depthWrite:false}))
  shadow.rotation.x = -Math.PI/2
  shadow.position.y = .016
  root.add(shadow)
  const b = new Batch()
  // A fitted jersey, high collar and contrasting shorts.
  b.oval(ink,0,.52,0,.46,.26,.34)
  b.oval(shirt,0,.88,0,.47,.48,.356)
  b.oval(cream,0,1.19,0,.43,.118,.33)
  b.oval(orange,0,1.24,0,.43,.106,.35)
  for(const s of sides){
    b.oval(shirt,s*.405,1.043,0,.18,.184,.23)
    b.oval(cream,s*.441,1.08,-.01,.165,.056,.222,-s*.39)
  }
  for(const z of sides) {
    b.rod(cream,.039,[-.125*z,.87,z*.35],[-.065*z,.8,z*.35],[.028*z,.83,z*.35],[.104*z,1.07,z*.327])
    b.rod(cream,.034,[-.06*z,1.067,z*.327],[.165*z,1.067,z*.327])
  }
  b.build(pose)
  const head = new T.Group()
  head.name = 'head'
  pose.add(head)
  head.position.y=1.68
  b.oval(skin,0,0,0,.62,.52,.53)
  if(fox){
    for(const s of sides){
      b.add(new T.ConeGeometry(1,1,8),skin,s*.54,-.117,0,.21,.44,.24,-s*1.25)
      b.oval(cream,s*.245,-.182,.302,.33,.201,.208,s*.29)
    }
    b.oval(cream,0,-.168,.48,.208,.148,.236)
  }
  b.oval(ink,0,-.106,fox ? .69 : .526,.076,.052,.046)
  b.rod(ink,.018,[-.086,-.19,.495],[0,-.217,.487],[.086,-.19,.495])
  for(const s of sides) b.oval(0xff897b,s*.385,-.12,.394,.094,.05,.029,0,s*.65)
  b.oval(shirt,0,.245,0,.586,.144,.501)
  b.oval(cream,0,.272,0,.583,.042,.495)
  b.oval(orange,-.35,.27,-.393,.12,.113,.109)
  b.build(head)
  const ears=sides.map(s=>{
    if(fox){
      b.add(new T.ConeGeometry(.264,.625,7),ink,0,.239,0,1,1,.74)
      b.add(new T.ConeGeometry(.255,.55,7),skin,0,.178,0,1,1,.8)
      b.add(new T.ConeGeometry(.148,.34,6),0xffbea2,0,.179,.097,1,1,.57)
    }else{
      b.oval(cream,0,.366,0,.182,.549,.135)
      b.oval(0xff8e84,0,.415,.065,.103,.398,.083)
    }
    const ear=b.build(head)
    ear.position.set(s*(fox ? .374 : .26),.331,-.053)
    return ear
  })
  for(const s of sides) {
    b.oval(ink,s*.219,0,.492,.067,.103,.042,0,s*.29)
    b.dot(cream,s*.219-.014,.037,.531,.021)
  }
  const eyes=b.build(head,false)
  eyes.position.y=.014
  if(fox){
    b.oval(skin,0,0,-.396,.213,.208,.468)
    b.add(new T.ConeGeometry(.189,.458,10),cream,0,0,-.84,1,1,1,0,0,-Math.PI/2)
  } else b.oval(cream,0,0,-.36,.185,.185,.185)
  const tail=b.build(pose)
  tail.position.set(.18,.55,-.19)
  const shoes = sides.map(s=>{
    b.oval(ink,0,0,0,.264,.149,.316)
    b.oval(cream,0,-.063,.021,.263,.095,.319)
    b.oval(shirt,0,.036,-.285,.13,.053,.039)
    for(const z of [.17,.235]) b.oval(cream,0,.115,z,.103,.023,.027)
    const foot = b.build(root)
    foot.position.set(.33*s,.16,0)
    return foot
  })
  b.oval(skin,0,0,0,.224,.215,.209)
  b.oval(skin,-.125,.09,.104,.115,.13,.114)
  const hand = b.build(pose)
  const grip = (table ? paddle : racket)(root,skin,fox ? gold : orange)
  // Stretch each segment between the animated joints in root space.
  function limb(color:number,r:number,name='') {
    b.oval(color,0,0,0,r,.5,r)
    const mesh=b.build(root)
    mesh.name = name
    const axis=new T.Vector3(0,1,0), delta=new T.Vector3()
    return (a:T.Vector3,end:T.Vector3)=>{
      delta.subVectors(end,a)
      mesh.position.lerpVectors(a,end,.5)
      mesh.scale.y=delta.length()+r
      mesh.quaternion.setFromUnitVectors(axis,delta.normalize())
    }
  }
  const arms=sides.map(s=>[limb(shirt,.122),limb(skin,.11,s===-1 ? 'rightForearm' : 'leftForearm')])
  const legs=sides.map(()=>limb(ink,.138))
  const shoulder=new T.Vector3(), wrist=new T.Vector3(), elbow=new T.Vector3()
  grip.name = 'racket'
  const livePosition = new T.Vector3()
  const impact = new T.Vector3()
  const blade = new T.Vector3()
  let shuffle = 0
  let retreat = 0, restingSide = 1, struck = false
  let face = 0, lift = 0, roll = 0, tracking = 0, held = 1, load = 0
  let lastX = 0, speed = 0, lastTime = Infinity
  return (time:number,dt:number,x:number,swing:number,ball:T.Vector3,
    side=1,windup=0,approach=0,power=.5,backhand=false)=>{
    const t = time + (fox ? 0 : 1.7)
    if (time <= lastTime || scene.userData.resetGrip) { lastX = x; speed = 0 }
    const velocity = dt>0 ? T.MathUtils.clamp(dir*(x-lastX)/(dt*7),-1,1) : 0
    speed = T.MathUtils.damp(speed,velocity,14,dt)
    lastX = x
    const running = Math.abs(speed)
    // Tie the side steps to travel, so planted feet do not keep cycling at rest.
    if (table) shuffle += velocity * dt * 18
    const stride = Math.sin(table ? shuffle : 19*t)
    const follow = Math.sin(Math.PI*swing)*(.85+.3*power)
    const contact = swing + approach
    const input: Frame['grip'] = player ? scene.userData.playerGrip : scene.userData.opponentGrip
    const reset = time < lastTime || scene.userData.resetGrip
    lastTime = time
    if (reset || !swing) struck = false
    if (player && !table) {
      // Step back with the ball during late grace, then recover gradually.
      if (reset) retreat = 0
      if (!swing || swing === 1) retreat = T.MathUtils.clamp(ball.z-9.4,0,.82)
      root.position.z = 10 + retreat*(swing ? T.MathUtils.smoothstep(swing,0,1) : 1)
    }
    const alpha = reset ? 1 : 1-Math.exp(-42*dt)
    if (input) {
      held = input.hand === 'right' ? 1 : -1
      face += (input.side-face)*alpha
      lift += (input.lift-lift)*alpha
      roll += (input.roll-roll)*alpha
    }
    tracking += (Number(!!input)-tracking)*(reset ? 1 : 1-Math.exp(-24*dt))
    if (tracking < .001) tracking = 0
    // Fade the phone out through approach and back in through follow-through.
    const live = tracking*(1-T.MathUtils.smoothstep(contact,0,1))
    const holdingSide = tracking ? held : backhand ? -side : side
    load += (windup-load)*alpha
    const coil = (tracking ? load*(1-contact) : windup)*(.75+.5*power)
    const ready = T.MathUtils.smoothstep(dir*(ball.z-root.position.z),0,6)
      * (1-T.MathUtils.smoothstep(dir*(ball.z-root.position.z),6,11))
    // A stroke may change sides before a live grip packet arrives.
    restingSide += (side-restingSide)*(reset ? 1 : 1-Math.exp(-14*dt))
    const reachSide = T.MathUtils.lerp(restingSide,side,contact)
    const stance = reachSide*(1-live)+face*live
    root.position.x = x
    const spring = follow*.09 + running*.04*Math.abs(stride)
    pose.scale.set(1-spring*.5,1+spring,1-spring*.5)
    pose.position.y = .028*Math.sin(t*4)+running*.097*Math.abs(stride)+.076*follow
    if (table) {
      pose.scale.setScalar(1)
      pose.position.y = -.06 - .12*coil + .06*follow + .035*running*Math.abs(stride)
    }
    pose.rotation.z = -.15*speed+side*(.13*coil-.165*contact)
    pose.rotation.y = .29*dir*Math.tanh((ball.x-x)*.55)-.4*stance*ready+side*(-.58*coil+.64*follow+.25*contact)
    // Bring the hitting shoulder forward for cross-body reaches.
    const across = Math.max(0,-holdingSide*stance)
    pose.rotation.y += holdingSide*.85*across
    pose.position.x = holdingSide*.17*across
    pose.rotation.x = .058*ready+.075*contact
    if (table) {
      pose.rotation.x += .1 + .08*coil
      pose.position.x += side*(.1*coil - .12*follow)
    }
    head.rotation.y=.29*dir*Math.tanh(ball.x-x)-pose.rotation.y*.48
    head.rotation.x=-.09*ball.y+.12*coil
    tail.rotation.y=-.86-.24*Math.sin(t*5)+.44*speed
    tail.rotation.x=.23+.17*stride*running
    ears.forEach((ear,i)=>{
      ear.rotation.z=-sides[i]*(fox ? .36 : .21)-speed*.21+.09*Math.sin(t*5+i)
      ear.rotation.x=-.17-.33*running-.49*follow
    })
    eyes.scale.y = .08+.92*Math.min(1,Math.abs(t%3.7-1.6)*15)
    shoes.forEach((shoe,i)=>{
      const phase = sides[i]*stride*running
      shoe.position.y = .16+.176*Math.max(0,phase)
      shoe.position.z = .16*phase
      if (table) {
        shoe.position.x = sides[i]*(.41 + .06*coil) - sides[i]*.18*Math.cos(shuffle)*running
        shoe.position.y = .16 + .09*Math.max(0,phase)
        shoe.position.z = .08*phase + sides[i]*side*(.12*coil - .09*follow)
      }
    })
    hand.position.set(holdingSide*(.896-.26*follow-.35*coil),.866+.069*Math.cos(t*4)+.22*ready,.31+.3*ready)
    // Mirror the grip and torso around the local centreline. At contact the string
    // centre is one unit above the grip, matching the rally's .95 offset.
    const recover = 1-contact
    grip.position.set(
      reachSide*(-.95+.92*follow-.28*coil),
      .25*contact+(.89+.06*Math.sin(4*t))*recover+.49*follow+(backhand ? .14 : -.12)*coil,
      .6*contact+(.29-.58*ready)*recover+.94*follow-.68*coil,
    )
    grip.rotation.set(
      .08*recover+.44*follow,
      reachSide*(-.56*ready*recover+.64*follow-.42*coil),
      reachSide*((.45+.56*ready)*recover-1.49*follow+(backhand ? .35 : .76)*coil),
      'YXZ',
    )
    if (live) {
      // Local X is reversed for the near player. Keep the wrist in front
      // when crossing the chest and rotate the strings around the handle.
      // Park beside the holding shoulder so the head never hides the
      // resting strings. Sweep forward around the torso on a backhand.
      const edge = 1-face*face
      const cross = T.MathUtils.smoothstep(-held*face,0,1)
      const reach = .79*held*(1-2*cross)+.15*face
      livePosition.set(-reach-.16*side*coil,
        1.04+.42*lift+.13*coil, .54+.29*(1-reach*reach)-.18*coil)
      grip.position.lerp(livePosition,live)
      // Both broad faces show the strings. Turn edge-on between them.
      const lerp = T.MathUtils.lerp
      grip.rotation.set(
        lerp(grip.rotation.x,.16-.34*edge-.45*lift,live),
        lerp(grip.rotation.y,held*1.06*edge-.28*side*coil,live),
        lerp(grip.rotation.z,.89*face+.52*held*edge+.38*roll+.35*side*coil,live),
        'YXZ',
      )
    }
    // At contact the racket is upright. Account for unfinished footwork
    // and the actual bounce height/depth, then release into follow-through.
    if ((player || match) && swing === 1) {
      struck = true
      impact.copy(ball)
    }
    if (!table && (player || match) && (approach || struck)) {
      const blend = T.MathUtils.smoothstep(contact,0,1)
      // Keep the swing anchored as the feet complete their step.
      grip.position.x += (dir*((struck ? impact.x : ball.x)-x)+.95*side)*blend
      if (struck) {
        grip.position.y += (impact.y-1.25)*blend
        grip.position.z += (baseline+retreat+dir*impact.z-.6)*blend
      }
    }
    if (table) {
      // Uncoil into a short drive. Anchor the rubber surface against the
      // ball at impact, then swing through that fixed point during recovery.
      const blend = T.MathUtils.smoothstep(contact,0,1)
      grip.position.y += .14 + .15*coil
      grip.position.x += reachSide*.2*coil
      grip.rotation.z -= reachSide*.4*coil
      grip.rotation.x *= .7
      if (approach || struck) {
        const target = struck ? impact : ball
        const drive = follow * (.7 + .3*power)
        grip.rotation.x = T.MathUtils.lerp(grip.rotation.x, .1 + .24*drive, blend)
        grip.rotation.y = T.MathUtils.lerp(grip.rotation.y, side*(.12 + .48*drive), blend)
        grip.rotation.z = T.MathUtils.lerp(grip.rotation.z, side*(.85 - 1.32*drive), blend)
        // The angled blade centre sits .56 above the wrist. Include the
        // face thickness (.0565) and ball radius (.096) along its normal.
        blade.set(0,.56,.1525).applyEuler(grip.rotation)
        livePosition.set(
          dir*(target.x-x) + side*.43*drive,
          target.y + .22*drive,
          (struck ? baseline + dir*target.z : .68) + .38*drive,
        ).sub(blade)
        grip.position.lerp(livePosition,blend)
      }
    }
    pose.updateMatrix()
    sides.forEach((s,i)=>{
      shoulder.set(.39*s,1.06,0).applyMatrix4(pose.matrix)
      if(s===-holdingSide) wrist.copy(grip.position)
      else wrist.copy(hand.position).applyMatrix4(pose.matrix)
      elbow.lerpVectors(shoulder,wrist,.5)
      elbow.y-=.16
      elbow.x+=s*.119
      if (s===-holdingSide) elbow.z+=.18*across
      arms[i][0](shoulder,elbow)
      arms[i][1](elbow,wrist)
      shoulder.set(.25*s,.51,0).applyMatrix4(pose.matrix)
      legs[i](shoulder,shoes[i].position)
    })
  }
}
