const fs=require('node:fs')
const path=require('node:path')
const code=fs.readFileSync(path.join(__dirname,'community.js'),'utf8')
module.exports=function integrate(page){
  const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key}=process.env
  if(!url||!key)return page
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key))throw Error('Expected Supabase URL and public publishable key')
  return page.toString().replace('  /* ---------------- init ---------------- */',()=> '  const BC_CONFIG='+JSON.stringify({url,key})+';\n'+code+';\n')
    .replace('function startFrom(bar, countOverride) {','function startFrom(bar, countOverride) {\n    if (!play && role !== "member" && !isMetro()) recordUse(currentSong());')
}
