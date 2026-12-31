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
  async function selectView(local){
    if(local && dirty && !await confirmLeave())return
    if(local && dirty){loadDraft();renderEditor()}
    endSample()
    finderPanel.open=false
    find.hidden=local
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
    if(replacement && backing && backing.song===songs[index])backing.song=replacement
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
        const v=await sheet('Rename song','Save',[['name','Song name',120,song.name,true]],songNameHint)
        if(v)updateLocal(i,{...song,name:v.name,editedAt:Date.now()})
      })
      const duplicate=button(commands,'Duplicate',()=>{
        const copy={...clone(song),gigId:crypto.randomUUID(),name:song.name+' copy',editedAt:Date.now()}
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
  $('newSong').addEventListener('click',async function(){
    this.disabled=true
    try{
      const values=await sheet('New song','Create song',[['name','Song name',120,'',true]],songNameHint)
      if(!values || (dirty && !await confirmLeave()))return
      const song={name:values.name,bpm:120,beats:4,den:4,sub:1,accent:'2111',
        sections:[{name:'Intro',bars:4},{name:'Verse',bars:8}],editedAt:Date.now()}
      if(!store.set('bc.songs',[...songs,song])){
        await sheet('Could not save',null,[],'Check available storage and try again.')
        return
      }
      songs.push(song)
      editIdx=songs.length-1
      loadDraft()
      afterEdit()
      selectView(false)
    }finally{
      this.disabled=false
    }
  })
  document.querySelector('[data-tab="songs"]').addEventListener('click',()=>{
    if(!dirty)selectView(true)
  })
  document.querySelectorAll('#tabs button').forEach(b=>b.addEventListener('click',endSample))
