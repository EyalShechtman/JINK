// An invented hand. Self-contained so a browser page can run it too.
// {t,l,v}: push for l ms, peak v in m/s². {t,ms,deg,hold,back,L}: tip the top towards you by deg about a
// pivot L metres below the phone, then return over back ms if set. {t,ms,z}: turn about the glass.
export function hand(plan,pose,ms,noise=()=>0){
  const D=Math.PI/180,h=3,a=[0,1,2].map(()=>noise()*.35)
  const ease=u=>(1-Math.cos(Math.min(1,Math.max(0,u))*Math.PI))/2
  const at=(t,key)=>plan.reduce((s,m)=>m[key]?s+m[key]*(ease((t-m.t)/m.ms)-(m.back?ease((t-m.t-m.ms-m.hold)/m.back):0)):s,0)
  for(const m of plan)if(m.v&&ms>m.t&&ms<m.t+m.l)m.v.forEach((n,i)=>{a[i]+=n*Math.sin((ms-m.t)/m.l*Math.PI)})
  const tip=[-h,0,h].map(d=>at(ms+d,'deg')*D),turn=[-h,0,h].map(d=>at(ms+d,'z')),L=plan.find(m=>m.L)?.L||0
  const w=(tip[2]-tip[0])/(2*h/1000)
  a[1]-=w*w*L
  a[2]+=(tip[2]-2*tip[1]+tip[0])/(h/1000)**2*L
  // Turn the phone's own axes, then read the angles a browser would report.
  const mul=(A,B)=>A.map(r=>[0,1,2].map(j=>r.reduce((s,x,k)=>s+x*B[k][j],0)))
  const [ca,sa]=[Math.cos(tip[1]),Math.sin(tip[1])],[cz,sz]=[Math.cos(turn[1]*D),Math.sin(turn[1]*D)]
  const [cb,sb]=[Math.cos(pose[0]*D),Math.sin(pose[0]*D)],[cg,sg]=[Math.cos(pose[1]*D),Math.sin(pose[1]*D)]
  const P=mul(mul([[1,0,0],[0,cb,-sb],[0,sb,cb]],[[cg,0,sg],[0,1,0],[-sg,0,cg]]),mul([[1,0,0],[0,ca,-sa],[0,sa,ca]],[[cz,-sz,0],[sz,cz,0],[0,0,1]]))
  return {a,g:[w/D+noise()*2,noise()*2,(turn[2]-turn[0])/(2*h/1000)+noise()*2],
    orientation:{alpha:Math.atan2(-P[0][1],P[1][1])/D,beta:Math.asin(Math.max(-1,Math.min(1,P[2][1])))/D,gamma:Math.atan2(-P[2][0],P[2][2])/D},
    total:a.map((v,i)=>v+9.81*P[2][i])}
}
