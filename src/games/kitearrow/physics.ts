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
export type Kind='fish'|'whale'|'box'|'paint'|'dragon'|'target'
export function kite(kind:Kind,i:number,round:number,players:number){
  const x=[800,290,1300,520,1070,175,1425,760][i],y=[405,240,245,522,485,540,515,190][i]
  const size={fish:76,whale:108,box:74,dragon:135,paint:44,target:83}[kind]
  const hp=kind==='dragon'?4+players*2:1
  return {kind,x,y,homeX:x,homeY:y,size,hp,max:hp,i,round,fall:0,cut:false,flash:0,
    tail:chain(x,y,kind==='dragon'?20:9,kind==='dragon'?25:17),pins:[] as (Point&{color:string})[]}
}
export type Kite=ReturnType<typeof kite>
export function move(k:Kite,t:number,dt:number,wind:number){
  k.flash=Math.max(0,k.flash-dt)
  if(k.fall){
    k.fall+=dt;k.y+=dt*(k.cut?-310:k.fall*1080);k.x+=wind*dt*95
  }else{
    const a=t*(.62+k.round*.27+k.i*.031)+k.i*3
    k.x=k.homeX+Math.sin(a)*(k.kind==='dragon'?286:k.kind==='target'?135:k.i?62:25)+wind*16
    k.y=k.homeY+Math.sin(a*1.57)*(k.i?41:22)
  }
  k.tail.step(k.x,k.y,wind+Math.sin(t*4+k.i)*.45)
}
export function hit(k:Kite,p:Point){
  if(k.fall)return 0
  const round=k.kind==='target'||k.kind==='paint'
  const r=Math.hypot((k.x-p.x)/(round?1:1.23),(k.y-p.y)/(round?1:.82))/k.size
  if(r<=1.04)return k.kind==='target'?r<.23?100:r<.56?60:25:k.kind==='dragon'&&k.hp===1?300:50
  return !round&&k.kind!=='dragon'&&snip(p,k.tail.nodes)?125:0
}
export function medal(score:number){return score>=1500?'Gold':score>=850?'Silver':score>=350?'Bronze':'Keep aiming'}

// Rise and fall are visual foreshortening. Endpoints match the sight's prediction.
export function arc(origin:number,x:number,y:number,dx:number,dy:number,t:number){
  return {x:origin+(x-origin)*t+dx*t*t,y:780+(y-780)*t+dy*t*t-570*t*(1-t)}
}
