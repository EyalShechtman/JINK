import * as T from 'three'
import type {Context} from '../../sdk'
import {pose,sweep,grip} from './physics'
export function mount(ctx:Context){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-8,8,4.5,-4.5,.1,60)
 cam.position.z=12
 const blade=new T.Mesh(new T.BoxGeometry(.14,5.55,.12),new T.MeshBasicMaterial({color:0xffdfa3}))
 scene.add(blade)
 const p=ctx.players[0]
 p.layout({slug:'paperblade',modes:['orientation'],controls:[{kind:'button',id:'pauseGame',label:'Pause'}]})
 let last=pose(new T.Quaternion()),cuts=0,age=0
 return {get cuts(){return cuts},get tip(){return last.tip},step(dt:number){
   const q=new T.Quaternion().fromArray(p.input.q).normalize(),next=pose(q)
   age+=dt
   if(last.axis.angleTo(next.axis)>.0005){
     const slash=sweep(last,next,Math.min(.075,age))
     if(slash.contact(new T.Vector3(0,1,0),.91)){cuts++;ctx.audio.hit();p.haptic(15)}
     age=0;last=next
   }
   blade.position.lerpVectors(grip,next.tip,.5)
   blade.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),next.axis)
 },render(){ctx.screen.draw(scene,cam)},pause(){},resume(){},dispose(){}}
}
