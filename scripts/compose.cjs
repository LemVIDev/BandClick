// Preserve RC13 execution order in both the browser and the offline WebView.
const fs=require('node:fs')
const path=require('node:path')
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8')
function compose({web=false}={}){
  return read('index.html').replace(/<!--# ((?:src|assets)\/[\w./-]+) -->(\n?)/g,(_,file,newline)=>{
    let source=read(file)
    if(!web && file.endsWith('/tutorials.js')){
      source=source.replace(/@(assets\/posters\/[\w-]+\.jpg)/g,(_,poster)=>
        fs.readFileSync(path.resolve(__dirname,'..',poster)).toString('base64'))
    }
    return source + (source.endsWith('\n')?'':newline)
  })
}
module.exports=compose
if(require.main===module)process.stdout.write(compose())
