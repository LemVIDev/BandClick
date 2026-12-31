  const tips5=[
    'Choose your tuning. Start the microphone and pluck one string. Tune up if flat or down if sharp. Manual locks onto the string you tap. Tap a peg to hear it.',
    'Play a steady section for 12 seconds or import your recording. Check the likely key by ear. If 160 feels fast, try 80 BPM.',
    'Pick an instrument, root and chord type. Tap a shape to hear it. × means muted, 0 means open. Swipe the fretboard to explore higher positions.',
    'Pick a scale and tap notes to listen. Start slowly with the practice metronome and increase the tempo as you get comfortable.',
    'Transpose changes key. Capo keeps the original sound with different shapes. For example, play C at fret 2 to sound D. Easy Chords ranks positions by common open shapes.',
    'Choose Note to identify one pitch or Chord to identify a chord type. Each quiz has ten randomized questions. Listen again repeats the same sound. Each difficulty keeps its own score. Grades are A for 90% or more, B for 80%, C for 70%, D for 60% and F below 60%.',
    'Choose a key to see suggested chords. Tap to add, drag the grip to reorder and set beats for each chord. Change the key to add other chords. Save by name.',
    'Tap a key to see related chords. Move clockwise by fifths. Select a degree to hear its chord and explore the notes.',
    'Select Songs for an arrangement or Metronome for a steady pulse. Set the count-in and tap Start. Tap a part to start there.',
    'Open Editor, set the tempo and meter, then add parts. In 4/4 an eight-bar verse lasts 32 beats. Save your changes before switching songs.',
    'Host a session or join by QR or code. When everyone is ready, the host starts playback. Adjust speaker timing under Settings.'
  ]
  const topics5=[...utilities.map(u=>u[0]),'Play','Song editor','Band sessions']
  function sheet5(title,body){
    const d=node2('dialog','','sheet5');document.body.append(d)
    d.append(node2('h2',title),node2('p',body))
    d.onclose=()=>d.remove()
    let y
    d.ontouchstart=e=>{y=e.touches[0].clientY}
    d.ontouchend=e=>{if(!d.scrollTop&&e.changedTouches[0].clientY-y>85)d.close()}
    d.showModal();return d
  }
  function explain5(i){
    const d=sheet5(topics5[i],tips5[i]);act(d,'Got it',()=>d.close(),'wide go')
  }
  function help5(p,i){
    const h=p.querySelector('h2')||p
    const b=act(h,'ⓘ',()=>explain5(i),'info5')
    b.setAttribute('aria-label','Help for '+topics5[i])
    if(!i)act(h,'⛶',()=>toolTab.classList.toggle('full5'),'info5').setAttribute('aria-label','Toggle fullscreen')
  }
  function welcome5(){
    const d=node2('dialog','','welcome5')
    d.setAttribute('aria-label','Welcome to BandClick')
    const hero=node2('div','','welcomeHero')
    const mark=node2('div','','welcomeMark')
    mark.setAttribute('aria-hidden','true')
    ;[20,52,84,40,64,22].forEach((height,i)=>{
      const bar=node2('i')
      bar.style.height=height+'%'
      bar.style.animationDelay=i*65+'ms'
      mark.append(bar)
    })
    hero.append(mark,node2('span','Welcome to'),node2('h1','BandClick'),node2('p','One band. One click.'))
    const choices=node2('div','','welcomeChoices')
    choices.append(node2('strong','Want a quick tour?'),node2('p','3 short videos · 1 min 43 sec'))
    function dismiss(){
      store.set('bc.tourDone',true)
      d.close()
    }
    act(choices,'Show me how',()=>{dismiss();intro5()},'go')
    const skip=act(choices,'Skip for now',dismiss)
    const note=node2('small','You can watch later in Settings.')
    note.id='welcomeReplayHint'
    note.append(node2('span','Help & about → Replay tutorial'))
    skip.setAttribute('aria-describedby',note.id)
    choices.append(note)
    d.append(hero,choices)
    d.oncancel=dismiss
    d.onclose=()=>d.remove()
    document.body.append(d)
    d.showModal()
  }
  function intro5(i=0,muted=false){
    const titles=['Host a session','Make a song click track','Import a Google screenshot']
    const steps=[
      'In Band, tap Host online session. Other players can scan your QR code or enter the four letters and tap Join. Start from Play.',
      'In Songs, tap +. Set tempo and meter in Editor, adjust parts and bars, then tap Save song. On Play, select the song and tap Start.',
      'Search Google for "song name" by "artist" bpm and bars per part. Capture the table. Open Songs → Song finder → Import screenshot and verify the bar counts before adding the song.'
    ]
    const media=[
      {poster:'@assets/posters/Host.jpg',name:'Host'},
      {poster:'@assets/posters/Click-Track.jpg',name:'Click-Track'},
      {poster:'@assets/posters/Import.jpg',name:'Import'}
    ][i]
    const d=node2('dialog','','sheet5 guide5')
    d.setAttribute('aria-label',titles[i])
    const header=node2('div','','guideHead')
    header.append(node2('strong',titles[i]))
    const finish=()=>{video.pause();store.set('bc.tourDone',true);d.close()}
    const skip=act(header,'Skip',finish)
    skip.setAttribute('aria-label','Skip tutorial')
    const video=node2('video')
    video.playsInline=true
    video.preload='none'
    video.poster='data:image/jpeg;base64,'+media.poster
    video.setAttribute('aria-label',titles[i]+' tutorial with narration and on-screen instructions')
    const frame=node2('div','','guideFrame')
    frame.append(video)
    const fallback=node2('p',steps[i])
    fallback.hidden=true
    frame.append(fallback)
    // Keep the controls inside the dialog so WebView never shows its download menu.
    video.oncontextmenu=e=>e.preventDefault()
    video.disablePictureInPicture=true
    video.muted=muted
    const controls=node2('div','','guideControls')
    frame.append(controls)
    const icons={
      Play:'M6 4l13 8-13 8z', Pause:'M8 5v14M16 5v14',
      Replay:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
      Mute:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q6 7 0 14',
      Unmute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6',
      Expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
      Restore:'M10 4v6H4m16 0h-6V4M4 14h6v6m4 0v-6h6'
    }
    function label(button,name){
      button.setAttribute('aria-label',name)
      button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>'
    }
    async function playVideo(){
      if(!d.open)return
      try{await video.play()}
      catch(error){
        if(!d.open || error.name!=='NotAllowedError' || video.muted)return
        video.muted=true
        try{await video.play()}catch{ /* The Play button remains available. */ }
      }
    }
    const toggle=()=>video.paused?playVideo():video.pause()
    const playButton=act(controls,'',toggle)
    video.onclick=toggle
    const seek=node2('input')
    seek.type='range'
    seek.setAttribute('aria-label','Video position')
    seek.min=0
    seek.step=.1
    seek.value=0
    seek.disabled=true
    seek.oninput=()=>{video.currentTime=Number(seek.value)}
    const time=node2('span','0:00')
    controls.append(seek,time)
    const sound=act(controls,'',()=>{video.muted=!video.muted})
    const expand=act(controls,'',()=>{
      label(expand,d.classList.toggle('guideExpanded')?'Restore':'Expand')
    })
    label(expand,'Expand')
    function syncButtons(){
      label(playButton,video.ended?'Replay':video.paused?'Play':'Pause')
      label(sound,video.muted?'Unmute':'Mute')
    }
    syncButtons()
    video.onplay=video.onpause=video.onended=video.onvolumechange=syncButtons
    video.ondurationchange=()=>{
      seek.disabled=!Number.isFinite(video.duration)
      if(!seek.disabled)seek.max=video.duration
    }
    video.ontimeupdate=()=>{
      seek.value=video.currentTime
      time.textContent=Math.floor(video.currentTime/60)+':'+String(Math.floor(video.currentTime%60)).padStart(2,'0')
    }
    const ext=video.canPlayType('video/mp4; codecs="avc1.64001f"')?'mp4':'webm'
    const base=androidBuild?'https://bandclick-rwdl.onrender.com':''
    let offline=!!media.clip && !navigator.onLine
    function startVideo(){
      video.src=offline?'data:video/webm;base64,'+media.clip:base+'/tutorials/'+media.name+'.'+ext
      playVideo()
    }
    video.onerror=()=>{
      if(!d.open)return
      if(media.clip && !offline){
        offline=true
        startVideo()
        return
      }
      d.classList.remove('guideExpanded')
      video.hidden=controls.hidden=true
      fallback.hidden=false
    }
    const nav=node2('div','','guideNav')
    const goTo=n=>{video.pause();d.close();intro5(n,video.muted)}
    if(i)act(nav,'Back',()=>goTo(i-1))
    nav.append(node2('span',(i+1)+' / 3'))
    act(nav,i===2?'Finish':'Next  →',()=>i===2?finish():goTo(i+1),'go')
    d.append(header,frame,nav)
    d.onclose=()=>{video.pause();d.remove()}
    d.oncancel=finish
    document.body.append(d)
    d.showModal()
    startVideo()
  }
  const paths5=[
    'M6 3v9a6 6 0 0 0 12 0V3M12 18v5M2 6v4M22 6v4',
    'M3 21L9 3h6l6 18ZM12 16l7-12M10 16h4',
    'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18M9 8a1 1 0 1 1 0 2a1 1 0 1 1 0-2',
    'M8 18V6l13-3v12M8 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0M21 15a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
    'M3 7h18l-4-4M21 17H3l4 4',
    'M4 10a8 8 0 1 1 14 5c-4 4-2 7-7 7a4 4 0 0 1-4-4M8 10a4 4 0 1 1 4 4v2',
    'M2 16h5v5H2zM9 10h5v5H9zM16 4h5v5h-5zM7 18l2-5M14 12l2-5',
    'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3'
  ]
  ;[...$('toolTiles').children].forEach((b,i)=>b.firstChild.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths5[i]+'"/></svg>')
