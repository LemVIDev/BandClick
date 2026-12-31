  // Preserve Original (0). Retired voices (1 and 2) fall back to Calm female.
  const voiceKeys=[3,4,0]
  const vm2=choose($('voiceTest').parentElement.parentElement,'Count-in voice',['Calm female','Calm male','Original'],async()=>{
    const selected=voiceKeys[vm2.selectedIndex]
    if(window.loadVoicePack){
      try{await window.loadVoicePack(selected)}
      catch{
        if(selected===voiceKeys[vm2.selectedIndex]){
          vm2.selectedIndex=Math.max(0,voiceKeys.indexOf(mix2.voiceIndex))
          toast2('Could not load this voice. Check your connection.')
        }
        return
      }
      if(selected!==voiceKeys[vm2.selectedIndex])return
    }
    mix2.voiceIndex=selected;saveMix();if(ctx)prepareVoices();if(!play)testVoice()
  })
  vm2.selectedIndex=Math.max(0,voiceKeys.indexOf(mix2.voiceIndex))
  $('voiceTest').parentElement.before(vm2.parentElement)
  const calibrate=act($('mix'),'Measure speaker delay',async()=>{
    if(play)return toast2('Stop playback first.')
    ensureAudio();calibrate.disabled=true
    try{
      const samples=[]
      for(let n=0;n<12;n++){
        await new Promise(r=>setTimeout(r,65))
        const delay=T.speakerDelay(ctx,ctx.currentTime,performance.now())
        if(delay>0&&delay<1)samples.push(delay)
      }
      if(!samples.length)return toast2('No audio timing data. Use the manual slider.')
      $('autoLatency').checked=true;$('autoLatency').dispatchEvent(new Event('change'))
      $('calResult').textContent='Automatic compensation on · about '+Math.round(1000*samples.sort((a,b)=>a-b)[samples.length>>1])+' ms reported by this device. Verify by ear.'
    }finally{calibrate.disabled=false}
  })
  put($('mix'),'<small id="calResult">Uses the audio output clock. Bluetooth may add more delay.</small>')

  const encode2=a=>btoa(String.fromCharCode(...a))
  const decode2=a=>Uint8Array.from(atob(a),c=>c.charCodeAt(0))
