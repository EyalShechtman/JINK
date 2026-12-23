import * as T from 'three'
export const tween=(a:number,b:number,t:number)=>a+(b-a)*T.MathUtils.smoothstep(t,0,1)
export function spring(x=0){
  let v=0
  return (goal:number,dt:number,hz=3)=>{
    const k=2*Math.PI*hz,d=x-goal,s=(v+k*d)*dt,f=Math.exp(-k*dt)
    v=(v-k*s)*f
    return x=goal+(d+s)*f
  }
}
export function randomSource(seed:number){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function sphereBox(ball:T.Sphere,box:T.Box3){return box.intersectsSphere(ball)}
export function sphereCapsule(ball:T.Sphere,line:T.Line3,r:number){
  return line.closestPointToPoint(ball.center,true,new T.Vector3()).distanceTo(ball.center)<=ball.radius+r
}
export function sweep(ball:T.Sphere,delta:T.Vector3,target:T.Box3|T.Sphere){
  const ray=new T.Ray(ball.center,delta.clone().normalize()),hit=new T.Vector3()
  if(target instanceof T.Box3){
    const box=target.clone().expandByScalar(ball.radius)
    if(box.containsPoint(ball.center))return 0
    if(!ray.intersectBox(box,hit))return Infinity
  }else{
    const s=target.clone();s.radius+=ball.radius
    if(s.containsPoint(ball.center))return 0
    if(!ray.intersectSphere(s,hit))return Infinity
  }
  const fraction=hit.distanceTo(ball.center)/delta.length()
  return fraction<=1?fraction:Infinity
}
