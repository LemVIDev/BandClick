module.exports=function integrate(page){
  const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key}=process.env
  if(!url||!key)return page
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[\w-]+$/.test(key))throw Error('Expected Supabase URL and public publishable key')
  return page.toString().replace('const BC_CONFIG=null;',()=> 'const BC_CONFIG='+JSON.stringify({url,key})+';')
}
