export const moves=['Jab','Hook','Uppercut','Body','Star']
export function punch([x,y,z]:number[]){
  if(Math.abs(y)>.72*Math.abs(z)&&Math.abs(y)>.88*Math.abs(x))return y>0?2:3
  return Math.abs(x)>.65*Math.abs(z)?1:0
}
export const rivals=['Bruno','Miso','Velvet']
export const hints=['Hook around his guard','Go low with a body shot','Slip, then uppercut']
export function boxer(){
  return {hp:100,gas:100,move:0,hand:1,extend:0,cool:0,hurt:0,lean:0,duck:false,dodge:0,wind:0,stars:0,
    counter:0,lands:0,throws:0,perfect:0,downs:0,damage:0,combo:0,chain:0,best:0,lastHand:0,last:-1,notice:'',show:0}
}
export type Fighter=ReturnType<typeof boxer>
export type Input={move:number,hand:number,lean:number,duck:boolean,wind:number}
export function strike(f:Fighter,m:number,hand:number){
  if(m<0||f.cool>0||f.hurt>.19)return false
  if(m===4&&f.stars<3)m=2
  const cost=[11,19,22,15,0][m]
  if(f.gas<cost){
    f.notice='Breathe';f.show=.4;f.cool=.14
    return false
  }
  if(m===4)f.stars=0
  f.gas-=cost;f.move=m;f.hand=hand;f.extend=.36;f.cool=m===0?.23:.34;f.throws++
  return true
}
export function resolve(a:Fighter,b:Fighter,level:number,cpu:boolean,versus:boolean){
  const m=a.move,weak=[1,3,2][level]===m
  const evade=b.dodge>0&&b.dodge<.75&&(b.duck?m!==2&&m!==3: m!==1)
  if(evade&&!cpu&&m!==4){
    b.notice=b.dodge<.4?'Perfect slip':'Dodged'
    if(b.dodge<.4){b.counter=.54;b.perfect++;b.stars=Math.min(3,b.stars+1)}
    b.show=.55
    return 0
  }
  const combo=a.chain>0&&(m!==a.last||a.hand!==a.lastHand)
  const guard=b.cool<=0&&b.gas>=12&&b.hurt<=0&&!b.duck&&Math.abs(b.lean)<.2
  const clean=a.counter>0||m===4||!guard||(!cpu&&m===3)||(cpu&&weak&&(level<2||combo))||(versus&&combo)
  const base=[6,10,12,8,29][m]
  const damage=Math.round((cpu||versus?base:10+level*4)*(clean?(a.counter?2:combo?1.3:1):cpu?[.38,.23,.1][level]:versus?.35:.48))
  if(clean){
    a.lands++;a.combo=combo?a.combo+1:1;a.best=Math.max(a.best,a.combo)
    if(combo&&m!==4)a.stars=Math.min(3,a.stars+1)
    b.hurt=.23;b.chain=0
  }else b.gas=Math.max(0,b.gas-9)
  a.damage+=damage;b.hp=Math.max(0,b.hp-damage)
  a.notice=clean?(a.counter?'Counter!':moves[m]+(combo?' ×'+a.combo:'')):'Blocked'
  a.counter=0;a.last=m;a.lastHand=a.hand;a.chain=.87;a.show=.58
  return damage
}
export function match(versus:boolean,workout=false){
  const f=[boxer(),boxer()]
  let phase='practice',level=0,left=workout?60:45,clock=0,next=2,pattern=0,down=-1,rise=0,slow=0,freeze=0,winner=-1
  const pending=[{move:-1,hand:1,ttl:0},{move:-1,hand:1,ttl:0}]
  let bag=workout&&!versus,beat=0,target=0,scored=false,tip='',wins=0
  function start(workout:boolean){
    bag=workout&&!versus;phase='fight';clock=0;left=bag?60:45
    f.forEach(x=>Object.assign(x,boxer()))
  }
  // Back from Bag to the fight, before the first punch.
  function box(){if(phase==='practice'){bag=false;left=45}}
  function endRound(win:number){
    winner=win
    if(win===0)wins++
    if(bag||level===2||(!versus&&win!==0)){phase='done';return}
    phase='break';clock=4
    const a=f[0]
    tip=versus?'Switch hands to break guard':a.throws>a.lands*2?'Too many blocks. '+hints[level+1]:!a.perfect?'Lean just before impact':a.best<3?'Alternate hands for stars':'Keep that combo going'
  }
  function step(dt:number,inputs:Input[]){
    if(phase==='done')return
    if(phase==='break'){
      pending.forEach(q=>q.ttl=0)
      if((clock-=dt)<=0){
        level++;phase='fight';next=2;pattern=0;left=45;clock=0
        f.forEach(x=>Object.assign(x,{...boxer(),damage:x.damage,perfect:x.perfect,best:x.best,lands:x.lands,throws:x.throws}))
      }
      return
    }
    if(phase==='down'){
      freeze=Math.max(0,freeze-dt)
      for(const x of f)x.hurt=Math.max(0,x.hurt-dt)
      pending.forEach(q=>q.ttl=0)
      if(inputs[down]?.move>=0||(!versus&&down===1))rise+=down===1&&!versus?dt*1.6:1
      if(rise>=4&&f[down].downs<2){
        Object.assign(f[down],{hp:32,gas:85});phase='fight';next=1.6
      }else if((clock-=dt)<=0)endRound(1-down)
      return
    }
    // A thumb tap or reliable stroke may arrive inside hit-stop or the previous recovery.
    inputs.forEach(({move,hand},i)=>{
      const q=pending[i]
      if(move>=0)Object.assign(q,{move,hand,ttl:.15})
      else q.ttl-=dt
    })
    if((freeze-=dt)>0)return
    if((slow-=dt)>0)dt*=.52
    const active=phase==='fight'
    if(active)left-=dt
    if(active&&left<=0){endRound(f[0].hp===f[1].hp?-1:+(f[0].hp<f[1].hp));return}
    if(active&&bag&&(beat-=dt)<=0){
      if(!scored)f[0].combo=0
      target=[0,0,1,3,2,1,3,0][pattern++%8];beat=.75+left/120;scored=false
    }
    for(const [i,x] of f.entries()){
      for(const k of ['cool','extend','hurt','chain','counter','show'] as const)x[k]=Math.max(0,x[k]-dt)
      if(!x.cool)x.gas=Math.min(100,x.gas+dt*32)
      const input=inputs[i]
      if(input){
        x.lean=input.lean;x.duck=input.duck;x.wind=input.wind
        x.dodge=x.duck||Math.abs(x.lean)>.2?x.dodge+dt:0
        const q=pending[i]
        if(q.ttl>0&&!x.cool&&x.hurt<=.19){
          strike(x,q.move,q.hand);q.ttl=0
        }
      }else if(active&&!bag){
        next-=dt
        const tell=[.98,.78,.59][level]
        x.wind=Math.max(0,1-next/tell)
        if(!x.extend)x.move=[[ 0,0,1],[1,3,0],[2,1,3,0,1]][level][pattern%[3,3,5][level]]
        if(!x.extend)x.hand=pattern%2?1:-1
        if(next<=0&&x.hurt<.19){
          strike(x,x.move,x.hand);pattern++;next=[2.7,1.94,pattern%3?1.16:2.2][level]
          x.wind=0
        }
      }
    }
    for(const [i,a] of f.entries()){
      if(a.extend>.23||a.extend+dt<=.23)continue
      const b=f[1-i]
      if(bag&&active){
        const ok=!scored&&a.move===target
        if(ok){scored=true;a.lands++;a.best=Math.max(a.best,++a.combo);b.hurt=.23}
        else a.combo=0
        a.notice=ok?'On beat ×'+a.combo:'Try '+moves[target];a.show=.37
      }else{
        const hit=resolve(a,b,level,!versus&&i===0,versus)
        if(!hit&&b.counter)slow=.78
        if(hit)freeze=b.hurt?.085:.045
        if(!active){b.hp=100;if(!versus)start(bag);else if(f.every(x=>x.throws))start(false);return}
        if(!b.hp){
          down=1-i;rise=0;clock=++b.downs>1?1.5:5;phase='down'
          f.forEach(x=>{x.extend=0;x.wind=0});return
        }
      }
    }
  }
  return {step,start,box,f,get state(){return {phase,level,left,clock,down,rise,slow,freeze,winner,bag,beat,target,scored,tip,wins}}}
}
