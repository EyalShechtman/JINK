import test from 'node:test'
import assert from 'node:assert/strict'
import {car,drive,race,lengths} from '../../src/games/hairpin/physics.ts'
const gas={wheel:0,gas:1,brake:false,push:false}
test('snap, load, catch and release',()=>{
  for(const hz of [30,60,120]){
    const c=car();c.v=33
    for(let i=0;i<hz;i++)drive(c,{...gas,brake:i<hz/4,wheel:.46},1/hz,.56)
    assert.ok(c.slide&&c.charge>=1&&c.longest>28)
    for(let i=0;i<hz/6;i++)drive(c,{...gas,wheel:-.3},1/hz,0)
    assert.ok(!c.slide&&c.boost>0)
  }
})
test('reserve needs a recharge and walls cost speed',()=>{
  const c=car();c.v=30;c.x=6;c.lateral=9
  drive(c,{...gas,push:true},1/60,0)
  assert.ok(c.impact&&c.v<30&&c.reserve===0)
  drive(c,{...gas,push:true},1/60,0)
  assert.ok(c.reserve>0&&c.boost<2.3)
})
test('draft and close pass award',()=>{
  const a=car(),b=car();b.s=8
  race([a,b],[gas,gas],0,1,1/60);assert.ok(a.draft)
  b.s=a.s;b.x=a.x+2.9
  race([a,b],[gas,gas],0,2,1/60);assert.equal(a.points,150)
})
test('each course has a reachable finish',()=>{
  for(const r of lengths.keys()){
    const cars=Array.from({length:6},(_,i)=>car(i))
    for(let t=1;t<=60*180;t++)race(cars,[gas],r,t/60,1/60)
    assert.ok(cars.every(c=>c.finish),JSON.stringify(cars.map(c=>c.s)))
  }
})
test('a neutral wheel cannot beat the sprinter by holding Go',()=>{
  const cars=Array.from({length:6},(_,i)=>car(i))
  for(let t=1;t<=60*150;t++)race(cars,[gas],0,t/60,1/60)
  assert.ok(cars[0].rank>1)
})
test('a car that never steers ends in the bottom half of every course',()=>{
  for(const r of lengths.keys()){
    const cars=Array.from({length:6},(_,i)=>car(i))
    for(let t=1;t<=60*180;t++)race(cars,[gas],r,t/60,1/60)
    assert.ok(cars[0].rank>=4,`course ${r}: ${cars[0].rank}`)
  }
})
