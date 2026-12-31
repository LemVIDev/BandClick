  const noteBuffers = new Map()
  function instrumentBuffer(context, instrument, midi) {
    const profile = toneProfiles[instrument]
    const rate = context.sampleRate
    const key = instrument + '/' + midi + '/' + rate
    if (noteBuffers.has(key)) return noteBuffers.get(key)
    const frequency = Pitch.midiToFreq(midi,440)
    const buffer = context.createBuffer(1,Math.ceil(rate*2.5),rate)
    const samples = buffer.getChannelData(0)
    const piano = instrument === 'Piano'
    // Sum decaying partials using a rotating phasor. The hammer excites
    // slightly stretched upper partials and a second string on the piano.
    function partial(harmonic, level, ratio) {
      const hz = frequency*harmonic*ratio
      if (hz>rate*.44) return
      const angle = 2*Math.PI*hz/rate
      // Let bass overtones ring through on speakers with little low end.
      const rolloff = profile.bass ? .21 : .43
      const damping = Math.exp(-(1+rolloff*(harmonic-1)+hz/4600)/(profile.decay*rate))
      const cosine = Math.cos(angle)*damping, sine = Math.sin(angle)*damping
      let x=level,y=0
      for(let i=0;i<samples.length;i++){
        samples[i]+=y
        const next=x*cosine-y*sine
        y=y*cosine+x*sine
        x=next
      }
    }
    profile.partials.forEach((level,index)=>{
      const stretch = piano ? 1+.00013*index*index : 1
      partial(index+1,level,stretch)
      if(instrument === 'Electric guitar' && index<3)partial(index+1,.34*level,.997)
      if(piano && index<4)partial(index+1,.48*level,stretch*1.0017)
    })
    let peak=0
    for(let i=0;i<samples.length;i++){
      peak=Math.max(peak,Math.abs(samples[i]))
    }
    for(let i=0;i<samples.length;i++)samples[i]/=peak
    if(noteBuffers.size>=40)noteBuffers.delete(noteBuffers.keys().next().value)
    noteBuffers.set(key,buffer)
    return buffer
  }
  function playInstrument(context,output,instrument,midi,start,duration,volume,a4,ended){
    const source=context.createBufferSource(),env=context.createGain()
    source.buffer=instrumentBuffer(context,instrument,midi)
    source.playbackRate.value=a4/440
    const end=start+duration
    env.gain.setValueAtTime(0,start)
    env.gain.linearRampToValueAtTime(volume,start+.004)
    env.gain.setValueAtTime(volume,end-Math.min(.32,duration*.35))
    env.gain.linearRampToValueAtTime(0,end)
    source.connect(env).connect(output)
    source.onended=()=>{source.disconnect();env.disconnect();ended?.(source)}
    source.start(start);source.stop(end+.005)
    return source
  }
  function lessonRoot(instrument,root){
    const low=Math.min(...instruments[instrument],60)
    return low+(root-low%12+12)%12
  }
  let lessonTones=[]
  function hushLesson(){
    for(const o of lessonTones)o.stop()
    lessonTones=[]
  }
  function hearLesson(notes,step,instrument='Piano'){
    step ??= toneProfiles[instrument].strum
    hushLesson();ensureAudio()
    // Limit only the learning tools. Keep click, voice and backing buses independent.
    // Leave room for overlapping notes before applying soft limiting.
    const volume = notes.length === 1 ? .32 : step > .1 ? .34 : .38/Math.sqrt(notes.length)
    const drive = toneProfiles[instrument].bass ? 3.6 : 2.6
    const mix=ctx.createWaveShaper()
    mix.curve=Float32Array.from({length:1025},(_,i)=>.93*Math.tanh(drive*(i-512)/512))
    mix.connect(ctx.destination)
    let pending=notes.length
    for(const midi of notes)instrumentBuffer(ctx,instrument,midi)
    const start=ctx.currentTime+.025
    notes.forEach((midi,i)=>{
      const source=playInstrument(ctx,mix,instrument,midi,start+i*step,step > .1 ? .82 : 1.85,volume,settings.tuner.a4,()=>{
        if(!--pending)mix.disconnect()
      })
      lessonTones.push(source)
    })
  }
