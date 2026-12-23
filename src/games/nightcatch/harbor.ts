import * as T from 'three'
import type {Context} from '../../sdk'
import {ink,ivory,red,gold,mint,painter} from './paint'
import {tide} from './rules'

function skyline(){
 const el=document.createElement('canvas');el.width=1600;el.height=380
 const c=el.getContext('2d')!,{box,dot,poly}=painter(c),r=tide(89,12)
 const sky=c.createLinearGradient(0,0,0,380)
 ;['#172659','#365dad','#fb8886','#ffcf7f'].forEach((color,i)=>sky.addColorStop(i/3,color))
 c.fillStyle=sky;c.fillRect(0,0,1600,380)
 for(let i=0;i<150;i++)dot(r()*1600,r()*220,r()*1.7,'#fff8d79a')
 for(let i=0;i<33;i++)box(r()*1600,115+r()*140,60+r()*150,4+r()*13,'#ffba9b48',10)
 for(let j=4;j>=0;j--)dot(980,171,73+j*16,j?'#ffda8517':'#fff4bb')
 for(let layer=0;layer<3;layer++){
  for(let x=-50;x<1650;){
   const w=26+r()*64,y=302-r()*150+layer*22+Math.max(0,120-Math.abs(x-986)*.43)
   const col=['#795f98','#3b4983','#182f5d'][layer]
   box(x,y,w,245,col,5);box(x+9,y-9,w*.43,20,col,3)
   if(r()<.25){box(x+16,y-38,3,33,col);dot(x+17,y-39,3,red)}
   for(let i=x+8;i<x+w-7;i+=13)for(let j=y+12;j<360;j+=16){
    if(r()<.58)box(i,j,7,8,r()<.4?'#ffdc8e':'#ffe0bb55',2)
   }
   x+=w+3
  }
 }
 for(let i=0;i<70;i++)dot(i*24,365,3+r()*3,i%2?gold:ivory)
 for(let i=0;i<12;i++)dot(1110+i*26,377,47,ink,14+r()*26)
 poly(ivory,1212,355,1237,148,1283,148,1308,355)
 poly(red,1219,304,1228,245,1292,245,1301,304)
 poly('#15245347',1261,355,1265,150,1283,150,1308,355)
 for(let i=0;i<3;i++)box(1242,190+i*52,12,24,ink,6)
 box(1220,142,80,15,ink,5);box(1231,100,58,45,ink);box(1236,103,48,38,gold);dot(1260,124,18,ivory)
 poly(red,1216,102,1260,69,1304,102);dot(1260,69,6,gold)
 box(0,376,1600,4,ink)
 return new T.CanvasTexture(el)
}
export function harbor(ctx:Context){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2),sky=skyline()
 const uniforms={city:{value:sky},time:{value:0},night:{value:0}}
 const material=new T.ShaderMaterial({uniforms,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 v;
 uniform sampler2D city;
 uniform float time,night;
 float hash(vec2 p){return fract(sin(dot(p,vec2(17.79,71.3)))*4375.23);}
 void main(){
  float t=time,x=v.x,d=(1.-v.y)*900.-380.;
  vec3 col;
  if(d<0.){
    col=texture2D(city,vec2(x,-d/380.)).rgb;
    float dx=x-.7875;
    float beam=cos(t*.65);
    float dist=abs(d+256.-dx*100.*sin(t*.65));
    col+=vec3(.39,.31,.14)*(1.-smoothstep(0.,18.+abs(dx)*129.,dist))*smoothstep(0.,.04,dx*beam)*(1.-smoothstep(0.,abs(beam)+.02,abs(dx)));
  }else{
    float k=d/440.;
    vec2 p=vec2(x*49./(.35+k),d/(2.+k));
    float wave=sin(p.y*1.3+t*2.+sin(p.x*.41+t))+sin(p.x*.9-p.y*.68+t);
    float f=hash(floor(p+wave*.55));
    vec2 uv=vec2(x+(.003+k*.019)*(wave+f-.5),clamp((d+(wave+f)*d*.21)/395.,0.,1.));
    vec3 light=texture2D(city,uv).rgb;
    col=mix(vec3(.09,.47,.63),vec3(.015,.115,.275),smoothstep(0.,1.,k));
    col=mix(col,light,.49-.41*k)+light*light*(.17+f*.5);
    col+=vec3(.33,.92,.95)*smoothstep(1.36,1.96,wave)*(.09+f*.26);
    col+=vec3(1.,.63,.23)*exp(-abs(uv.x-.613)*28.)*(.22+.56*smoothstep(.8,1.,f));
  }
  col*=1.-night*vec3(.33,.23,.1);
  gl_FragColor=vec4(col,1.);
 }`})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
 const el=document.createElement('canvas');ctx.ui.root.append(el)
 const c=el.getContext('2d')!
 return {c,dispose(){sky.dispose();el.remove()},draw(t:number,phase:number){
  uniforms.time.value=t;uniforms.night.value=phase*.5;ctx.screen.draw(scene,camera)
  const w=ctx.screen.gl.domElement.width,h=ctx.screen.gl.domElement.height
  if(el.width!==w||el.height!==h){el.width=w;el.height=h}
  c.setTransform(w/1600,0,0,h/900,0,0);c.clearRect(0,0,1600,900)
 }}
}

export function pier(c:CanvasRenderingContext2D,t:number,eat:boolean){
 const {dot,box,poly}=painter(c)
 box(0,748,1600,155,ink)
 for(let i=-1;i<=16;i++){
  const x=i*100
  poly(i%2?'#974951':'#b26150',x,748,x+98,748,x+98+(i-8)*5,900,x+(i-8)*5,900)
  box(x,748,98,7,'#ed956f',3)
  for(let j=0;j<6;j++)box(x+14+j*11,771+(i*j*21)%94,3,22,'#692d465e',2)
  dot(x+50,765,5,ink,3)
 }
 for(const x of [44,1554]){
  box(x-39,624,78,217,'#552d46',13);dot(x,625,39,'#ee9260',16)
  for(let i=0;i<4;i++)box(x-44,663+12*i,88,12,i%2?'#f9b46d':'#c98156',6)
  box(x-19,554,38,74,ink,7);box(x-14,565,28,50,gold,4)
  for(let i=0;i<5;i++)dot(x,591,24+i*11,'#ffe26116')
 }
 c.save();c.translate(207,772-(eat?Math.abs(Math.sin(t*7))*38:0))
 dot(0,0,106,'#24193699',21)
 c.strokeStyle='#f58a42';c.lineWidth=24;c.beginPath();c.moveTo(-27,-16);c.quadraticCurveTo(-116,-10,-96,-79+Math.sin(t*3)*13);c.stroke()
 dot(0,-55,55,'#d86a39',64);dot(7,-47,39,ivory,47);box(-50,-99,106,19,mint,10);dot(0,-81,10,gold)
 if(eat)for(const s of [-1,1]){
  c.save();c.rotate(.47*s);dot(20*s,-105,16,ivory,48);dot(20*s,-149,19,ivory);dot(20*s,-149,10,red);c.restore()
 }
 c.translate(0,Math.sin(t*2)*4)
 if(eat)c.rotate(.16*Math.sin(t*9))
 for(const s of [-1,1]){
  dot(s*29,-7,24,ivory,15)
  poly('#ff9945',s*64,-116,s*57,-201,s*10,-166)
  poly('#cf5945',s*53,-141,s*51,-184,s*28,-160)
 }
 dot(0,-131,72,'#ff9945',53)
 for(const s of [-1,1]){
  dot(s*25,-133,13,ink,eat||t%4<.15?3:17)
  if(!eat&&t%4>.15)dot(s*25+5,-139,5,ivory)
  dot(s*13,-110,21,ivory,15)
  for(let i=0;i<2;i++)box(s*61-22,-119+i*9,44,3,ivory,1)
 }
 for(let i=-1;i<=1;i++)dot(i*16,-172,5,'#cf5945',i?8:12)
 dot(0,-118,8,ink,5);if(eat){dot(0,-100,13,ink,11);dot(0,-94,8,red,6)}
 c.restore()
}
