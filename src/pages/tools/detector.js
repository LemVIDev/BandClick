  function pipe(p){
    const grid=node2('div','','chips'),out=node2('output')
    p.append(grid,out)
    for(let n=0;n<12;n++){
      const b=act(grid,note2(n),()=>{
        for(const x of grid.children)x.setAttribute('aria-pressed',x===b)
        playRef(60+n);out.textContent=note2(n)+'4   ·   '+(settings.tuner.a4*2**((n-9)/12)).toFixed(1)+' Hz'
      })
    }
  }
  let cancelAnalysis=()=>{}
  function analyzePCM(data,sr){
    const stride=Math.max(1,Math.round(sr/8000)),rate=sr/stride,len=Math.min(Math.floor(data.length/stride),rate*60)
    const x=new Float32Array(len)
    for(let i=0;i<len;i++)x[i]=data[i*stride]
    const energy=[],pitch=new Float64Array(12);let last=0
    for(let i=0;i+80<len;i+=80){let e=0;for(let j=i;j<i+80;j++)e+=x[j]*x[j];e=Math.sqrt(e);energy.push(Math.max(0,e-last));last=e}
    let bpm=0,peak=0;const power=energy.reduce((s,v)=>s+v*v,0)
    for(let l=30;l<=120;l++){let corr=0;for(let j=l;j<energy.length;j++)corr+=energy[j]*energy[j-l]
      const strength=corr/(power||1)
      if(strength>peak*1.025){peak=strength;bpm=Math.round(60*rate/(80*l))}}
    for(let n=36;n<84;n++){
      const c=2*Math.cos(2*Math.PI*440*2**((n-69)/12)/rate)
      for(let i=0;i+2048<len;i+=4096){
        let u=0,v=0
        for(let j=i;j<i+2048;j++){const y=x[j]+c*u-v;v=u;u=y}
        pitch[n%12]+=Math.sqrt(Math.max(0,u*u+v*v-c*u*v))
      }
    }
    const profiles=[[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17]]
    const scores=[]
    profiles.forEach((prof,m)=>{for(let i=0;i<12;i++)scores.push({key:note2(i)+(m?' minor':' major'),val:prof.reduce((s,v,j)=>s+v*pitch[(j+i)%12],0)})})
    scores.sort((a,b)=>b.val-a.val)
    const sorted=[...pitch].sort((a,b)=>b-a)
    return {bpm:peak>.09?bpm:0,strong:peak>.35,key:sorted[2]>sorted[0]*.08?scores[0].key:'',clear:scores[0].val>scores[1].val*1.05}
  }
  function detector(p){
    put(p,'<p>Analyze the first minute of your own recording or listen for 12 seconds. Audio stays on this device.</p><input type="file" accept="audio/*" id="measureAudio"><button id="measureMic" class="wide">Listen with microphone</button><output id="reading" role="status"></output>')
    let mic,t,closed=false,frame
    const live=group5(p,'listen5')
    p.querySelector('p').before(live)
    live.innerHTML='<svg viewBox="0 0 80 80" width="74" height="74" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><rect x="30" y="8" width="20" height="43" rx="10"/><path d="M19 38a21 21 0 0 0 42 0M40 60v10m-11 0h22"/></svg>'
    const intro=p.querySelector('p')
    intro.className='introListen5';intro.innerHTML='<strong>Ready to listen</strong>Play music near your microphone or import a recording up to 45 MB. Audio stays on this device.'
    $('measureAudio').hidden=true
    const upload=act(p,'↑  Import audio file',()=>$('measureAudio').click(),'wide')
    const micButton=$('measureMic')
    function listening(on){upload.hidden=micButton.hidden=intro.hidden=on}
    p.append($('reading'))
    $('measureMic').className='wide go'
    $('measureMic').textContent='Start listening'
    const stop=act(p,'Stop listening',()=>{},'wide')
    stop.hidden=true
    const out=$('reading')
    cancelAnalysis=()=>{closed=true;cancelAnimationFrame(frame);clearTimeout(t);mic?.getTracks().forEach(x=>x.stop())}
    async function analyze(blob){
      try{
        if(blob.size>45*1024*1024)throw Error()
        out.textContent='Analyzing…';ensureAudio()
        const b=await ctx.decodeAudioData(await blob.arrayBuffer())
        if(closed)return
        const r=analyzePCM(b.getChannelData(0),b.sampleRate)
        live.hidden=true;listening(true);results5(out,r)
      }catch{if(closed)return;listening(false);out.textContent='Try a shorter audio file under 45 MB.'}
    }
    $('measureAudio').onchange=e=>{if(e.target.files[0])analyze(e.target.files[0])}
    $('measureMic').onclick=async()=>{
      if(play)return toast2('Stop playback before listening.')
      try{
        ensureAudio();$('measureMic').disabled=true;mic=await navigator.mediaDevices.getUserMedia({audio:true})
        if(closed)return cancelAnalysis()
        const rec=new MediaRecorder(mic),chunks=[]
        rec.ondataavailable=e=>chunks.push(e.data)
        rec.onstop=()=>{cancelAnimationFrame(frame);stop.hidden=true;clearTimeout(t);mic.getTracks().forEach(x=>x.stop());if(!closed){$('measureMic').disabled=false;analyze(new Blob(chunks,{type:rec.mimeType}))}}
        rec.start();listening(true);stop.classList.add("go");stop.hidden=false;stop.onclick=()=>{if(rec.state==='recording')rec.stop()}
        const an=ctx.createAnalyser();mic&&ctx.createMediaStreamSource(mic).connect(an)
        const buf=new Uint8Array(64)
        live.hidden=false;live.replaceChildren()
        const bars=Array.from({length:32},()=>{const b=node2('i');live.append(b);return b})
        function animate(){an.getByteFrequencyData(buf);bars.forEach((b,i)=>b.style.height=(4+buf[i*2]/2)+'px');frame=requestAnimationFrame(animate)}
        animate();p.append(stop);out.textContent='Listening for 12 seconds…';t=setTimeout(()=>rec.stop(),12000)
      }catch{if(closed)return;listening(false);mic?.getTracks().forEach(x=>x.stop());out.textContent='Allow microphone access or choose a recording.';$('measureMic').disabled=false}
    }
  }
  function toolsHome(){
    toolsHome.cleanup?.();stopPractice();stopPractice=()=>{};hushLesson();cancelAnalysis();stopTuner()
    $('toolWork').hidden=$('toolReturn').hidden=true;$('toolMenu').hidden=false
    toolTab.append(originalTuner);originalTuner.hidden=true
  }
  $('toolReturn').onclick=toolsHome
  const utilities=[
    ['Tuner','♮',p=>{p.append(originalTuner);originalTuner.hidden=false}],
    ['BPM & key detector','≈',detector],
    ['Chord library','♯',p=>theory(p,false)],['Scale library','↗',p=>theory(p,true)],
    ['Chord Converter','⇄',converter5],['Ear Training','♫',ear5],
    ['Progression Builder','▥',builder5],['Circle of fifths','◯',circleLesson]]
  function openTool(i){
    toolsHome();$('toolMenu').hidden=true;$('toolReturn').hidden=$('toolWork').hidden=false
    const pane=$('toolWork');pane.replaceChildren(node2('h2',utilities[i][0]));pane.className=i?'suite':''
    utilities[i][2](pane);help5(pane,i);window.scrollTo(0,0)
  }
  utilities.forEach(([label,icon],i)=>{const b=act($('toolTiles'),label,()=>openTool(i));b.prepend(node2('b',icon))})
  $('toolSearch').oninput=e=>[...$('toolTiles').children].forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(e.target.value.toLowerCase()))
  toolsHome()
  q('[data-tab=tuner]').lastChild.textContent='Tools'
  q('#tabs').addEventListener('click',()=>{if(!toolTab.classList.contains('on'))toolsHome()})
