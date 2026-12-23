// Original screen prints for games with no captured footage yet.
import sharp from 'sharp'
import {readdirSync} from 'node:fs'
import {listings} from '../src/hub/content.ts'
const files=readdirSync('src/games')
const games=listings(await Promise.all(files.map(async slug=>(await import('../src/games/'+slug+'/meta.ts')).default)))
const ink='#1e1c41',cream='#fff1cf',gold='#ffcd44',red='#ff5432'
const path=(d,fill=cream)=>'<path fill="'+fill+'" d="'+d+'"/>'
const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
const line=(d,color,w)=>'<path fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" d="'+d+'"/>'
const wheel=dot(0,0,143,ink)+dot(0,0,108,'none')+line('M-132 -24L0 10L132 -24M0 0V128',cream,36)+dot(0,0,53,red)+line('M-80 -100Q0 -165 80 -100',gold,18)
const phone=path('M-106 -186H106V186H-106Z',ink)+path('M-90 -153H90V149H-90Z',red)+dot(0,168,9,cream)
const icons={
  jink:phone+wheel,
  hairpin:path('M-220 53L-179 -29L-83 -46L-21 -110H106L172 -30L208 -11L211 69H-210Z',red)+path('M-58 -46L-8 -94H58V-46ZM74 -94H98L145 -46H74Z',ink)+path('M-190 -9H191V17H-204Z',gold)+[-129,126].map(x=>dot(x,64,53,ink)+dot(x,64,27,cream)+dot(x,64,12,ink)).join(''),
  updraft:path('M-225 -105L228 -45L-115 150L-76 30Z')+path('M-115 150L-75 16L228 -45Z','#9ad9ff')+path('M-76 32L228 -45L-24 61L-115 150Z','#3369be'),
  lasttrain:path('M-187 -90H135V-68H220V28H21L-2 93H-64L-93 160H-188L-128 28H-187Z',cream)+path('M-178 -70H123V5H-178Z',red)+path('M-136 44L-83 45L-124 137H-170Z',ink)+dot(62,-32,25,gold),
  standoff:dot(0,0,157,gold)+dot(0,0,118,red)+dot(0,0,78,cream)+dot(0,0,41,ink)+line('M0 -184V-90M0 184V90M-184 0H-90M184 0H90',ink,18),
  nightlanes:dot(0,0,168,ink)+dot(-14,-84,22,cream)+dot(53,-80,22,cream)+dot(12,-15,23,cream)+line('M-134 16Q-113 106 -36 131','#ff7db0',16),
  skylinks:line('M-90 -165V128',cream,15)+path('M-84 -164L151 -98L-84 -49Z',red)+dot(42,73,85,cream)+dot(71,47,11,'#c7c6d9')+dot(40,17,10,'#c7c6d9')+dot(23,58,10,'#c7c6d9'),
  kitearrow:line('M0 -176L-124 0L0 176',cream,9)+line('M0 -176Q225 0 0 176',gold,33)+line('M-175 0H170',ink,18)+path('M210 0L137 -44L137 44Z',red),
  paperblade:path('M-99 49L114 -155L174 -170L152 -96L-41 98Z')+path('M-72 72L174 -170L152 -96L-41 98Z','#97c7df')+line('M-69 69L-164 164',ink,42)+line('M-134 10L-8 135',gold,34),
  southpaw:path('M-88 96L-143 10Q-191 -173 -47 -173H38Q153 -170 121 -35Q201 -49 149 32L87 93V162H-88Z',red)+path('M-88 88H87V158H-88Z')+line('M115 -39Q34 -6 64 40',ink,18)+line('M-108 -59Q-100 -124 -37 -131',cream,17),
  dustup:path('M-222 83L-188 -71Q-173 -155 -65 -91H65Q173 -155 188 -71L222 83Q229 196 108 108L63 58H-63L-108 108Q-229 196 -222 83Z')+line('M-152 -18H-60M-106 -64V28',ink,28)+dot(86,-6,25,red)+dot(139,-45,25,gold),
  nightcatch:path('M-204 0Q-50 -166 106 -48L202 -129L181 0L202 129L106 48Q-50 166 -204 0Z',gold)+dot(-108,-13,20,ink)+line('M-62 -62Q-15 0 -62 62',red,18),
  insidejob:dot(0,0,168,ink)+dot(0,0,146,gold)+dot(0,0,118,ink)+dot(0,0,85,cream)+line('M0 0L41 -54',red,21),
  court:dot(0,0,151,'#d3ed44')+line('M-106 -105Q32 -27 -91 118M106 -105Q-32 -27 91 118',cream,16),
  table:line('M-44 48L-133 174',gold,61)+dot(0,-34,135,red)+dot(126,84,58,cream),
  tilthouse:path('M-159 -24L0 -175L159 -24V148H-159Z',cream)+path('M-198 0L0 -190L198 0L160 20L0 -129L-160 20Z',red)+dot(0,44,67,red)+line('M-58 16L58 72',cream,10)
}
for(const g of [...games,{slug:'jink',colors:[red,ink]}]){
  const [a,b]=g.colors
  const rays=Array.from({length:18},(_,i)=>'<path transform="rotate('+i*20+')" fill="#fff" opacity=".07" d="M0 0L700 -70V70Z"/>').join('')
  const city=Array.from({length:38},(_,i)=>{
    const y=100+Math.cos(i*173)*73
    return '<g transform="translate('+(i*34-630)+' '+y+')">'+path('M0 0H39V300H0Z',ink)+path('M6 12H14V24H6ZM22 12H30V24H22ZM6 33H14V45H6Z',gold)+'</g>'
  }).join('')
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="-600 -315 1200 630"><rect x="-600" y="-315" width="1200" height="630" fill="'+b+'"/>'+dot(0,0,303,a)+rays+city+'<g transform="rotate(-14) translate(0 -30)" stroke="'+ink+'" stroke-width="7" stroke-linejoin="round">'+(icons[g.slug]||phone)+'</g></svg>'
  const art=sharp(Buffer.from(svg))
  await art.clone().png({palette:true}).toFile('public/art/'+g.slug+'.png')
  await art.resize(640).webp({quality:86}).toFile('public/art/'+g.slug+'.webp')
}
for(const [size,file] of [[512,'app'],[180,'touch']])await sharp('public/art/mark.svg',{density:600}).resize(size).png().toFile('public/art/'+file+'.png')
