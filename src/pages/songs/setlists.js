
  const mix2=Object.assign({click:85,voice:90,backing:70,speed:100,name:'',instrument:'Everyone'},store.get('bc.mixer',{}))
  const saveMix=()=>store.set('bc.mixer',mix2)
  const roles2=['Everyone','Vocals','Guitar','Bass','Keys','Drums','Other']
  const buses={}
  function bus(kind){
    if(!buses[kind]){const b=ctx.createGain();b.gain.value=mix2[kind]/100;b.connect(ctx.destination);buses[kind]=b}
    return buses[kind]
  }
  function partOptions(s){
    const box=node2('details','','partExtra')
    box.append(node2('summary','Timing, notes & cues'+(s.bpm||s.beats||s.cue||s.note?'  •':'')))
    const grid=node2('div','','two');box.append(grid)
    for(const [key,label,min,max] of [['bpm','BPM',20,400],['beats','Beats per bar',1,32],['note','Stage note'],['cue','Spoken cue']]){
      const l=node2('label',label),i=node2('input');i.type=min?'number':'text';i.placeholder=min?'Inherit':key==='cue'?'Drums in':'Reminder'
      if(min){i.min=min;i.max=max}else i.maxLength=100
      i.value=s[key]??''
      i.oninput=()=>{if(!i.value)delete s[key];else s[key]=min?Math.max(min,Math.min(max,Math.round(+i.value))):i.value;markDirty()}
      i.onchange=()=>i.value=s[key]??''
      l.append(i);(min?grid:box).append(l)
    }
    const den=choose(grid,'Note value',['Inherit','1','2','4','8','16'],()=>{if(+den.value)s.den=+den.value;else delete s.den;markDirty()})
    den.value=String(s.den||'Inherit')
    const r=choose(grid,'Cue for',roles2,()=>{s.forRole=r.value;markDirty()})
    r.value=s.forRole||roles2[0]
    box.append(node2('small','Notes and cues are shared with the band during playback. Community copies omit them.'))
    return box
  }
  put($('tab-play'),`<details class="suite" id="gig"><summary>Live setlist</summary><p id="gigHint">Add songs in performance order.</p>
  <div id="lineup"></div>
  <div class="two"><button id="enqueue">+ Add songs</button><button id="nextSong">Next song →</button></div>
  <button id="runGig" class="wide go">▷ Play setlist</button>
  <small>Play setlist starts from the top. Each gap runs before the next count-in. Stop cancels automatic playback.</small></details>
  <details class="suite" id="practice"><summary>Practice & backing track</summary>
  <div class="trackCard">
    <div class="trackRow"><span class="trackMark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
    <div class="trackMeta"><strong id="trackName">No backing track</strong><span role="status" id="audioInfo">Audio files up to 32 MB</span></div></div>
    <input type="file" id="backFile" accept="audio/*" hidden>
    <div class="two"><button id="chooseTrack">Choose audio</button><button id="clearTrack" disabled>Remove</button></div>
  </div>
  <div id="trackTools" hidden>
    <label for="offset2">First downbeat <span>seconds</span></label>
    <div class="beatStep">
      <button id="beatEarlier" aria-label="Subtract 0.1 seconds">−0.1</button>
      <button id="fineEarlier" aria-label="Subtract 0.01 seconds">−0.01</button>
      <input type="number" step=".01" inputmode="decimal" min="0" id="offset2" value="0.00">
      <button id="fineLater" aria-label="Add 0.01 seconds">+0.01</button>
      <button id="beatLater" aria-label="Add 0.1 seconds">+0.1</button>
    </div>
    <small>Set the time of beat one in the recording. A higher value skips more of the intro.</small>
    <button class="wide" id="testTrack">▷ Preview start · 4s</button>
    <label>Track volume <b id="trackLevel"></b><input type="range" min="0" max="100" id="trackVol"></label>
  </div>
  <label>Practice speed <b id="speedLabel"></b><input type="range" id="speed2" min="50" max="100" step="1"></label>
  <small>Timing changes apply on the next start. Slower playback also lowers pitch.</small>
  <button class="wide" id="shareTrack" hidden>Share with band</button>
  <small id="shareHint">Audio stays on this device until you share it.</small></details>`,$('songSections'))
  put($('tab-band'),`<details id="mix" class="suite"><summary>My audio mix</summary></details>
  <details id="pedals" class="suite"><summary>Foot pedal & keyboard</summary><p>Space starts or stops. Left and right change parts. Page Up and Page Down change songs. MIDI notes 60–64 use the same order.</p><button id="midiBtn">Enable MIDI</button><p id="midiState"></p></details>`,$('tourAgain'))
  for(const name of ['click','voice','backing']){
    const l=node2('label'),i=node2('input'),v=node2('span')
    l.append(v,i);i.type='range';i.min=0;i.max=100;i.value=mix2[name]
    const refresh=()=>v.textContent=name[0].toUpperCase()+name.slice(1)+'  ·  '+i.value+'%'
    i.oninput=()=>{refresh();mix2[name]=+i.value;saveMix();if(buses[name])buses[name].gain.value=i.value/100}
    if(name==='backing'){i.id='mixBacking';i.addEventListener('input',()=>refreshTrack())}
    refresh();$('mix').append(l)
  }
  $('speed2').value=mix2.speed
  $('speed2').oninput=()=>{mix2.speed=+$('speed2').value;$('speedLabel').textContent=mix2.speed+'%';saveMix()}
  $('speed2').oninput()
  const queue2=store.get('bc.gig',[])
  const gapSeconds=v=>Math.min(300,Math.max(2,Math.round(Number(v)||5)))
  const savedGaps=store.get('bc.gaps',[])
  const gaps=queue2.map((_,i)=>gapSeconds(savedGaps?.[i]))
  let queuePos=-1
  function finishSong(p){
    if(p!==play)return
    const advance=p.request2.o.setlist && role!=='member' && queuePos>=0 &&
      queue2[queuePos]===currentSong().gigId && queuePos+1<queue2.length
    stopPlayback()
    if(advance)selectGig(queuePos+1,true,true,gaps[queuePos])
  }
  function selectGig(i,run=false,auto=false,gap=0){
    if(role==='member'||!queue2.length||dirty||preparingTrack)return toast2('Check the setlist, track readiness and unsaved edits.')
    const pos=(queue2.length+i)%queue2.length
    const index=songs.findIndex(s=>s.gigId===queue2[pos])
    if(index<0)return toast2('That song was removed.')
    if(play){stopPlayback();sendStop()}
    queuePos=pos
    setMode('songs');$('songSelect').value=index;$('songSelect').dispatchEvent(new Event('change',{bubbles:true}))
    drawGig();if(run)startFrom(1,undefined,auto,gap)
  }
  function moveGig(from,to){
    if(to<0||to>=queue2.length)return
    const order=queue2.map((_,i)=>i)
    for(const list of [order,queue2,gaps])list.splice(to,0,...list.splice(from,1))
    queuePos=order.indexOf(queuePos)
    drawGig()
  }
  function drawGig(){
    const list=$('lineup');list.replaceChildren()
    $('gigHint').textContent=queue2.length?queue2.length+' song'+(queue2.length===1?'':'s')+' · Drag to reorder. Tap a title to select.':'Choose songs from My Songs to get started.'
    $('runGig').disabled=$('nextSong').disabled=!queue2.length||role==='member'
    queue2.forEach((id,i)=>{
      const song=songs.find(s=>s.gigId===id)
      const [name,artist]=(song?.name||'Removed').split(' — ')
      const item=node2('div','','gigRow'),row=node2('div','','gigSong')
      list.append(item);item.append(row)
      const grip=act(row,'⠿',()=>toast2('Drag to reorder or use the up and down arrow keys.'),'grip5')
      grip.setAttribute('aria-label','Move '+name)
      grip.onkeydown=e=>{
        if(!['ArrowUp','ArrowDown'].includes(e.key))return
        e.preventDefault();e.stopPropagation()
        const to=i+(e.key==='ArrowUp'?-1:1)
        moveGig(i,to);list.children[to]?.querySelector('.grip5').focus()
      }
      enableSectionDrag(grip,item,moveGig)
      const title=act(row,(i+1)+' · '+name,()=>selectGig(i),'gigTitle')
      title.setAttribute('aria-pressed',i===queuePos)
      if(song)title.append(node2('small',[artist,song.bpm+' BPM'].filter(Boolean).join(' · ')))
      act(row,'×',()=>{
        queue2.splice(i,1);gaps.splice(i,1)
        if(i===queuePos)queuePos=-1;else if(i<queuePos)queuePos--
        drawGig()
      }).setAttribute('aria-label','Remove '+name+' from setlist')
      if(i<queue2.length-1){
        const label=node2('label','Gap','gigGap'),field=node2('input')
        field.type='number';field.inputMode='numeric';field.min=2;field.max=300;field.value=gaps[i]
        field.setAttribute('aria-label','Seconds after '+name)
        field.onchange=()=>{field.value=gaps[i]=gapSeconds(field.value);store.set('bc.gaps',gaps)}
        label.append(field,'sec');item.append(label)
      }
    })
    store.set('bc.gig',queue2);store.set('bc.gaps',gaps)
  }
  $('runGig').onclick=()=>selectGig(0,true,true)
  $('enqueue').onclick=()=>{
    if(role==='member')return toast2('Only the host can edit the live setlist.')
    const d=sheet5('My Songs','Select songs in the order you want to add them.')
    d.id='gigPicker'
    d.setAttribute('aria-label','Add songs to live setlist')
    const search=node2('input'),list=node2('div','','gigResults'),actions=node2('div','','two')
    search.type='search';search.placeholder='Search by song or artist'
    search.setAttribute('aria-label',search.placeholder)
    d.append(search,list,actions)
    const selected=new Set()
    act(actions,'Cancel',()=>d.close())
    const add=act(actions,'Add songs',()=>{
      if(role==='member'||!selected.size)return
      const picks=[...selected]
      if(picks.some(song=>!songs.includes(song))){d.close();return toast2('Library changed. Choose songs again.')}
      const fresh=picks.filter(song=>!song.gigId)
      for(const song of fresh)song.gigId=crypto.randomUUID()
      if(fresh.length&&!saveSongs()){
        for(const song of fresh)delete song.gigId
        d.querySelector('p').textContent='Unable to save. Check device storage.'
        return
      }
      if(draft&&fresh.includes(songs[draftIdx]))draft.gigId=songs[draftIdx].gigId
      for(const song of picks){queue2.push(song.gigId);gaps.push(5)}
      drawGig();d.close()
    },'go')
    function refresh(){
      const order=[...selected]
      add.disabled=!order.length
      add.textContent=order.length?'Add '+order.length+(order.length===1?' song':' songs'):'Add songs'
      for(const [song,button] of rows){
        const i=order.indexOf(song)
        button.setAttribute('aria-pressed',i>=0)
        button.lastChild.textContent=i<0?'+':String(i+1)
      }
    }
    const rows=new Map()
    function filter(){
      const term=search.value.trim().toLowerCase()
      list.replaceChildren();rows.clear()
      for(const song of songs){
        if(!song.name.toLowerCase().includes(term))continue
        const btn=act(list,'',()=>{
          if(selected.has(song))selected.delete(song);else selected.add(song)
          refresh()
        })
        const [name,...artist]=song.name.split(' — ')
        const title=node2('span',name)
        title.append(node2('small',[...artist,song.bpm+' BPM'].join(' · ')))
        btn.append(title,node2('b'))
        rows.set(song,btn)
      }
      if(!rows.size)list.append(node2('p','No matching songs.'))
      refresh()
    }
    search.oninput=filter
    filter()
  }
  $('gig').ontoggle=drawGig;$('nextSong').onclick=()=>selectGig(queuePos+1)
  const nextGig=act(q('.stage-head'),'Next song',()=>selectGig(queuePos+1,true,!!play?.request2.o.setlist))
  nextGig.id='gigNext';nextGig.hidden=true
  const lock2=act(q('.stage-head'),'Lock',()=>{
    const on=$('stage').classList.toggle('locked')
    lock2.textContent=on?'Unlock':'Lock'
    for(const e of $('stage').children)if(!e.classList.contains('stage-head'))e.inert=on
    nextGig.disabled=$('stClose').disabled=on
  })
  lock2.id='stageLock'
  put($('stPart').parentNode,'<span id="stageMemo"></span>')
