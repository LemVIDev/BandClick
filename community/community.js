const recordUse = (() => {
  const dialog = document.createElement('dialog')
  dialog.style.cssText='width:min(94vw,680px);max-height:85dvh;overflow:auto;padding:20px;background:#131b24;color:white;border:1px solid #455563;border-radius:18px'
  document.body.append(dialog)
  let db,user,view='Newest',filter='',creator='',list='',single=new URLSearchParams(location.search).get('track')
  function add(parent,tag,label){
    const e=document.createElement(tag)
    e.textContent=label
    parent.append(e)
    return e
  }
  function button(parent,label,fn){
    const b=add(parent,'button',label)
    b.type='button'
    b.style.margin='4px'
    b.onclick=async()=>{
      b.disabled=true
      try {await fn()} catch(err){alert(err.message)} finally {b.disabled=false}
    }
    return b
  }
  const open=button($('newSong').parentNode,'Community library',show)
  open.style.flex='1 0 100%'
  open.parentElement.style.flexWrap='wrap'
  dialog.id='communityLibrary'
  const style=add(document.head,'style',`
    #communityLibrary::backdrop{background:#02060bd9}
    #communityLibrary :is(input,select){width:100%;margin:5px 0;min-height:44px}
    #communityLibrary button{max-width:100%;white-space:normal;overflow-wrap:anywhere}
    #communityLibrary h2{margin:12px 0}
    #communityLibrary article p{color:#c3d2de}
  `)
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
  async function show(){
    if(!dialog.open)dialog.showModal()
    dialog.replaceChildren()
    button(dialog,'Close',()=>dialog.close())
    add(dialog,'h2','Community library')
    if(!db){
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
    // Only create a guest when a visitor first needs ownership.
    async function identity(){
      const session=(await get(db.auth.getSession())).session
      if(session) return user=session.user
      const {data,error}=await db.auth.signInAnonymously()
      if(error?.code==='anonymous_provider_disabled')throw Error('Guest contributions are temporarily unavailable. You can still browse and save songs.')
      if(error)throw error
      return user=data.user
    }
    const home=()=>{single=creator=list=filter='';view='Newest';return show()}
    button(dialog,'All songs',home)
    button(dialog,'Trending',()=>{single=creator=list=filter='';view='Trending';return show()})
    button(dialog,'Favorites',()=>{single=creator=list=filter='';view='Favorites';return show()})
    button(dialog,'My uploads',async()=>{
      if(!user){alert('No uploads in this browser yet.');return}
      creator=user.id;single=filter=list='';view='Newest';await show()
    })
    if(user && !user.is_anonymous)button(dialog,'Sign out',async()=>{await get(db.auth.signOut());await home()})
    if(!user || user.is_anonymous)add(dialog,'small','Guest access stays in this browser. Clearing site data removes access to your uploads and setlists.').style.cssText='display:block;color:var(--muted);margin:10px 4px'
    {
      button(dialog,'Display name',async()=>{
        const name=prompt('Public creator name')
        if(name?.trim()){await identity();await get(table('profiles').upsert({id:user.id,name:name.trim()}));creator=user.id;list=single='';await show()}
      })
      button(dialog,'New setlist',async()=>{
        const title=prompt('Setlist name')
        if(!title)return
        const visibility=prompt('Enter private or public','private')
        if(!visibility)return
        await identity()
        await get(table('lists').insert({title,visibility}))
        await home()
      })
    }
    const lists=await get(table('lists').select('*').order('title'))
    const active=lists.find(x=>x.id===list)
    const menu=add(dialog,'select','')
    menu.setAttribute('aria-label','Setlist')
    menu.add(new Option('Browse setlists',''))
    for(const l of lists)menu.add(new Option(l.title+' · '+l.visibility,l.id))
    menu.value=list
    menu.onchange=()=>{list=menu.value;creator=single=filter='';view='Newest';show().catch(e=>alert(e.message))}
    if(active){
      add(dialog,'h3',active.title)
      if(active.owner===user?.id)button(dialog,'Delete setlist',async()=>{
        if(!confirm('Delete this setlist? Published songs will remain.'))return
        await get(table('lists').delete().eq('id',active.id));await home()
      })
    }
    if(!list){
      const publish=button(dialog,'＋ Publish song',async()=>{
        if(dirty)throw Error('Save changes in the editor first.')
        const s=score(songs[editIdx])
        const artist=prompt('Artist for '+s.name)
        if(artist===null)return
        const description=prompt('Version or arrangement notes (optional)','')
        if(description===null)return
        const visibility=prompt('Enter public or unlisted (anyone with the link)','public')
        if(!['public','unlisted'].includes(visibility))return
        const listed=visibility==='public'
        if(!confirm('Publish '+s.name+' as '+visibility+'?'))return
        await identity()
        if(!(await get(table('profiles').select('id').eq('id',user.id))).length){
          const name=prompt('Public display name (optional)','')
          if(name===null)return
          if(name.trim())await get(table('profiles').upsert({id:user.id,name:name.trim()}))
        }
        await get(table('tracks').insert({score:s,title:s.name,artist,description,listed}))
        creator=user.id;single=filter='';view='Newest';await show()
      })
      publish.className='go'
    }
    const search=add(dialog,'input','')
    search.placeholder='Search title, artist or creator'
    search.value=filter
    const sort=add(dialog,'select','')
    sort.setAttribute('aria-label','Library order')
    for(const v of ['Newest','Trending','Most used','Favorites'])sort.add(new Option(v,v))
    sort.value=view
    const rows=add(dialog,'div','')
    const [tracks,profiles,stats,mine,entries]=await Promise.all([
      single && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(single)
        ? get(db.rpc('bc_link',{link_id:single}).select('*,bc_verified(track)'))
        : get(table('tracks').select('*,bc_verified(track)').order('created',{ascending:false})),
      get(table('profiles').select('*')),get(db.rpc('bc_stats')),
      user?get(table('feedback').select('*')):[],
      list?get(table('entries').select('*').eq('list',list).order('added')):[]
    ])
    const names=new Map(profiles.map(p=>[p.id,p.name]))
    if(creator)add(dialog,'h3','Songs by '+(names.get(creator)||'BandClick member'))
    const ids=entries.map(e=>e.track)
    const metric=new Map(stats.map(s=>[s.track_id,s]))
    function render(){
      rows.replaceChildren()
      const matches=tracks.filter(t=>
        (t.listed||single===t.id||creator===user?.id)&&(!single||single===t.id)&&(!creator||creator===t.owner)&&
        (!list||ids.includes(t.id))&&
        (view!=='Favorites'||mine.some(m=>m.track===t.id&&m.favorite))&&
        [t.title,t.artist,names.get(t.owner)].join(' ').toLowerCase().includes(filter.toLowerCase()))
      const key=view==='Trending'?'recent':'plays'
      if(['Trending','Most used'].includes(view))matches.sort((a,b)=>(metric.get(b.id)?.[key]||0)-(metric.get(a.id)?.[key]||0))
      else if(list)matches.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id))
      if(!matches.length)add(rows,'p','No accessible songs match.')
      for(const t of matches){
        const row=add(rows,'article','')
        row.style.cssText='border-top:1px solid #475563;margin-top:14px;padding:12px 0;overflow-wrap:anywhere'
        const stat=metric.get(t.id),me=mine.find(m=>m.track===t.id)
        add(row,'h3',t.title+' · '+t.artist+(t.bc_verified?.track?' ✓ Verified':''))
        if(!t.listed)add(row,'small','Unlisted · Anyone with the link')
        if(t.description)add(row,'p',t.description)
        button(row,names.get(t.owner)||'BandClick member',()=>{creator=t.owner;single=filter='';return show()})
        let s
        try{s=score(t.score)}catch{add(row,'p','Invalid arrangement')}
        if(s){
          add(row,'p',s.bpm+' BPM · '+s.beats+'/'+s.den+' · '+(stat?.stars||'–')+' ★ · '+(stat?.plays||0)+' players')
          const preview=add(row,'details','')
          add(preview,'summary','Arrangement')
          add(preview,'p',s.sections.map(x=>x.name+' × '+x.bars).join(' → '))
          button(row,'Preview 2 bars',()=>{
            if(play||role!=='solo')throw Error('Stop playback and leave the live session before previewing.')
            ensureAudio()
            startPlayback({...s,sections:[{...s.sections[0],bars:2}]},{countIn:0,fromBar:1},nowMs()+150)
            recordUse({communityId:t.id})
          })
          button(row,'Save a copy',()=>{
            songs.push({...s,communityId:t.id})
            if(!saveSongs()){songs.pop();throw Error('Browser storage full')}
            afterEdit()
            alert('Saved to My Songs')
          })
        }
        button(row,'Copy link',()=>navigator.clipboard.writeText(location.origin+location.pathname+'?track='+t.id))
        if(t.owner===user?.id){
          button(row,'Update arrangement',async()=>{
            if(dirty)throw Error('Save your edits first.')
            const updated=score(songs[editIdx])
            if(!confirm('Replace '+t.title+' with the saved song '+updated.name+'? This clears verification.'))return
            const artist=prompt('Artist',t.artist)
            if(artist===null)return
            const description=prompt('Version or notes',t.description)
            if(description===null)return
            await get(table('tracks').update({title:updated.name,score:updated,artist,description}).eq('id',t.id))
            await show()
          })
          button(row,'Unpublish',async()=>{
            if(confirm('Remove this publication from all setlists?')){await get(table('tracks').delete().eq('id',t.id));await home()}
          })
        }
        if(!t.listed)continue
        async function react(change){
          await identity()
          await get(table('feedback').upsert({track:t.id,owner:user.id,...change}))
          await show()
        }
        button(row,me?.favorite?'♥ Saved':'♡ Favorite',()=>react({favorite:!me?.favorite}))
        button(row,'Rate '+(me?.rating||''),()=>{
          const rating=prompt('Stars from 1 to 5')
          if(/^[1-5]$/.test(rating))return react({rating:+rating})
        })
        button(row,'Report',async()=>{
          const reason=prompt('What needs correcting?')
          if(reason){await identity();await get(table('reports').insert({track:t.id,reason}));alert('Report submitted')}
        })
        if(user){
          const pick=add(row,'select','')
          pick.add(new Option('Add to setlist',''))
          for(const l of lists.filter(l=>l.owner===user.id))pick.add(new Option(l.title,l.id))
          pick.onchange=()=>{if(pick.value)get(table('entries').insert({list:pick.value,track:t.id})).then(show).catch(e=>alert(e.message))}
          if(active?.owner===user.id&&ids.includes(t.id))button(row,'Remove from setlist',async()=>{
            await get(table('entries').delete().match({list,track:t.id}));await show()
          })

        }
      }
    }
    search.oninput=()=>{filter=search.value;render()}
    sort.onchange=()=>{view=sort.value;render()}
    render()
  }
  if(single)setTimeout(()=>open.click(),0)
  return song=>{
    if(db&&user&&song.communityId)table('feedback').upsert({track:song.communityId,owner:user.id,used:new Date().toISOString()}).then(()=>{},()=>{})
  }
})()
