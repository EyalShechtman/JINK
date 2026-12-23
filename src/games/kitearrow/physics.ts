export type Point={x:number,y:number}
export function flight(power:number,wind:number,cant:number){
  const seconds=.68-.45*power
  return {seconds,dx:(wind*190+cant*440)*seconds**2,dy:355*seconds**2}
}
export function chain(x:number,y:number,n:number,length:number){
  const nodes=Array.from({length:n+1},(_,i)=>({x,y:y+i*length,u:x,v:y+i*length}))
  return {nodes,step(x:number,y:number,wind:number){
    nodes[0].x=x;nodes[0].y=y
    for(let i=1;i<=n;i++){
      const a=nodes[i],u=a.x,v=a.y
      a.x+=(u-a.u)*.94+wind*.58
      a.y+=(v-a.v)*.94+.65
      a.u=u;a.v=v
    }
    for(let pass=0;pass<6;pass++)for(let i=1;i<=n;i++){
      const a=nodes[i-1],b=nodes[i],dx=b.x-a.x,dy=b.y-a.y
      const f=(1-length/(Math.hypot(dx,dy)||1))*(i===1?1:.5)
      b.x-=dx*f;b.y-=dy*f
      if(i>1){a.x+=dx*f;a.y+=dy*f}
    }
  }}
}
export function snip(p:Point,nodes:Point[]){
  return nodes.some((b,i)=>{
    if(!i)return false
    const a=nodes[i-1],x=b.x-a.x,y=b.y-a.y
    const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)))
    return Math.hypot(p.x-a.x-t*x,p.y-a.y-t*y)<16
  })
}
