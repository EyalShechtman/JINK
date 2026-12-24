import test from 'node:test'
import assert from 'node:assert/strict'
import {product,sensor,circle,polarity} from '../src/sdk/motion.ts'
import {createMotionTracker} from '../public/motion-core.js'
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

// Invented pushes [start ms, length ms, acceleration] in m/s², sent as a phone would.
const poses={flat:[0,0],upright:[90,0],sideways:[0,90],tilted:[50,-30]}
function phone(pushes,{iphone=false,pose=poses.upright,hz=60,sign=polarity(),gravity=true,late=0}={}){
  const tracker=createMotionTracker(),read=sensor(),hits=[],k=iphone?-1:1,[beta,gamma]=pose
  const [b,c]=pose.map(v=>v*Math.PI/180),up=[-Math.cos(b)*Math.sin(c),Math.sin(b),Math.cos(b)*Math.cos(c)]
  const end=Math.max(...pushes.map(([at,long])=>at+long))+700
  for(let ms=0,n=0;ms<end;ms+=1000/hz+(late&&++n%4===0?late:0)){
    const a=[0,0,0]
    for(const [at,long,push] of pushes)if(ms>at&&ms<at+long)push.forEach((v,i)=>a[i]+=v*Math.sin((ms-at)/long*Math.PI))
    const axes=v=>({x:k*v[0],y:k*v[1],z:k*v[2]})
    const acceleration=axes(a),total=gravity?axes(a.map((v,i)=>v+9.81*up[i])):null
    const s=tracker.sample({acceleration,rotationRate:{alpha:0,beta:0,gamma:0}},ms,{alpha:20,beta,gamma})
    const way=sign(s.q,acceleration,total)
    const {hit}=read({...s,a:s.a.map(v=>v*way)})
    if(hit)hits.push(hit)
  }
  return hits
}
const swing=(at,x=1)=>[[at,300,[0,-6*x,3*x]],[at+280,190,[0,34*x,-12*x]],[at+470,190,[0,-15*x,6*x]],[at+650,130,[4*x,6*x,0]]]
const jab=(at,x=1)=>[[at,90,[0,0,-22*x]],[at+90,130,[0,0,19*x]]]
for(const iphone of [false,true])for(const hz of [30,60,120])test('one swing counts once, '+(iphone?'iPhone':'Android')+' '+hz+' Hz',()=>{
  const hits=phone([300,2300,4300].flatMap(at=>swing(at)),{iphone,hz})
  assert.equal(hits.length,3)
  assert.ok(hits.every(h=>h.direction[1]>.8&&h.peak>15))
})
test('direction survives any pose, a recentre and missing gravity',()=>{
  for(const pose of Object.values(poses))for(const iphone of [false,true])for(let axis=0;axis<3;axis++)for(const way of [-1,1]){
    const push=[0,0,0];push[axis]=14*way
    // The very first sample is already moving.
    const [hit,...rest]=phone([[0,150,push]],{iphone,pose})
    assert.ok(hit.direction[axis]*way>.99&&!rest.length)
  }
  const sign=polarity()
  phone(swing(100),{iphone:true,sign})
  assert.ok(phone([[100,150,[0,14,0]]],{iphone:true,sign,gravity:false})[0].direction[1]>.99)
  assert.ok(phone([[100,150,[0,14,0]]],{gravity:false})[0].direction[1]>.99)
})
test('separate quick moves count, small moves after a swing do not',()=>{
  for(const x of [.3,.6,1,2])for(const every of [300,380,500])
    assert.equal(phone([0,1,2,3,4,5].flatMap(i=>jab(200+i*every,x))).length,6,x+' every '+every)
  assert.equal(phone([...swing(200),[1100,120,[6,0,0]],[1400,120,[0,-7,0]]]).length,1)
  // A weak first wind-up gives way to the hit. A gentle move alone still counts.
  for(const push of [6,7.5])for(const long of [120,220])for(const way of [-1,1]){
    const hits=phone([[200,long,[0,-push*way,0]],[200+long,160,[0,30*way,0]],[360+long,160,[0,-22*way,0]]])
    assert.ok(hits.length===1&&hits[0].direction[1]*way>.99)
  }
  assert.equal(phone([[200,160,[0,7,0]]]).length,1)
  // Late samples between a hard push and its stop are not a lull.
  for(const hz of [30,60])for(const late of [0,20,45])for(let at=200;at<240;at+=4)
    assert.equal(phone([[at,90,[0,0,60]],[at+90,130,[0,0,-48]]],{hz,late}).length,1)
  // A gentle player after a very hard swing.
  assert.equal(phone([...swing(200,2.5),...jab(3300,.45)]).length,2)
})
test('soft, medium and hard swings keep different power',()=>{
  const [soft,medium,hard]=[.2,.33,1].map(x=>phone(swing(200,x))[0].power)
  assert.ok(soft+.1<medium&&medium+.1<hard,[soft,medium,hard].join())
})

// Hand-like moves: pivot distance, angle, speed, return, noise and sample spacing all vary.
import {hand} from './fixtures/hand.mjs'
import {punch} from '../src/games/southpaw/fight.ts'
const seeded=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
function held(plan,{pose=[80,0],seed=1,degrees=0,swivel}={}){
  const r=seeded(seed*7919),noise=()=>(r()+r()+r()-1.5)*1.33,k=seed%2?-1:1
  const tracker=createMotionTracker(),read=sensor(),sign=polarity(),hits=[]
  const axes=v=>({x:k*v[0],y:k*v[1],z:k*v[2]}),end=Math.max(...plan.map(m=>m.t+(m.l||m.ms)+(m.back?m.hold+m.back:0)))+600
  for(let ms=0;ms<end;ms+=r()<.04?70:11+r()*20){
    const {a,g,total,orientation}=hand(plan,pose,ms,noise)
    if(swivel)orientation.alpha+=swivel(ms)
    const s=tracker.sample({acceleration:axes(a),rotationRate:{alpha:g[0],beta:g[1],gamma:g[2]}},ms,orientation)
    const way=sign(s.q,axes(a),axes(total)),{hit}=read({...s,a:s.a.map(v=>v*way)},degrees)
    if(hit){assert.ok(hit.direction.length===3&&hit.direction.every(v=>Math.abs(v)<=1));hits.push(hit)}
  }
  return hits
}
const share=(f,n=120)=>Array.from({length:n},(_,s)=>+!!f(s,seeded(s+5))).reduce((a,b)=>a+b)/n
const brisk=h=>h.duration<270
const reload=h=>brisk(h)&&(h.direction[2]<-.18||h.direction[1]<-.22&&h.direction[2]<.18)
const flap=h=>brisk(h)&&h.direction[2]>.12
const boost=h=>brisk(h)&&h.direction[2]<-.35
test('wrist flicks go the way they were made, and the return is not a second flick',()=>{
  for(const [name,act,beta,right] of [['reload',reload,80,-1],['flap',flap,15,1]])for(const L of [.05,.12,.3])for(const hold of [30,350]){
    const flick=way=>share((s,r)=>held([{t:500,ms:110+r()*70,deg:way*(30+r()*25),hold,back:200+r()*140,L:L*(.8+.4*r())}],
      {pose:[beta+r()*10-5,0],seed:s}).some(act)),yes=flick(right),no=flick(-right)
    assert.ok(yes>=.9&&no<=.1,[name,L,hold,yes,no].join())
  }
})
const shove=(t,d,k,stop=.8)=>[{t,l:90+20*(stop>1),v:d.map(v=>v*k)},{t:t+90+20*(stop>1),l:100/stop,v:d.map(v=>-v*k*stop)}]
const ways=[[0,0,-1],[1,0,0],[0,1,0],[0,-1,0]],[straight,hook,upper]=ways
test('a first push with a sharp stop keeps its direction',()=>{
  for(const stop of [.8,1.3,1.6,2])for(const k of [10,20]){
    const go=way=>share((s,r)=>held(shove(500+r()*50,[0,0,way],k,stop),{pose:[70,0],seed:s,degrees:90}).some(boost))
    assert.ok(go(-1)>=.9&&go(1)<=.1,[stop,k].join())
    const right=share(s=>{const hits=held(shove(500,ways[s%4],k,stop),{seed:s});return hits.length===1&&punch(hits[0].direction)===s%4})
    assert.ok(right>=.9,['punch',stop,k,right].join())
  }
})
test('punch combinations read in order, light after hard included',()=>{
  const read=(plan,want)=>share(s=>held(plan,{seed:s}).map(h=>punch(h.direction)).join('')===want)
  for(const [hard,light,gap] of [[40,14,600],[40,14,900],[30,18,450],[60,20,600]])
    assert.ok(read([...shove(500,hook,hard),...shove(500+gap,straight,light)],'10')>=.95,[hard,light,gap].join())
  for(const gap of [300,400])
    assert.ok(read([...shove(500,straight,18),...shove(500+gap,hook,22),...shove(500+2*gap,upper,25)],'012')>=.9,'combo '+gap)
})
test('a throw back through a paused backswing still counts',()=>{
  for(const k of [9,15,30]){
    const seen=share((s,r)=>{
      const ms=300+r()*120,deg=25+r()*20,t=700+ms
      return held([{t:500,ms,deg,L:.3},{t:500,l:ms*.6,v:[0,0,k/4]},{t,ms:260,deg:-deg-20-k,L:.3},...shove(t,straight,k)],{pose:[20,0],seed:s}).some(h=>h.onset>t-60&&h.direction[2]<-.3)
    })
    assert.ok(seen>=.9,[k,seen].join())
  }
})
test('turning about the glass is never a push',()=>{
  for(const [z,ms] of [[30,220],[45,220],[70,250],[90,180]])for(const way of [-1,1])for(const [act,beta,degrees] of [[boost,70,90],[reload,80,0],[flap,15,0]])
    assert.ok(share(s=>held([{t:500,ms,z:z*way}],{pose:[beta,0],seed:s,degrees}).some(act),60)<=.02,[z,ms,way,beta].join())
})
test('a late sample cannot invent a push the gyroscope never saw',()=>{
  // The compass heading swings while the phone only turns about the glass.
  const swivel=ms=>45*Math.min(1,Math.max(0,(ms-500)/220))
  assert.ok(share(s=>held([{t:500,ms:220,z:45}],{pose:[70,0],seed:s,degrees:90,swivel}).some(boost))<=.02)
})
const pivots=[[0,.08,0],[.03,.08,0],[-.03,.08,0],[.12,0,0],[-.12,0,0],[0,-.12,0],[0,.05,.12],[0,.05,-.12]]
test('turning about the long edge is never a push',()=>{
  for(const [bank,ms] of [[20,400],[25,500],[30,260],[45,230],[45,350],[60,300],[60,500]])for(const way of [-1,1])for(const [act,beta] of [[flap,18],[reload,80]]){
    const fired=share((s,r)=>{
      const [side,L,deep]=pivots[s%8],back=s%3?{}:{hold:r()*300,back:ms*(.9+.4*r())}
      return held([{t:500,ms:ms*(.9+.2*r()),bank:way*bank,side,L,deep,...back}],{pose:[beta+r()*10-5,r()*20-10],seed:s}).some(act)
    },64)
    assert.ok(fired<=.02,[bank,ms,way,beta,fired].join())
  }
})
test('a flap flick still works while banking',()=>{
  for(const [bank,ms] of [[25,500],[30,350],[45,350]]){
    const seen=share((s,r)=>{
      const [side,,deep]=pivots[s%8],t=500+r()*ms,k=16+r()*12
      const flick=s%2?[{t,ms:110+r()*70,deg:30+r()*25,hold:30,back:200+r()*140,L:.05+r()*.12}]:[{t,l:90,v:[0,0,k]},{t:t+90,l:130,v:[0,0,-.7*k]}]
      return held([...flick,{t:500,ms,bank:(s%4<2?1:-1)*bank,side,deep}],{pose:[18,0],seed:s}).some(flap)
    },120)
    assert.ok(seen>=.9,[bank,ms,seen].join())
  }
})
