export const bait=['Roe','Glow worm','Squid']
export const modes=['Quiet Night','Derby','Tonight']
export const phases=['Blue hour','Moonrise','Midnight']
export const names=['Tangerine','Umbrella Ray','Lost Boot','Concertina','Biscuit Crab','Pocket Whale','Bus Stop Bass','Lantern Jack','Ribbon Eel','Postbox Puff','Velvet Squid','Soup Spoon','Crown Jelly','Harbour Seal','Marmalade','Moon Moth','Anchor Cod','Raincoat','Piano Tuna','Sailor Star','Wellington','Comet Carp','Taxi Turtle','The Mayor']
export const clamp=(x:number,l=0,h=1)=>Math.min(h,Math.max(l,x))
export function tide(day:number,cast:number){
 let s=day*917+cast
 return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296}
}
export function shoal(random:()=>number,lure:number,phase:number,rain:boolean,distance:number,x:number){
 if(distance>.76&&Math.abs(x-1260)<155&&lure===2)return 23
 const weights=names.slice(0,-1).map((_,i)=>(i%3===lure?5:1)*(i%2===+rain?2:1)*(Math.floor(i/3)%3===phase?3:1)*(Math.abs(distance-i/25)<.28?4:1))
 let v=random()*weights.reduce((a,b)=>a+b)
 return weights.findIndex(w=>(v-=w)<=0)
}
export function signature(id:number){
 return [22+id%4*19,70+Math.floor(id/4)%3*66,37+id%3*23,...(id>=12?[95,75]:[])]
}
export function fisher(home:number){
 return {home,x:home,y:570,tipX:home,tipY:500,age:0,state:'ready' as 'ready'|'flight'|'wait'|'bite'|'fight'|'landed'|'lost',
 power:0,accuracy:0,id:0,size:0,lure:0,delay:0,count:0,score:0,best:0,record:0,casts:0,
 left:0,stress:0,run:0,tiddler:false,roll:0,pitch:0,wind:0,snag:0,note:'',hit:0,splash:0}
}
export type Fisher=ReturnType<typeof fisher>
type Input={roll:number,pitch:number,cast:number,accuracy:number,lift:boolean,held:boolean,turns:number}
export function step(f:Fisher,u:Input,dt:number,r:()=>number,phase:number,rain:boolean){
 f.age+=dt;f.hit=Math.max(0,f.hit-dt);f.splash=Math.max(0,f.splash-dt);f.snag=Math.max(0,f.snag-dt)
 f.roll+=(u.roll-f.roll)*.32;f.pitch+=(u.pitch-f.pitch)*.32
 f.wind+=((u.held?1:0)-f.wind)*.2
 const change=(s:Fisher['state'])=>{f.state=s;f.age=0}
 if(f.state==='ready'&&u.cast){
  f.power=u.cast;f.accuracy=u.accuracy;f.casts++
  f.x=clamp(f.home+f.roll*745+(r()-.5)*220*(1-u.accuracy),100,1500)
  f.y=653-251*f.power;f.left=1
  f.id=shoal(r,f.lure,phase,rain,f.power,f.x)
  f.size=Math.round((12+f.id*3)*(r()*.6+.5+f.accuracy*.8)*(f.id===23?2:1))
  // Three empty casts bring a tiddler too small to snap the line, so nobody goes home with nothing.
  f.tiddler=!f.count&&f.casts>3
  if(f.tiddler){f.id=0;f.size=6}
  f.delay=1.6+r()*3.1-u.accuracy*.6;change('flight')
 }else if(f.state==='flight'&&f.age>.76){change('wait');f.splash=.7}
 else if(f.state==='wait'&&f.age>f.delay)change('bite')
 else if(f.state==='bite'){
  if(u.lift){change('fight');f.hit=.18;f.splash=.7;f.stress=.13}
  else if(f.age>2.8){change('lost');f.note='Got away'}
 }else if(f.state==='fight'){
  f.run=Math.sin(f.age*(1.48+f.id*.04)+f.id)
  const brace=clamp(-f.roll*f.run*3,-1,1),pull=Math.abs(f.run)
  f.stress=clamp(f.stress+u.turns*(.26+.21*pull-.18*brace+f.snag*.13)+dt*(.11*pull-.34))
  if(f.tiddler)f.stress=Math.min(.9,f.stress)
  f.left=clamp(f.left+dt*.027*pull-u.turns*(1+.32*brace)/(2.2+f.size/45+f.snag))
  if(f.stress>=1||f.age>32){change('lost');f.note=f.stress>=1?'Line snapped':'Slipped away'}
  else if(!f.left){
    f.score+=f.size;f.count++;f.hit=.24;f.splash=.8
    if(f.size>f.best){f.best=f.size;f.record=f.id}
    change('landed')
  }
 }else if((f.state==='landed'&&f.age>3)||(f.state==='lost'&&f.age>1.5)){
  change('ready');f.note='';f.run=f.stress=f.left=f.snag=0
 }
 const bend=f.state==='fight'?1+f.stress:0
 f.tipX=f.home-96+f.roll*335+f.run*bend*86
 f.tipY=502-f.pitch*185-85*(f.state==='ready'?f.wind:0)+bend*67-420*f.hit
}
export function cross(a:Fisher,b:Fisher){
 if(a.snag||b.snag||!a.left||!b.left||Math.abs(a.x-b.x)>90&&(a.home-b.home)*(a.x-b.x)>0)return
 if(a.state==='fight'&&b.state==='fight'){
  a.snag=b.snag=2
  a.note=b.note='Tangle!'
  if(Math.abs(a.left-b.left)>.15){
   const [lead,other]=a.left<b.left?[a,b]:[b,a]
   if(lead.size<other.size){
    ;[lead.id,other.id]=[other.id,lead.id];[lead.size,other.size]=[other.size,lead.size]
    lead.note='Stolen!';other.note='Swapped!'
   }
  }
 }
}

// Verlet rope. Only the rod tip is pinned. The float has buoyancy and horizontal drag.
export function line(x:number){
 const nodes=Array.from({length:19},(_,i)=>({x,y:540+i*5,px:x,py:540+i*5}))
 return {nodes,update(f:Fisher,t:number){
  const a=nodes[0],b=nodes[18],fly=f.state==='flight'?clamp(f.age/.76):1
  a.x=f.tipX;a.y=f.tipY
  const tx=f.left?f.home+(f.x-f.home)*fly*f.left+f.run*96:a.x
  const ty=f.left?700+(f.y-700)*fly*f.left-275*Math.sin(fly*Math.PI)+Math.sin(t*4)*5+(f.state==='bite'?Math.sin(t*23)*18:0):a.y+85
  for(const p of nodes.slice(1)){
   const {x,y}=p
   p.x+=(x-p.px)*.89;p.y+=(y-p.py)*.89+.37
   p.px=x;p.py=y
  }
  b.x+=(tx-b.x)*.33;b.y+=(ty-b.y)*.33
  const length=(Math.hypot(a.x-b.x,a.y-b.y)+12*(1-f.stress))/18
  for(let j=0;j<9;j++)for(let i=1;i<=18;i++){
   const l=nodes[i-1],r=nodes[i],dx=r.x-l.x,dy=r.y-l.y
   const d=(1-length/(Math.hypot(dx,dy)||1))*.5
   if(i>1){l.x+=dx*d;l.y+=dy*d}
   if(i<18){r.x-=dx*d;r.y-=dy*d}
  }
 }}
}
