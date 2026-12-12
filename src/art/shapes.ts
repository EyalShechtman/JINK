import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const cream = 0xfff5df, ink = 0x29223e, orange = 0xff5028, gold = 0xffcc43
export const sides = [-1, 1]
const sphere = new T.SphereGeometry(1, 18, 12)
const bead = new T.SphereGeometry(1, 8, 5)
const detail = new T.SphereGeometry(1, 5, 3)
const cube = new T.BoxGeometry()
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: .68 })

// Bake parts that move together into a single draw with linear vertex colours.
export class Batch {
  private parts: T.BufferGeometry[] = []
  add(shape: T.BufferGeometry, color: number, x: number, y: number, z: number,
      w=1, h=1, d=1, tilt=0, yaw=0, pitch=0) {
    const g = shape.clone()
    if (!g.index) g.setIndex(Array.from({length:g.attributes.position.count}, (_,i)=>i))
    g.deleteAttribute('uv')
    g.scale(w,h,d).rotateZ(tilt).rotateX(pitch).rotateY(yaw).translate(x,y,z)
    const c = new T.Color(color)
    const colors = new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3),3)
    for (let i=0; i<colors.count; i++) colors.setXYZ(i,c.r,c.g,c.b)
    g.setAttribute('color',colors)
    this.parts.push(g)
  }
  oval(c:number,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0,yaw=0,pitch=0) {
    this.add(sphere,c,x,y,z,w,h,d,tilt,yaw,pitch)
  }
  dot(c:number,x:number,y:number,z:number,w:number,h=w,d=w,tilt=0,yaw=0,pitch=0) {
    this.add(w < .15 ? detail : bead,c,x,y,z,w,h,d,tilt,yaw,pitch)
  }
  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=0) {
    if (r) this.add(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z)
    else this.add(cube,c,x,y,z,w,h,d)
  }
  rod(c:number,r:number,...points:number[][]) {
    const curve = new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
    this.add(new T.TubeGeometry(curve,points.length===2?1:16,r,8),c,0,0,0)
  }
  build(parent:T.Object3D, cast=true, receive=true, material:T.Material=paint) {
    const mesh = new T.Mesh(mergeGeometries(this.parts),material)
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    parent.add(mesh)
    this.parts = []
    return mesh
  }
}

export function texture(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
