import test from 'node:test'
import assert from 'node:assert/strict'
import {rivals,rank,elevation,holster,offset,foul,miss} from '../../src/games/standoff/rules.ts'
function arm(){
 const h=holster()
 for(let t=0;t<500;t+=33)h.sample(-60,t)
 assert.ok(h.ready);h.arm(800);return h
}
test('top edge down through vertical, loose grip and late level',()=>{
 assert.ok(Math.abs(elevation(-110)+70)<1e-6)
 const h=arm()
 h.sample(-42,600);h.sample(-40,780);h.fire(830)
 assert.equal(h.time,0)
 h.sample(-15,990);h.fire(1032);assert.equal(h.time,232)
})
test('an early lift remains a foul through the bell, spikes do not',()=>{
 const h=arm();h.sample(-25,780);h.sample(0,815);h.fire(901)
 assert.equal(h.time,foul)
 const b=arm();b.sample(0,650);b.sample(-55,670);b.sample(0,950);b.fire(990,false)
 assert.equal(b.time,miss)
})
test('synchronized local measurements are independent of delivery order',()=>{
 assert.equal(offset(100,160,430).delta,300)
 const times=[610,465,435,915].map((time,index)=>({time,index,rate:index===1?34:9}))
 assert.deepEqual(rank(times,false),{index:-1,tolerance:34})
 assert.equal(rank(times.reverse(),true).index,3)
})
test('one honest level draw at 30, 60 and 120 Hz, even after repeated taps',()=>{
 for(const hz of [30,60,120]){
   const h=holster(),dt=1000/hz
   for(let t=0;t<900;t+=dt)h.sample(-75,t)
   h.arm(1000)
   for(let t=900;t<1300;t+=dt)h.sample(t<1130?-75:-12,t)
   assert.ok(Math.abs(h.rate-dt)<1.01)
   h.fire(1300);h.fire(1400)
   assert.equal(h.time,300)
 }
})
test('the slow pair ties in elimination even with a clear first place',()=>{
 const times=[211,540,556].map((time,index)=>({time,index,rate:17}))
 assert.equal(rank(times,true).index,-1)
 assert.equal(rank(times,false).index,0)
})
test('the first rival waits for a newcomer and each later one is quicker',()=>{
 const times=rivals.map(r=>r[2])
 assert.ok(times[0]>=1200)
 for(let i=1;i<times.length;i++)assert.ok(times[i]<times[i-1])
})
