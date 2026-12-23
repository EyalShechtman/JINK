import type {Motion,Stroke} from '../../sdk/types'
export const clamp=(x:number,min=-1,max=1)=>Math.min(max,Math.max(min,x))
export const angle=(q:number[])=>Math.atan2(2*(q[3]*q[0]+q[1]*q[2]),1-2*(q[0]**2+q[2]**2))
export function address(m:Motion){
  const start=angle(m.q),roll=m.roll
  let age=0,top=0,arc=0,peak=0,face=0,previous=0,impact=false
  return {
    get age(){return age},
    get hit(){return impact},
    sample(dt:number,m:Motion,event?:Stroke){
      age+=dt
      const offset=angle(m.q)-start
      const a=Math.atan2(Math.sin(offset),Math.cos(offset))
      if(Math.abs(a)>Math.abs(arc)&&!impact){arc=a;top=age}
      const returning=Math.abs(a)<Math.abs(previous)||a*arc<0
      if(returning||event||Math.abs(arc)<.12){
        peak=Math.max(peak,event?.power||0,m.wind,Math.min(1,Math.abs(arc-a)/Math.max(.08,age-top)/6))
        face=clamp((m.roll-roll)*1.7+(event?.spin||m.spin)*.48)
      }
      if(age>.1&&Math.abs(arc)>.15&&returning&&a*Math.sign(arc)<.075&&peak>.12)impact=true
      previous=a
    },
    read(fallback:number,putt=false){
      const tempo=top/Math.max(.055,age-top)
      const purity=top?1-.19*Math.min(1,Math.abs(tempo-2.5)/2.5):1
      const length=Math.min(1,Math.abs(arc)/(putt?.48:1.03))
      const strength=peak||length?length*.45+peak*.55:fallback
      return {power:clamp(strength*purity,.04,1),tempo,face}
    }
  }
}
