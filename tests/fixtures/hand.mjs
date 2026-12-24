// An invented hand holding a rigid phone. Self-contained so a browser page can run it too.
// {t,l,v}: push for l ms, peak v in m/s². {t,ms,deg}: tip the top towards you. {t,ms,z}: turn about the glass.
// {t,ms,bank}: turn about the long edge. Turns return over back ms after hold ms if back is set.
// The phone sits side, L and deep metres right of, above and in front of the pivot.
export function hand(plan,pose,ms,noise=()=>0){
  const D=Math.PI/180,h=3,a=[0,1,2].map(()=>noise()*.35)
  const ease=u=>(1-Math.cos(Math.min(1,Math.max(0,u))*Math.PI))/2
  const at=(t,key)=>D*plan.reduce((s,m)=>m[key]?s+m[key]*(ease((t-m.t)/m.ms)-(m.back?ease((t-m.t-m.ms-m.hold)/m.back):0)):s,0)
  for(const m of plan)if(m.v&&ms>m.t&&ms<m.t+m.l)m.v.forEach((n,i)=>{a[i]+=n*Math.sin((ms-m.t)/m.l*Math.PI)})
  const mul=(A,B)=>A.map(r=>B[0].map((_,j)=>r.reduce((s,x,k)=>s+x*B[k][j],0))),flip=A=>A[0].map((_,j)=>A.map(r=>r[j]))
  const X=r=>[[1,0,0],[0,Math.cos(r),-Math.sin(r)],[0,Math.sin(r),Math.cos(r)]]
  const Y=r=>[[Math.cos(r),0,Math.sin(r)],[0,1,0],[-Math.sin(r),0,Math.cos(r)]]
  const Z=r=>[[Math.cos(r),-Math.sin(r),0],[Math.sin(r),Math.cos(r),0],[0,0,1]]
  const turned=t=>[X(pose[0]*D),Y(pose[1]*D),Y(at(t,'bank')),X(at(t,'deg')),Z(at(t,'z'))].reduce(mul)
  const [before,P,after]=[-h,0,h].map(d=>turned(ms+d)),part=key=>plan.find(m=>m[key])?.[key]||0
  const arm=[part('side'),part('L'),part('deep')].map(v=>[v])
  // The phone's own acceleration on the end of that arm, in its own axes.
  const pull=mul(before.map((r,i)=>r.map((v,j)=>(v-2*P[i][j]+after[i][j])/(h/1000)**2)),arm)
  mul(flip(P),pull).forEach(([v],i)=>{a[i]+=v})
  const w=mul(flip(P),after.map((r,i)=>r.map((v,j)=>(v-before[i][j])/(2*h/1000))))
  return {a,g:[w[2][1],w[0][2],w[1][0]].map(v=>v/D+noise()*2),
    orientation:{alpha:Math.atan2(-P[0][1],P[1][1])/D,beta:Math.asin(Math.max(-1,Math.min(1,P[2][1])))/D,gamma:Math.atan2(-P[2][0],P[2][2])/D},
    total:a.map((v,i)=>v+9.81*P[2][i])}
}
