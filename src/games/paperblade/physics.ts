import {Vector3 as V,Quaternion,Plane} from 'three'
export const grip=new V(0,-2.65,2.4)
export function pose(q:Quaternion){
  const axis=new V(0,.84,-.543).normalize().applyQuaternion(q)
  return {axis,edge:new V(1,0,0).applyQuaternion(q),tip:grip.clone().addScaledVector(axis,5.55)}
}
export type Pose=ReturnType<typeof pose>
export function sweep(a:Pose,b:Pose,dt:number){
  const speed=a.axis.angleTo(b.axis)/Math.max(1/120,dt)
  const travel=b.axis.clone().sub(a.axis).normalize()
  const edge=Math.abs(travel.dot(b.edge))
  const normal=a.axis.clone().cross(b.axis).normalize()
  return {speed,edge,normal,travel,angle:Math.atan2(travel.y,travel.x),
    contact(p:V,r:number){
      const rel=p.clone().sub(grip)
      const offset=rel.dot(normal)
      if(Math.abs(offset)>r||speed<1.35||edge<.27)return null
      const projected=rel.clone().addScaledVector(normal,-offset)
      const along=Math.min(5.55,projected.length())
      const span=a.axis.angleTo(b.axis)
      const nearest=projected.angleTo(a.axis)+projected.angleTo(b.axis)<span+.0001?projected.normalize():
        projected.dot(a.axis)>projected.dot(b.axis)?a.axis:b.axis
      if(rel.distanceTo(nearest.clone().multiplyScalar(along))>r)return null
      return new Plane().setFromNormalAndCoplanarPoint(normal,grip)
    }}
}
export function parry(a:V,b:V){return Math.abs(a.dot(b))<.79}
// Which of the three guards a blade is in: -1 leaning left, 0 upright, 1 leaning right. They never overlap,
// so a blade moved without watching is right one time in three, whatever its rhythm.
// How far it leans past that does not matter.
export function guard(axis:V){
  const lean=Math.atan2(axis.x,axis.y)
  return Math.abs(lean)<.24?0:Math.sign(lean)
}
// The same pose drawn leaning no further than `most`, so a parry still looks like crossed swords.
export function upright(p:Pose,most:number):Pose{
  const lean=Math.atan2(p.axis.x,p.axis.y),over=lean-Math.max(-most,Math.min(most,lean))
  if(!over)return p
  const back=new Quaternion().setFromAxisAngle(new V(0,0,1),over),axis=p.axis.clone().applyQuaternion(back)
  return {axis,edge:p.edge.clone().applyQuaternion(back),tip:grip.clone().addScaledVector(axis,5.55)}
}
export function direction(angle:number,mark:number){return Math.cos(angle-mark)>.53}
// The mark as an arrow on screen, where 0 is a cut to the player's right and a quarter turn is up.
export function arrow(mark:number){return '→↗↑↖←↙↓↘'[Math.round(mark/Math.PI*4)&7]}

export type Facet={points:V[],color:number,cap?:boolean}
// Clip each convex paper shell separately. Angular sorting is valid because
// a section of a convex shell is itself convex.
export function split(shell:Facet[],plane:Plane){
  const halves:[Facet[],Facet[]]=[[],[]],ring:V[]=[]
  for(const face of shell){
    const polygons:[V[],V[]]=[[],[]]
    face.points.forEach((a,i)=>{
      const b=face.points[(i+1)%face.points.length]
      const da=plane.distanceToPoint(a),db=plane.distanceToPoint(b)
      if(da>=0)polygons[0].push(a)
      if(da<=0)polygons[1].push(a)
      if(!da)ring.push(a)
      if(da*db<0){
        const point=a.clone().lerp(b,da/(da-db))
        ring.push(point)
        polygons.forEach(p=>p.push(point))
      }
    })
    polygons.forEach((points,i)=>{if(points.length>=3)halves[i].push({...face,points})})
  }
  const points=ring.filter((v,i)=>ring.findIndex(w=>v.distanceToSquared(w)<1e-10)===i)
  if(points.length>=3&&halves.every(h=>h.length>1)){
    const center=points.reduce((v,p)=>v.add(p),new V()).multiplyScalar(1/points.length)
    const u=points[0].clone().sub(center).normalize(),v=plane.normal.clone().cross(u)
    const theta=(p:V)=>{const r=p.clone().sub(center);return Math.atan2(r.dot(v),r.dot(u))}
    points.sort((a,b)=>theta(a)-theta(b))
    halves[1].push({points,cap:true,color:0xffdea0})
    halves[0].push({points:points.slice().reverse(),cap:true,color:0xffdea0})
  }
  return halves
}
export function exchange(attacker:V,guard:V,speed:number,edge:number,guardAge:number){
  if(speed<1.6||edge<.27)return 'miss'
  if(parry(attacker,guard))return guardAge<.23?'perfect':'block'
  return 'strike'
}
export function phrase(i:number){
  const phase=Math.min(2,Math.floor(i/9)),count=3+phase+i%3
  const beat=[.6,.5,.4][phase]
  const notes=Array.from({length:count},(_,j)=>{
    const slot=i%2?count-j-1:j
    return {delay:[0,.5,1,1.25,2,2.5,3][j]*beat,
      x:(slot-(count-1)/2)*Math.min(2.45,8.7/(count-1)),
      lift:10.25+((j+i)%3)*.58,
      crane:i>=2&&j===(i*3)%count,mark:i>1&&j===count-2?(i%2?Math.PI:0):null}
  })
  return {interval:beat*[5,5.5,6][phase],notes}
}

// Segment intersection in the view plane, with a little room at either tip.
export function crossing(a:V,b:V,c:V,d:V){
  const u=b.clone().sub(a).setZ(0),v=d.clone().sub(c).setZ(0),w=c.clone().sub(a)
  const det=u.x*v.y-u.y*v.x
  if(Math.abs(det)<1e-5||!parry(u.clone().normalize(),v.clone().normalize()))return false
  const s=(w.x*v.y-w.y*v.x)/det,t=(w.x*u.y-w.y*u.x)/det
  return s>-.14&&s<1.17&&t>-.14&&t<1.17
}

export function describeCut(angle:number,speed:number){
  const rise=Math.abs(Math.sin(angle))
  const line=rise<.17?'Level':rise>.98?'Upright':'Diagonal'
  const pace=speed>=8?'lightning fast':speed>=4?'swift':'steady'
  return line+' and '+pace
}
