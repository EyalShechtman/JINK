import test from 'node:test'
import assert from 'node:assert/strict'
import {board,rooms,radius} from '../../src/games/tilthouse/physics.ts'
test('full tilt cannot cross a wall or tunnel through a toy',()=>{
  for(const i of rooms.keys()){
    const b=board(i)
    for(let j=0;j<1200;j++){
      b.step(.065,Math.cos(j*.041),Math.sin(j*.1),false)
      const {x,z}=b.position
      assert.ok(Math.abs(x)<=5-radius+.001&&Math.abs(z)<=3-radius+.001)
      for(const [a,c,w,d] of rooms[i].rails)
        assert.ok(Math.hypot(Math.max(0,Math.abs(x-a)-w/2),Math.max(0,Math.abs(z-c)-d/2))>=radius-.001)
    }
  }
})

// Navigate every route with a human-scale tilt and bounded braking authority.
const paths=[
  [[-.4,1],[-.4,-1.35],[4.23,-2.24]],
  [[-4,-2.2],[0,-2.2],[0,1.4],[2.45,1.4],[2.45,-2.24],[4.23,-2.24]],
  [[-.9,1.1],[-.45,-.6],[-.45,-2.55],[4.23,-2.24]],
  [[-4,-1.7],[-1.8,-1.7],[-1.8,2.6],[3,2.6],[4.23,2],[4.23,-2.24]],
  [[-2.45,1.1],[-2.45,-2.4],[-.5,-2.4],[-.5,1],[2.5,1],[2.5,-2.24],[4.23,-2.24]],
  [[-4,-2.25],[-1.9,-2.25],[-1.9,2],[.4,2],[.4,-2.25],[4.23,-2.24]]
]
for(const [level,path] of paths.entries())test('reachable '+rooms[level].name,()=>{
  const b=board(level)
  for(const [a,c] of path){
    for(let i=0;i<240;i++){
      const {x,z,vx,vz}=b.position
      if(Math.hypot(x-a,z-c)<.1&&Math.hypot(vx,vz)<.45)break
      const drive=(d,v)=>Math.max(-.42,Math.min(.42,.9*d-.28*v))
      if(b.step(1/60,drive(a-x,vx),drive(c-z,vz),false).clear)return
    }
  }
  assert.fail(JSON.stringify(b.position))
})
