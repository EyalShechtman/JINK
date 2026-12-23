import * as T from 'three'
import {art} from '../../sdk'
import type {Plane} from './physics'
export function paper(scene:T.Scene,color:string){
  const root=new T.Group();scene.add(root)
  const accent=new T.Color(color).getHex(),ink=0x223455
  const wings=art.sides.map(d=>{
    const g=new T.Group();root.add(g)
    const pos:number[]=[],rgb:number[]=[]
    const sheet=(paint:number,...vertices:number[][])=>{
      const col=new T.Color(paint)
      for(const [x,y,z] of vertices){pos.push(d*x,y,z);rgb.push(col.r,col.g,col.b)}
    }
    const tip=[0,.14,-2.4],fold=[.24,.1,1.19],edge=[2.52,.21,1.44],keel=[0,-.63,1.62]
    sheet(d>0?0xfff0ce:0xfffcf1,tip,fold,edge)
    sheet(d>0?0xe09f69:0xffbc62,tip,keel,fold)
    sheet(ink,tip,[0,.01,1.28],keel)
    sheet(accent,tip,edge,[2.08,.19,1.395])
    sheet(ink,tip,[.33,.107,1.21],fold)
    const a=[.205,.112,.52],b=[1.94,.203,.54],c=[2.19,.22,.94],e=[.23,.11,.92]
    sheet(accent,a,b,c);sheet(accent,a,c,e)
    sheet(ink,[1.24,.184,.18],[1.62,.197,.18],[1.3,.18,-.34])
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))
    const trail=new T.Mesh(new T.ConeGeometry(.064,1,5),new T.MeshBasicMaterial({color:0xfffee4,transparent:true,opacity:.75}))
    g.add(trail);trail.rotation.x=Math.PI/2;trail.position.set(d*2.48,.21,1.45)
    return {g,d,trail}
  })
  const shadow=new T.Mesh(new T.PlaneGeometry(8,6),new T.MeshBasicMaterial({map:art.contactMap(),depthWrite:false,transparent:true}))
  shadow.rotation.x=-Math.PI/2;scene.add(shadow)
  return {root,update(p:Plane,t:number,tuck:boolean,reduced:boolean){
    root.position.set(p.x,p.y,p.z)
    root.rotation.set(p.nose,-p.heading,-p.bank,'YXZ')
    shadow.position.set(p.x,.12,p.z)
    shadow.material.opacity=Math.max(0,1-p.y/20)
    for(const {g,d,trail} of wings){
      g.rotation.z=d*(tuck?-.77:reduced?0:.04*Math.sin(t*6)+Math.max(0,p.flap-1)*2.35)
      trail.visible=!reduced&&(p.v>19||p.whoosh>1.4)
      trail.scale.y=Math.min(5,.2+p.whoosh*.34+p.v*.05);trail.position.z=1.44+trail.scale.y/2
    }
  }}
}
