import type {Motion,Stroke} from '../../sdk/types'
export const clamp=(x:number)=>Math.max(-1,Math.min(1,x))
export function pendulum(m:Motion){
  const yaw=m.x,roll=m.roll,start=m.pitch
  let peak=0,side=0,twist=0,last=0,back=0,age=0,arm=0
  return {
    get arm(){return arm},
    sample(dt:number,m:Motion,stroke?:Stroke){
      age+=dt
      arm=clamp(m.pitch-start)
      back=Math.min(back,arm)
      peak=Math.max(peak,m.wind,stroke?.power||0,(arm-back)*.55)
      side=stroke?.direction[0]??side
      const spin=stroke?.spin??m.spin
      if(Math.abs(spin)>.05)twist=spin
      if(arm-last>.006)age=0
      last=arm
    },
    release(m:Motion,fallback:number){
      const late=arm>.72||age>.35&&peak>.2
      return {power:Math.min(1,peak||fallback),error:clamp((m.x-yaw)*.55+side*.4)*.47+(arm<-.1?-.13:late?.09:0),
        hook:clamp((m.roll-roll)*1.5+twist*.86),loft:late}
    }
  }
}
