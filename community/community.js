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
        script.onload=resolve
        script.onerror=()=>reject(Error('Cannot load Supabase. Check your connection.'))
        document.head.append(script)
      })
      db=window.supabase.createClient(BC_CONFIG.url,BC_CONFIG.key)
    }
    user=(await get(db.auth.getSession())).session?.user
    const auth=()=>{if(!user)throw Error('Sign in first.')}
    const home=()=>{single=creator=list=filter='';view='Newest';return show()}
    button(dialog,'All songs',home)
    if(!user){
      const email=add(dialog,'input','')
      email.type='email'
      email.placeholder='Email'
      const password=add(dialog,'input','')
      password.type='password'
      password.placeholder='Password'
      for(const [label,method] of [['Sign in','signInWithPassword'],['Create account','signUp']]){
        button(dialog,label,async()=>{
          const result=await get(db.auth[method]({email:email.value.trim(),password:password.value}))
          if(!result.session)alert('Check your email to confirm your account before signing in.')
          await show()
        })
      }
    }else{
      button(dialog,'Sign out',async()=>{await get(db.auth.signOut());await home()})
      button(dialog,'My profile',async()=>{
        const name=prompt('Public creator name')
        if(name?.trim()){await get(table('profiles').upsert({id:user.id,name:name.trim()}));creator=user.id;list=single='';await show()}
      })
      button(dialog,'Copy my team ID',()=>navigator.clipboard.writeText(user.id))
      button(dialog,'New setlist',async()=>{
        const title=prompt('Setlist name')
        if(!title)return
        const visibility=prompt('Enter private, public or team','private')
        if(!visibility)return
        await get(table('lists').insert({title,visibility}))
        await home()
      })
    }
    const lists=await get(table('lists').select('*').order('title'))
    const active=lists.find(x=>x.id===list)
    const menu=add(dialog,'select','')
    menu.setAttribute('aria-label','Setlist')
    menu.add(new Option('Browse setlists and teams',''))
    for(const l of lists)menu.add(new Option(l.title+' · '+l.visibility,l.id))
    menu.value=list
    menu.onchange=()=>{list=menu.value;creator=single=filter='';view='Newest';show().catch(e=>alert(e.message))}
    if(active){
      add(dialog,'h3',active.title)
      if(active.owner===user?.id && active.visibility==='team'){
        button(dialog,'Add team member',async()=>{
          const member=prompt('Paste their team ID')
          if(member){await get(table('members').insert({list,member}));await show()}
        })
        for(const m of await get(table('members').select('*').eq('list',list))){
          button(dialog,'Remove '+m.member.slice(0,8),async()=>{
            if(confirm('Remove '+m.member+'?')){await get(table('members').delete().match(m));await show()}
          })
        }
      }
    }
    if(user && (!list || (active?.owner===user.id && active.visibility==='team'))){
      const target=list?'team':'public'
      button(dialog,'Publish saved song to '+target,async()=>{
        if(dirty)throw Error('Save changes in the editor first.')
        const s=score(songs[editIdx])
        const artist=prompt('Artist for '+s.name)
        if(artist===null||!confirm('Publish '+s.name+' to '+(active?.title||'everyone')+'?'))return
        await get(table('tracks').insert({score:s,title:s.name,artist,team:list||null}))
        await show()
      })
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
      get(table('tracks').select('*,bc_verified(track)').order('created',{ascending:false})),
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
        (!single||single===t.id)&&(!creator||creator===t.owner)&&
        (list?ids.includes(t.id)||t.team===list:!t.team||single===t.id)&&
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
        button(row,names.get(t.owner)||'BandClick member',()=>{creator=t.owner;single=filter='';return show()})
        let s
        try{s=score(t.score)}catch{add(row,'p','Invalid arrangement')}
        if(s){
          add(row,'p',s.bpm+' BPM · '+s.beats+'/'+s.den+' · '+(stat?.stars||'–')+' ★ · '+(stat?.plays||0)+' players')
          const preview=add(row,'details','')
          add(preview,'summary','Arrangement')
          add(preview,'p',s.sections.map(x=>x.name+' × '+x.bars).join(' → '))
          button(row,'Save a copy',()=>{
            songs.push({...s,communityId:t.id})
            if(!saveSongs()){songs.pop();throw Error('Browser storage full')}
            afterEdit()
            alert('Saved to My Songs')
          })
        }
        button(row,'Copy link',()=>navigator.clipboard.writeText(location.origin+location.pathname+'?track='+t.id))
        async function react(change){
          auth()
          await get(table('feedback').upsert({track:t.id,owner:user.id,...change}))
          await show()
        }
        button(row,me?.favorite?'♥ Saved':'♡ Favorite',()=>react({favorite:!me?.favorite}))
        button(row,'Rate '+(me?.rating||''),()=>{
          auth()
          const rating=prompt('Stars from 1 to 5')
          if(/^[1-5]$/.test(rating))return react({rating:+rating})
        })
        button(row,'Report',async()=>{
          auth()
          const reason=prompt('What needs correcting?')
          if(reason){await get(table('reports').insert({track:t.id,reason}));alert('Report submitted')}
        })
        if(user){
          const pick=add(row,'select','')
          pick.add(new Option('Add to setlist',''))
          for(const l of lists.filter(l=>l.owner===user.id&&!t.team))pick.add(new Option(l.title,l.id))
          pick.onchange=()=>{if(pick.value)get(table('entries').insert({list:pick.value,track:t.id})).then(show).catch(e=>alert(e.message))}
          if(active?.owner===user.id&&ids.includes(t.id))button(row,'Remove from setlist',async()=>{
            await get(table('entries').delete().match({list,track:t.id}));await show()
          })
          if(t.owner===user.id)button(row,'Unpublish',async()=>{
            if(confirm('Remove this publication from all setlists?')){await get(table('tracks').delete().eq('id',t.id));await home()}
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
