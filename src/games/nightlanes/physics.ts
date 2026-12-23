export const splits=[[2,4],[3,6],[2,5,8],[4,7,8],[3,9],[2,10],[4,5,7,8],[5,7,10],[4,6],[7,10]]
export function card(rolls:number[],frames=10){
  let i=0,total=0
  const marks:string[]=[],totals:number[]=[]
  for(let f=1;f<=frames;f++){
    const a=rolls[i],b=rolls[i+1],c=rolls[i+2],strike=a===10,spare=!strike&&a+b===10,last=f===frames
    const mark=(v:number)=>v===undefined?'':v===10?'X':v===0?'–':String(v)
    if(a!==undefined)marks.push(mark(a)+(strike&&!last?'':spare?'/':mark(b))+(last&&c!==undefined?strike&&b!==10&&b+c===10?'/':mark(c):''))
    if((strike||spare)?c!==undefined:b!==undefined){total+=a+b+(strike||spare?c:0);totals.push(total)}
    const count=last&&(strike||spare)?3:strike?1:2
    if(i+count>rolls.length)return {total,marks,totals,frame:f,done:false,fresh:i===rolls.length||last&&(spare||strike&&(b===undefined||b===10))}
    i+=count
  }
  return {total,marks,totals,frame:frames,done:true,fresh:true}
}
export function rack(ids?:number[],random=()=>.5){
  let id=0
  return [1,2,3,4].flatMap(n=>Array.from({length:n},(_,i)=>({
    id:++id,x:(i-(n-1)/2)*1.16+(random()-.5)*.04,z:24+(n-1)*1.005,vx:0,vz:0,
    angle:0,omega:0,dx:0,dz:1,down:false
  }))).filter(p=>!ids||ids.includes(p.id))
}
export type Pin=ReturnType<typeof rack>[number]
export function delivery(x:number,target:number,power:number,hook:number){
  const vz=12+power*10
  return {x,z:0,vx:(target-x)*vz/24,vz,hook,gutter:false}
}
export function simulate(ball:ReturnType<typeof delivery>,pins:Pin[],dt:number){
  let hit=0
  // Four substeps keep impact travel below half a pin radius.
  const h=dt/4
  function collide(a:Pin|typeof ball,b:Pin,ax:number,az:number,bx:number,bz:number,r:number,mass:number){
    const x=bx-ax,z=bz-az,d=Math.hypot(x,z)
    if(d>=r||!d)return
    const nx=x/d,nz=z/d
    const speed=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz
    if(speed<=0)return
    const j=1.52*speed/(1+1/mass)
    hit=Math.max(hit,speed)
    a.vx-=nx*j/mass;a.vz-=nz*j/mass;b.vx+=nx*j;b.vz+=nz*j
    // Either pin can arrive first, independent of rack iteration order.
    if('angle' in a&&!a.down&&j>.65&&a.omega<.01){
      a.omega=j*1.23;a.dx=-nx;a.dz=-nz
    }
    if(!b.down&&j>.65){
      b.omega=Math.max(b.omega,j*1.23);b.dx=nx;b.dz=nz
    }
  }
  for(let k=0;k<4;k++){
    if(!ball.gutter){
      // The dry boards past the oil give the side spin purchase.
      ball.vx+=h*ball.hook*(.16+9*Math.min(1,Math.max(0,(ball.z-12)/5)))
      ball.x+=ball.vx*h
      if(Math.abs(ball.x)>2.56){ball.gutter=true;ball.x=Math.sign(ball.x)*2.85}
    }
    ball.z+=ball.vz*h
    for(const [i,p] of pins.entries()){
      p.x+=p.vx*h;p.z+=p.vz*h
      p.vx*=Math.exp(-h*2.7);p.vz*=Math.exp(-h*2.7)
      if(Math.abs(p.x)>2.82&&p.vx*p.x>0)p.vx*=-.42
      if(p.z>28.1&&p.vz>0)p.vz*=-.28
      p.down ||= p.angle>.38||Math.abs(p.x)>2.6
      p.omega+=h*(p.down?18:-28)*Math.sin(p.angle)
      p.angle+=p.omega*h
      if(p.angle<0){p.angle=0;p.omega=0}
      if(p.angle>1.57){p.angle=1.57;p.omega*=-.19}
      if(!ball.gutter)collide(ball,p,ball.x,ball.z,p.x,p.z,.79,4.65)
      for(let j=0;j<i;j++){
        const q=pins[j]
        const reach=Math.sin(p.angle)*.93,other=Math.sin(q.angle)*.93
        collide(p,q,p.x,p.z,q.x,q.z,.63,1)
        if(reach>.1)collide(p,q,p.x+reach*p.dx,p.z+reach*p.dz,q.x,q.z,.53,1)
        if(other>.1)collide(q,p,q.x+other*q.dx,q.z+other*q.dz,p.x,p.z,.53,1)
      }
    }
  }
  return hit
}
