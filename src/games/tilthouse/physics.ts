export type Rail=[number,number,number,number]
export const rooms:{name:string,wood:number,tile:number,wall:number,rails:Rail[]}[]=[
  {name:'Playroom',wood:0xffb05c,tile:0xffc977,wall:0x32b8aa,rails:[[-2,-1.65,.5,2.7],[1,1.5,.5,3]]},
  {name:'Kitchen',wood:0x70cbc3,tile:0xfff1bc,wall:0xf76542,rails:[[-1.95,.78,3.16,1.2],[1.84,-1.2,1,3.6],[4.15,1.64,1.65,1.12],[-4.38,-2.55,1.24,.9]]},
  {name:'Study',wood:0xd88248,tile:0xe39956,wall:0x4276b4,rails:[[-3,0,4,.5],[0,1.75,.55,2.6],[2,-1.7,3,.55],[3,1,.5,2]]},
  {name:'Bath',wood:0x83d7ee,tile:0xe0fffc,wall:0x7063b2,rails:[[-3,1.2,.5,3.8],[-.5,-1,.5,4],[1,2,2.6,.5],[3,-1.05,.5,3.9]]},
  {name:'Bedroom',wood:0xf49484,tile:0xffafa2,wall:0xffbf4c,rails:[[-4,-.5,2,.5],[-1.7,1,.55,4],[.5,-1.2,.5,3.6],[2,1.7,3.3,.55],[3.5,-.6,.5,2]]},
  {name:'Workshop',wood:0x7097a2,tile:0x94b6ba,wall:0x256475,rails:[[-3.1,1,.55,4],[-.8,-1,.55,4],[1.55,1,.55,4],[3.7,-.35,.45,2.8],[4.4,1.55,1.4,.45]]}
]
export const features=['Dodge the train','Ice by the freezer','Ride the record','Watch for ducks','Bounce off pillows','Mind the cat']
export function moving(level:number,t:number){
  if(level===0)return {x:2.94+Math.sin(t*2)*1.12,z:.28,r:.47}
  if(level===3)return {x:-1.9,z:Math.sin(t*2)*1.48,r:.38}
  if(level===5)return {x:.36+Math.cos(t*3)*.48,z:-1+Math.sin(t*3)*.82,r:.45}
}
export const radius=.34,goal=[4.23,-2.24]
const walls:Rail[]=[[-5.5,0,1,8],[5.5,0,1,8],[0,-3.5,11,1],[0,3.5,11,1]]
export function board(level:number){
  const rails=[...walls,...rooms[level].rails]
  let x=-4.26,z=2.24,vx=0,vz=0,time=0
  return {
    get position(){return {x,z,vx,vz,time}},
    step(dt:number,roll:number,pitch:number,brake:boolean){
      // At the speed cap the centre travels less than a quarter radius per substep.
      const n=Math.ceil(dt*144),h=dt/n
      let impact=0
      for(let i=0;i<n;i++){
        time+=h
        const ice=level===1&&Math.hypot(x+2.52,z+1.73)<1.36
        const wet=level===3&&Math.abs(z)<1.6
        const drag=Math.exp(-(brake?9:ice?.055:wet?.32:1.04)*h)
        if(level===2&&Math.hypot(x+2.24,z-1.47)<1.18){
          vx-=(z-1.47)*h*6
          vz+=(x+2.24)*h*6
        }
        const obstacle=moving(level,time)
        if(obstacle){
          const dx=x-obstacle.x,dz=z-obstacle.z,dist=Math.hypot(dx,dz)
          if(dist<radius+obstacle.r){
            const kick=level===5?7:3
            const scale=(kick-Math.min(0,(vx*dx+vz*dz)/(dist||1)))/(dist||1)
            vx+=dx*scale;vz+=dz*scale
            impact=Math.max(kick,impact)
          }
        }
        vx=(vx+Math.sin(roll)*34*h)*drag
        vz=(vz+Math.sin(pitch)*34*h)*drag
        const limit=Math.max(1,Math.hypot(vx,vz)/10)
        vx/=limit;vz/=limit
        x+=vx*h;z+=vz*h
        for(const [cx,cz,w,d] of rails){
          const dx=x-Math.min(cx+w/2,Math.max(cx-w/2,x))
          const dz=z-Math.min(cz+d/2,Math.max(cz-d/2,z))
          const distance=Math.hypot(dx,dz)
          if(distance>=radius||!distance)continue
          const nx=dx/distance,nz=dz/distance
          x+=nx*(radius-distance);z+=nz*(radius-distance)
          const inward=Math.max(0,-(vx*nx+vz*nz))
          const impulse=inward*(inward<.45?1:level===4?1.83:1.46)
          vx+=nx*impulse;vz+=nz*impulse
          impact=Math.max(impact,inward)
        }
        if(Math.hypot(x-goal[0],z-goal[1])<.49)return {impact,clear:true}
      }
      return {impact,clear:false}
    }
  }
}
