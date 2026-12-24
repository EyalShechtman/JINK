import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3 as V,Quaternion,Plane,BoxGeometry} from 'three'
import {describeCut,split,pose,sweep,exchange,phrase,direction,braced,restless} from '../../src/games/paperblade/physics.ts'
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
test('a guard is upright or against the slant, never leaning with the strike',()=>{
 for(const side of [-1,1]){
  const lean=a=>rotated(a*side).axis
  assert.ok(braced(lean(0),side,.52)&&braced(lean(.52),side,.52))
  assert.ok(!braced(lean(-.7),side,.52)&&!braced(lean(1.2),side,.52))
 }
})
test('fast waving is never a guard, slow waving and steady flicking rarely, one move into place always',()=>{
 for(const hz of [30,60,120]){
  const run=(path,from,to)=>{
   const waving=restless(),seen=[]
   for(let t=0;t<to;t+=1/hz){const w=waving(path(t),1/hz);if(t>from)seen.push(w)}
   return seen
  }
  for(const [size,speed] of [[.35,9],[.31,8],[.6,12]])assert.ok(run(t=>size*Math.sin(t*speed),3,9).every(Boolean))
  for(const path of [t=>.44*Math.sin(t*5),t=>t%1.6<.4?.6*Math.sin(t%1.6/.4*2*Math.PI):0]){
   const seen=run(path,3,30)
   assert.ok(seen.filter(Boolean).length/seen.length>.5)
  }
  // A follow-through, then a late move into the guard, with a shaking hand.
  assert.ok(run(t=>(t<1.4?-.55:0)+.05*Math.sin(t*40),1.3,3).every(w=>!w))
 }
})
