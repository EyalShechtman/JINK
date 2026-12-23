import test from 'node:test'
import assert from 'node:assert/strict'
import {truck,drive,collide} from '../../src/games/dustup/drive.ts'
import {arena,tile,spots} from '../../src/games/dustup/arena.ts'
const rest={x:0,z:0,brake:false,hop:false,dash:false},dt=1/60
function start(n=4){
  let seed=5
  const m=arena(n,()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32))
  for(let i=0;i<160;i++)m.step(dt,m.cars.map(()=>({...rest,hop:i===0})))
  return m
}
test('grip, cooldown, handbrake and self-righting',()=>{
  const t=truck(0,4)
  drive(t,{...rest,dash:true,x:1},dt)
  assert.ok(t.vx>17)
  drive(t,{...rest,dash:true,x:-1},dt)
  assert.ok(t.vx>0)
  t.tilt=3
  for(let i=0;i<90;i++)drive(t,{...rest,brake:true,hop:i===0},dt)
  assert.ok(t.yaw>10&&t.tilt<.01&&t.y===0)
})
test('impact conserves momentum, lighter truck flies and tumbles',()=>{
  const a=truck(0,1),b=truck(0,1)
  a.mass=2;a.vx=12;b.x=1
  assert.equal(collide(a,b),12)
  assert.ok(Math.abs(a.vx*2+b.vx-24)<.001)
  assert.ok(b.vx>a.vx&&b.vy>0&&b.tilt>0)
  assert.equal(collide(a,b),0)
})
test('high jump avoids a collision and tile IDs never wrap',()=>{
  const a=truck(0,1),b=truck(0,1)
  a.y=1.8;b.x=.3;a.vx=8
  assert.equal(collide(a,b),0)
  assert.equal(tile(-11,1),-1)
  spots.forEach(({x,z},i)=>assert.equal(tile(x,z),i))
})
test('solo fills grid and elimination gives a pigeon soap drops',()=>{
  const m=start(1)
  assert.equal(m.cars.length,4)
  m.cars[0].x=15
  for(let i=0;i<80;i++)m.step(dt,m.cars.map(()=>rest))
  assert.ok(m.cars[0].bird)
  m.step(dt,[{...rest,dash:true}])
  assert.equal(m.drops.length,1)
})
test('warning precedes missing tile, crown swaps and territory scores',()=>{
  const m=start(8),input=m.cars.map(()=>rest)
  const run=n=>{for(let i=0;i<n;i++)m.step(dt,input)}
  run(320);assert.ok(m.panels.some(p=>p.warn>0))
  run(120);assert.ok(m.panels.some(p=>p.fall))
  while(m.state.mode===0)m.step(dt,input)
  const [a,b]=m.cars
  a.x=a.z=0;run(1);assert.equal(m.state.hat,0)
  b.x=1.5;b.z=0;b.vx=-8;run(1);assert.equal(m.state.hat,1)
  run(4200)
  assert.equal(m.state.mode,2);assert.ok(a.points>=1)
  run(4100);assert.equal(m.state.phase,'done')
})
test('a crate stays held until dash',()=>{
  const m=start(),a=m.cars[0]
  Object.assign(a,spots[m.crates[0].id])
  m.step(dt,[rest]);assert.ok(a.item>=0)
  m.step(dt,[{...rest,dash:true}]);assert.equal(a.item,-1)
})
test('paint bomb disrupts rivals without leaving territory in survival',()=>{
  const m=start(),[a,b]=m.cars
  a.item=5
  b.x=a.x+3;b.z=a.z
  m.step(dt,[{...rest,dash:true},rest,rest,rest])
  assert.ok(b.slip>0)
  assert.ok(m.panels.every(p=>p.paint===-1))
})
