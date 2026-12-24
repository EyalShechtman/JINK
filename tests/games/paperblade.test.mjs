import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3 as V,Quaternion,Plane,BoxGeometry} from 'three'
import {describeCut,split,pose,sweep,exchange,phrase,direction,guard,upright,arrow} from '../../src/games/paperblade/physics.ts'
const rotated=a=>pose(new Quaternion().setFromAxisAngle(new V(0,0,1),a))
test('speed and sweep gate hits even when sensor samples skip the entire object',()=>{
 const a=rotated(.45),b=rotated(-.45),p=new V(0,1,0)
 for(const hz of [30,60,120])assert.ok(sweep(a,b,1/hz).contact(p,.74))
 assert.equal(sweep(a,b,2).contact(p,.74),null)
 assert.equal(sweep(a,b,.03).contact(new V(4,1,0),.74),null)
 assert.equal(sweep({...a,edge:new V(0,1,0)},{...b,edge:new V(0,1,0)},.03).contact(p,.74),null)
})
test('cap vertices lie on the actual plane, with opposite winding and conserved volume',()=>{
 const box=new BoxGeometry(2,2,2).toNonIndexed().attributes.position
 const faces=Array.from({length:12},(_,i)=>({points:[0,1,2].map(j=>new V().fromBufferAttribute(box,3*i+j)),color:0}))
 for(const normal of [new V(1,0,0),new V(.45,.21,.83),new V(1,1,0)]){
   const plane=new Plane(normal.normalize(),normal.z?-.22:0)
   const halves=split(faces,plane)
   let volume=0
   halves.forEach((h,i)=>{
     const cap=h.find(f=>f.cap)
     assert.ok(cap)
     cap.points.forEach(p=>assert.ok(Math.abs(plane.distanceToPoint(p))<1e-6))
     for(const {points} of h){
       points.forEach(p=>assert.ok(plane.distanceToPoint(p)*(i?-1:1)>=-1e-6))
       for(let j=2;j<points.length;j++)volume+=points[0].dot(points[j-1].clone().cross(points[j]))/6
     }
   })
   assert.ok(Math.abs(volume-8)<1e-6)
 }
})
test('guard timing, edge angle, direction marks and escalating tempo',()=>{
 const a=new V(1,0,0),b=new V(0,1,0)
 assert.equal(exchange(a,b,2,1,.2),'perfect');assert.equal(exchange(a,b,2,1,.6),'block')
 assert.equal(exchange(a,a,2,1,.2),'strike');assert.equal(exchange(a,a,2,.1,.2),'miss')
 assert.ok(direction(.2,0));assert.ok(!direction(Math.PI,0))
 assert.ok(phrase(32).interval<phrase(0).interval);assert.ok(phrase(4).notes.some(n=>n.crane))
})
import {crossing} from '../../src/games/paperblade/physics.ts'
test('crossing guards require an actual intersection on screen',()=>{
 const a=new V(0,-2,0),b=new V(0,2,0)
 assert.equal(crossing(a,b,new V(-1,1,1),new V(1,1,1)),true)
 assert.equal(crossing(a,b,new V(2,1,1),new V(4,1,1)),false)
 assert.equal(crossing(a,b,a,b),false)
})
test('syncopated throws grow from three to seven across distinct lanes',()=>{
 const counts=new Set()
 for(let i=0;i<27;i++){
   const {notes,interval}=phrase(i)
   counts.add(notes.length)
   assert.equal(new Set(notes.map(n=>n.x)).size,notes.length)
   assert.ok(notes.every((n,j)=>n.delay<interval&&(!j||n.delay>notes[j-1].delay)))
 }
 assert.deepEqual([...counts],[3,4,5,6,7])
})

test('best cut describes both directions of the same line in player language',()=>{
 assert.equal(describeCut(0,10.3),'Level and lightning fast')
 assert.equal(describeCut(Math.PI,10.3),describeCut(0,10.3))
 assert.equal(describeCut(-Math.PI/2,5),'Upright and swift')
 assert.equal(describeCut(Math.PI/4,2),'Diagonal and steady')
})
test('the three guards never overlap, so one held or waved blind fits a third of random strikes',()=>{
 const lean=a=>guard(rotated(-a).axis)
 assert.deepEqual([-.6,-.35,-.1,0,.1,.35,.6].map(lean),[-1,-1,0,0,0,1,1])
})
test('the cut arrow points the way the game accepts, in all eight directions',()=>{
 const at=(x,y)=>{const p=pose(new Quaternion());p.axis=new V(x,.8+y,-Math.sqrt(1-x*x-(.8+y)**2));return p}
 ;[...'→↗↑↖←↙↓↘'].forEach((text,i)=>{
  const mark=i*Math.PI/4,x=Math.cos(mark)*.12,y=Math.sin(mark)*.12
  assert.equal(arrow(mark),text)
  // Move the blade that way as the player sees it, then back.
  const {angle}=sweep(at(-x,-y),at(x,y),.03),back=sweep(at(x,y),at(-x,-y),.03).angle
  assert.equal(arrow(angle),text);assert.ok(direction(angle,mark),text);assert.ok(!direction(back,mark),text)
 })
 assert.equal(arrow(-Math.PI/4),'↘')
})
test('leaning far the right way still counts, and the sword is drawn where the blades cross',()=>{
 for(const side of [-1,1])for(let deg=15;deg<=85;deg++){
  const p=rotated(-side*deg*Math.PI/180);assert.equal(guard(p.axis),side,deg+' degrees')
  const drawn=upright(p,.7),lean=Math.atan2(drawn.axis.x,drawn.axis.y)
  assert.ok(Math.abs(lean)<=.7001&&Math.sign(lean)===side);assert.ok(Math.abs(drawn.axis.length()-1)<1e-9&&Math.abs(drawn.edge.dot(drawn.axis))<1e-9)
 }
 const near=rotated(.3);assert.equal(upright(near,.7),near)
})
test('a duel guard cares only about timing and angle',()=>{
 const across=new V(1,0,0),up=new V(0,1,0)
 assert.equal(exchange(across,up,4,1,.1),'perfect')
 assert.equal(exchange(across,up,4,1,.4),'block')
})
