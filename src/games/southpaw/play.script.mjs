export async function strike(phone,a){
 await phone.evaluate(a=>new Promise(resolve=>{
 let i=0
 function swing(){window.sample({a});if(++i<7)requestAnimationFrame(swing);else resolve()}
 swing()
 }),a)
}
export default async function play({host,n,phones,wait,shot,tap,noSensors}){
 await shot('tutorial')
 if(!n)await host.keyboard.down('Space')
 else for(const [i,p] of phones.entries())if(noSensors)await tap(i,'cross');else await strike(p,[0,0,-8])
 await wait(650)
 await shot('fight')
 console.log(await host.evaluate(()=>window.arcade.session.game.state))
}
