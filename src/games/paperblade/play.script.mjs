export default async function play({host,sample,wait}){
 await sample(0,{alpha:32})
 await host.waitForFunction(()=>Math.abs(window.arcade.session.game.tip.x)>1)
 await sample(0,{alpha:-32})
 await host.waitForFunction(()=>window.arcade.session.game.cuts>0)
}
