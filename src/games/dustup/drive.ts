export type Input={x:number,z:number,dash:boolean,brake:boolean,hop:boolean}
export function truck(i:number,n:number){
  const yaw=i*2*Math.PI/n
  return {x:-Math.sin(yaw)*6,z:-Math.cos(yaw)*4,y:0,vx:0,vz:0,vy:0,yaw,mass:1+i%3*.1,
    boost:0,cool:0,spin:0,tilt:0,air:0}
}
export type Truck=ReturnType<typeof truck>
export function drive(t:Truck,c:Input,dt:number){
  const push=Math.min(1,Math.hypot(c.x,c.z))
  const grounded=t.y<=0
  t.cool=Math.max(0,t.cool-dt);t.boost=Math.max(0,t.boost-dt)
  if(c.hop&&grounded)t.vy=7
  if(c.dash&&!t.cool){
    t.boost=.25;t.cool=1.72
    if(push>.18)t.yaw=Math.atan2(c.x,c.z)
    t.vx=Math.sin(t.yaw)*18;t.vz=Math.cos(t.yaw)*18
  }
  t.yaw+=dt*(t.spin+(c.brake?9:0))
  t.spin*=Math.exp(-4*dt)
  if(push>.15&&!c.brake&&!t.boost){
    const angle=Math.atan2(c.x,c.z)-t.yaw
    t.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*10))
  }
  const grip=1-Math.exp(-dt*(t.boost?.55:grounded?c.brake?1.4:4.7:1.2))
  const speed=c.brake?0:push*7.4
  t.vx+=(Math.sin(t.yaw)*speed-t.vx)*grip
  t.vz+=(Math.cos(t.yaw)*speed-t.vz)*grip
  t.x+=t.vx*dt;t.z+=t.vz*dt;t.vy-=18*dt;t.y+=t.vy*dt
  if(t.y<=0){t.y=0;t.vy=0}
  t.tilt*=Math.exp(-dt*5)
}
export function collide(a:Truck,b:Truck){
  const dx=b.x-a.x,dz=b.z-a.z,r=Math.hypot(dx,dz)
  if(r>=1.54||Math.abs(a.y-b.y)>1.23)return 0
  const x=r?dx/r:1,z=r?dz/r:0
  const ma=a.mass*(a.boost?2:1),mb=b.mass*(b.boost?2:1)
  const part=mb/(ma+mb)
  a.x-=x*(1.54-r)*part;a.z-=z*(1.54-r)*part
  b.x+=x*(1.54-r)*(1-part);b.z+=z*(1.54-r)*(1-part)
  const speed=(a.vx-b.vx)*x+(a.vz-b.vz)*z
  if(speed<=0)return 0
  const impulse=speed*(speed<2?1:1.83)
  function launch(t:Truck,k:number){
    t.vx+=x*k;t.vz+=z*k
    if(Math.abs(k)>5){
      t.vy=Math.min(7,Math.abs(k)*.36);t.spin=k*.53;t.tilt=Math.sign(k)*Math.min(3.14,Math.abs(k)*.16)
      t.boost=0
    }
  }
  launch(a,-impulse*part);launch(b,impulse*(1-part))
  return speed
}
