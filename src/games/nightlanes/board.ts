import {card} from './physics'
export function board(el:HTMLElement,rolls:number[][],name:(i:number)=>string){
  el.style.cssText+=';transform:none;padding:.42em .58em;background:#261932;border:.11em solid #edb361;box-shadow:0 .22em #713948;line-height:1.08'
  return (count:number,turn:number,frames:number,challenge:boolean,clears:number,preview?:number)=>{
    el.replaceChildren()
    if(challenge){el.textContent=clears+' of 10 splits cleared';return}
    const line=document.createElement('div')
    line.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:.7em;margin-bottom:.22em'
    for(let j=0;j<count;j++){
      const i=(j+turn)%count,r=rolls[i]
      const s=document.createElement('span')
      s.textContent=(i===turn?'› ':'')+name(i).slice(0,9)+'  '+card(r,frames).total
      s.style.color=i===turn?'#77f7d5':'#ffebbf'
      line.append(s)
    }
    el.append(line)
    const r=preview===undefined?rolls[turn]:[...rolls[turn],preview]
    const {marks,totals,frame}=card(r,frames)
    const cells=document.createElement('div')
    cells.style.cssText='display:flex;gap:2px;text-align:center'
    for(let i=0;i<frames;i++){
      const cell=document.createElement('div')
      cell.style.cssText='flex:1;min-width:'+(i===frames-1?2.15:1.46)+'em;background:#50334d;border-radius:.16em;overflow:hidden'
      for(const [row,text] of [String(i+1),marks[i]||'·',String(totals[i]??'')].entries()){
        const part=document.createElement('div')
        part.style.cssText=row===0?'font-size:.72em;color:#281735;background:'+(frame===i+1?'#77f7d5':'#ffca78'):
          row===1?'font-size:.83em;line-height:1.25;color:white':'min-height:1.15em;color:#ffce7d;font-size:.91em'
        part.textContent=text;cell.append(part)
      }
      cells.append(cell)
    }
    el.append(cells)
  }
}
