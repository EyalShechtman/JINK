import * as T from 'three'
import { Batch, cream, gold, ink, orange, sides, texture } from './shapes'

export function court(scene:T.Scene) {
  const b = new Batch()
  // Paint once in court units. Keep the thin regulation lines in geometry.
  const surface = texture(1024,1536,c=>{
    c.translate(512,768)
    c.scale(51.2,48)
    c.fillStyle = '#e03926'
    c.fillRect(-10,-16,20,32)
    c.fillStyle = '#282957'
    c.fillRect(-5,-11,10,22)
    c.fillStyle = '#343e8d'
    c.fillRect(-5,-6.3,10,12.6)
    const light = c.createLinearGradient(-8,-8,7,11)
    light.addColorStop(0,'#ff976124')
    light.addColorStop(.52,'#fffbee04')
    light.addColorStop(1,'#14134969')
    c.fillStyle = light
    c.fillRect(-10,-16,20,32)
    function shade(x:number,z:number,w:number,h:number) {
      c.save()
      c.translate(x,z)
      c.scale(w,h)
      const g = c.createRadialGradient(0,0,0,0,0,1)
      g.addColorStop(0,'#11254cab')
      g.addColorStop(1,'#11254c00')
      c.fillStyle = g
      c.fillRect(-1,-1,2,2)
      c.restore()
    }
    shade(0,-15.4,18,1.6)
    shade(0,0,6,.22)
    for(const side of sides) {
      shade(9.3*side,0,1.4,32)
      shade(5.54*side,0,.65,.48)
      c.save()
      c.translate(6.7*side,4.4)
      c.rotate(-side*Math.PI/2)
      c.transform(1,0,-.27,1,0,0)
      c.fillStyle = '#ffeed3'
      c.font = '1000 1.42px Arial, sans-serif'
      c.textAlign = 'center'
      c.fillText('JINK',0,.51)
      for(const end of sides) for(let i=0;i<3;i++)
        c.fillRect(end*(2.18+i*.39)-.11,-.5,.22,1)
      c.restore()
    }
    // Long shadows cast across the perimeter by the light pylons.
    c.fillStyle = '#1b154b4d'
    for(const z of [-13,-3,7]){
      c.save()
      c.translate(-10,z)
      c.transform(1,.84,0,1,0,0)
      c.fillRect(0,-.13,5.85,.26)
      c.fillRect(5.85,-1.12,.82,2.24)
      c.restore()
    }
    // Place the HUD serve mark behind the player.
    const mark = new Path2D('M16 2H49L38 27Q33 39 18 39H1L6 28H20Q25 28 27 22L31 13H11Z')
    c.save()
    c.translate(0,13.25)
    c.scale(.051,.051)
    c.translate(-25,-20)
    c.fillStyle='#fff1cfbb'
    c.fill(mark)
    c.beginPath()
    c.arc(14,20,5,0,Math.PI*2)
    c.fill()
    c.restore()
    // Fine pigment grain, stable across frames and filtered by the mip chain.
    const pixels = c.getImageData(0,0,1024,1536)
    let seed = 581
    for(let i=0;i<pixels.data.length;i+=4) {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0
      const grain = ((seed>>>27)-15)*.68*Math.min(1,(pixels.data.length-i)/196608)
      for(let j=i;j<i+3;j++) pixels.data[j]+=grain
    }
    c.putImageData(pixels,0,0)
  })
  surface.anisotropy = 4
  // Extend the apron below the portrait camera, clamping to the edge paint.
  const plane = new T.PlaneGeometry(20,48)
  surface.repeat.y = 1.5
  surface.offset.y = -.5
  const floor = new T.Mesh(plane,
    new T.MeshStandardMaterial({map:surface,roughness:.94}))
  floor.position.z = 8
  floor.rotation.x = -Math.PI/2
  floor.receiveShadow = true
  scene.add(floor)
  for(const s of sides) {
    b.box(cream,s*4.957,.005,0,.086,.006,22)
    b.box(cream,0,.005,s*10.957,10,.006,.086)
    b.box(cream,0,.005,s*6.3,10,.006,.074)
    b.box(cream,0,.005,s*10.81,.084,.006,.28)
  }
  b.box(cream,0,.005,0,.074,.006,12.6)
  b.build(scene,false)

  // Mipmapped mesh keeps the net translucent at a distance without aliasing.
  const map = texture(64,64,ctx=>{
    ctx.fillStyle = '#1e2840'
    ctx.fillRect(0,0,6,64)
    ctx.fillRect(0,0,64,6)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(110,9)
  const net = new T.Mesh(new T.PlaneGeometry(11,.9),
    new T.MeshBasicMaterial({map,transparent:true,opacity:.74,side:T.DoubleSide,depthWrite:false}))
  net.position.y = .5
  scene.add(net)
  b.box(cream,0,.954,0,11,.092,.058,.026)
  b.box(0x344266,0,.056,0,11,.043,.042)
  b.box(cream,0,.51,0,.062,.972,.066)
  for(const s of sides) {
    const x = s*5.54
    b.box(ink,x,.55,0,.21,1.1,.21,.064)
    b.box(orange,x,.56,0,.225,.86,.225,.065)
    b.box(cream,x,1.08,0,.24,.102,.24,.047)
    b.box(ink,x,.074,0,.44,.148,.47,.07)
    b.box(gold,x,.27,0,.23,.05,.23,.021)
    b.dot(gold,x,.847,.112,.059,.059,.022)
  }
  b.build(scene)
}
