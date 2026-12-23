import * as T from 'three'
import {art,type Context} from '../../sdk'
const plum=0x382242,brass=0xf3ab54,mint=0x49d9ba,red=0xf44642,ivory=0xffefd0
export function alley(ctx:Context){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.08,130)
  const b=new art.Batch(),box=b.box.bind(b),dot=b.dot.bind(b),rod=b.rod.bind(b)
  const lit=()=>new T.MeshBasicMaterial({vertexColors:true})
  const light=new T.DirectionalLight(0xffdeb5,2.3)
  light.position.set(-7,14,-7);light.target.position.set(0,0,-12)
  light.castShadow=true;light.shadow.mapSize.setScalar(1024)
  Object.assign(light.shadow.camera,{left:-17,right:17,bottom:-17,top:17})
  light.shadow.normalBias=.018
  scene.add(light,light.target,new T.HemisphereLight(0xffedff,0xc07eb2,1.75))
  scene.background=art.sky('#191636','#ae5680')
  scene.fog=new T.FogExp2(0x67355d,.012)
  for(let i=0;i<54;i++){
    const x=i<30?(i%15-7)*5:(i%2?1:-1)*(14+i%5),z=i<30?-38-Math.floor(i/15)*10:7-(i-30)*2
    const h=3+Math.sin(i*17)*6+(i>=15&&i<30?7:0)
    box(i%2?0x261d43:0x45284e,x,h-13,z,4.6,26,4.6)
    box(plum,x,h+.4,z,2,.8,2)
    for(let j=0;j<9;j++)for(let k=-1;k<=1;k++)if(Math.sin(i+j*83+k*6)>.08)
      box((j+i)%3?0xffbc70:0xd68080,x+k*1.2,h-1-j*1.45,z+2.31,.68,.59,.05)
  }
  b.add(new T.SphereGeometry(3.1,56,36),ivory,11,11,-40)
  for(let i=0;i<115;i++)dot(ivory,36*Math.sin(i*23),8+i%20,-45,.046+i%3*.022)
  b.build(scene,false,false,lit())
  box(plum,0,-.62,-12,21,1,37,.28)
  for(let i=-12;i<=12;i++){
    for(let j=0;j<6;j++)box([0xf59141,0xffac54,0xffb564,0xe89147][(i+16+j*3)%4],i*.2,-.09,3-j*6,.199,.18,5.993)
  }
  box(plum,0,.004,0,5,.01,.13)
  for(let i=-3;i<=3;i++){
    const x=i*.65,z=-6+Math.abs(i)*.38
    rod(plum,.038,[x-.1,.008,z],[x,.008,z-.32],[x+.1,.008,z])
    dot(plum,x,.004,-2,.052,.012,.052)
  }
  for(const s of [-1,1]){
    box(0x1d1835,s*2.87,-.14,-13,.74,.04,32)
    box(0x803556,s*3.36,.03,-13,.32,.46,34,.09)
    box(brass,s*3.36,.27,-13,.17,.04,34)
    for(let i=0;i<8;i++){
      const z=2-i*4.3
      box(0x793753,s*6.9,-.06,z,6.7,.12,4.25)
      box(plum,s*9,1,z,.17,2,.17)
      box(brass,s*9,2,z,.21,.16,4.35)
      box(mint,s*3.37,.09,z,.34,.07,3.5)
      if(i%2){
        box(plum,s*7,2.8,z,.18,5.6,.18)
        box(brass,s*7,5.6,z,.31,.27,.31)
      }
      box(0x345062,s*5.9,.45,z,2,.9,.86,.13)
      box(mint,s*5.9,.91,z,2.1,.19,.96,.08)
      for(let j=-1;j<=1;j++)b.oval(j?0x207777:mint,s*7.65+j*.26,.69,z,.23,.86,.18,-j*.52)
      box(brass,s*7.65,.27,z,.85,.52,.83,.1)
    }
    box(mint,s*3.12,1.47,-27,.58,3,.8,.14)
    box(plum,s*3.12,1.47,-26.57,.29,2.76,.1)
  }
  box(plum,0,1,-29,7,3,1)
  box(0x29535a,0,3,-27,7.8,1.42,1,.28)
  for(const y of [2.42,3.58])box(brass,0,y,-26.5,7.35,.069,.12)
  box(mint,4.53,.78,-1,1.65,1.55,1.56,.35)
  b.oval(plum,4.53,.88,-.23,.61,.6,.12)
  for(const s of [-1,1])rod(brass,.081,[4.53+.36*s,.56,-.4],[4.53+.36*s,.56,3])
  for(let i=0;i<3;i++)b.oval([red,mint,plum][i],4.53,.96,.5+i, .48,.48,.48)
  b.build(scene)
  for(let i=1;i<8;i+=2){
    const z=2-i*4.3
    rod(plum,.031,[-7,5.6,z],[0,4.22,z],[7,5.6,z])
    for(let j=-9;j<=9;j++){
      const x=j*.7,y=4.22+.028*x*x
      box(plum,x,y-.09,z,.086,.23,.086)
      b.oval(j%4?0xffdb86:ivory,x,y-.24,z,.108,.155,.108)
    }
  }
  for(const s of [-1,1])for(let j=0;j<17;j++)b.oval(ivory,s*3.36,.29,2-1.8*j,.064,.064,.064)
  b.build(scene,false,false,lit())
  const flash=new T.PointLight(0xffd56c,0,10)
  flash.position.set(0,3.4,-23);scene.add(flash)
  const sign=new T.Mesh(new T.PlaneGeometry(6.8,.97),new T.MeshBasicMaterial({map:art.texture(1024,160,c=>{
    c.fillStyle='#294551';c.fillRect(0,0,1024,160);c.fillStyle='#ffe4a0';c.font='italic 128px "Lilita One", sans-serif'
    c.textAlign='center';c.fillText('★  NIGHT LANES  ★',512,123,998)
  })}))
  sign.position.set(0,3,-26.45);scene.add(sign)
  box(red,0,0,0,6,.26,.27,.06)
  for(const s of [-1,1])box(brass,s*2.8,1.17,0,.11,2.34,.11)
  const sweep=b.build(scene)
  b.add(new T.TorusGeometry(.51,.074,8,24),brass,0,0,0)
  rod(brass,.05,[-.5,0,0],[.5,0,0]);rod(red,.085,[.44,0,0],[.44,0,.43])
  const crank=b.build(scene);crank.position.set(3.18,1.44,-26.31)
  const shape=new T.LatheGeometry([[0,0],[.17,0],[.21,.05],[.315,.34],[.31,.48],[.15,.87],[.125,1.03],[.19,1.26],[.17,1.37],[.11,1.44],[0,1.47]].map(([x,y])=>new T.Vector2(x,y)),24)
  b.add(shape,0xfffaf0,0,0,0)
  for(const y of [.93,1.04])b.add(new T.CylinderGeometry(.143,.153,.071,24),red,0,y,0)
  const pin=b.build(scene)
  const pins=Array.from({length:10},(_,i)=>{const mesh=i?pin.clone():pin;scene.add(mesh);return mesh})
  b.add(new T.SphereGeometry(.48,48,32),0x146a70,0,0,0)
  b.add(new T.TorusGeometry(.478,.019,8,40),mint,0,0,0,1,1,1,.3,.63)
  for(const [x,y] of [[-.095,.15],[.095,.15],[0,-.07]])b.oval(0x17112f,x,y,Math.sqrt(.22-x*x-y*y),.063,.063,.063)
  const ball=b.build(scene,true,true,new T.MeshStandardMaterial({vertexColors:true,roughness:.17}))
  for(let i=0;i<24;i++)dot(ivory,0,0,-i,.059,.018,.16)
  b.add(new T.TorusGeometry(.35,.054,8,28),mint,0,0,-23,1,1,1,0,0,Math.PI/2)
  const guide=b.build(scene,false,false,lit())
  const fans=Array.from({length:10},(_,i)=>{
    const pet=art.cast(scene,(['Cat','Bear','Rabbit','Mouse','Panda'] as const)[i%5],[mint,red,brass][i%3])
    pet.root.position.set((i%2?1:-1)*4.65,0,-4-i*2.42);pet.root.rotation.y=i%2?-1:1
    const shade=new T.Mesh(new T.PlaneGeometry(1.44,1.12),new T.MeshBasicMaterial({map:art.contactMap(),transparent:true,depthWrite:false}))
    shade.rotation.x=-Math.PI/2;shade.position.copy(pet.root.position);shade.position.y=.016;scene.add(shade)
    return pet
  })
  const bowlers=ctx.players.map(p=>art.cast(scene,p.animal,p.color))
  return {scene,camera,flash,ball,guide,pins,sweep,crank,fans,bowlers,bits:art.pool(scene,ctx.random)}
}
