import {licences} from './tools/licences.mjs'
import {attachRelay} from './remote/relay.mjs'
import {readdirSync} from 'node:fs'
import {defineConfig} from 'vite'
import {listings,staticPage,escape} from './src/hub/content.ts'

const origin=(process.env.SITE_ORIGIN||'https://jink-court.eyal-shechtman.workers.dev').replace(/\/$/,'')
const media=readdirSync('public/media').map(f=>'/media/'+f)
export default defineConfig({
  define:{__MEDIA__:JSON.stringify(media)},
  build:{rollupOptions:{input:['index.html','court/index.html','pad/index.html']}},
  plugins:[{
    name:'game-pages',enforce:'post',
    configureServer({httpServer}){if(httpServer)attachRelay(httpServer,{vite:true})},
    configurePreviewServer({httpServer}){if(httpServer)attachRelay(httpServer,{vite:true})},
    async generateBundle(_,bundle){
      const games=[]
      for(const slug of readdirSync('src/games')){
        if(!/^[\w-]+$/.test(slug))continue
        const {default:m}=await import(new URL('./src/games/'+slug+'/meta.ts',import.meta.url).href)
        games.push(m)
      }
      const list=listings(games)
      const template=bundle['index.html'].source
      const urls=[]
      const emit=(fileName,source)=>this.emitFile({type:'asset',fileName,source})
      for(const g of [undefined,...list]){
        if(g?.slug==='table')continue
        const path=g?.path||'/',title=g?escape(g.name)+' · Jink':'Jink · Motion Arcade'
        const desc=escape(g?.pitch||'Your phone is the controller. Play together in Jink City.')
        const image=media.includes(g?.poster)?g.poster:'/art/'+(g?.slug||'jink')+'.png'
        urls.push(origin+path)
        const tags='<link rel="canonical" href="'+origin+path+'"><meta property="og:type" content="website"><meta property="og:url" content="'+origin+path+'"><meta property="og:image" content="'+origin+image+'"><meta name="twitter:card" content="summary_large_image">'
        if(g?.slug==='court'){
          const page=bundle['court/index.html']
          page.source=page.source.replace('</head>',tags+'</head>')
          continue
        }
        const source=template.replace(/<title>.*<\/title>/,'<title>'+title+'</title><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+desc+'">'+tags)
          .replace('Pair your phone and play together in Jink City.',desc)
          .replace('<main></main>','<main>'+staticPage(list,g)+'</main>')
        if(g)emit(g.slug+'/index.html',source)
        else bundle['index.html'].source=source
      }
      emit('licences.txt',licences(bundle))
      emit('robots.txt','User-agent: *\nAllow: /\nDisallow: /pad/\nSitemap: '+origin+'/sitemap.xml\n')
      emit('sitemap.xml','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(u=>'<url><loc>'+u+'</loc></url>').join('')+'</urlset>')
    }
  }]
})
