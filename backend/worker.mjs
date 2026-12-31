export {Band} from './band.mjs'
export {Finder} from './finder.mjs'

// The Android WebView retains this local origin for existing song data.
const android = 'https://bandclick-rwdl.onrender.com'
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
function newCode(){
  let code = ''
  while(code.length < 4){
    const n = crypto.getRandomValues(new Uint8Array(1))[0]
    if(n < 240) code += alphabet[n % alphabet.length]
  }
  return code
}

export default {
  async fetch(request, env){
    const url = new URL(request.url)
    const path = url.pathname
    if(path === '/health') return Response.json({ok:true})
    const origin = request.headers.get('Origin')
    if(origin && origin !== url.origin && origin !== android) return new Response(null,{status:403})
    const key = request.headers.get('CF-Connecting-IP') || 'local'
    if(path === '/api/song-finder'){
      const headers = {
        'Access-Control-Allow-Origin':android,
        'Access-Control-Allow-Methods':'POST',
        'Access-Control-Allow-Headers':'Content-Type'
      }
      if(request.method === 'OPTIONS') return new Response(null,{status:204,headers})
      if(!(await env.SEARCHES.limit({key})).success)
        return Response.json({reason:'quota'},{status:429,headers})
      const finder = env.FINDER.get(env.FINDER.idFromName('global'))
      const result = await finder.fetch(request)
      return new Response(result.body,{status:result.status,headers:{...Object.fromEntries(result.headers),...headers}})
    }
    const join = path.match(/^\/session\/join\/([A-HJ-NP-Z]{4})$/)
    if(!join && path !== '/session/new') return new Response(null,{status:404})
    if(request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response(null,{status:426})
    if(!(await env.HANDSHAKES.limit({key})).success) return new Response(null,{status:429})
    for(let i=0;i<5;i++){
      const code = join ? join[1] : newCode()
      const room = env.BANDS.get(env.BANDS.idFromName(code))
      const response = await room.fetch('https://room/'+code+(join?'/join':'/host'),{headers:request.headers})
      if(response.status !== 409 || join) return response
    }
    return new Response(null,{status:503})
  }
}
