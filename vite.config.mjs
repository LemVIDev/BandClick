import {defineConfig,transformWithEsbuild} from 'vite'
import {readFileSync as read,cpSync,mkdirSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const compose=require('./scripts/compose.cjs')
const integrate=require('./community/inject.js')
const scannerFiles=require('./scripts/scanner.cjs')

export default defineConfig({
  publicDir:false,
  build:{target:'es2022',rollupOptions:{input:'src/web.js',output:{entryFileNames:'assets/bootstrap-[hash].js'}}},
  plugins:[{
    name:'bandclick-client',
    resolveId(id){if(id==='virtual:bandclick-assets')return '\0'+id},
    async load(id){
      if(id!=='\0virtual:bandclick-assets')return
      const asset=(name,source)=>{
        const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
        const fileName='assets/'+hash+'-'+name
        this.emitFile({type:'asset',fileName,source})
        return '/'+fileName
      }
      const shrink=async(text,file)=> (await transformWithEsbuild(text,file,{minify:true,target:'es2022',legalComments:'inline'})).code
      const voices={}
      let html=integrate(compose({web:true})).replace(/(<script type="application\/json" id="(voice\w+)">)([\s\S]*?)<\/script>/g,(_,tag,key,data)=>{
        const pack=JSON.parse(data)
        // Only the male voice needs a separate Refrain recording.
        if(key==='voiceMale' && pack.refrain===pack.next){
          const calm=JSON.parse(read('assets/voices/voiceCalm.json'))
          pack.refrain=calm.refrain
          for(const k of ['in',...Array.from({length:8},(_,i)=>'ord'+(i+1))])pack['refrain:'+k]=calm[k]
        }
        voices[key]=asset(key+'.json',JSON.stringify(pack))
        return tag+'</script>'
      })
      const scripts=[],styles=[]
      html=html.replace(/<script>([\s\S]*?)<\/script>/g,(_,js)=>{scripts.push(js);return ''})
        .replace(/<style>([\s\S]*?)<\/style>/g,(_,css)=>{styles.push(css);return ''})
      const qr=scripts.shift()
      const scanner=asset('scanner.js',await shrink(scripts.shift(),'scanner.js'))
      const body=[qr,...scripts].join('\n;\n')
        .replaceAll("'DOMContentLoaded'","'bandclick-ready'")
        .replace(/@(assets\/posters\/[\w-]+\.jpg)/g,(_,path)=>asset(path.split('/').pop(),read(path)))
        .replace("'data:image/jpeg;base64,'+media.poster",'media.poster')
      const app=asset('app.js',await shrink(body,'app.js'))
      const css=asset('styles.css',await shrink(styles.join('\n'),'app.css'))
      this.emitFile({type:'asset',fileName:'index.html',source:html
        .replace('</head>',`<link rel="stylesheet" href="${css}"><link rel="preload" href="${app}" as="script"></head>`)
        .replace('</body>','<script type="module" src="/bootstrap.js"></script></body>')})
      return 'export const '+Object.entries({app,scanner,voices}).map(([k,v])=>k+'='+JSON.stringify(v)).join(',')
    },
    generateBundle(_,bundle){
      const entry=Object.values(bundle).find(x=>x.isEntry)
      if(!entry)throw Error('Missing bootstrap')
      const page=bundle['index.html']
      page.source=page.source.replace('/bootstrap.js','/'+entry.fileName)
      this.emitFile({type:'asset',fileName:'_headers',source:require('./scripts/headers.cjs')()})
    },
    writeBundle(){
      for(const folder of ['icons','tutorials'])cpSync(folder,'dist/'+folder,{recursive:true})
      mkdirSync('dist/ocr',{recursive:true})
      for(const [name,file] of scannerFiles)copyFileSync('node_modules/'+file,'dist/ocr/'+name)
    }
  }]
})
