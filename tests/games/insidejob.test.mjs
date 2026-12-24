import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dial,tick,distance} from '../../src/games/insidejob/dial.ts'
import {jobs,advance,create,verb,path} from '../../src/games/insidejob/rules.ts'
const idle={angle:0,detent:0,down:false,tap:false,x:0,y:0,u:0,v:0,steady:1,shake:0}
test('dial crosses seam, resists wobble, preserves position after recentre',()=>{
 const d=dial()
 for(let i=0;i<100;i++)d.advance(i*tick*.25)
 assert.equal(d.advance(25*tick).detent,25)
 d.centre(0)
 assert.equal(d.advance(-.52*tick).detent,25)
 assert.equal(distance(-1,23),0)
})
test('a spotter must confirm private clicks and roles need light',()=>{
 const s=create(),a={...idle,angle:4,detent:4,tap:true}
 advance(s,[a,idle],1/60);assert.equal(s.count,0)
 advance(s,[a,a,{...idle,x:1}],1/60);assert.equal(s.count,0)
 advance(s,[a,a,idle],1/60);assert.equal(s.count,1)
})
test('all five routes playable, including tray dynamics and wire path',()=>{
 for(let job=0;job<jobs.length;job++){
  const s=create(job)
  for(let i=0;i<18000&&s.stage<7;i++){
   const v=verb(s),a={...idle,down:true}
   if(v===0)a.angle=a.detent=jobs[job].gates[s.count]
   if(v===1){a.x=s.tx-s.x;a.y=s.ty-s.y}
   if(v===2||v===4)a.x=s.tx
   if(v===3)[a.u,a.v]=path(job,s.count)[s.hold]
   a.tap=v===0||v===2&&s.hold>.47
   advance(s,[a],1/60)
  }
  assert.equal(s.stage,7);assert.equal(s.failed,false)
 }
})
test('movement near the guard raises alarm, mistakes end a heist',()=>{
 const s=Object.assign(create(),{active:true,stage:5,age:3,alarm:98})
 advance(s,[{...idle,shake:.9}],1/60);advance(s,[idle],1/60)
 assert.equal(s.failed,true)
})

import {sensor} from '../../src/sdk/motion.ts'
test('two turns through dropped orientation packets at different sample rates',()=>{
 for(const hz of [30,60,120]){
  const m=sensor(),d=dial()
  let pos=0
  for(let i=0;i<=hz*4;i++){
   const a=-Math.PI*i/(hz*2)
   const {state}=m({q:[0,0,Math.sin(a),Math.cos(a)],ms:i*1000/hz,g:[0,0,0],a:[0,0,0]})
   if(i%7!==1||i===4*hz)pos=d.advance(state.dial).detent
  }
  assert.equal(pos,48)
 }
})
test('tray tolerates delayed corrections and sparse input',()=>{
 for(const interval of [11,20,33,42]){
  const s=Object.assign(create(),{stage:1,active:true})
  let last=idle
  for(let i=0;i<240&&s.stage===1;i++){
   const hand={...idle,x:.26*Math.sin((s.age+.22)*.91)-s.x-.21*s.vx,
    y:.23*Math.cos((s.age+.22)*.75)-s.y-.21*s.vy}
   for(let j=0;j<interval&&s.stage===1;j++)advance(s,[j<interval*.55?last:hand],1/60)
   last=hand
  }
  assert.equal(s.stage,2);assert.equal(s.mistakes,0)
 }
})
test('the first night watch forgives a twitch but not a restless hand',()=>{
 const watch=steady=>{
  const s=Object.assign(create(),{active:true,stage:5})
  for(let t=0;t<60*20&&s.stage===5;t++)advance(s,[{...idle,steady:steady(t)}],1/60)
  return s.mistakes
 }
 assert.equal(watch(t=>t%60<6?.1:.6),0)
 assert.ok(watch(()=>.2)>0)
})
