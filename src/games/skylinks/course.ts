import * as T from 'three'
import {art,type Context} from '../../sdk'
import {floor,green,hand,holes,train} from './physics'
const ink=0x253454,gold=0xffb21e,red=0xf34a24,cream=0xffefbc,teal=0x13716e,grass=0x70cb57
const skies=[
  ['#fa8462','#ffe59a'],['#85cbd6','#ffe6a6'],['#cf5870','#ffb254'],
  ['#d0765d','#ffefbd'],['#ee9d58','#fff3bc'],['#9c85b2','#ffc78c'],
  ['#775497','#ff9958'],['#5694ae','#fff4b1'],['#bd4f72','#ffc052']
]
export function feet(parent:T.Object3D){
  const shade=new T.Mesh(new T.PlaneGeometry(1.95,1.28),new T.MeshBasicMaterial({
    map:art.contactMap(),transparent:true,opacity:1,depthWrite:false
  }))
  shade.rotation.x=-Math.PI/2;parent.add(shade)
  return shade
}
export function course(ctx:Context,i:number){
  const scene=new T.Scene(),{x:cx,length:l}=holes[i],mid=l/2,g=green(i)
  const b=new art.Batch(),box=b.box.bind(b),rod=b.rod.bind(b),dot=b.dot.bind(b)
  const sun=new T.DirectionalLight(0xffe8be,2.15)
  sun.position.set(14,21,-l*.5-12);sun.target.position.z=-mid
  sun.castShadow=true;sun.shadow.mapSize.setScalar(1024)
  Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,far:80})
  sun.shadow.normalBias=.025
  scene.add(sun,sun.target,new T.HemisphereLight(0xffebd0,0xed86a1,1.92))
  scene.background=art.sky(skies[i][0],skies[i][1])
  scene.fog=new T.FogExp2(skies[i][1],.015)
  const basic=()=>new T.MeshBasicMaterial({vertexColors:true})
  b.oval(0xfff6b0,(i%2?-1:1)*(10+i*1.2),7+i%4,-55,5,5,5)
  for(let k=0;k<22;k++){
    const x=39*Math.sin(k*2.43),y=7+k%7,z=-46+k%4*6
    for(let j=-1;j<=1;j++)b.oval(0xffd797,x+2*j,y,z,2.8,j?.56:1.4,1.4)
  }
  b.build(scene,false,false,basic())
  box(0x258897,0,-20,-18,180,.1,180)
  for(let k=0;k<145;k++)box(0xffd696,30*Math.sin(k),-19.92,40*Math.cos(k*37),1+k%4,.03,.24)
  for(let n=0;n<45;n++){
    const x=n<32?(n%2?1:-1)*(14+n%5*4):6*(n-38),z=n<32?6-4*Math.floor(n/2):-l-22
    const y=(Math.sin(n*37+i*5)*8-2)+(i===8?-8:0)
    box([0x973e58,0x454467,0x28526a,0xd96b46][(n+i)%4],x,y-15,z,5,30,5)
    box(ink,x,y,z,5.3,.48,5.3)
    for(let r=0;r<6;r++)for(const s of [-1,1]){
      const color=(r+n)%3?0xffad58:ink
      box(color,x+s*1.17,y-1.6-r*2.6,z+2.52,1.57,1.52,.07)
      box(color,x-Math.sign(x)*2.52,y-1.6-r*2.6,z+s*1.17,.07,1.52,1.57)
    }
    if(n%3===1){
      b.add(new T.CylinderGeometry(1.22,1.22,2.6,12),0xa55336,x,y+1.9,z)
      b.add(new T.ConeGeometry(1.56,.94,12),teal,x,y+3.66,z)
    }else box(cream,x,y+.7,z,2.4,1.2,2.4)
  }
  b.build(scene,false,false)
  function pot(x:number,y:number,z:number){
    b.add(new T.CylinderGeometry(.61,.42,.74,10),red,x,y+.37,z)
    for(let j=-1;j<=1;j++)b.oval(j?0x109d62:grass,x+j*.39,y+1.22,z,.35,.98,.27,-j*.63)
  }
  function roof(x:number,y:number,z:number,w:number,d:number){
    box(teal,x,y-11,z,w,21,d)
    for(let j=0;j<3;j++)box(ink,x,y-2-j*3,z,w+.08,1.4,d+.08)
    for(let j=1;j<w;j+=2)box(gold,x-w/2+j,y-5,z+d/2+.06,.16,8,.1)
    box(cream,x,y-.62,z,w+.41,.65,d+.4,.18)
    box(0x167356,x,y-.31,z,w+.12,.41,d+.14,.12)
  }
  roof(0,0,-2,12,12)
  for(let n=0;n<8;n++)box(n%2?grass:0x56bc56,0,-.066,3.25-n*1.5,12,.13,1.5)
  for(const s of [-1,1]){
    if(i===0||i===7)pot(s*5,0,-6)
    if(i===1||i===3){
      box(ink,s*5,.14,-6,1.52,.27,1,.07)
      for(const k of [-1,0,1])box(gold,s*5+k*.52,.28,-6,.25,.07,1)
      box(red,s*5,.65,-6,.44,.87,.44,.1)
      b.oval(cream,s*5,1.12,-6,.28,.28,.28)
    }
    if(i===2||i===6){
      for(let j=0;j<3;j++){
        const x=s*(4.5+j*.5)
        rod(ink,.045,[x,0,-7],[x,2+j*.47,-7])
        box(j%2?gold:red,x,1.55+j*.47,-7,.42,1,.055)
      }
    }
    if(i===4||i===8){
      for(const z of [-7,-4,-1])b.add(new T.CylinderGeometry(.19,.19,1.22,16),0x954536,s*5.27,.56,z)
      rod(cream,.057,[s*5.27,1,-7],[s*5.27,.67,-5.5],[s*5.27,1,-4],[s*5.27,.67,-2.5],[s*5.27,1,-1])
      b.add(new T.TorusGeometry(.51,.125,8,32),red,s*5.26,.73,-3.69)
    }
    if(i===5)for(let n=0;n<3;n++)box([cream,teal,gold][n],s*4.8,.16+n*.28,-6,1.39,.32,.94,.12)
    box(cream,s*.92,.09,0,.34,.18,.35,.06)
    box(red,s*.92,.17,0,.27,.12,.29,.04)
    for(let k=0;k<6;k++)dot(cream,s*5.65,.03,-k,.085)
  }
  roof(cx,g+(i===4?-.86:0),-l+1.5,16,15)
  if(i===4){
    // The outer lip of the bowl is 1.548 m above the cup.
    for(const side of [-1,1]){
      box(teal,cx+7.95*side,-.19,1.5-l,.1,1.66,15)
      box(teal,cx,-.19,1.5-l+7.45*side,16,1.66,.1)
      box(gold,cx,.39,1.5-l+7.5*side,16,.11,.06)
    }
  }
  // Paint the same sloped surface that the ball rolls on.
  const turf=new T.PlaneGeometry(16,15,112,105)
  turf.rotateX(-Math.PI/2);turf.translate(cx,0,-l+1.5)
  const pos=turf.attributes.position,colors=[]
  for(let n=0;n<pos.count;n++){
    const x=pos.getX(n),z=-pos.getZ(n),r=Math.hypot(x-cx,z-l)
    const y=floor(i,cx+(x-cx)*.999, l+(z-l)*.999,0)
    pos.setY(n,y)
    const color=new T.Color(Math.floor(z/2)%2?grass:0x4fbc69)
    color.lerp(new T.Color(0xb0e55c),1-T.MathUtils.smoothstep(r,3.95,4.25))
    color.lerp(new T.Color(cream),1-T.MathUtils.smoothstep(Math.abs(r-4.1),.02,.17))
    colors.push(...color.toArray())
  }
  turf.setAttribute('color',new T.Float32BufferAttribute(colors,3));turf.computeVertexNormals()
  const lawn=new T.Mesh(turf,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
  scene.add(lawn);lawn.receiveShadow=true
  const cup=floor(i,cx,l,0)
  b.add(new T.CylinderGeometry(.45,.45,.036,36),ink,cx,cup+.012,-l)
  rod(cream,.052,[cx,cup,-l],[cx,cup+3.6,-l])
  for(let j=0;j<3;j++)box(red,cx,cup+.54+j,-l,.125,.46,.125)
  dot(gold,cx,cup+3.62,-l,.13)
  for(const s of [-1,1])pot(cx+6*s,g,-l-4)
  const moving=new T.Group();scene.add(moving);moving.position.z=-mid
  let glass:T.MeshStandardMaterial|undefined
  if(i===0){
    roof(0,0,-mid,10,8)
    box(grass,0,-.07,-mid,10,.14,8)
    b.build(scene)
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        const z=-mid-4+j*2
        rod(cream,.095,[5*s,-3,z],[5*s,0,z],[4*s,1.48,z],[3.72*s,1.55,z])
        pot(s*4.66,0,z)
      }
      box(0x69d5bb,4.95*s,-1.5,-mid,.16,3,8)
      rod(cream,.085,[5*s,0,-mid+4],[5*s,0,-mid-4])
    }
    for(const s of [-1,1]){
      rod(cream,.095,[3.72*s,1.55,-mid+4],[3.72*s,1.55,-mid-4])
      b.add(new T.BoxGeometry(1.94,.07,8),0x79d9c5,s*4.42,.78,-mid,1,1,1,-s*.89)
    }
  }else if(i===1){
    box(gold,-7,-4,-mid,1,20,1)
    box(gold,0,6,-mid,21,.51,.81)
    for(let j=-9;j<10;j++)rod(gold,.12,[j,6,-mid],[j+1,7,-mid],[j+2,6,-mid])
    for(const s of [-1,1])rod(ink,.055,[s*3,6,-mid],[s*3,0,-mid+4],[s*3,6,-mid])
    box(gold,0,-.41,-mid,6,.8,8,.12)
    box(grass,0,-.06,-mid,5.6,.12,7.6)
  }else if(i===2){
    box(grass,0,-.3,-14,12,.6,12)
    box(red,5.86,3,-14,.58,6,12,.16)
    box(ink,-2.1,3,-13,7.8,6,.26,.13)
    for(let j=0;j<3;j++)rod(gold,.25,[-4+j*1.7,1.5,-12.8],[-2.7+j*1.7,3,-12.8],[-4+j*1.7,4.5,-12.8])
  }else if(i===3){
    for(const s of [-1,1])box(ink,0,-1.3,-mid+s*3,43,.3,.42)
  }else if(i===4){
    b.add(new T.CylinderGeometry(5,5,6,24),red,0,-3.15,-mid)
    for(let j=0;j<4;j++)b.add(new T.CylinderGeometry(5.1,5.1,.24,24),cream,0,-.22-j*1.55,-mid)
    box(grass,0,-.1,-mid,10,.2,8)
    for(const s of [-1,1])rod(ink,.24,[s*3,-16,-mid],[s*3,-5,-mid])
  }else if(i===5){
    for(let k=-6;k<=6;k++){
      const z=-mid+k*.8
      rod(cream,.047,[-6,.69,z],[0,-1.6+.038*k*k*.64,z],[6,.69,z])
      if(k%2===0)box([red,gold,teal][Math.abs(k)%3],k,-.75,-mid+5,1.2,1.6,.09)
      rod(cream,.047,[k,.3,-mid-5],[k,-1.6+.038*k*k,-mid],[k,.3,-mid+5])
    }
  }else if(i===6){
    b.add(new T.CylinderGeometry(10,10,.7,52),cream,0,-2,-mid)
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6
      dot(ink,8*Math.sin(a),-1.6,-mid+8*Math.cos(a),.44)
    }
  }else if(i===7){
    b.oval(0x52bba9,0,-1,-mid,7,4.13,7)
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6
      rod(gold,.063,[0,3.13,-mid],[5*Math.sin(a),1.97,-mid+5*Math.cos(a)],[7*Math.sin(a),-1,-mid+7*Math.cos(a)])
      b.add(new T.CylinderGeometry(.44,.5,11,12),cream,6*Math.sin(a),-6.5,-mid+6*Math.cos(a))
    }
  }else{
    const step=(l-17)/20
    for(let j=0;j<20;j++){
      const z=-8-(j+.5)*step,y=-.5*(j+1)
      box(j%2?gold:cream,0,y-.38,z,10,.76,step)
      for(const s of [-1,1])box(red,s*5,y,z,.22,1.5,.22)
    }
    for(const s of [-1,1])rod(red,.12,[5*s,.7,-8],[5*s,-9.3,9-l])
  }
  if(i===0){
    glass=new T.MeshStandardMaterial({transparent:true,vertexColors:true,roughness:.45,depthWrite:false})
    b.build(scene,false,true,glass)
  }else b.build(scene)
  if(i===3||i===6){
    if(i===3){
      box(red,0,-.67,0,6,1.32,12,.18)
      box(teal,0,-.06,0,5.84,.13,11.7)
      for(const s of [-1,1])for(const k of [-2,0,2])dot(ink,k,-1,s*5.94,.51)
    }else{
      box(red,0,-.13,0,2.44,.26,22,.12);dot(gold,0,0,0,.75,.15,.75)
    }
    b.build(moving)
  }
  const flag=new T.Mesh(new T.PlaneGeometry(1.54,1).translate(.77,0,0),new T.MeshBasicMaterial({side:T.DoubleSide,map:art.texture(256,160,c=>{
    c.fillStyle='#f94320';c.fillRect(0,0,256,160);c.fillStyle='#fff1bc';c.font='115px "Lilita One", sans-serif';c.fillText('0'+(i+1),60,121)
  })}))
  flag.position.set(cx,cup+3,-l);scene.add(flag)
  const cast=['Mouse','Rabbit','Panda','Cat','Bear','Fox'] as const
  const caddy=art.cast(scene,cast[i%6],[gold,teal,red][i%3]),washer=art.cast(scene,cast[(i+4)%6],red)
  const side=[1,-1,1,-1,1,-1,-1,1,-1][i]
  caddy.root.position.set(side*(side<0?4.58:3.28+i%3*.4),-.035,-2.4-i%4*.85);caddy.root.rotation.y=-side*.77
  washer.root.position.set(cx-5,floor(i,cx-5,l+1,0)-.04,-l-1)
  for(const pet of [caddy,washer]){
    const shade=feet(scene),{x,y,z}=pet.root.position
    shade.position.set(x,y+.056,z)
    shade.rotation.z=pet.root.rotation.y
    for(const side of [-1,1]){
      const foot=shade.clone()
      foot.scale.set(.41,.59,1)
      foot.position.copy(pet.root.localToWorld(new T.Vector3(side*.29,.058,.08)))
      scene.add(foot)
    }
  }
  rod(ink,.05,[0,-.6,0],[0,1,0]);box(teal,0,1,0,.79,.24,.18)
  b.build(washer.grips[1])
  const birds=Array.from({length:4},()=>{
    rod(cream,.11,[-.7,.31,0],[0,0,0],[.7,.31,0]);dot(ink,0,0,0,.18)
    return b.build(scene,false)
  })
  const smoke=Array.from({length:6},()=>{dot(cream,0,0,0,.55);return b.build(scene,false)})
  return {scene,fade(near:boolean){if(glass)glass.opacity=near?.13:1},animate(t:number,wind:number,happy:boolean){
    if(i===3)moving.position.x=train(t)
    if(i===6)moving.rotation.y=-hand(t)
    flag.rotation.y=.31*Math.sin(8*t)
    flag.scale.x=.72+Math.abs(wind)*.24
    flag.position.x=cx-(wind<0?1.54*flag.scale.x*Math.cos(flag.rotation.y):0)
    flag.position.z=-l+(wind<0?1.54*flag.scale.x*Math.sin(flag.rotation.y):0)
    caddy.pose(t,happy?'cheer':'idle');washer.pose(t+.7,happy?'cheer':'idle')
    if(happy)flag.rotation.z=Math.sin(t*13)*.24
    else flag.rotation.z=0
    birds.forEach((bird,j)=>{
      bird.position.set((t*2+j*3)%36-18,7+j%2+Math.sin(t+j),-l-9-j)
      bird.scale.y=Math.sin(t*6+j)*(happy?2:1)
    })
    smoke.forEach((p,j)=>{
      const f=(t+j)%6
      p.position.set(14+wind*f,3+f,-l);p.scale.setScalar(1-f/6)
    })
  }}
}
