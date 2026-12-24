import test from 'node:test'
import assert from 'node:assert/strict'
import {fisher,step,line,cross,tide,signature,names,shoal} from '../../src/games/nightcatch/rules.ts'
const blank={roll:0,pitch:0,cast:0,accuracy:1,lift:false,held:false,turns:0}
test('daily schools and unique pulse signatures',()=>{
 assert.equal(new Set(names.map((_,i)=>signature(i).join())).size,names.length)
 assert.equal(shoal(tide(1,2),2,0,false,.9,1260),23)
 assert.equal(tide(10,4)(),tide(10,4)())
})
test('flight, strike, controlled retrieval and float stability',()=>{
 const f=fisher(800),rope=line(800)
 for(let i=0;i<1100&&f.state!=='landed';i++){
  step(f,{...blank,cast:i?0:.66,lift:true,turns:.012},1/60,tide(12,3),1,true)
  rope.update(f,i/60)
  assert.ok(rope.nodes.every(p=>Math.abs(p.y)<1500))
 }
 assert.equal(f.count,1);assert.equal(f.score,f.size)
})
test('crossed leaders can steal but heavy reeling breaks line',()=>{
 const a=fisher(500),b=fisher(900)
 Object.assign(a,{state:'fight',left:.2,size:20,x:910})
 Object.assign(b,{state:'fight',left:.8,size:50})
 cross(a,b);assert.equal(a.size,50);assert.ok(a.snag)
 step(a,{...blank,turns:4},1/60,tide(1,1),0,false)
 assert.equal(a.state,'lost')
})
test('same cast is repeatable, a missed bite releases the line',()=>{
 const a=fisher(400),b=fisher(400)
 for(const f of [a,b]){
  step(f,{...blank,cast:.85},1/60,tide(921,0),0,false)
  assert.ok(f.y<500)
  for(let i=0;i<660;i++)step(f,blank,1/60,tide(921,0),0,false)
  assert.equal(f.state,'ready')
  assert.equal(f.count,0)
 }
 assert.deepEqual(a,b)
})
test('bracing against a run makes more progress with less tension',()=>{
 const attempt=roll=>{
  const f=Object.assign(fisher(800),{age:1,state:'fight',left:1,roll})
  step(f,{...blank,turns:.4,roll},1/60,tide(1,2),2,true)
  return f
 }
 const a=attempt(-.5),b=attempt(.5)
 assert.ok(a.left<b.left&&a.stress<b.stress)
})

import {grip} from '../../src/games/nightcatch/input.ts'
import {sensor} from '../../src/sdk/motion.ts'
test('wobbling casts, delayed swing packets and reeling in either direction',()=>{
 for(const hz of [30,60,120]){
  const motion=sensor()
  let t=0,power=0
  const p={seat:1,buttons:{spool:{down:true}},events:[],input:{}}
  const read=grip({keyboard:{},now:()=>t},p)
  for(let i=0;i<hz*.7;i++){
   t=i/hz
   const {state,hit}=motion({q:[0,0,0,1],ms:t*1000,g:[0,0,0],a:[t<.22?2.5:t<.34?11:.1,0,0]})
   p.input=state;p.events=hit?[hit]:[]
   p.buttons.spool.down=t<.3
   power+=read().cast
  }
  assert.ok(power>.5&&power<=1)
  for(const sign of [-1,1]){
   let turns=0
   for(let j=0;j<=hz;j++){
    const a=sign*j/hz*2*Math.PI
    p.events=[{id:'spool',type:'control',down:true,x:Math.cos(a),y:Math.sin(a)}]
    turns+=read().turns
   }
   assert.ok(Math.abs(turns-1)<1e-6)
  }
 }
})
test('a better cast hooks a bigger fish of the same kind',()=>{
 const size=accuracy=>{
  let sum=0
  for(let day=0;day<200;day++){
   const f=fisher(800)
   step(f,{...blank,cast:.66,accuracy},1/60,tide(day,1),1,false)
   assert.ok(f.size>0)
   sum+=f.size/(12+f.id*3)
  }
  return sum/200
 }
 assert.ok(size(1)>size(.5)*1.2&&size(.5)>size(0)*1.2)
})
test('a player who never eases off still lands a tiddler within five casts',()=>{
 for(let day=0;day<20;day++){
  const f=fisher(800)
  for(let i=0;i<60*200&&(f.casts<5||f.state!=='ready');i++)
   step(f,{...blank,cast:f.state==='ready'?.66:0,lift:true,turns:.2},1/60,tide(day,f.casts),day%3,false)
  assert.ok(f.count>0,`day ${day}: ${f.count} fish, best ${f.best}`)
 }
})
