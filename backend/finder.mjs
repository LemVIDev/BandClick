import finder from '../song-finder.js'

// One global cache and provider budget. Only counters survive hibernation.
export class Finder {
  constructor(ctx,env){
    const sql = ctx.storage.sql
    sql.exec('CREATE TABLE IF NOT EXISTS budget (id INTEGER PRIMARY KEY, data TEXT)')
    this.handle = finder.createFinder({
      key:env.GEMINI_API_KEY || '',
      quota:{
        load:()=>JSON.parse(sql.exec('SELECT data FROM budget WHERE id=1').toArray()[0]?.data || '{}'),
        save:state=>sql.exec('INSERT OR REPLACE INTO budget VALUES (1, ?)', JSON.stringify(state))
      }
    })
  }
  async fetch(request){
    // Worker already checked Origin. Preserve the Node handler's streaming size limit.
    const headers = Object.fromEntries(request.headers)
    if(headers.origin === 'https://bandclick-rwdl.onrender.com') delete headers['sec-fetch-site']
    let init, result
    await this.handle({
      method:request.method, headers, setEncoding(){},
      async *[Symbol.asyncIterator](){
        if(request.body) yield* request.body.pipeThrough(new TextDecoderStream())
      }
    },{
      writeHead(status,headers){init={status,headers}},
      end(body){result=new Response(body,init)}
    })
    return result
  }
}
