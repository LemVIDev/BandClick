const recordUse = (() => {
  const dialog = document.createElement('dialog')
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
  dialog.setAttribute('aria-label','Community library')
  add(document.head,'style',`
    #communityLibrary{width:min(100%,660px);max-width:100%;height:min(92dvh,920px);max-height:100dvh;padding:0;border-radius:24px;overscroll-behavior:contain;overflow:auto;scrollbar-width:thin}
    #communityLibrary::backdrop,.lib-more::backdrop{background:#050605bf;backdrop-filter:blur(5px)}
    @media(max-width:600px){#communityLibrary{height:100dvh;border-radius:0;border:none!important}}
    #communityLibrary button,.lib-more button{background:none;margin:0!important;min-height:42px;padding:0;border-radius:9px;color:var(--text);display:inline-flex;align-items:center;justify-content:center;gap:7px;font:600 14px var(--font)}
    #communityLibrary button:hover,.lib-more button:hover{background:var(--surface-2)}
    .lib-head,.lib-tools,.lib-nav,.lib-top,.lib-foot,.lib-caption,.lib-meta,.lib-line{display:flex;align-items:center}
    .lib-head{gap:6px;padding:calc(10px + env(safe-area-inset-top)) 12px 10px;position:sticky;top:0;background:var(--bg);z-index:2;border-bottom:1px solid var(--line)}
    #communityLibrary h2{font:700 21px/1.1 var(--font);margin:0;letter-spacing:-.7px;flex:1}
    .lib-icon{display:block;width:20px;height:20px;flex:none}
    #communityLibrary .lib-round,.lib-more .lib-round{width:42px;flex:none;color:var(--muted)}
    #communityLibrary .lib-publish{padding:0 12px;background:var(--accent);color:var(--accent-ink);font-weight:700;border-radius:22px;min-height:38px}
    .lib-tools{margin:14px 16px 0;gap:10px}
    .lib-search{display:flex;align-items:center;flex:1;min-width:0;border-radius:14px;background:var(--surface-2);color:var(--muted);padding:0 12px}
    #communityLibrary .lib-search input{min-width:0;width:100%;border:none;background:none;padding:0 0 0 10px;height:46px;margin:0}
    .lib-search:focus-within{outline:1px solid var(--accent)}
    #communityLibrary .lib-search input:focus{outline:none}
    #communityLibrary .lib-tools .lib-round{background:var(--surface-2);height:46px;width:46px;border-radius:14px}
    .lib-nav{margin:6px 16px 0;gap:15px;justify-content:space-between;overflow:auto;scrollbar-width:none;border-bottom:1px solid var(--line)}
    #communityLibrary .lib-nav button{white-space:nowrap;color:var(--muted);border-radius:0;border-bottom:2px solid transparent;min-height:46px;font-size:clamp(12px,3.5vw,15px)}
    #communityLibrary .lib-nav button[aria-pressed=true]{color:var(--accent);border-color:currentColor}
    .lib-caption{margin:8px 16px;gap:8px;justify-content:space-between;color:var(--muted);font-size:13px;overflow-wrap:anywhere}
    #communityLibrary .lib-caption .bc-choice{width:auto;flex:none;margin:0;min-height:40px;color:var(--text);font-size:13px;padding:0 4px}
    .lib-rows{padding:0 14px calc(24px + env(safe-area-inset-bottom))}
    #communityLibrary article{padding:14px 14px 0;background:var(--surface);border:1px solid var(--line);border-radius:18px;margin:0 0 12px;overflow-wrap:anywhere}
    .lib-top{gap:12px}
    #communityLibrary .lib-art{width:62px;height:62px;position:relative;overflow:hidden;border-radius:13px;flex:none;color:white;background:var(--cover)}
    .lib-art>svg:first-child{position:absolute;width:100%;height:100%;inset:0}
    .lib-art .lib-icon{position:relative;background:#0a0c09c9;border:1px solid #ffffff50;padding:8px;width:36px;height:36px;border-radius:50%}
    .lib-info{flex:1;min-width:0}
    #communityLibrary article h3{font:700 18px/1.2 var(--font);letter-spacing:-.45px;color:var(--text);text-transform:none;margin:0}
    .lib-artist{color:var(--muted);font-size:14px;margin:3px 0 7px}
    .lib-meta{flex-wrap:wrap;gap:6px 11px;font:600 12px var(--numbers);color:var(--muted)}
    .lib-meta b{color:var(--accent)}
    #communityLibrary .lib-top .lib-round{align-self:flex-start;margin:-8px -10px 0 0!important}
    .lib-line{font-size:13px;color:var(--muted);gap:6px;flex-wrap:wrap;margin:6px 0}
    #communityLibrary .lib-line button{color:var(--text);font-size:13px;min-height:34px;max-width:100%;overflow-wrap:anywhere}
    .lib-foot{border-top:1px solid var(--line);gap:12px;min-height:50px}
    #communityLibrary .lib-foot button{font-size:13px}
    #communityLibrary .lib-foot button:first-child{margin-right:auto!important;color:var(--muted)}
    #communityLibrary .lib-foot .lib-round{margin-right:-8px!important}
    #communityLibrary .lib-foot [aria-pressed=true]{color:var(--accent)}
    .lib-parts{padding:8px 0 14px;font-size:14px}
    .lib-parts p{white-space:pre-line;color:var(--muted)}
    .lib-parts div{display:flex;justify-content:space-between;gap:8px;padding:7px 0}
    .lib-parts small{white-space:nowrap;color:var(--muted)}
    .lib-more{width:min(100%,440px);max-width:100%;max-height:85dvh;background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:18px;color:var(--text);overscroll-behavior:contain}
    @media(max-width:600px){.lib-more{margin:auto auto 0;border-radius:22px 22px 0 0;padding-bottom:calc(20px + env(safe-area-inset-bottom))}}
    .lib-more h2{font:700 19px var(--font);flex:1;margin:0;overflow-wrap:anywhere}
    .lib-more .lib-top{padding:0 4px 10px;border-bottom:1px solid var(--line);margin-bottom:6px}
    .lib-more>button,.lib-more>.bc-choice{width:100%;justify-content:flex-start;gap:14px;padding:0 10px;min-height:50px;font-size:16px}
    .lib-more>button svg{color:var(--muted)}
    .lib-more>.bc-choice{justify-content:space-between;border:none}
    .lib-more>button.danger,.lib-more>button.danger svg{color:var(--danger)}
    .lib-more small{display:block;color:var(--muted);line-height:1.5;margin:14px 10px}
    .lib-empty{padding:32px 12px;text-align:center;color:var(--muted)}
    @media(max-width:360px){#communityLibrary h2{font-size:18px}.lib-nav{gap:10px}.lib-foot{gap:6px}.lib-head{padding-inline:6px}}
  `)
  const paths={
    back:'M20 12H4m7-7-7 7 7 7',close:'M6 6l12 12M18 6 6 18',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    plus:'M12 5v14M5 12h14',more:'M4 12h.1M12 12h.1M20 12h.1',
    heart:'M12 21 3.5 12C-2 4 7 0 12 6c5-6 14-2 8.5 6Z',
    play:'M7 4 20 12 7 20Z',stop:'M5 5h14v14H5Z',
    save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    parts:'M3 6h18M3 12h13M3 18h8',lists:'M3 5h15M3 10h10M3 15h7m8-3v9m-4-4h8',
    link:'M10 14l4-4m-6 1-3 3a4 4 0 0 0 6 6l3-3m2-4 3-3a4 4 0 0 0-6-6l-3 3',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
    edit:'M4 16 17 3l4 4L8 20l-5 1Z',flag:'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
    remove:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0'
  }
  function icon(key,fill=false){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 24 24')
    svg.setAttribute('class','lib-icon')
    svg.setAttribute('aria-hidden','true')
    svg.innerHTML='<path stroke="currentColor" stroke-width="'+(key==='more'?4:1.8)+'" stroke-linecap="round" stroke-linejoin="round" fill="'+(fill?'currentColor':'none')+'" d="'+paths[key]+'"/>'
    return svg
  }
  function block(parent,style){
    const el=add(parent,'div','')
    el.className=style
    return el
  }
  function control(parent,key,label,fn,compact=false){
    const el=button(parent,compact?'':label,fn)
    el.prepend(icon(key))
    if(compact){el.className='lib-round';el.setAttribute('aria-label',label);el.title=label}
    return el
  }
  function actions(title){
    const panel=add(document.body,'dialog','')
    panel.className='lib-more'
    panel.setAttribute('aria-label',title)
    const head=block(panel,'lib-top')
    add(head,'h2',title)
    control(head,'close','Close menu',()=>panel.close(),true)
    panel.onclose=()=>panel.remove()
    panel.onkeydown=e=>e.stopPropagation()
    panel.showModal()
    function item(key,name,fn){
      const b=control(panel,key,name,()=>{panel.close();return fn()})
      if(key==='remove')b.className='danger'
    }
    return {panel,item}
  }
  function cover(el,id){
    const n=Array.from(id).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0)
    const [base,ink]=[['#374d1e','#ceff62'],['#403473','#c8a4ff'],['#853920','#ffb885'],['#13535b','#62e2de'],['#832e51','#ff95ba']][n%5]
    el.style.setProperty('--cover',base)
    const graphic=icon('parts')
    graphic.setAttribute('viewBox','0 0 64 64')
    graphic.innerHTML=Array.from({length:27},(_,i)=>'<ellipse cx="32" cy="32" rx="'+(8+i*1.6)+'" ry="'+(3+i*.86)+'" transform="rotate('+(n%180+i*3)+' 32 32)" fill="none" stroke="'+ink+'" stroke-width="1.25"/>').join('')
    el.prepend(graphic)
  }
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
  async function show(){
    const current=++revision
    if(!dialog.open)dialog.showModal()
    dialog.replaceChildren()
    dialog.scrollTop=0
    const head=block(dialog,'lib-head')
    control(head,'back','Close library',()=>dialog.close(),true)
    add(head,'h2','Community')
    control(head,'plus','Publish',publishSaved).className='lib-publish'
    const busy=add(dialog,'p','Loading songs…')
    busy.className='lib-empty'
    await connect()
    const home=()=>{single=creator=list=filter='';view='Newest';return show()}
    const lists=await get(table('lists').select('*').order('title'))
    const active=lists.find(x=>x.id===list)
    const [tracks,profiles,stats,mine,entries]=await Promise.all([
      single && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(single)
        ? get(db.rpc('bc_link',{link_id:single}).select('*,bc_verified(track)'))
        : get(table('tracks').select('*,bc_verified(track)').order('created',{ascending:false})),
      get(table('profiles').select('*')),get(db.rpc('bc_stats')),
      user?get(table('feedback').select('*')):[],
      list?get(table('entries').select('*').eq('list',list).order('added')):[]
    ])
    const names=new Map(profiles.map(p=>[p.id,p.name]))

    if(current!==revision)return
    busy.remove()
    control(head,'user','Profile settings',()=>{
      const {panel,item}=actions('Your profile')
    if(user && !user.is_anonymous)item("back",'Sign out',async()=>{await get(db.auth.signOut());await home()})
    if(!user || user.is_anonymous)add(panel,'small','Guest access stays in this browser. Clearing site data removes access to your uploads and setlists.').style.cssText='display:block;color:var(--muted);margin:10px 4px'
      item("edit",'Display name',async()=>{
        const name=(await sheet('Display name','Save',[['name','Public name',60,'',true]]))?.name
        if(name?.trim()){await identity();await get(table('profiles').upsert({id:user.id,name:name.trim()}));creator=user.id;list=single='';await show()}
      })

    },true)
    const tools=block(dialog,'lib-tools')
    const field=block(tools,'lib-search')
    field.append(icon('search'))
    const search=add(field,'input','')
    search.type='search'
    search.placeholder='Song, artist or creator'
    search.setAttribute('aria-label','Search songs')
    search.value=filter
    function setlists(){
      const {panel,item}=actions('Setlists')
      item("plus",'New setlist',async()=>{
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
    const menu=add(panel,'select','')
    menu.setAttribute('aria-label','Setlist')
    menu.add(new Option('Browse setlists',''))
    for(const l of lists)menu.add(new Option(l.title+' · '+l.visibility,l.id))
    menu.value=list
    menu.onchange=()=>{panel.close();list=menu.value;creator=single=filter='';view='Newest';show().catch(e=>notify(e.message))}
      if(active && active.owner===user?.id)item('remove','Delete setlist',async()=>{
        if(!await sheet('Delete setlist?','Delete',[],active.title+' will be removed. Published songs will remain.',true))return
        await get(table('lists').delete().eq('id',active.id));await home()
      })

    }
    control(tools,'lists','Setlists',setlists,true)
    const nav=block(dialog,'lib-nav')
    function tab(label,isActive,fn){
      button(nav,label,fn).setAttribute('aria-pressed',String(isActive))
    }
    const browsing=!creator&&!single&&!list
    tab('All songs',browsing&&view!=='Favorites'&&view!=='Trending',home)
    for(const name of ['Trending','Favorites'])tab(name,browsing&&view===name,()=>{
      single=creator=list=filter='';view=name;return show()
    })
    tab('My uploads',!!creator&&creator===user?.id,async()=>{
      if(!user)return notify('No uploads in this browser yet.')
      creator=user.id;single=filter=list='';view='Newest';await show()
    })
    const caption=block(dialog,'lib-caption')
    const count=add(caption,'span','')
    const sort=add(caption,'select','')
    sort.setAttribute('aria-label','Library order')
    const order=list?'Setlist order':'Newest'
    for(const v of [order,'Most used','Trending','Favorites'])sort.add(new Option(v,v===order?'Newest':v))
    sort.value=view
    const rows=block(dialog,'lib-rows')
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

      const source=active?.title || (creator?'Songs by '+(names.get(creator)||'BandClick member'):'')
      count.textContent=(source?source+' · ':'')+matches.length+(matches.length===1?' song':' songs')
      if(!matches.length)add(rows,'p',filter?'No songs match your search.':view==='Favorites'?'Tap a heart to save a favorite.':'No songs here yet.').className='lib-empty'
      for(const t of matches){
        const row=add(rows,'article','')
        const stat=metric.get(t.id),me=mine.find(m=>m.track===t.id)
        const top=block(row,'lib-top')
        let s
        try{s=score(t.score)}catch{}
        const art=button(top,'',()=>{
          if(!s)return
          if(play && play===preview){stopPlayback();return}
            if(play||role!=='solo')throw Error('Stop playback and leave the live session before previewing.')
            ensureAudio()
            startPlayback({...s,sections:[{...s.sections[0],bars:2}]},{countIn:0,fromBar:1,preview:true},nowMs()+150)
            recordUse({communityId:t.id})

          preview=play
          art.lastChild.replaceWith(icon('stop',true))
          art.setAttribute('aria-label','Stop preview')
          const timer=setInterval(()=>{
            if(!art.isConnected || play!==preview || !play){
              clearInterval(timer)
              art.lastChild.replaceWith(icon('play',true))
              art.setAttribute('aria-label','Preview 2 bars')
            }
          },150)
        })
        let preview=null
        art.className='lib-art'
        art.setAttribute('aria-label','Preview 2 bars')
        art.disabled=!s
        art.append(icon('play',true))
        cover(art,t.id)
        const info=block(top,'lib-info')
        const suffix=t.artist && [' — ',' – ',' - '].map(d=>d+t.artist).find(end=>t.title.toLowerCase().endsWith(end.toLowerCase()))
        const title=suffix?t.title.slice(0,-suffix.length):t.title
        add(info,'h3',title)
        if(t.artist)add(info,'div',t.artist).className='lib-artist'
        const meta=block(info,'lib-meta')
        if(s){
          add(meta,'b',s.bpm+' BPM')
          add(meta,'span',s.beats+'/'+s.den)
          add(meta,'span',s.sections.reduce((n,x)=>n+Number(x.bars),0)+' bars')
        }else add(meta,'span','Invalid arrangement')
        const line=block(row,'lib-line')
        add(line,'span','By')
        button(line,names.get(t.owner)||'BandClick member',()=>{creator=t.owner;single=filter=list='';view='Newest';return show()})
        if(t.bc_verified?.track)add(line,'span','✓ Verified')
        if(!t.listed)add(line,'span','· Unlisted')
        if(stat?.stars)add(line,'span','· ★ '+stat.stars)
        if(+stat?.plays)add(line,'span','· '+stat.plays+(+stat.plays===1?' player':' players'))
        const foot=block(row,'lib-foot')
        if(s){
          const parts=block(row,'lib-parts')
          parts.hidden=true
          if(t.description)add(parts,'p',t.description)
          for(const part of s.sections){
            const entry=add(parts,'div','')
            add(entry,'span',part.name)
            add(entry,'small',part.bars+(part.bars===1?' bar':' bars'))
          }
          const expand=control(foot,'parts','Arrangement',()=>{
            parts.hidden=!parts.hidden
            expand.setAttribute('aria-expanded',String(!parts.hidden))
          })
          expand.setAttribute('aria-expanded','false')
          control(foot,'save','Save copy',()=>{
            songs.push({...s,communityId:t.id,editedAt:Date.now()})
            if(!saveSongs()){songs.pop();throw Error('Browser storage full')}
            afterEdit()
            notify('Saved to My Songs')
          })
        }
        async function react(change){
          await identity()
          await get(table('feedback').upsert({track:t.id,owner:user.id,...change}))
          const offset=dialog.scrollTop
          await show()
          dialog.scrollTop=offset
        }

        if(t.listed){
          const heart=control(foot,'heart',me?.favorite?'Remove favorite':'Favorite',()=>react({favorite:!me?.favorite}),true)
          heart.setAttribute('aria-pressed',String(!!me?.favorite))
          if(me?.favorite)heart.firstChild.replaceWith(icon('heart',true))
        }
        control(top,'more','More actions for '+title,()=>{
          const {panel,item}=actions(title)
          item('link','Copy link',async()=>{
            await navigator.clipboard.writeText(location.origin+location.pathname+'?track='+t.id)
            notify('Link copied')
          })
          if(t.owner===user?.id){
            item('edit','Update arrangement',async()=>{
              if(dirty)throw Error('Save your edits first.')
              const updated=score(songs[editIdx])
              const values=await sheet('Update arrangement','Replace',details(t),
                'Replace '+t.title+' with '+updated.name+'? This clears verification.')
              if(!values)return
              const {artist,description}=values
              await get(table('tracks').update({title:updated.name,score:updated,artist,description}).eq('id',t.id))
              await show()
            })
          }
          if(t.listed){
            item('star','Rate '+(me?.rating||''),async()=>{
              const choices=[1,2,3,4,5].map(n=>[String(n),n+' ★'])
              const rating=(await sheet('Rate song','Save rating',[['rating','Stars',choices,String(me?.rating||'')]],t.title))?.rating
              if(/^[1-5]$/.test(rating))return react({rating:+rating})
            })
            item('flag','Report',async()=>{
              const reason=(await sheet('Report song','Send report',[['reason','What needs correcting?',500,'',true]],t.title))?.reason
              if(reason){await identity();await get(table('reports').insert({track:t.id,reason}));notify('Report submitted')}
            })
            if(user){
              const pick=add(panel,'select','')
              pick.add(new Option('Add to setlist',''))
              for(const l of lists.filter(l=>l.owner===user.id))pick.add(new Option(l.title,l.id))
              pick.onchange=()=>{if(!pick.value)return;panel.close();get(table('entries').insert({list:pick.value,track:t.id})).then(show).catch(e=>notify(e.message))}
              if(active?.owner===user.id&&ids.includes(t.id))item('remove','Remove from setlist',async()=>{
                await get(table('entries').delete().match({list,track:t.id}));await show()
              })
            }
          }
          if(t.owner===user?.id){
            item('remove','Unpublish',async()=>{
              if(await sheet('Unpublish song?','Unpublish',[],t.title+' will be removed from the library and all setlists.',true)){await get(table('tracks').delete().eq('id',t.id));await home()}
            })
          }
        },true)
      }
    }
    search.oninput=()=>{filter=search.value;render()}
    sort.onchange=()=>{view=sort.value;show().catch(e=>notify(e.message))}
    render()
  }
  // Local library. Browsing and editing must not depend on a network request.
  const editor=$('editor')
  const shelf=el('section',{id:'mySongs','aria-label':'Saved songs'})
  const tabs=el('div',{class:'songNav'})
  finderPanel.before(tabs,shelf)
  const myTab=button(tabs,'My Songs',()=>selectView(true))
  const editTab=button(tabs,'Editor',()=>selectView(false))
  button(tabs,'Community',show)
  const searchLocal=add(shelf,'input','')
  searchLocal.type='search'
  searchLocal.placeholder='Search saved songs'
  searchLocal.setAttribute('aria-label','Search saved songs')
  const caption=block(shelf,'localCaption')
  const count=add(caption,'span','')
  const order=add(caption,'select','')
  order.setAttribute('aria-label','Sort saved songs')
  for(const text of ['Recently edited','Song name','Tempo'])order.add(new Option(text,text))
  const results=block(shelf,'localResults')
  let expanded=songs[editIdx],localPreview
  function endSample(){
    if(localPreview && play===localPreview)stopPlayback()
    localPreview=null
  }
  function selectView(local){
    if(local && dirty && !confirmLeave())return
    if(local && dirty){loadDraft();renderEditor()}
    endSample()
    finderPanel.open=false
    editor.hidden=local
    shelf.hidden=!local
    myTab.setAttribute('aria-pressed',String(local))
    editTab.setAttribute('aria-pressed',String(!local))
    if(local){expanded=songs[editIdx];drawSongs()}
    else renderEditor()
    window.scrollTo(0,0)
  }
  function updateLocal(index,replacement){
    const next=songs.slice()
    if(replacement)next[index]=replacement
    else next.splice(index,1)
    if(!store.set('bc.songs',next))throw Error('Could not save. Check browser storage.')
    songs=next
    if(!replacement){
      if(settings.selected>index)settings.selected--
      else if(settings.selected===index)settings.selected=0
      if(editIdx>index)editIdx--
      editIdx=Math.min(editIdx,songs.length-1)
      saveSettings()
    }
    expanded=replacement||songs[editIdx]
    loadDraft();afterEdit();renderEditor();drawSongs()
  }
  function drawSongs(){
    results.replaceChildren()
    const q=searchLocal.value.trim().toLowerCase()
    const matches=songs.map((song,i)=>({song,i})).filter(({song})=>song.name.toLowerCase().includes(q))
    matches.sort(({song:a},{song:b})=>order.value==='Song name'?a.name.localeCompare(b.name):
      order.value==='Tempo'?a.bpm-b.bpm:(b.editedAt||0)-(a.editedAt||0))
    count.textContent=matches.length+(matches.length===1?' song':' songs')
    if(!matches.length)add(results,'p','No songs match your search.')
    for(const {song,i} of matches){
      const card=add(results,'article','')
      const row=block(card,'localRow')
      const art=button(row,'',()=>{
        if(play && play===localPreview){endSample();return}
        if(play||role!=='solo')throw Error('Stop playback and leave the live session before previewing.')
        ensureAudio()
        startPlayback({...song,sections:[{...song.sections[0],bars:2}]},{countIn:0,fromBar:1,preview:true},nowMs()+150)
        localPreview=play
        const playing=play
        art.lastChild.replaceWith(icon('stop',true))
        art.setAttribute('aria-label','Stop preview')
        const timer=setInterval(()=>{
          if(!art.isConnected||play!==playing||!play){
            clearInterval(timer)
            art.lastChild.replaceWith(icon('play',true))
            art.setAttribute('aria-label','Preview '+song.name)
          }
        },150)
      })
      art.className='lib-art'
      art.setAttribute('aria-label','Preview '+song.name)
      art.append(icon('play',true))
      cover(art,song.communityId||song.name.split(/\s+[—–-]\s+/)[0])
      const info=button(row,'',()=>{
        expanded=expanded===song?null:song
        for(const entry of results.children){
          const selected=entry===card && expanded===song
          entry.lastChild.hidden=!selected
          entry.querySelector('.localTitle').setAttribute('aria-expanded',String(selected))
          entry.querySelector('.localEdit').hidden=!selected
        }
      })
      info.className='localTitle'
      info.setAttribute('aria-expanded',String(expanded===song))
      const [title,...artist]=song.name.split(/\s+[—–-]\s+/)
      add(info,'strong',title)
      if(artist.length)add(info,'span',artist.join(' — '))
      const meta=add(info,'span','')
      meta.className='localMeta'
      add(meta,'b',song.bpm+' BPM')
      add(meta,'span',song.beats+'/'+song.den)
      const bars=song.sections.reduce((sum,part)=>sum+Number(part.bars),0)
      add(meta,'span',bars+(bars===1?' bar':' bars'))
      const edit=button(row,'Edit',()=>{editIdx=i;loadDraft();selectView(false)})
      edit.className='localEdit'
      edit.hidden=expanded!==song
      const commands=block(card,'localCommands')
      commands.hidden=expanded!==song
      control(commands,'edit','Rename',async()=>{
        const v=await sheet('Rename song','Save',[['name','Song name',120,song.name,true]])
        if(v)updateLocal(i,{...song,name:v.name,editedAt:Date.now()})
      })
      const duplicate=button(commands,'Duplicate',()=>{
        const copy={...clone(song),name:song.name+' copy',editedAt:Date.now()}
        searchLocal.value=''
        updateLocal(songs.length,copy)
      })
      const glyph=icon('parts')
      glyph.firstChild.setAttribute('d','M9 9h12v12H9zM5 15H3V3h12v2')
      duplicate.prepend(glyph)
      const publish=button(commands,'Publish',()=>publishSaved(i))
      const up=icon('save')
      up.firstChild.setAttribute('d','M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5')
      publish.prepend(up)
      const del=control(commands,'remove','Delete',async()=>{
        if(await sheet('Delete song?','Delete',[],song.name+' will be removed from this browser.',true))updateLocal(i,null)
      })
      del.disabled=songs.length<2
    }
  }
  searchLocal.oninput=drawSongs
  order.onchange=drawSongs
  dialog.addEventListener('close',()=>{if(!shelf.hidden)drawSongs()})
  $('newSong').addEventListener('click',()=>{if(!shelf.hidden)selectView(false)})
  document.querySelector('[data-tab="songs"]').addEventListener('click',()=>{
    if(!dirty)selectView(true)
  })
  document.querySelectorAll('#tabs button').forEach(b=>b.addEventListener('click',endSample))
  add(document.head,'style',`
    #editor[hidden],#mySongs [hidden],#mySongs[hidden]{display:none!important}
    .songNav,.localCaption,.localRow,.localCommands,.localMeta{display:flex;align-items:center}
    .songNav{border-bottom:1px solid var(--line);margin:-10px 0 16px}
    .songNav button,#mySongs button{margin:0!important;padding:0;background:none}
    .songNav button{flex:1;border-radius:0;font-size:14px;color:var(--muted);min-height:46px;border-bottom:2px solid transparent}
    .songNav button[aria-pressed=true]{color:var(--accent);border-color:currentColor}
    #mySongs input[type=search]{width:100%;height:44px;background:var(--surface-2);color:var(--text);border:1px solid var(--line);border-radius:13px;padding:0 14px;font:16px var(--font)}
    .localCaption{justify-content:space-between;color:var(--muted);font-size:13px;margin:3px 0}
    .localCaption .bc-choice{width:auto;border:0;font-size:13px;padding-right:4px!important}
    #mySongs article{border-radius:18px;border:1px solid var(--line);background:var(--surface);margin-bottom:10px;padding:0 12px}
    .localRow{gap:12px;min-height:90px}
    #mySongs .lib-art{position:relative;overflow:hidden;flex:none;width:56px;height:56px;display:grid;place-items:center;background:var(--cover);border-radius:13px}
    #mySongs .localTitle{flex:1;min-width:0;text-align:left;display:grid;gap:3px;padding:12px 0;color:var(--muted);font:14px var(--font);overflow-wrap:anywhere}
    .localTitle strong{font-size:17px;color:var(--text)}
    .localTitle[aria-expanded=false] strong:after{content:'⌄';float:right;color:var(--muted)}
    .localMeta{gap:4px 10px;flex-wrap:wrap;font:600 12px var(--numbers);margin-top:3px}
    .localMeta b,.localCommands button:nth-child(3){color:var(--accent)}
    #mySongs .localEdit{background:var(--accent);color:var(--accent-ink);font-weight:700;font-size:14px;align-self:flex-start;min-height:36px;padding:0 14px;margin-top:14px!important}
    .localCommands{border-top:1px solid var(--line);padding:8px 0}
    .localCommands button{display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:12px;min-height:54px}
    .localCommands button:last-child{color:var(--danger)}
    @media(max-width:370px){.localRow{gap:8px}#mySongs .lib-art{width:44px;height:44px}.localMeta{gap:4px;font-size:11px}#mySongs .localEdit{padding:0 9px}.localCommands button{font-size:11px}}
  `)

  if(single)setTimeout(()=>open.click(),0)
  return song=>{
    if(db&&user&&song.communityId)table('feedback').upsert({track:song.communityId,owner:user.id,used:new Date().toISOString()}).then(()=>{},()=>{})
  }
})()

