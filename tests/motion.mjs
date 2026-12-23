import test from 'node:test'
import assert from 'node:assert/strict'
import {product,sensor,circle} from '../src/sdk/motion.ts'
const flat=[-Math.SQRT1_2,0,0,Math.SQRT1_2]
const rot=d=>[0,0,-Math.sin(d/2),Math.cos(d/2)]
for(const hz of [30,60,120]) for(const sign of [-1,1]) test('trace '+hz+' hand '+sign,()=>{
  for(const ref of [flat,[0,0,0,1]]){
    const read=sensor(),hits=[]
    let state,wind=0
    for(let i=0;i<=hz*3;i++){
      const t=i/hz,pulse=Math.max(0,1-Math.abs(t-.5)*8)
      const q=product(ref,rot(sign*t*3))
      const sample=read({q,a:[sign*12*pulse+.07*Math.sin(i),0,0],g:[sign*200*pulse,0,0],ms:t*1000})
      state=sample.state
      if(sample.hit) hits.push(sample.hit)
      wind=Math.max(wind,state.wind)
      if(i===hz/2) assert.ok(state.wheel*sign>.9)
    }
    assert.ok(wind>.6 && Math.abs(state.dial-9*sign)<.01)
    assert.equal(hits.length,1)
    assert.ok(hits[0].direction[0]*sign>.99&&hits[0].spin*sign>0&&hits[0].power>.65)
  }
  const read=sensor(),reel=circle()
  for(let i=0;i<=hz*10;i++){
    const d=sign*i/hz
    const {state,hit}=read({q:product(flat,rot(d*.002)),a:[0,0,0],g:[0,0,0],ms:i*1000/hz})
    assert.ok(!hit&&Math.abs(state.x)<.04&&Math.abs(state.roll)<.001)
    assert.ok(Math.abs(reel(Math.cos(d),Math.sin(d))-d/(2*Math.PI))<.001)
  }
})
test('gravity tilt respects screen angle and a new calibrated pose',()=>{
  const q=product(flat,[0,Math.sin(.2),0,Math.cos(.2)])
  for(const degrees of [0,90,180,270]){
    const read=sensor()
    const sample=(q,ms)=>read({q,a:[0,0,0],g:[0,0,0],ms},degrees).state
    sample(flat,0)
    const {roll,pitch}=sample(q,16)
    assert.ok(Math.abs(roll-.4*Math.cos(degrees*Math.PI/180))<.001)
    assert.ok(Math.abs(pitch+.4*Math.sin(degrees*Math.PI/180))<.001)
    const reset=sensor()({q,a:[0,0,0],g:[0,0,0],ms:32},degrees).state
    assert.ok(Math.abs(reset.roll)+Math.abs(reset.pitch)<1e-6)
  }
})
test('pointer yaw tracks both flat and vertical grips',()=>{
  for(const ref of [flat,[0,0,0,1]]){
    const read=sensor()
    for(let i=0;i<=60;i++){
      const q=product([0,-Math.sin(i*.15/60),0,Math.cos(i*.15/60)],ref)
      const {state}=read({q,a:[0,0,0],g:[0,0,0],ms:i*1000/60})
      if(i===60)assert.ok(state.x>.4&&state.x<.55&&Math.abs(state.y)<.01)
    }
  }
})
