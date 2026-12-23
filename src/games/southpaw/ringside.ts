import * as T from 'three'
import {art} from '../../sdk'
const {cream,ink,gold,Batch,sides}=art
export function ringside(scene:T.Scene){
  const b=new Batch()
  const fans=[0xd66a3b,0xe7b778,0x9b83b8,0xbf694b,0xfff1bc,0xcf8264]
  const groups=[0,1,2].map(k=>{
    const g=new T.Group();scene.add(g)
    for(let j=k;j<45;j+=3){
      const back=j>=22,x=(j%22-10.5)*.56+(back?.25:0),y=(back?1.78:1.31)+Math.sin(j*3.6)*.095,z=back?-5.2:-4
      const c=fans[(j*5+Math.floor(j/7))%6],tee=[0x09534f,0x9e3245,0x424c85,0xd5822f][j%4]
      b.dot(c,x,y,z,.28,.275,.25);b.dot(tee,x,y-.45,z,.34,.35,.32)
      for(const s of sides){
        if(j%3===1)b.add(new T.ConeGeometry(.142,.33,6),c,x+s*.18,y+.227,z,1,1,.84,-s*.24)
        else b.dot(c,x+s*.17,y+.2,z,.105,j%3?.12:.262,.099,-s*.19)
        b.dot(ink,x+s*.099,y+.013,z+.235,.028,.053,.03)
        if((j+s)%4===0||j%5===0){
          b.rod(tee,.067,[x,y-.4,z],[x+s*.31,y-.12,z])
          b.dot(c,x+s*.31,y-.052,z+.04,.092)
        }
      }
      b.dot(cream,x,y-.09,z+.217,.095,.064,.065)
      b.dot(ink,x,y-.064,z+.276,.047,.031,.029)
    }
    b.build(g,false,false)
    return g
  })
  const flash=new T.Group()
  scene.add(flash)
  for(const angle of [0,Math.PI/2,.78,-.78])b.oval(cream,0,0,0,.035,angle===0?.48:.29,.025,angle)
  b.build(flash,false,false,new T.MeshBasicMaterial({vertexColors:true}))
  const star=new T.Shape()
  for(let i=0;i<10;i++){
    const r=i%2?.47:1
    star.lineTo(Math.sin(i*Math.PI/5)*r,Math.cos(i*Math.PI/5)*r)
  }
  const stars=new T.Group()
  scene.add(stars)
  for(let j=0;j<7;j++){
    const a=j*6.283/7
    b.add(new T.ShapeGeometry(star),j%2?gold:0xfff594,Math.sin(a),.55*Math.cos(a),0,.134,.134,.134,a)
  }
  b.build(stars,false,false,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  const beads=new T.Group()
  scene.add(beads)
  for(const s of sides)for(let i=0;i<8;i++)b.oval(0xb5f5ff,s*(.38+.08*i),.28*Math.cos(i*4),.08,.024,.066,.028,-s*1.1)
  b.build(beads,false,false,new T.MeshBasicMaterial({vertexColors:true}))
  let age=1,side=1
  return (t:number,dt:number,hit:boolean,x:number,y:number,down:boolean,motion:number)=>{
    if(hit){age=0;side*=-1}
    age+=dt
    const jump=Math.max(0,1-age*1.7)
    groups.forEach((g,i)=>g.position.y=motion*(.045*Math.sin(4*t+i)+jump*.29*Math.abs(Math.sin(10*age+i))))
    flash.visible=!!motion&&(age<.095||t%4.8<.082)
    flash.position.set(side*2.8,1.92,-3.84)
    stars.visible=!!motion&&(age<.46||down)
    stars.position.set(x,y+1.81,.53)
    stars.rotation.z=(down?t:age)*2.6
    stars.scale.setScalar(down?.79:Math.max(.01,1-age*1.77))
    beads.visible=!!motion&&age<.34
    beads.position.set(x,y+1.62+age*3.7-age*age*10,.58)
    beads.scale.set(1+age*4,1+age*2,1)
    return jump
  }
}
