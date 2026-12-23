import {readdirSync,readFileSync,statSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const loaded=new Set()
function size(path){
  const data=readFileSync('dist/'+path)
  return /\.(js|css|html|svg)$/.test(path)?gzipSync(data).length:data.length
}
function visit(path){
  if(!path||loaded.has(path)) return
  loaded.add(path)
  if(!/\.(js|css|html)$/.test(path)) return
  const text=readFileSync('dist/'+path,'utf8')
  const pattern=path.endsWith('.html')?/(?:src|href)="\/([^"]+)"/g:path.endsWith('.js')?/(?:from\s*|import\s*)["']\.\/([^"']+)["']/g:/url\(["']?\/([^"')]+)/g
  for(const [,asset] of text.matchAll(pattern)) if(!asset.endsWith('/')&&!asset.includes('?'))visit(path.endsWith('.js')?'assets/'+asset:asset)
}
visit('index.html')
for(const name of readdirSync('dist/assets'))if(name.startsWith('stage-'))visit('assets/'+name)
for(const path of readdirSync('dist/assets').sort()) if(path.endsWith('.js')) console.log(path,size('assets/'+path))
const total=[...loaded].reduce((n,p)=>n+size(p),0)
console.log('Hub including 3D hero and fonts (bytes gzipped)',total)
if(total>250000) throw Error('Hub exceeds 250 kB')

let bytes=0,largest=0,asset=''
for(const path of readdirSync('dist',{recursive:true})){
  const file=statSync('dist/'+path)
  if(!file.isFile())continue
  bytes+=file.size
  if(file.size>largest){largest=file.size;asset=path}
}
console.log('Static assets (bytes)',bytes,'largest',asset,largest)
if(largest>=25*1024*1024)throw Error(asset+' must be under 25 MiB')
