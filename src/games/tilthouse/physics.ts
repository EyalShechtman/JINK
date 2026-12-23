export type Rail=[number,number,number,number]
export const rooms:{name:string,wood:number,tile:number,wall:number,rails:Rail[]}[]=[
  {name:'Playroom',wood:0xffb05c,tile:0xffc977,wall:0x32b8aa,rails:[[-2,-1.65,.5,2.7],[1,1.5,.5,3]]},
  {name:'Kitchen',wood:0x70cbc3,tile:0xfff1bc,wall:0xf76542,rails:[[-2,1,.6,4],[1.6,-1.3,.6,3.5],[4,1.3,2,.5]]},
  {name:'Study',wood:0xd88248,tile:0xe39956,wall:0x4276b4,rails:[[-3,0,4,.5],[0,1.75,.55,2.6],[2,-1.7,3,.55],[3,1,.5,2]]},
  {name:'Bath',wood:0x83d7ee,tile:0xe0fffc,wall:0x7063b2,rails:[[-3,1.2,.5,3.8],[-.5,-1,.5,4],[1,2,2.6,.5],[3,-.8,.5,3.4]]},
  {name:'Bedroom',wood:0xf49484,tile:0xffafa2,wall:0xffbf4c,rails:[[-4,-.5,2,.5],[-1.7,1,.55,4],[.5,-1.2,.5,3.6],[2,1.7,3.3,.55],[3.5,-.6,.5,2]]},
  {name:'Attic',wood:0xe38c55,tile:0xffb762,wall:0x337877,rails:[[-3.1,1,.55,4],[-.8,-1,.55,4],[1.55,1,.55,4],[3.7,-.35,.45,2.8],[4.4,1.55,1.4,.45]]}
]
export const radius=.34,goal=[4.23,-2.24]
const walls:Rail[]=[[-5.5,0,1,8],[5.5,0,1,8],[0,-3.5,11,1],[0,3.5,11,1]]
export function board(level:number){
  const rails=[...walls,...rooms[level].rails]
  let x=-4.26,z=2.24,vx=0,vz=0
  return {
    get position(){return {x,z,vx,vz}},
    step(dt:number,roll:number,pitch:number,brake:boolean){
      // At the speed cap the centre travels less than a quarter radius per substep.
      const n=Math.ceil(dt*144),h=dt/n
      let impact=0
      for(let i=0;i<n;i++){
        const drag=Math.exp(-(brake?9:1.04)*h)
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
          const impulse=inward*(inward<.45?1:1.46)
          vx+=nx*impulse;vz+=nz*impulse
          impact=Math.max(impact,inward)
        }
        if(Math.hypot(x-goal[0],z-goal[1])<.49)return {impact,clear:true}
      }
      return {impact,clear:false}
    }
  }
}
