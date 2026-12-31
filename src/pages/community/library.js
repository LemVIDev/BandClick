  async function show(sample=false){
    const demo = sample === true
    const current=++revision
    if(demo){dialog.classList.add('tourDemo');dialog.show()}
    if(!dialog.open)dialog.showModal()
    dialog.replaceChildren()
    dialog.scrollTop=0
    const head=block(dialog,'lib-head')
    control(head,'back','Close library',()=>dialog.close(),true)
    add(head,'h2','Community')
    control(head,'plus','Publish',publishSaved).className='lib-publish'
    const busy=add(dialog,'p','Loading songs…')
    busy.className='lib-empty'
    if(!demo)await connect()
    const home=()=>{single=creator=list=filter='';view='Newest';return show()}
    const lists=demo?[]:await get(table('lists').select('*').order('title'))
    const active=lists.find(x=>x.id===list)
    const [tracks,profiles,stats,mine,entries]=demo?
      [[{title:'Sample song',id:'demo',listed:true,owner:'sample',score:clone(SAMPLE)}],[],[],[],[]]:await Promise.all([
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
      const {panel}=actions('Community account')
      panel.classList.add('accountMenu')
      const guest=!user || user.is_anonymous
      const handle=user?.email?.endsWith(accountDomain)?user.email.slice(0,-accountDomain.length):''
      const publicName=names.get(user?.id)?.trim()
      const identityRow=block(panel,'accountIdentity')
      const avatar=block(identityRow,'accountAvatar')
      avatar.setAttribute('aria-hidden','true')
      const name=publicName || handle
      if(name)avatar.textContent=name.split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase()
      else avatar.append(icon('user'))
      const info=block(identityRow,'')
      add(info,'strong',name || (guest?'Guest':'BandClick member'))
      add(info,'span',guest?'Guest profile':handle?'@'+handle:'Signed in')
      const rows=block(panel,'accountRows')
      const row=(key,label,fn)=>control(rows,key,label,()=>{panel.close();return fn()})
      if(guest){
        row('user','Create account',()=>account(true,home,publicName))
        row('login','Sign in',()=>account(false,home))
      }
      row('edit','Display name',async()=>{
        const name=(await sheet('Display name','Save',[['name','Public name',60,publicName||'',true]]))?.name
        if(name?.trim()){await identity();await get(table('profiles').upsert({id:user.id,name:name.trim()}));creator=user.id;list=single='';await show()}
      })
      if(handle)row('lock','Set password',async()=>{
        const fields=await sheet('Set password','Save',[['password','New password',128,'',true],['confirmPassword','Confirm password',128,'',true]],'Use at least 8 characters.')
        if(!fields)return
        await get(db.auth.updateUser({password:fields.password}))
        await notify('Password saved.')
      })
      if(guest)add(panel,'small','Create an account on this device to keep your uploads and setlists when you switch devices or clear app data.')
      else control(panel,'logout','Sign out',async()=>{
        panel.close()
        await get(db.auth.signOut())
        await home()
      }).className='signOut'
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
      const matches=demo?tracks:tracks.filter(t=>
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
        const average=Number(stat?.stars)
        const stars=average?'★ '+average.toFixed(1)+' / 5':''
        async function rateSong(){
          const choices=[1,2,3,4,5].map(n=>[String(n),n+' ★'])
          const message=stars?'Average '+stars:'Be the first to rate this song.'
          const rating=(await sheet('Rate song','Save rating',[['rating','Your rating',choices,String(me?.rating||'')]],message))?.rating
          if(/^[1-5]$/.test(rating))return react({rating:+rating})
        }
        if(t.listed){
          button(row,stars||'☆ Rate song',rateSong).style.cssText='color:var(--accent);font-size:14px'
        }
        const line=block(row,'lib-line')
        add(line,'span','By')
        button(line,names.get(t.owner)||'BandClick member',()=>{creator=t.owner;single=filter=list='';view='Newest';return show()})
        if(t.bc_verified?.track)add(line,'span','✓ Verified')
        if(!t.listed)add(line,'span','· Unlisted')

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
            item('star','Rate song',rateSong)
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
