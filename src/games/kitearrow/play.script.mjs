export default async function play({host,sample,touch,shot}){
 await sample(0,{alpha:350,beta:5})
 await touch(0,'draw',.5,.9)
 await host.waitForFunction(()=>{const b=window.arcade.session.game.bows[0];return b.power>.8&&b.x>900})
 await shot('draw')
 await touch(0,'draw',.5,.9,'pointerup')
 await host.waitForFunction(()=>window.arcade.session.game.bows[0].shots===1)
}
