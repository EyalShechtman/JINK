export const stops=['Platform 09','Sleeper cars','Black tunnel','Lost Property']
export const act=(t:number)=>Math.min(3,Math.floor(Math.max(0,t)/80))
export type Mark={x:number,y:number,r:number}
export function distance(a:Mark,b:Mark,aspect:number){
  return Math.hypot((a.x-b.x)*aspect,a.y-b.y)
}
export function aim(a:Mark,x:number,y:number,marks:Mark[],aspect:number){
  const speed=marks.some(b=>distance(a,b,aspect)<b.r+.05)?.43:.78
  a.x+=(x-a.x)*speed;a.y+=(y-a.y)*speed
}
export function inspector(){
  return {x:0,y:0,r:.09,ammo:8,hp:5,charge:-1,reload:0,shield:0,combo:0,best:0,score:0,shots:0,hits:0,critical:0,secrets:0,down:0}
}
export type Inspector=ReturnType<typeof inspector>
export function stamp(p:Inspector,hit:boolean,critical=false){
  p.shots++
  p.ammo--
  if(!hit){p.combo=0;return}
  p.hits++
  p.best=Math.max(p.best,++p.combo)
  if(critical)p.critical++
  p.score+=(critical?200:100)+Math.min(15,p.combo)*10
}
export function defend(p:Inspector){
  if(p.shield>0){p.score+=75;return true}
  p.combo=0
  if(!--p.hp)p.down=9
  return false
}
export function pose(p:Inspector,pitch:number,button:boolean,dt:number){
  p.shield=button||pitch>.69?.29:Math.max(0,p.shield-dt)
  p.reload=Math.max(0,p.reload-dt)
  p.down=Math.max(0,p.down-dt)
  if(!p.down&&!p.hp)p.hp=3
  if(p.charge>=0)p.charge+=dt
}

// The carousel, sock train and umbrella flock cross the same playable rectangle.
export function formation(stage:number,slot:number,age:number){
  const phase=slot*Math.PI/3+age*1.18
  if(stage===0)return {x:.56*Math.sin(phase),y:.36*Math.cos(phase),r:.17+.052*Math.cos(phase)}
  if(stage===1){
    const x=(age-3)*.43+.256*(2.5-slot)
    return {x,y:.31*Math.sin(5*x-age*1.5),r:.19}
  }
  const s=slot%2?1:-1,row=Math.floor(slot/2)
  return {x:s*(.13+row*.214)+.13*Math.sin(age*1.4),y:.38*Math.sin(age*1.7-row*.67),r:.145+.032*row}
}

// Hold the impact, spring the lid up, then slam it shut on the downbeat.
export function finale(age:number){
  const rise=Math.max(0,Math.min(1,(age-.12)/.28))
  const fall=Math.max(0,Math.min(1,(age-.78)/.22))
  return {open:rise*(2-rise)-fall*fall,slam:fall===1,done:age>=2.1}
}
