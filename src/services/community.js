  const notify=message=>sheet('Community library',null,[],message)
  const details=(track={})=>[
    ['artist','Artist',120,track.artist],
    ['description','Arrangement notes (optional)',500,track.description]
  ]
  async function get(q){
    const {data,error}=await q
    if(error)throw error
    return data
  }
  const table=n=>db.from('bc_'+n)
  function score(s){
    if(!Array.isArray(s.sections)||s.sections.length>500) throw Error('Invalid arrangement')
    const pick=x=>Object.fromEntries(['name','bpm','beats','den','sub','accent','bars'].filter(k=>['number','string'].includes(typeof x[k])).map(k=>[k,x[k]]))
    const clean={...pick(s),sections:s.sections.map(pick)}
    sanitizeSong(clean)
    return clean
  }
  async function connect(){
    if(!db){
      if(!BC_CONFIG)throw Error("Community is offline.")
      if(!window.supabase)await new Promise((resolve,reject)=>{
        const script=document.createElement('script')
        script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js'
        script.integrity='sha384-2zrRDgDHSYB/GN3nFW3fsZXoxEhKIr3N2h63Tc6DEOB9JJdFIu8xMJT2Cph/gBil'
        script.crossOrigin='anonymous'
        script.onload=resolve
        script.onerror=()=>reject(Error('Cannot load Supabase. Check your connection.'))
        document.head.append(script)
      })
      db=window.supabase.createClient(BC_CONFIG.url,BC_CONFIG.key)
    }
    user=(await get(db.auth.getSession())).session?.user
  }
  // Only create a guest when a visitor first needs ownership.
  async function identity(){
    const session=(await get(db.auth.getSession())).session
    if(session) return user=session.user
    const {data,error}=await db.auth.signInAnonymously()
    if(error?.code==='anonymous_provider_disabled')throw Error('Guest contributions are temporarily unavailable. You can still browse and save songs.')
    if(error)throw error
    return user=data.user
  }
  async function publishSaved(index=editIdx){
    if(!songs.length)throw Error('Save a song first.')
    if(dirty)throw Error('Save your edits before publishing.')
    await connect()
    const fields=[['saved','Saved song','saved',index],...details()]
    if(!user || !(await get(table('profiles').select('id').eq('id',user.id))).length)
      fields.push(['name','Public display name (optional)',60])
    fields.push(['visibility','Visibility',[
      ['public','Public','Anyone can find and save this arrangement.'],
      ['unlisted','Unlisted','Anyone with the link can open this song.']
    ],'public'])
    const values=await sheet('Publish song','Publish',fields)
    if(!values)return
    const {artist,description,name,visibility,saved}=values
    const s=score(songs[Number(saved)])
    const listed=visibility==='public'
    await identity()
    if(name)await get(table('profiles').upsert({id:user.id,name}))
    await get(table('tracks').insert({score:s,title:s.name,artist,description,listed}))
    creator=user.id
    single=filter=list=''
    view='Newest'
    await sheet(listed?'Published to Community':'Unlisted song published',null,[],s.name+' is in My uploads. Your local copy is unchanged.')
    await show()
  }

  let revision=0
  findShared=async(title,artist,id)=>{
    await connect()
    const key=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')
    const found=await get(table('tracks').select('id,title,artist,score').eq('listed',true).ilike('title','%'+title.replace(/[%_]/g,'').trim().split(/ +/)[0]+'%').limit(30))
    if(!isCurrent(id))return
    for(const t of found.filter(t=>key(t.title).includes(key(title))&&(!artist||key(t.artist).includes(key(artist)))).slice(0,4)){
      const saved=score(t.score)
      const b=document.createElement('button');b.type='button';b.textContent='Community · '+t.title+' · '+t.artist+' · '+saved.bpm+' BPM'
      b.onclick=()=>{if(isCurrent(id)){cancelLookup();showAnswer({primaryTempo:saved.bpm,primaryMeter:saved.beats+'/'+saved.den,counts:saved.sections,title:t.title,artist:t.artist},'Community arrangement. Check this version before saving.');$('answerTitle').value=t.title;$('answerArtist').value=t.artist}}
      $('findCommunity').append(b)
    }
  }
  demoLibrary = () => show(true)
  // Supabase Auth uses a private, non-deliverable identifier for password login.
