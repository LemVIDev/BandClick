  function command2(n){
    if($('stage').classList.contains('locked')||role==='member'||q('dialog[open]'))return
    if(n===0)$('playBtn').click()
    if((n===1||n===2)&&play&&!play.plain)stepPart(n===1?-1:1)
    if(n===3||n===4)selectGig(queuePos+(n===3?-1:1),!!play,!!play?.request2.o.setlist)
  }
  document.addEventListener('keydown',e=>{
    const n=['Space','ArrowLeft','ArrowRight','PageUp','PageDown'].indexOf(e.code)
    if(n<0||e.repeat||e.target.closest('input,textarea,select,[contenteditable],dialog')||e.altKey||e.ctrlKey||e.metaKey)return
    if(n===0&&e.target.closest('button')&&!$('stage').classList.contains('hide'))e.target.blur()
    else if(n===0&&e.target.closest('button'))return
    e.preventDefault();command2(n)
  })
  $('midiBtn').onclick=async()=>{
    if(androidBuild&&localPort){localPort.postMessage('0|midi|');return}
    try{
      const midi=await navigator.requestMIDIAccess()
      const listen=()=>{for(const input of midi.inputs.values())input.onmidimessage=({data:[op,n,v]})=>{if((op&240)===144&&v)command2(n-60)}
        $('midiState').textContent=midi.inputs.size+' MIDI inputs'}
      midi.onstatechange=listen;listen()
    }catch{$('midiState').textContent='MIDI unavailable. Use a keyboard pedal.'}
  }
  let backing=null,checkSource,backNode,preparingTrack=false,loadVersion=0
  function readOffset(delta=0){
    const input=$('offset2')
    const max=backing?Math.max(0,Math.floor(backing.audio.duration*100-1)/100):0
    const value=Math.min(max,Math.max(0,Math.round(((Number(input.value)||0)+delta)*100)/100))
    input.value=value.toFixed(2)
    return value
  }
  function refreshTrack(){
    const b=backing,host=role==='host',member=role==='member'
    if(b&&!b.received&&!songs.includes(b.song)&&!member){resetTrack();return}
    const matches=b&&(member||b.song===currentSong())
    $('trackName').textContent=b?b.name:'No backing track'
    $('audioInfo').textContent=preparingTrack?'Preparing audio…':!b?'Audio files up to 32 MB':
      (!matches?'For '+b.song.name:!mix2.backing?'Muted':backNode?'Playing':checkSource?'Previewing':'Ready')+' · '+durationText(b.audio.duration)
    $('audioInfo').style.color=b?(matches&&mix2.backing?'var(--accent)':'var(--warn)'):''
    $('chooseTrack').textContent=b?'Replace':'Choose audio'
    $('chooseTrack').disabled=!!play||preparingTrack
    $('clearTrack').disabled=!b&&!preparingTrack
    $('trackTools').hidden=!b
    $('trackVol').value=mix2.backing
    $('trackLevel').textContent=mix2.backing+'%'
    $('testTrack').disabled=!b||!!play||preparingTrack
    $('testTrack').textContent=checkSource?'■ Stop preview':'▷ Preview start · 4s'
    $('shareTrack').hidden=!host||!matches
    $('shareTrack').disabled=!!play||preparingTrack
    $('shareHint').textContent=host?'Share before starting. Check audio readiness in Band.':member?'The host controls the downbeat during playback.':'Audio stays on this device until you share it.'
  }
  $('trackVol').oninput=e=>{
    $('mixBacking').value=e.target.value
    $('mixBacking').dispatchEvent(new Event('input'))
  }
  function clearCheck(){if(checkSource){checkSource.stop();checkSource=null;refreshTrack()}}
  function resetTrack(){
    loadVersion++;preparingTrack=false;offer2=null;clearCheck();backing=null
    if(backNode){backNode.stop();backNode=null}
    readOffset();refreshTrack();announce2()
  }
  $('clearTrack').onclick=()=>{cancelTransfer();resetTrack()}
  $('chooseTrack').onclick=()=>$('backFile').click()
  $('shareTrack').onclick=()=>$('sendFile').click()
  for(const [id,delta] of Object.entries({beatEarlier:-.1,beatLater:.1,fineEarlier:-.01,fineLater:.01})){
    $(id).onclick=()=>{clearCheck();readOffset(delta)}
  }
  $('offset2').onchange=()=>{clearCheck();readOffset()}
  const fileDigest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('')
  async function loadTrack(blob,name,expected,offset=0,transfer=null){
    if(!blob.size||blob.size>32*1024*1024)throw Error('Use an audio file up to 32 MB.')
    const selected=currentSong(),version=++loadVersion
    clearCheck();preparingTrack=true;refreshTrack()
    try{
      ensureAudio()
      const data=await blob.arrayBuffer(),id=await fileDigest(data)
      if(expected&&id!==expected)throw Error('Transfer incomplete. Please retry.')
      const audio=await ctx.decodeAudioData(data)
      if(version!==loadVersion||(transfer&&transfer!==incoming))return
      if(!expected&&selected!==currentSong())throw Error('Song changed. Choose the file again.')
      if(backNode){backNode.stop();backNode=null}
      offer2=null
      backing={id,name,audio,blob,song:selected,received:!!expected}
      $('offset2').value=offset;readOffset()
      if(play?.request2.o.audioId===id)attachTrack(play,play.request2.o)
      toast2('Backing track ready');announce2()
    }finally{if(version===loadVersion){preparingTrack=false;refreshTrack()}}
  }
  $('backFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(file)try{await loadTrack(file,file.name)}catch(err){
      const message=err.name==='Error'?err.message:'Cannot decode this file. Try MP3 or WAV up to 32 MB.'
      toast2(message);if(!backing)$('audioInfo').textContent=message
    }
  }
  $('testTrack').onclick=()=>{
    if(checkSource)return clearCheck()
    if(!backing||play)return
    if(!mix2.backing)return toast2('Raise track volume to preview.')
    ensureAudio()
    const src=ctx.createBufferSource()
    src.buffer=backing.audio;src.connect(bus('backing'))
    src.onended=()=>{if(checkSource===src){checkSource=null;refreshTrack()}}
    src.start(0,readOffset(),4);checkSource=src;refreshTrack()
  }
  function attachTrack(p,opts){
    clearCheck()
    const b=backing
    if(p.plain||opts.preview)return
    if(!b||!opts.audioId||opts.audioId!==b.id){
      if(opts.audioId&&role==='member')toast2('Clicks only. Accept the host’s track in Band.')
      return
    }
    if(!mix2.backing)toast2('Backing track muted. Raise track volume in Practice.')
    const rate=opts.rate||1
    const seconds=s=>s.beats*240/(s.den*s.bpm),idx=T.sectionIndexForBar(p.song,p.fromBar),part=p.song.sections[idx]
    const before=p.song.sections.slice(0,idx).reduce((sum,s)=>sum+seconds(s)*s.bars,0)
    const intro=(opts.countIn||0)*seconds(part)
    const start=p.startCtx+intro-settings.latency/1000
    const when=Math.max(ctx.currentTime+.015,start)
    const off=Math.max(0,Number(opts.firstBeat)||0)
    let seek=off+(before+seconds(part)*(p.fromBar-part.startBar)+(when-start))*rate
    const src=ctx.createBufferSource();src.buffer=b.audio;src.playbackRate.value=rate
    if(p.loop){
      src.loopStart=off+before*rate;src.loopEnd=src.loopStart+part.bars*seconds(part)*rate
      if(src.loopEnd>b.audio.duration)return toast2('Audio ends before the loop. Clicks only.')
      src.loop=true;seek=src.loopStart+(seek-src.loopStart)%(src.loopEnd-src.loopStart)
    }
    if(seek>=b.audio.duration)return toast2('This part starts past the end of the track. Clicks only.')
    src.connect(bus('backing'));src.start(when,seek);backNode=src
    src.onended=()=>{if(backNode===src){backNode=null;refreshTrack()}}
    refreshTrack()
  }
  function playOptions(song,o){
    const rate=song.plain?1:Math.max(mix2.speed/100,20/Math.min(song.bpm,...song.sections.map(s=>s.bpm||song.bpm)))
    if(!song.plain&&rate>mix2.speed/100)toast2('Speed limited to keep each part at 20 BPM or more.')
    if(backing&&!song.plain){
      if(backing.song===song){o.audioId=backing.id;o.firstBeat=readOffset()}
      else if(!o.setlist)toast2('Clicks only. The track belongs to another song.')
    }
    o.rate=rate
    if(rate===1)return song
    const slow=clone(song)
    slow.bpm*=rate
    for(const s of slow.sections)if(s.bpm)s.bpm*=rate
    return slow
  }
  function speakMemo(p,ev,at){
    const part=p.parts2[ev.sectionIdx]
    if(!part||!ev.sectionStart||ev.isSub||ev.beat!==0)return
    const allowed=!part.forRole||part.forRole==='Everyone'||part.forRole===mix2.instrument
    if(!allowed||!part.cue||!settings.voice||!window.speechSynthesis||!mix2.voice)return
    setTimeout(()=>{
      if(play!==p)return
      const u=new SpeechSynthesisUtterance(String(part.cue).slice(0,100));u.volume=mix2.voice/100
      const local=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.startsWith('en'))
      if(local)u.voice=local
      speechSynthesis.speak(u)
    },Math.max(0,(at-ctx.currentTime)*1000))
  }

  put($('tab-band'),`<details class="suite" id="playerPanel"><summary>Band members & readiness</summary>
  <label>Your name<input id="playerName" maxlength="30" placeholder="Musician"></label>
  <div class="two"><button id="ready2">Mark ready</button><button id="sync2">Resync</button></div>
  <p id="quality"></p><div id="roster"></div></details>`,$('mix'))
  const rolePicker=choose($('playerPanel'),'My instrument',roles2,()=>{mix2.instrument=rolePicker.value;saveMix();announce2()})
  $('playerPanel').insertBefore(rolePicker.parentElement,$('ready2').parentElement)
  rolePicker.value=mix2.instrument
  $('playerName').value=mix2.name
  $('playerName').onchange=e=>{mix2.name=e.target.value.trim();saveMix();announce2()}
  let ready2=false,retryLocal=0
  const roster2=new Map()
  function nativeControl(task){if(androidBuild)localPort?.postMessage('0|media|'+task)}
  function mediaAction(a){
    if(a==='tick'){schedule();return}
    if(a==='stop'&&play&&role!=='member'){stopPlayback();sendStop()}
    if(a==='stop'&&role==='member')leave()
    if(a.startsWith('midi:'))command2(+a.slice(5)-60)
    if(a.startsWith('info:'))$('midiState').textContent=a.slice(5)
  }
