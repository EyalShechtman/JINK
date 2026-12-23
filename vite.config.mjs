import {attachRelay} from './remote/relay.mjs'
import {readdirSync} from 'node:fs'
import {defineConfig} from 'vite'
export default defineConfig({
  build:{rollupOptions:{input:['index.html','court/index.html','pad/index.html']}},
  plugins:[{
    name:'game-pages', enforce:'post',
    configureServer({httpServer}){if(httpServer)attachRelay(httpServer,{vite:true})},
    configurePreviewServer({httpServer}){if(httpServer)attachRelay(httpServer,{vite:true})},
    async generateBundle(_,bundle){
      const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
      for(const slug of readdirSync('src/games')){
        if(slug==='court'||!/^\w+$/.test(slug)) continue
        const {default:m}=await import(new URL('./src/games/'+slug+'/meta.ts',import.meta.url).href)
        const title=escape(m.name)+' · Jink',desc=escape(m.pitch)
        const source=bundle['index.html'].source.replace(/<title>.*<\/title>/,
          '<title>'+title+'</title><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+desc+'"><meta property="og:image" content="'+escape(m.poster)+'">')
          .replace('Pair your phone and play together in Jink City.',desc)
        this.emitFile({type:'asset',fileName:slug+'/index.html',source})
      }
    }
  }]
})
