import type {FaceAPI,Face} from '../../sdk/face'
export function face(api:FaceAPI):Face{
  let light=0
  return {
    event(state){if(state.bump){light=.16;api.noise(.035,.06)}},
    frame(dt){
      const {ctx:c,width:w,height:h,motion:m}=api
      light=Math.max(0,light-dt)
      c.clearRect(0,0,w,h)
      const r=Math.min(w*.32,h*.15)
      c.translate(w>h?w*.74:w/2,h*.46)
      const disk=(x:number,y:number,size:number,color:string)=>{
        c.fillStyle=color;c.beginPath();c.arc(x,y,size,0,Math.PI*2);c.fill()
      }
      disk(0,6,r+6,'#132644');disk(0,0,r+6,light?'#ff7045':'#ffe8b3');disk(0,0,r,'#0b5558')
      c.strokeStyle='#559490';c.lineWidth=2
      for(const f of [.33,.66]){c.beginPath();c.arc(0,0,r*f,0,Math.PI*2);c.stroke()}
      for(let i=0;i<24;i++){c.rotate(Math.PI/12);c.fillStyle='#ffe8b3';c.fillRect(-1,-r,2,i%6?5:15)}
      const d=Math.max(.52,Math.hypot(m.roll,m.pitch))
      c.translate(m.roll*r*.74/d,m.pitch*r*.74/d)
      disk(0,6,r*.24,'#123545');disk(0,0,r*.24,'#fa3839')
      c.rotate(.6);c.fillStyle='white';c.fillRect(-r*.24,-r*.025,r*.48,r*.05)
      disk(-.09*r,-.12*r,.036*r,'white')
    }
  }
}
