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
    const second=i>=4,j=i%4,n=second?players.length-4:Math.min(4,players.length)
    const x=(j%2?1:-1)*Math.ceil(j/2)*1.9+(n%2?0:-.95)
    const y=players.length<=4?0:second?-1.85:1.85
    const first=winners.includes(p.seat),h=first?.98:.32
    b.box(first?gold:cream,x,y+h/2,0,1.84,h,1.25,.09)
    const a=cast(scene,p.animal,p.color)
    a.root.position.set(x,y+h,0)
    return {a,first}
  })
  b.build(scene,false)
  camera.position.set(0,3.65,12);camera.lookAt(0,1.95,0)
  let raf=0
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches
  function draw(){
    const t=still?.3:performance.now()/1000
    for(const {a,first} of castmates)a.pose(t,first?'cheer':'sulk')
    const aspect=screen.view(),size=Math.max(players.length>4?4:2.08,Math.min(4,players.length)*1.02/aspect)
    camera.top=size;camera.bottom=-size;camera.right=size*aspect;camera.left=-camera.right
    camera.updateProjectionMatrix();screen.draw(scene,camera)
  }
  function tick(){screen.resize(1/60);draw();if(!still)raf=requestAnimationFrame(tick)}
  tick()
  return {draw,card,stop(){cancelAnimationFrame(raf);screen.dispose()}}
}

function card(names:string,count:number,rounds:number,el:HTMLElement){
  const c=document.createElement('canvas')
  c.width=1200;c.height=750
  const g=c.getContext('2d')!
  g.fillStyle='#211d43';g.fillRect(0,0,1200,750)
  g.textAlign='center'
  g.fillStyle='#ffcd46';g.font='54px "Lilita One"'
  g.fillText('JINK   /   GAME NIGHT',600,94)
  g.fillStyle='#fff3dc';g.font='92px "Lilita One"'
  g.fillText(names,600,212,1100)
  const rendered=el.querySelector<HTMLCanvasElement>('#podium canvas')
  if(rendered){
    const w=Math.min(1160,390*rendered.width/rendered.height),h=w*rendered.height/rendered.width
    g.drawImage(rendered,600-w/2,425-h/2,w,h)
  }
  g.fillStyle='#ffcd46';g.font='56px "Lilita One"'
  g.fillText('Champion'+(count>1?'s':'')+'   ·   '+rounds+' rounds',600,680)
  const a=document.createElement('a')
  a.href=c.toDataURL('image/png')
  a.download='jink-game-night.png'
  a.click()
}
