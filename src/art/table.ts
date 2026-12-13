import * as T from 'three'
import { Batch, cream, gold, ink, orange, sides, texture } from './shapes'

export const tableHeight = 1.02
export const halfLength = 2.92
export const halfWidth = 2.05

export function tableCourt(scene:T.Scene, shade:T.Texture) {
  const b = new Batch()
  // A warm slatted deck surrounds a recessed blue playing mat.
  for(let i=0;i<80;i++)
    b.box(i%3===0 ? 0xad5050 : 0xb9554b,0,-.06,-15.7+i*.6,20,.1,.59)
  b.box(ink,0,-.04,0,9.4,.08,12.8,.04)
  b.box(0x253d72,0,-.035,0,9.16,.08,12.56)
  for(const side of sides) {
    for(let i=0;i<5;i++)
      b.box(i===0 ? gold : orange,side*4.1,.008,side*(i*.22+4.5),.64,.005,.11)
    b.box(0x4972ad,side*4.1,.008,0,.045,.005,8.45)
  }
  b.build(scene,false)
  const shadow = new T.Mesh(new T.PlaneGeometry(9,11),
    new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}))
  shadow.rotation.x = -Math.PI/2
  shadow.position.y = .012
  scene.add(shadow)

  addTable(scene)
}

export function addTable(scene:T.Scene) {
  const b = new Batch()
  const w = halfWidth, d = halfLength, h = tableHeight
  b.box(ink,0,h-.12,0,2*w,.21,2*d,.045)
  b.box(0x007f96,0,h-.025,0,2*w,.05,2*d,.014)
  b.box(cream,0,h+.003,0,.021,.006,2*d)
  for(const s of sides) {
    b.box(cream,s*(w-.025),h+.003,0,.05,.006,2*d)
    b.box(cream,0,h+.003,s*(d-.025),2*w,.006,.05)
    b.box(orange,0,h-.16,s*d,2*w-.09,.034,.012)
    b.box(orange,s*w,h-.16,0,.012,.034,2*d-.09)
    for(const end of sides) {
      const x = s*1.68, z = end*2.52
      b.box(ink,x,.46,z,.14,.8,.14,.025)
      b.box(gold,x,.21,z,.15,.062,.15)
      b.box(ink,x,.065,z,.28,.13,.28,.04)
      b.rod(0x60749a,.045,[x,.3,z],[x*.48,.86,z])
    }
    const post = s*(w+.105)
    b.box(ink,post,h+.14,0,.092,.58,.11,.02)
    b.box(gold,post,h+.42,0,.098,.05,.12,.012)
    b.box(orange,post,h-.09,0,.22,.09,.18,.02)
  }
  b.box(cream,0,h+.39,0,4.31,.035,.027)
  b.box(ink,0,h+.02,0,4.31,.026,.022)
  b.build(scene)
  const mesh = texture(32,32,c=>{
    c.fillStyle = '#111636'
    c.fillRect(0,0,6,32)
    c.fillRect(0,0,32,6)
  })
  mesh.wrapS = mesh.wrapT = T.RepeatWrapping
  mesh.repeat.set(112,10)
  const net = new T.Mesh(new T.PlaneGeometry(4.3,.37),
    new T.MeshBasicMaterial({map:mesh,transparent:true,depthWrite:false}))
  net.position.y = h+.205
  scene.add(net)
}
