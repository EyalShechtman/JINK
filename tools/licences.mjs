import {readFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'

// Include the packages behind rendered modules and copied assets (including font URLs).
export function licences(bundle){
  const dirs=new Set()
  for(const entry of Object.values(bundle)){
    const sources=entry.type==='chunk'?entry.moduleIds:entry.originalFileNames
    for(const id of sources){
      const path=id.replaceAll('\\','/').replace(/^\0/,'')
      const match=path.match(/^(.*\bnode_modules\/(?:@[^/]+\/)?[^/]+)/)
      if(match)dirs.add(resolve(match[1]))
    }
  }
  const sections=[...dirs].map(dir=>{
    const read=file=>readFileSync(dir+'/'+file,'utf8')
    const {name,version}=JSON.parse(read('package.json'))
    const file=readdirSync(dir).find(f=>/^licen[cs]e(\.(md|txt))?$/i.test(f))
    if(!file)throw Error('Missing licence for '+name)
    const credits=name==='qrcode'?'QRCode for JavaScript\nCopyright (c) 2009 Kazuhiko Arase\nCopyright (c) 2011 Ryan Day\n\n':''
    return name+' '+version+'\n\n'+credits+read(file).trim()
  })
  return 'Jink third-party notices\n\n'+sections.sort().join('\n\n'+ '-'.repeat(72)+'\n\n')+'\n'
}
