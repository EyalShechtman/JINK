import type {Motion,Stroke} from './types.ts'
type Vector=number[]
const clamp=(x:number)=>Math.min(1,Math.max(-1,x))
const tau=2*Math.PI
// Ease into full power so a hard swing still beats a firm one.
const strength=(x:number)=>x<.65?x:1-.35*Math.exp((.65-x)/.35)
const angle=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v))
export function product([a,b,c,d]:Vector,[x,y,z,w]:Vector){
  return [a*w+d*x+b*z-c*y,b*w+d*y+c*x-a*z,c*w+d*z+a*y-b*x,d*w-a*x-b*y-c*z]
}
function euro(){
  let last=0,speed=0,value=0
  return (x:number,dt:number)=>{
    const alpha=(hz:number)=>dt*tau*hz/(1+dt*tau*hz)
    speed+=((x-last)/dt-speed)*alpha(2)
    last=x
    return value+=(x-value)*alpha(2.5+Math.abs(speed)*1.4)
  }
}
export function circle(){
  let prev:number|undefined,total=0
  return (x:number,y:number)=>{
    if(Math.hypot(x,y)<.12) prev=undefined
    else{
      const a=Math.atan2(y,x)
      if(prev!==undefined) total+=angle(a-prev)/tau
      prev=a
    }
    return total
  }
}
// Earth's up along the phone's right, top and glass.
const vertical=([x,y,z,w]:Vector)=>[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)]
type Axes={x:number|null,y:number|null,z:number|null}|null|undefined
// iPhones report every acceleration reversed. Gravity alone must point up, in any
// pose and mid-swing. Without gravity readings keep the last answer, or the standard.
export function polarity(){
  let votes=0
  return (q:Vector,linear:Axes,total:Axes)=>{
    const up=vertical(q)
    const g=(['x','y','z'] as const).reduce((sum,k,i)=>sum+((total?.[k]??NaN)-(linear?.[k]??NaN))*up[i],0)
    if(Math.abs(g)>4) votes=Math.min(30,Math.max(-30,votes+Math.sign(g)))
    return votes<0?-1:1
  }
}
const apart=(a:Vector,b:Vector)=>2*Math.acos(Math.min(1,Math.abs(a.reduce((sum,v,i)=>sum+v*b[i],0))))
export function sensor(){
  let ref:Vector|undefined,last=0,prev=0,dial=0,shake=0,rest=0,scale=14
  let usual=0,counted=-Infinity,lull=0,calm=false,moving=false
  const fx=euro(),fy=euro(),reel=circle()
  let stroke:Stroke|undefined,weak:Stroke|undefined,held=0
  let vx=0,vy=0,vz=0,pull:Vector=[0,0,0],rate=pull,bank=0,drift=0,begun=0,old:Vector=[0,0,0,1]
  let push:Vector=[0,0,0],latest=push,fastest=0,far=0,struck=0,start=old,origin=old,home=old
  return ({q,a,g,ms}:{q:Vector,a:Vector,g:Vector,ms:number},degrees=0)=>{
    const dt=Math.min(.1,Math.max(.001,(ms-last)/1000))
    const gap=ms-last>200
    if(gap){stroke=weak=undefined;vx=vy=vz=0}
    last=ms
    const rad=degrees*Math.PI/180
    const current=product(q,[0,0,-Math.sin(rad/2),Math.cos(rad/2)])
    ref??=current
    const [i,j,k,l]=ref
    const relative=product([-i,-j,-k,l],current)
    const [x,y,z,w]=relative
    // Project the initial vertical onto the current screen for a calibrated slope.
    const [right,top]=vertical(current),[r0,t0,normal]=vertical(ref)
    const roll=clamp(Math.asin(clamp(r0))-Math.asin(clamp(right)))
    const pitch=clamp(Math.asin(clamp(top))-Math.asin(clamp(t0)))
    const twist=-2*Math.atan2(z,w)
    dial+=angle(twist-prev)
    prev=twist
    const turn=angle(twist)
    const wheel=Math.sign(turn)*clamp(Math.max(0,Math.abs(turn)-.035)/1.36)**1.18
    // Yaw about gravity for both grips. Pitch about the local right edge.
    const yaw=-2*Math.atan2(y*t0+z*normal+x*r0,w)
    const amp=Math.hypot(...a),speed=Math.hypot(...g)
    const energy=Math.min(999,Math.max(amp,speed/33))
    rest=energy<.55?rest+dt:0
    if(rest>1.5&&Math.abs(angle(yaw))<.12){
      const d=angle(yaw)*dt*.032
      ref=product([0,-Math.sin(d),0,Math.cos(d)],ref)
    }
    const spin=clamp(g[0]/450)
    shake+=(clamp(amp/10)-shake)*(1-Math.exp(-dt*9))
    // Wind-up, hit and follow-through are one move. Count again after a lull or 450 ms.
    // One quiet sample can be the turn between two pushes, even after a late packet.
    const quiet=energy<Math.max(2,usual*.1)
    lull=quiet&&calm?lull+dt:0
    calm=quiet
    if(lull>=.03){moving=false;vx=vy=vz=0}
    // Speed shows where a move goes. Its hardest instant is often the stop or the pull of a turn.
    const flat=([x,y,z]:Vector)=>[x*Math.cos(rad)-y*Math.sin(rad),y*Math.cos(rad)+x*Math.sin(rad),z]
    // After a late packet, take the turn from the orientation, as far as the gyroscope agrees.
    if(gap) old=current
    const step=product([-old[0],-old[1],-old[2],old[3]],current)
    const gyro=flat(g).map(v=>v*Math.PI/180)
    const [wx,wy,wz]=dt>.04?gyro.map((v,i)=>{
      const most=.2+4*Math.max(Math.abs(v),Math.abs(rate[i]))
      return Math.max(-most,Math.min(most,2*step[i]*Math.sign(step[3])/dt))
    }):gyro
    const next=flat(a),[ax,ay,az]=next.map((v,i)=>(v+pull[i])/2),fade=Math.exp(-dt/.6)
    old=current;pull=next;rate=gyro
    ;[vx,vy,vz]=[(vx+(ax-wy*vz+wz*vy)*dt)*fade,(vy+(ay-wz*vx+wx*vz)*dt)*fade,(vz+(az-wx*vy+wy*vx)*dt)*fade]
    // Add the sweep of a point beyond the wrist, so tipping counts even close to the pivot.
    const late=dt>.04,reach=late?.3:.1,spun=Math.abs(wy)
    // A turn about the long edge sweeps the phone round the wrist. Up to 12 cm of that is not a push.
    // A little more is allowed for error, which outlasts the turn and grows after a late packet.
    bank=Math.max(spun,bank*Math.exp(-dt/.06))
    drift=Math.max(spun*(late?3:1),drift*Math.exp(-dt/.4))
    const less=(v:number)=>Math.sign(v)*Math.max(0,Math.abs(v)-.125*bank-.03*drift)
    const now=[less(vx)-reach*wz,vy,less(vz)+reach*wx],pace=Math.hypot(...now)
    let hit:Stroke|undefined
    if(!stroke && energy>1.8){
      stroke={type:'swing',onset:ms,peak:0,duration:0,direction:[],power:0,spin}
      if(!weak){fastest=0;push=[0,0,0]}
      start=current
    }
    if(weak) far=Math.max(far,apart(origin,current))
    const returning=weak&&far>.1&&apart(origin,current)<far*.9
    if((stroke||weak)&&pace>Math.max(late?.4:.15,fastest*(returning?1.6:1))){fastest=pace;push=now.map(v=>clamp(v/pace))}
    if(!fastest) begun=ms
    if(stroke){
      stroke.duration=ms-stroke.onset
      if(energy>stroke.peak){
        stroke.peak=energy
        stroke.spin=spin
      }
      // A long stroke still gaining strength is a wind-up turning into the hit.
      if(energy<stroke.peak*(stroke.duration>430?.8:.53)||stroke.duration>900){
        if(stroke.peak>=4&&stroke.duration>=24&&stroke.duration<1000){
          const since=ms-counted,left=apart(home,start)
          // A gentler move back to where the last one began is only its return.
          const back=since<1000&&stroke.peak<struck&&left>.1&&apart(home,current)<left*.9
          // A brisk, strong push across the last one is a new move even without a lull.
          const across=since>=160&&stroke.duration<230&&stroke.peak>usual*.75&&Math.abs(push.reduce((sum,v,i)=>sum+v*latest[i],0))<.5
          // Skip a move well under the usual strength, less strictly as time passes.
          const bar=usual*(moving?.5:.25)*Math.min(1,Math.exp((600-since)/1000))
          if(!back&&(!moving||since>=450||across)&&stroke.peak>=bar){
            if(!weak){origin=start;held=ms;far=0}
            if(stroke.peak>=(usual?Math.max(8,usual*.5):20)) hit=stroke
            else if(!weak||stroke.peak>weak.peak) weak=stroke
          }
        }
        stroke=undefined
      }
    }
    // A weak or first move may be a wind-up. Give the hit 120 ms to overtake it.
    if(weak){
      if(hit) weak=undefined
      else if(lull>=.03&&weak.peak>=8||ms-held>=120&&!(stroke&&stroke.peak>weak.peak*1.2)){hit=weak;weak=undefined}
    }
    if(hit){
      // No clear push gives a direction of zeros. A turn before the push is not part of the stroke.
      hit.direction=push
      const before=Math.max(0,begun-hit.onset)
      if(fastest&&before<hit.duration){hit.onset+=before;hit.duration-=before}
      scale=.8*scale+.2*Math.max(6,hit.peak)
      hit.power=strength(hit.peak/scale)
      usual=usual?.7*usual+.3*hit.peak:hit.peak
      latest=push;home=origin;counted=ms;struck=hit.peak;moving=lull<.03
    }
    const state:Motion={roll,pitch,wheel,q:relative,x:clamp(fx(angle(yaw)/.59,dt)),y:clamp(fy(-angle(2*Math.atan2(x,w))/.44,dt)),
      wind:stroke?strength(energy/scale):0,steady:clamp(1-energy/3),jolt:clamp(energy/12),shake,spin,
      dial,detent:Math.round(dial*24/tau),reel:reel(roll*4,pitch*4)}
    return {state,hit}
  }
}
