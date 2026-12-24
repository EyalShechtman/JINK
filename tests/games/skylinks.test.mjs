import test from 'node:test'
import assert from 'node:assert/strict'
import {sensor} from '../../src/sdk/motion.ts'
import {address} from '../../src/games/skylinks/swing.ts'
import {holes,bearing,carry,tees,start,move,distance,strike,floor,daily} from '../../src/games/skylinks/physics.ts'
test('short calibrated swings across sensor rates',()=>{
 for(const hz of [30,60,120]){
 const phone=sensor()
 let s
 for(let i=0;i<hz;i++){
 const t=i/hz,rad=t<.5?-1.6*t:4*(t-.7)
 const {state,hit}=phone({q:[Math.sin(rad/2),0,0,Math.cos(rad/2)],a:[0,0,t>.5?11:0],g:[35,0,0],ms:t*1000})
 s??=address(state);s.sample(1/hz,state,hit)
 if(s.hit)break
 }
 assert.ok(s.hit)
 assert.ok(Math.abs(s.read(.2).power-.77)<.02)
 }
})
test('daily seed, train, bridge and stairs',()=>{
 assert.deepEqual(daily('2026-12-23'),daily('2026-12-23'))
 assert.notEqual(floor(3,0,19,0),floor(3,0,19,1))
 assert.notEqual(floor(6,0,11,0),floor(6,0,11,1))
 assert.ok(floor(8,0,30,0)<floor(8,0,10,0))
})
test('every cup takes a gentle putt and rejects a hot one',()=>{
 for(const [i,{length:z,x}] of holes.entries()){
 for(const v of [1.8,8]){
 const b={...start(),x,z:z-.55,y:floor(i,x,z-.55,0),vz:v}
 for(let n=0;n<15;n++)if(move(b,i,0,1/60,0).stop)break
 assert.equal(b.sunk,v<2)
 assert.equal(b.lip,v>2)
 }
 }
})
test('wind and face curve flight, iron lands and stops, missed roof drops',()=>{
 const shot=(angle,face,wind)=>{
 const b=start();strike(b,2,angle,.77,face)
 for(let i=0;i<420;i++){const r=move(b,0,i/60,1/60,wind);if(r.stop)return {...b,lost:r.lost}}
 assert.fail('shot did not settle')
 }
 assert.ok(distance(shot(.076,0,0),0)<2)
 assert.ok(shot(0,.5,1).x>shot(0,-.5,-1).x)
 assert.ok(shot(1,0,0).lost)
})
test('a bank shot clears the billboard and reaches the green',()=>{
 const b=start()
 strike(b,3,.36,.595,0)
 let bank=false
 for(let j=0;j<360;j++){
   const r=move(b,2,j/60,1/60,Math.cos(2*7.3)*.66)
   if(b.vx<0&&b.x>5)bank=true
   if(r.stop)break
 }
 assert.ok(bank)
 assert.ok(distance(b,2)<2)
})
test('a timed drive bounces on the moving flatcar and carries to the green',()=>{
 const b=start()
 strike(b,3,Math.atan2(3,38)+.032*.85,.764,0)
 let car=false,green=false
 for(let j=1;j<=300;j++){
   const t=(1347+j)/60
   const r=move(b,3,t,1/60,Math.cos(3*7.3)*.66)
   if(r.bounce&&b.z>13&&b.z<25&&floor(3,b.x,b.z,t)===0)car=true
   if(car&&b.z>29&&b.y>=-.2)green=true
   if(r.stop)break
 }
 assert.ok(car&&green)
 assert.ok(distance(b,3)<3)
})
test('the club handed over on every tee stays in play from 60 to 100 percent',()=>{
 for(const i of holes.keys())for(let power=.6;power<=1.001;power+=.05)for(const wind of [-.67,0,.67]){
  const b=start(),[club]=tees[i]
  let lost=false
  strike(b,club,bearing(b,i),carry(i,club,Math.min(1,power),true),0)
  for(let k=0;k<700;k++){const r=move(b,i,k/60,1/60,wind);if(r.stop){lost=!!r.lost;break}}
  assert.ok(!lost,`hole ${i+1} at ${power.toFixed(2)}, wind ${wind}`)
  // Staying on the roof is not enough: the swing must leave most of the hole behind it.
  if(i===2)assert.ok(distance(b,i)<10,`hole 3 stops ${distance(b,i).toFixed(0)} m away`)
 }
})
