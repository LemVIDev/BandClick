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
      try {await fn()} catch(err){notify(err.message)} finally {b.disabled=false}
    }
    return b
  }
  const open=button($('newSong').parentNode,'Community library',show)
  const upload=button(open.parentElement,'Publish song',publishSaved)
  upload.className='go'
  for(const control of [open,upload]){
    control.style.margin='0'
    control.style.flex='1 0 44%'
  }
  open.parentElement.style.flexWrap='wrap'
  dialog.id='communityLibrary'
  const style=add(document.head,'style',`
    #communityLibrary::backdrop{background:#02060bd9}
    #communityLibrary :is(input,select){width:100%;margin:5px 0;min-height:44px}
    #communityLibrary button{max-width:100%;white-space:normal;overflow-wrap:anywhere}
    #communityLibrary h2{margin:12px 0}
    #communityLibrary article p{color:#c3d2de}
  `)
  add(document.head,'style',`
    .bc-form{width:min(100%,460px);max-width:100%;max-height:90dvh;overflow:auto;overscroll-behavior:contain;background:var(--surface);color:var(--text);border:1px solid var(--line-strong);border-radius:24px;padding:22px;box-shadow:0 20px 70px #0009}
    .bc-form::backdrop{background:#050605bc;backdrop-filter:blur(4px)}
    .bc-form form{display:grid;gap:17px;min-width:0;grid-template-columns:minmax(0,1fr)}
    .bc-form h2{font:700 23px/1.2 var(--font);margin:0;display:flex;align-items:center;gap:12px}
    .bc-form h2:before{content:"";width:3px;height:25px;border-radius:5px;background:var(--accent);margin:0 10px;box-shadow:-5px 0 0 -0.5px var(--accent),5px 0 0 -0.5px var(--accent);transform:scaleY(.85)}
    .bc-form p{margin:0;font:500 15px/1.4 var(--font);color:var(--muted);overflow-wrap:anywhere}
    .bc-form label,.bc-form legend{display:block;font:600 14px var(--font);color:var(--text);padding:0}
    .bc-form input[type=text],.bc-form textarea{display:block;background:var(--bg);color:var(--text);padding:12px 14px;margin-top:7px;width:100%;border:1px solid var(--line-strong);border-radius:12px;font:16px/1.4 var(--font);resize:vertical}
    .bc-form :is(input,textarea):focus{outline:2px solid var(--accent);outline-offset:1px}
    .bc-form fieldset{min-width:0;margin:0;padding:0;border:none}
    .bc-form .choices,.bc-form .actions{display:flex;gap:8px;margin-top:8px}
    .bc-form .choices label,.bc-form .actions button{flex:1;min-width:0}
    .bc-form .choices label{position:relative;cursor:pointer}
    .bc-form .choices input{position:absolute;opacity:0}
    .bc-form .choices span{display:grid;place-items:center;min-height:46px;border:1px solid var(--line-strong);border-radius:12px;color:var(--muted);font-size:16px;background:var(--surface-2)}
    .bc-form .choices input:checked+span{color:var(--accent);background:var(--accent-soft);border-color:var(--accent)}
    .bc-form .choices input:focus-visible+span{outline:2px solid var(--accent);outline-offset:2px}
    .bc-form small{display:block;color:var(--muted);margin-top:8px;font:14px/1.4 var(--font)}
    .bc-form .actions button{min-height:48px;font-weight:700;padding:8px}
    .bc-form .actions .remove{background:var(--danger);color:var(--danger-ink)}
    @media(max-width:560px){
      .bc-form{margin:auto auto 0;border-radius:24px 24px 0 0;padding:14px 20px calc(20px + env(safe-area-inset-bottom))}
      .bc-form:before{content:"";display:block;width:38px;height:4px;border-radius:3px;margin:0 auto 20px;background:var(--line-strong)}
    }
    @media(prefers-reduced-motion:no-preference){.bc-form[open]{animation:bc-rise .18s ease-out}}
  `)
  function sheet(title,action,fields=[],message='',danger=false){
    return new Promise(resolve=>{
      const panel=add(document.body,'dialog','')
      panel.className='bc-form'
      const form=add(panel,'form','')
      form.noValidate=true
      const heading=add(form,'h2',title)
      heading.id='bc-'+crypto.randomUUID()
      panel.setAttribute('aria-labelledby',heading.id)
      if(message)add(form,'p',message)
      for(const [name,label,config,value='',required=false] of fields){
        if(config==='saved'){
          const field=add(form,'div','')
          add(field,'label',label)
          const pick=add(field,'select','')
          pick.name=name
          pick.setAttribute('aria-label',label)
          songs.forEach((song,i)=>pick.add(new Option(song.name||'Untitled',String(i))))
          pick.value=String(value)
          const summary=add(field,'small','')
          const preview=()=>{
            const selected=songs[Number(pick.value)]
            const artist=form.elements.namedItem('artist')
            const sections=selected.sections||[]
            summary.textContent=selected.bpm+' BPM · '+selected.beats+'/'+(selected.den||4)+' · '+sections.reduce((sum,x)=>sum+(Number(x.bars)||0),0)+' bars'
            artist.value=selected.name?.split(/\s+[—–-]\s+/).slice(1).join(' — ')||''
          }
          pick.onchange=preview
          queueMicrotask(preview)
          continue
        }
        if(Array.isArray(config)){
          const group=add(form,'fieldset','')
          add(group,'legend',label)
          const choices=add(group,'div','')
          choices.className='choices'
          const hint=add(group,'small','')
          for(const [key,text,detail] of config){
            const option=add(choices,'label','')
            const radio=add(option,'input','')
            radio.type='radio'
            radio.name=name
            radio.value=key
            radio.checked=key===value
            radio.onchange=()=>{hint.textContent=detail||''}
            if(radio.checked)radio.onchange()
            add(option,'span',text)
          }
          continue
        }
        const field=add(form,'label',label)
        const input=add(field,config>200?'textarea':'input','')
        if(config<=200)input.type='text'
        input.name=name
        input.value=value
        input.maxLength=config
        input.required=required
        input.placeholder=label.split(' (')[0]
      }
      const error=add(form,'p','')
      error.setAttribute('role','alert')
      error.style.color='var(--danger)'
      error.hidden=true
      const actions=add(form,'div','')
      actions.className='actions'
      if(action){
        const cancel=add(actions,'button','Cancel')
        cancel.type='button'
        cancel.onclick=()=>panel.close()
      }
      const submit=add(actions,'button',action||'Done')
      submit.type='submit'
      submit.className=danger?'remove':'go'
      let result=null
      form.onsubmit=e=>{
        e.preventDefault()
        if(form.elements.namedItem('rating') && !form.querySelector('[name=rating]:checked')){
          error.textContent='Choose a star rating.'
          error.hidden=false
          return
        }
        for(const input of form.querySelectorAll('[required]')){
          if(!input.value.trim()){
            error.textContent='Please enter '+input.parentElement.firstChild.textContent.toLowerCase()+'.'
            error.hidden=false
            input.focus()
            return
          }
        }
        result=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
        panel.close()
      }
      panel.onkeydown=e=>e.stopPropagation()
      panel.onclose=()=>{panel.remove();resolve(result)}
      panel.showModal()
    })
  }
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
  async function publishSaved(){
    if(!songs.length)throw Error('Save a song first.')
    if(dirty)throw Error('Save your edits before publishing.')
    await connect()
    const fields=[['saved','Saved song','saved',editIdx],...details()]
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
  async function show(){
    if(!dialog.open)dialog.showModal()
    dialog.replaceChildren()
    button(dialog,'Close',()=>dialog.close())
    add(dialog,'h2','Community library')
    await connect()
    const home=()=>{single=creator=list=filter='';view='Newest';return show()}
    button(dialog,'All songs',home)
    button(dialog,'Trending',()=>{single=creator=list=filter='';view='Trending';return show()})
    button(dialog,'Favorites',()=>{single=creator=list=filter='';view='Favorites';return show()})
    button(dialog,'My uploads',async()=>{
      if(!user){notify('No uploads in this browser yet.');return}
      creator=user.id;single=filter=list='';view='Newest';await show()
    })
    if(user && !user.is_anonymous)button(dialog,'Sign out',async()=>{await get(db.auth.signOut());await home()})
    if(!user || user.is_anonymous)add(dialog,'small','Guest access stays in this browser. Clearing site data removes access to your uploads and setlists.').style.cssText='display:block;color:var(--muted);margin:10px 4px'
    {
      button(dialog,'Display name',async()=>{
        const name=(await sheet('Display name','Save',[['name','Public name',60,'',true]]))?.name
        if(name?.trim()){await identity();await get(table('profiles').upsert({id:user.id,name:name.trim()}));creator=user.id;list=single='';await show()}
      })
      button(dialog,'New setlist',async()=>{
        const values=await sheet('New setlist','Create setlist',[
          ['title','Setlist name',100,'',true],
          ['visibility','Visibility',[
            ['private','Private','Only you can see this setlist.'],
            ['public','Public','Anyone can browse this setlist.']
          ],'private']
        ])
        if(!values)return
        const {title,visibility}=values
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
    menu.onchange=()=>{list=menu.value;creator=single=filter='';view='Newest';show().catch(e=>notify(e.message))}
    if(active){
      add(dialog,'h3',active.title)
      if(active.owner===user?.id)button(dialog,'Delete setlist',async()=>{
        if(!await sheet('Delete setlist?','Delete',[],active.title+' will be removed. Published songs will remain.',true))return
        await get(table('lists').delete().eq('id',active.id));await home()
      })
    }
    if(!list){
      const publish=button(dialog,'＋ Publish song',publishSaved)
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
            notify('Saved to My Songs')
          })
        }
        button(row,'Copy link',()=>navigator.clipboard.writeText(location.origin+location.pathname+'?track='+t.id))
        if(t.owner===user?.id){
          button(row,'Update arrangement',async()=>{
            if(dirty)throw Error('Save your edits first.')
            const updated=score(songs[editIdx])
            const values=await sheet('Update arrangement','Replace',details(t),
              'Replace '+t.title+' with '+updated.name+'? This clears verification.')
            if(!values)return
            const {artist,description}=values
            await get(table('tracks').update({title:updated.name,score:updated,artist,description}).eq('id',t.id))
            await show()
          })
          button(row,'Unpublish',async()=>{
            if(await sheet('Unpublish song?','Unpublish',[],t.title+' will be removed from the library and all setlists.',true)){await get(table('tracks').delete().eq('id',t.id));await home()}
          })
        }
        if(!t.listed)continue
        async function react(change){
          await identity()
          await get(table('feedback').upsert({track:t.id,owner:user.id,...change}))
          await show()
        }
        button(row,me?.favorite?'♥ Saved':'♡ Favorite',()=>react({favorite:!me?.favorite}))
        button(row,'Rate '+(me?.rating||''),async()=>{
          const choices=[1,2,3,4,5].map(n=>[String(n),n+' ★'])
          const rating=(await sheet('Rate song','Save rating',[['rating','Stars',choices,String(me?.rating||'')]],t.title))?.rating
          if(/^[1-5]$/.test(rating))return react({rating:+rating})
        })
        button(row,'Report',async()=>{
          const reason=(await sheet('Report song','Send report',[['reason','What needs correcting?',500,'',true]],t.title))?.reason
          if(reason){await identity();await get(table('reports').insert({track:t.id,reason}));notify('Report submitted')}
        })
        if(user){
          const pick=add(row,'select','')
          pick.add(new Option('Add to setlist',''))
          for(const l of lists.filter(l=>l.owner===user.id))pick.add(new Option(l.title,l.id))
          pick.onchange=()=>{if(pick.value)get(table('entries').insert({list:pick.value,track:t.id})).then(show).catch(e=>notify(e.message))}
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

