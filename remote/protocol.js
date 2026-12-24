export const animals = ['Fox','Rabbit','Bear','Cat','Panda','Mouse']
export const modes = ['tilt','wheel','pointer','orientation','swing','dial','steady','jolt','shake','flick','reelCircle']
export const controls = ['stick','button','trigger','slider','pull-string','dial','d-pad','hold']
const string = (s,n=80) => typeof s==='string' && s.length<=n && !/[\x00-\x1f]/.test(s)
const num = (v,max=1,min=-max) => Number.isFinite(v) && v>=min && v<=max
const list = (v,n,f) => Array.isArray(v) && v.length<=n && v.every(x=>f(x))
const shape = (v,fields) => v && typeof v==='object' && !Array.isArray(v) &&
  Object.keys(v).every(k=>Object.hasOwn(fields,k)) && Object.entries(fields).every(([k,f])=>f(v[k]))
const optional = f => x=>x===undefined || f(x)
const id = x=>typeof x==='string' && /^[a-zA-Z][\w-]{0,23}$/.test(x) && !Object.hasOwn(Object.prototype,x)
const rgb = x=>typeof x==='string' && /^#[a-f\d]{6}$/i.test(x)
const text = x=>string(x,120)
// Rounding also pulls a unit value like 1.0000000000000002 back inside the bounds below.
export function roundMotion(values) {
  const round = n=>Math.round(n*10000)/10000
  return Object.fromEntries(Object.entries(values).map(([k,v])=>[k,
    typeof v==='number' ? round(v) : Array.isArray(v) ? v.map(round) : v]))
}
export function validMotion(p) {
  return p?.type==='motion' && Number.isSafeInteger(p.seq) && p.seq>0 &&
    Object.keys(p).every(k=>k==='type'||k==='seq'||(
      ['roll','pitch','wheel','x','y','wind','steady','jolt','shake','spin'].includes(k) ? num(p[k]) :
      k==='q' ? list(p.q,4,x=>num(x)) && Math.abs(Math.hypot(...p.q)-1)<.01 :
      ['dial','reel','detent'].includes(k) && num(p[k],1e6)))
}
const scalar=x=>num(x,1e9)||typeof x==='boolean'||text(x)
const bool=x=>typeof x==='boolean'
const region=x=>['top','bottom','left','right','center','top-left','top-right','bottom-left','bottom-right'].includes(x)
const size=x=>num(x,100,1)
export function validEvent(e,host) {
  if (!e || typeof e.type!=='string') return false
  const check = fields=>shape(e,{type:()=>true,...fields})
  if(e.type==='signal') return check({data:x=>string(x,398)&&/^\d{6}[A-Za-z\d+/]+=*$/i.test(x)})
  if(host){
    if(e.type==='face') return check({state:s=>s!==null&&typeof s==='object'&&!Array.isArray(s)&&
      Object.keys(s).length<=24&&Object.entries(s).every(([k,v])=>id(k)&&scalar(v))})
    if(e.type==='layout') return check({
      slug:id, modes:v=>list(v,12,m=>modes.includes(m)),
      controls:v=>list(v,10,c=>shape(c,{id,kind:k=>controls.includes(k),label:text,color:optional(rgb),
        region:optional(region),width:optional(size),height:optional(size),hidden:optional(bool)})),
      playerColor:optional(rgb),bare:optional(bool),landscape:optional(x=>typeof x==='boolean'), color:optional(rgb), icon:optional(text),
      status:optional(text), private:optional(text), gesture:optional(text)
    })
    if(e.type==='haptic') return check({pattern:v=>list(v,9,n=>Number.isInteger(n)&&num(n,500,0))})
    if(e.type==='sound') return check({hz:x=>num(x,8000,20),duration:x=>num(x,2,0)})
  } else {
    if(e.type==='custom') return check({id,value:scalar})
    if(e.type==='control') return check({id,down:x=>typeof x==='boolean',x:v=>num(v),y:v=>num(v)})
    if(e.type==='swing'||e.type==='flick') return check({
      onset:x=>num(x,1e12,0),peak:x=>num(x,1000,0),duration:x=>num(x,5000,0),
      power:x=>num(x,1,0),spin:x=>num(x),direction:x=>list(x,3,n=>num(n))&&x.length===3
    })
  }
  return false
}
