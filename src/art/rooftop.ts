import * as T from 'three'
import { Batch, cream, ink, orange, sides, texture } from './shapes'

// One painted panorama. Units here and in the foreground are court metres.
export function skyline() {
  return texture(4096,1280,c=>{
    c.scale(25.6,-25.6)
    c.translate(80,-28)
    let seed = 729
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    function rect(color:string,x:number,y:number,w:number,h:number) {
      c.fillStyle = color
      c.fillRect(x,y,w,h)
    }
    function disc(color:string,x:number,y:number,r:number) {
      c.fillStyle = color
      c.beginPath()
      c.arc(x,y,r,0,Math.PI*2)
      c.fill()
    }
    const sky = c.createLinearGradient(0,0,0,26)
    const stops = ['#ffb056','#ff5839','#da3959','#693f81','#302e65']
    stops.forEach((v,i)=>sky.addColorStop(i/4,v))
    c.fillStyle = sky
    c.fillRect(-80,-22,160,50)
    const flare = c.createRadialGradient(-8,4,4,-8,4,16)
    flare.addColorStop(0,'#ffcc55aa')
    flare.addColorStop(1,'#ff793300')
    c.fillStyle = flare
    c.fillRect(-26,-14,36,36)
    disc('#fff1bc',-8,4,5.45)
    for(let i=0;i<92;i++){
      const x = random()*120-60, y = random()*20
      rect(y<7?'#ff8c4e99':'#ff968449',x,y,1+random()*10,.045+random()**4*.42)
    }
    for(const [layer,color] of ['#ca5460','#813e62','#392f59','#1e2045'].entries()){
      for(let x=-80;x<80;){
        const w = (.42+random()*1.9)*(1+layer*.36)
        const y = 2-layer*2.4+random()**3*7+Math.min(5,Math.abs(x)*.19)-random()*2
        rect(color,x,-22,w,y+22)
        rect(color,x+.18*w,y-.1,w*.47,.25+random()*.7)
        if(random()<.32){
          rect(color,x+w*.35,y,.08,1.9)
          disc('#ff6849',x+w*.35,y+1.9,.09)
        }
        const edge = x<-8 ? x+w : x
        rect(layer<2?'#ff926d':'#e35654',edge,y-7,.06,7)
        for(let j=.22;j<w-.16;j+=.35){
          for(let k=y-.36;k>-12;k-=.48){
            if(random()<.28) rect(random()<.2?'#ffd797':'#ff7a6366',x+j,k,.19,.12)
          }
        }
        x+=w+.04
      }
    }
    // Open lattice broadcast mast with stepped observation decks.
    c.translate(13,0)
    function line(a:number,b:number,x:number,y:number,width:number){
      c.strokeStyle='#392649'
      c.lineWidth=width
      c.beginPath()
      c.moveTo(a,b)
      c.lineTo(x,y)
      c.stroke()
    }
    for(const s of sides) {
      for(let i=0;i<12;i++){
        const r=.13+.014*(12-i)**2, next=.13+.014*(11-i)**2
        line(s*r,i-2,s*next,i-1,.14)
        line(-s*r,i-2,s*next,i-1,.065)
      }
    }
    for(const [y,w] of [[4,2.2],[8.5,1.1]]){
      rect('#382649',-w/2,y,w,.66)
      rect('#ff9972',-w/2,y+.32,w,.12)
    }
    rect('#392649',-.09,10,.18,3)
    disc('#fff1be',0,13,.13)
  })
}

export function rooftop(scene:T.Scene) {
  scene.background = new T.Color(0x302e65)
  const backdrop = new T.Mesh(new T.PlaneGeometry(160,50),new T.MeshBasicMaterial({map:skyline()}))
  backdrop.position.set(0,3,-42)
  scene.add(backdrop)

  const b = new Batch()
  // Continue the city down past the roof edge on wide screens.
  for(const s of sides){
    for(let i=0;i<10;i++){
      const x=s*(13.5+i*4.3), y=-2-(i*7)%5
      b.box(i%2 ? 0x282345 : 0x191936,x,y-16,-9,4.2,32,8)
      for(let row=0;row<13;row++){
        if((row+i)%3) b.box(0x65405d,x,y-row*.68-.45,-4.99,3.8,.15,.04)
      }
    }
  }
  const steel = 0x343456
  const flat = new T.MeshBasicMaterial({vertexColors:true})
  b.build(scene,false,false,flat)
  // Viaduct and catenary behind the perimeter fence.
  b.box(ink,0,-1.6,-23,96,1,3)
  b.box(steel,0,-1.24,-21.45,96,.18,.1)
  for(let x=-44;x<48;x+=8) {
    b.box(ink,x,-9,-23,1.1,14,2)
    b.box(ink,x,.43,-22,.09,3.2,.11)
    b.box(ink,x,1.89,-23,.11,.09,2.2)
  }
  b.box(ink,0,1.66,-23,96,.047,.08)
  const viaduct=b.build(scene,false,false,flat)
  viaduct.position.y=1.95
  for(let i=-2;i<=2;i++){
    const x=i*7.8
    b.box(steel,x,-.68,-23,7.7,.76,1.65)
    b.box(0xffe1c2,x,.09,-23,7.64,1.62,1.69,.18)
    b.box(orange,x,-.35,-22.14,7.62,.28,.04)
    b.box(steel,x,.96,-23,4,.15,1.1)
    for(let j=-5;j<=5;j++){
      b.box(ink,x+j*.65,.26,-22.14,.59,.65,.05)
      b.box(j%4===0?0xff8962:0xffcd82,x+j*.65,.26,-22.1,.49,.52,.04)
    }
  }
  const train=b.build(scene,false,false,flat)

  train.position.y=viaduct.position.y

  // Roof parapets, slatted railings and banks of stadium lights.
  b.box(ink,0,.39,-15.8,20,.78,.4)
  b.box(orange,0,.79,-15.8,20,.055,.41)
  for(let x=-10;x<=10;x+=2) if(Math.abs(x)>=4) b.box(steel,x,1.1,-15.8,.062,2.2,.065)
  for(const y of [1,1.35,1.7,2.15]) for(const s of sides) b.box(steel,7*s,y,-15.8,6,.045,.05)
  for(const s of sides){
    const x=9.84*s
    b.box(ink,x,.42,6,.34,.84,44)
    b.box(orange,x,.85,6,.36,.07,44)
    for(let z=-16;z<24;z+=2) b.box(steel,x,1.16,z,.08,2.32,.08)
    for(const y of [1.25,1.7,2.3]) b.box(steel,x,y,5,.07,.055,42)
    for(const z of [-13,-3,7]){
      b.box(ink,x,3.12,z,.19,6.24,.2)
      b.box(steel,x,6.2,z,2.12,.89,.22)
      for(let i=-2;i<=2;i++) for(const y of [6,6.4]){
        b.box(0xff7945,x+i*.39,y,z+.13,.35,.33,.06)
        b.box(cream,x+i*.39,y,z+.17,.29,.27,.04)
      }
    }
    for(let i=0;i<3;i++){
      b.rod(ink,.019,[x,5.7-i*.17,-13],[x,4.5-i*.29,-8],[x,5.7-i*.17,-3],
        [x,4.7-i*.27,2],[x,5.7-i*.17,7])
    }
  }
  b.build(scene,false,false,flat)
  const sign=texture(1024,128,c=>{
    c.fillStyle='#ff4224'
    c.fillRect(0,0,1024,128)
    c.transform(1,0,-.28,1,46,0)
    c.fillStyle='#fff3d6'
    c.font='1000 116px Arial, sans-serif'
    c.textAlign='center'
    c.fillText('JINK',484,106)
    for(const s of sides) for(let i=0;i<5;i++)
      c.fillRect(470+s*(190+i*69),21,31,85)
  })
  for(const s of sides){
    const board=new T.Mesh(new T.PlaneGeometry(5.2,.65),new T.MeshBasicMaterial({map:sign}))
    board.position.set(s*6.25,.4,-15.58)
    scene.add(board)
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  return (time:number)=>{ train.position.x=reduced ? 0 : (time*4+56)%132-66 }
}
