  let stopPractice=()=>{}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPractice()})
  window.addEventListener('pagehide',()=>stopPractice())
  function practicePanel(parent,notes,names,preview,instrument){
    const box=node2('div','','scalePractice')
    parent.append(box)
    put(box,`<div class="practiceTitle"><strong>Metronome</strong><div class="scaleBeats" aria-label="Four beats per bar"><span>1</span><span>2</span><span>3</span><span>4</span></div></div>
      <div class="scaleControls">
        <button type="button" aria-label="Decrease practice tempo">−</button>
        <label><input id="scaleBpm" aria-label="Scale tempo in BPM" type="number" inputmode="numeric" min="20" max="400" step="1"> BPM</label>
        <button type="button" aria-label="Increase practice tempo">+</button>
        <button type="button" id="scaleStart">Start</button>
      </div>
      <label class="scaleGuide"><input type="checkbox" id="scaleGuide"> Play scale with click</label>
      <small class="scaleHelp"></small>`)
    const [minus,plus,start]=box.querySelectorAll('button')
    const [input,guide]=box.querySelectorAll('input')
    const lights=box.querySelectorAll('.scaleBeats span'),help=box.querySelector('small')
    const pending=[],sources=new Set()
    let timer=null,frame,beat,next,last,guideStart,position
    function tempo(value,commit=true){
      if(value!==''&&Number.isFinite(+value)&&(commit||(+value>=20&&+value<=400))){
        scalePrefs.bpm=Math.max(20,Math.min(400,Math.round(+value)))
        if(timer!==null&&last!=null)next=Math.max(ctx.currentTime+.015,last+60/scalePrefs.bpm)
      }
      if(commit)input.value=scalePrefs.bpm
      minus.disabled=scalePrefs.bpm===20;plus.disabled=scalePrefs.bpm===400
    }
    tempo(scalePrefs.bpm)
    input.oninput=()=>tempo(input.value,false)
    input.onchange=()=>tempo(input.value)
    input.onblur=()=>tempo(input.value)
    minus.onclick=()=>tempo(scalePrefs.bpm-1)
    plus.onclick=()=>tempo(scalePrefs.bpm+1)
    guide.checked=scalePrefs.guide
    function describe(){
      help.textContent=guide.checked?'Four clicks, then one note per beat, up and down.':'Beat 1 is accented. Play at your own pace.'
    }
    describe()
    guide.onchange=()=>{
      scalePrefs.guide=guide.checked
      if(timer!==null)guideStart=beat+4
      describe()
    }
    function sound(at,hz,duration,gain){
      const osc=ctx.createOscillator(),env=ctx.createGain()
      osc.type='sine';osc.frequency.value=hz
      env.gain.setValueAtTime(0,at)
      env.gain.linearRampToValueAtTime(gain,at+.004)
      env.gain.exponentialRampToValueAtTime(.0001,at+duration)
      osc.connect(env).connect(ctx.destination)
      sources.add(osc)
      osc.onended=()=>{sources.delete(osc);osc.disconnect();env.disconnect()}
      osc.start(at);osc.stop(at+duration+.005)
    }
    function schedulePractice(){
      if(typeof play!=='undefined'&&play){stop();help.textContent='Practice paused for playback.';return}
      const now=ctx.currentTime,step=60/scalePrefs.bpm
      // Skip missed beats after a stall instead of playing them in a burst.
      if(next<now-.01){
        const missed=Math.ceil((now-next)/step)
        next+=missed*step;beat+=missed
      }
      while(next<=now+.09){
        const accent=beat%4===0
        sound(next,accent?1560:1030,.055,accent ? .38 : .24)
        let index=-1
        if(guide.checked&&beat>=guideStart){
          const pos=(beat-guideStart)%(2*notes.length)
          index=pos>notes.length?2*notes.length-pos:pos
          const midi=(index===notes.length?notes[0]+12:notes[index])
          sources.add(playInstrument(ctx,ctx.destination,instrument,midi,next,Math.min(.95,step*.94),.73,settings.tuner.a4,source=>sources.delete(source)))
        }
        pending.push({at:next,beat,index});last=next;beat++;next+=step
      }
    }
    function paint(){
      while(pending.length&&pending[0].at<=ctx.currentTime){
        const event=pending.shift()
        lights.forEach((e,i)=>e.classList.toggle('onBeat',i===event.beat%4))
        position=event.index<0?-1:event.index%notes.length
        const pc=position<0?-1:notes[position]%12
        for(const dot of parent.querySelectorAll('[data-midi]'))dot.classList.toggle('guided',+dot.dataset.midi%12===pc)
        for(const [i,key] of parent.querySelectorAll('.piano span').entries())key.classList.toggle('guided',pc===i)
        if(guide.checked)help.textContent=position<0?'Count in · '+Math.max(1,guideStart-event.beat):'Play '+names[position]+' · '+(event.index===notes.length?'Octave':"Degree "+(position+1))
      }
      frame=requestAnimationFrame(paint)
    }
    function stop(){
      clearInterval(timer);timer=null;cancelAnimationFrame(frame);pending.length=0
      for(const o of sources)o.stop()
      sources.clear()
      lights.forEach(e=>e.classList.remove('onBeat'))
      parent.querySelectorAll('.guided').forEach(e=>e.classList.remove('guided'))
      start.textContent='Start';start.setAttribute('aria-pressed','false')
      preview.disabled=false;describe()
    }
    stopPractice=stop
    start.onclick=()=>{
      if(timer!==null)return stop()
      if(typeof play!=='undefined'&&play){help.textContent='Stop playback on Play before starting practice.';return}
      ensureAudio();hushLesson()
      beat=0;guideStart=4;last=null;next=ctx.currentTime+.05
      start.textContent='Stop';start.setAttribute('aria-pressed','true');preview.disabled=true
      describe();timer=setInterval(schedulePractice,25);schedulePractice();paint()
    }
  }
