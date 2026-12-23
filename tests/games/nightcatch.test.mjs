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
