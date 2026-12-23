import * as T from 'three'
import {Batch,cast,gold,cream} from '../sdk/art'
import type {Player} from '../sdk/player'
import {display} from '../sdk/render'
export function podium(root:HTMLElement,players:Player[],winners:number[]){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,3,-1,.1,40)
  const screen=display(root)
  screen.gl.setClearColor(0,0)
  const light=new T.DirectionalLight(0xffe6ce,2.6)
  light.position.set(-4,7,6)
  scene.add(light,new T.HemisphereLight(0xfffcf0,0xffbdc6,1.73))
  const b=new Batch()
  const castmates=players.map((p,i)=>{
    const x=(i%2?1:-1)*Math.ceil(i/2)*1.9+(players.length%2?0:-.95)
    const first=winners.includes(p.seat),h=first?.98:.32
    b.box(first?gold:cream,x,h/2,0,1.84,h,1.25,.09)
    const a=cast(scene,p.animal,p.color)
    a.root.position.set(x,h,0)
    return {a,first}
  })
  b.build(scene,false)
  camera.position.set(0,3.65,12);camera.lookAt(0,1.95,0)
  let raf=0
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches
  function draw(){
    const t=still?.3:performance.now()/1000
    for(const {a,first} of castmates)a.pose(t,first?'cheer':'sulk')
    const aspect=screen.view(),size=Math.max(2.08,players.length*1.02/aspect)
    camera.top=size;camera.bottom=-size;camera.right=size*aspect;camera.left=-camera.right
    camera.updateProjectionMatrix();screen.draw(scene,camera)
  }
  function tick(){screen.resize(1/60);draw();if(!still)raf=requestAnimationFrame(tick)}
  tick()
  return {draw,stop(){cancelAnimationFrame(raf);screen.dispose()}}
}
