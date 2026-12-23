export {gesture} from './catalog'
export function hud(root:HTMLElement){
  function label(text:string,x=50,y=50,size=6){
    const el=document.createElement('div')
    el.className='display'
    el.textContent=text
    el.style.cssText='position:absolute;left:'+x+'%;top:'+y+'%;font-size:'+size+'vmin;transform:translate(-50%,-50%);text-shadow:0 .06em .02em #171837;white-space:nowrap'
    root.append(el)
    return el
  }
  function pop(text:string,x=50,y=50,ms=900){
    const el=label(text,x,y)
    const rise=matchMedia('(prefers-reduced-motion:reduce)').matches?0:-36
    el.animate([{opacity:1},{opacity:0,translate:'0 '+rise+'px'}],ms).onfinish=()=>el.remove()
    return el
  }
  const count=label('',50,45,12)
  return {root,label,pop,countdown:(seconds:number)=>count.textContent=seconds>0?String(Math.ceil(seconds)):'',
    banner:(text:string)=>pop(text,50,38,1700)}
}
