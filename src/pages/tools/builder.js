  let stop5=()=>{}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop5()})
  toolsHome.cleanup=()=>{stop5();stop5=()=>{};toolTab.classList.remove("full5")}
  const save5=()=>store.set('bc.builder',work5)
  function builder5(p){
    const w=work5
    p.classList.add('builder5')
    const h=p.querySelector('h2'),title=h.firstChild
    const stage=group5(p,'stage5')
    const meta=group5(stage,'meta5'),card=group5(stage,'card5')
    const current=node2('div','','current5'),dots=node2('div','','dots5'),next=node2('b')
    card.append(node2('span','Now playing'),current,dots,next)
    const sequence=group5(stage,'sequence5')
    stage.hidden=true
    const keys=group5(p,'two')
    const root=choose(keys,'Key',noteNames,()=>{w.key=root.selectedIndex;render()})
    root.selectedIndex=w.key
    const quality=choose(keys,'Mode',['Major','Minor'],()=>{w.minor=!!quality.selectedIndex;render()})
    quality.selectedIndex=+w.minor
    const choices=group5(p,'chips','Tap to add a chord')
    const list=group5(p,'list5','My progression')
    const controls=group5(p,'controls5')
    const tempo=step5(controls,'@ BPM',w.bpm,20,400,v=>{w.bpm=v;if(meta.lastChild)meta.lastChild.textContent=v+" BPM";save5()})
    for(const [key,label] of [['loop','Loop'],['click','Metronome']]){
      const l=node2('label',label,'row5'),c=node2('input');c.type='checkbox';c.checked=w[key];c.onchange=()=>{w[key]=c.checked;save5()};l.append(c);controls.append(l)
    }
    tempo.prepend(node2('span','Tempo'))
    controls.append(tempo)
    const transport=group5(p,'row5 transport5')
    const extra=node2('details','','extra5')
    p.append(extra);extra.append(node2('summary','Show fretboard'))
    const notes5=group5(extra,'')
    extra.ontoggle=()=>{if(extra.open&&w.items[shown]){notes5.replaceChildren();board5(notes5,w.items[shown].root,w.items[shown].ivs)}}
    let timer,index=0,beat=0,deadline=0,shown=-1
    const start=act(transport,'Play loop',()=>{
      if(timer)return stop5(true)
      if(play)return toast2('Stop playback on Play first.')
      ensureAudio();deadline=ctx.currentTime;start.textContent='Pause';start.dataset.pausing=true;stage.hidden=false
      card.firstChild.textContent='Now playing';p.classList.add('running5');title.textContent='Practice'
      meta.replaceChildren(node2('b',note2(w.key)+(w.minor?' minor':' major')),node2('b',w.bpm+' BPM'))
      if(shown===-1)sequence.replaceChildren(...w.items.map(c=>node2('span',c.name)))
      window.scrollTo(0,0)
      timer=setInterval(tick,16);tick()
    },'go')
    act(transport,'■',()=>{stop5();window.scrollTo(0,0)}).setAttribute('aria-label','Stop practice')
    const shelf=node2('details','','shelf5');p.append(shelf)
    shelf.append(node2('summary','Saved progressions'))
    const saved=group5(shelf,'box5')
    const name=node2('input');name.placeholder='Progression name';saved.append(name)
    const library=store.get('bc.progressions',[])
    act(saved,'Save',async()=>{
      const title=name.value.trim()
      if(!title||!w.items.length)return toast2('Name your progression and add a chord.')
      const at=library.findIndex(x=>x.title===title)
      if(at>=0&&!await confirmAction('Replace progression','Replace this progression?','Replace'))return
      library[at<0?library.length:at]={title,data:JSON.parse(JSON.stringify(w))}
      if(!store.set('bc.progressions',library))return toast2('Storage full')
      showLibrary();toast2('Saved')
    })
    act(saved,'Clear progression',async()=>{if(await confirmAction('Clear progression','Clear current progression?','Clear')){w.items=[];render()}})
    const entries=group5(saved,'list5')
    function showLibrary(){
      entries.replaceChildren()
      library.forEach(({title,data},i)=>{
        const row=group5(entries,'row5')
        act(row,title,()=>{work5=JSON.parse(JSON.stringify(data));save5();openTool(6)})
        act(row,'Delete',async()=>{if(await confirmAction('Delete progression','Delete saved progression?','Delete')){library.splice(i,1);store.set('bc.progressions',library);showLibrary()}})
      })
    }
    showLibrary()
    act(list.previousElementSibling,'Save',()=>{shelf.open=true;name.focus();name.scrollIntoView({block:'center'})})
    stop5=(pause=false)=>{
      if(!timer && !p.classList.contains('running5'))return
      clearInterval(timer);timer=null;hushLesson();list.inert=keys.inert=choices.inert=saved.inert=false
      start.dataset.pausing=false;start.textContent=pause?'Resume':'Play loop'
      if(!pause){title.textContent='Progression Builder';p.classList.remove('running5');extra.open=false}
      if(!pause){index=beat=0;shown=-1;stage.hidden=true}
      else card.firstChild.textContent='Paused'
    }
    function tick(){
      if(ctx.currentTime<deadline)return
      if(index>=w.items.length){if(!w.loop)return stop5();index=0}
      const item=w.items[index]
      if(!beat)hearLesson(item.ivs.map(i=>lessonRoot(inst5.value,item.root)+i),undefined,inst5.value)
      if(w.click){
        const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
        o.frequency.value=beat?900:1400;g.gain.value=.18;g.gain.exponentialRampToValueAtTime(.001,t+.045);o.connect(g).connect(bus('click'));o.start();o.stop(t+.05)
      }
      if(index!==shown){
        sequence.children[shown]?.classList.remove('active5')
        shown=index;current.textContent=item.name
        const active=sequence.children[index];active.classList.add('active5')
        sequence.scrollLeft=active.offsetLeft-sequence.clientWidth/2+active.clientWidth/2
        dots.replaceChildren(...Array.from({length:Math.min(16,item.beats)},()=>node2('i')))
        if(extra.open){notes5.replaceChildren();board5(notes5,item.root,item.ivs)}
      }
      ;[...dots.children].forEach((d,i)=>d.classList.toggle('active5',i===beat%16))
      next.textContent=(item.beats>16?(beat+1)+' / '+item.beats+' · ':'')+'Next   '+(w.items[index+1]?.name||(w.loop?w.items[0].name:'End'))
      deadline=Math.max(deadline,ctx.currentTime-.03)+60/w.bpm
      if(++beat>=item.beats){beat=0;index++}
    }
    function render(){
      stop5();save5();choices.replaceChildren();list.replaceChildren();start.disabled=!w.items.length
      const scale=w.minor?scaleTypes['Natural minor']:scaleTypes.Major
      scale.forEach((v,i)=>{
        const r=(w.key+v)%12,ivs=[0,2,4].map(j=>(scale[(i+j)%7]-v+12)%12)
        const name=note2(r)+(ivs[2]===6?'dim':ivs[1]===3?'m':'')
        act(choices,name,()=>{w.items.push({name,root:r,ivs,beats:4});render()})
      })
      function move(i,j){if(j>=0&&j<w.items.length){w.items.splice(j,0,w.items.splice(i,1)[0]);render()}}
      w.items.forEach((c,i)=>{
        const row=group5(list,'row5')
        row.dataset.order=i
        const grip=act(row,'⠿',()=>move(i,i?i-1:1),'grip5')
        grip.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.stopPropagation();e.preventDefault();move(i,i+(e.key==='ArrowDown'?1:-1))}}
        grip.setAttribute('aria-label','Move '+c.name+' up or drag')
        grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId)}
        grip.onpointerup=e=>{const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-order]');if(dest&&+dest.dataset.order!==i)move(i,+dest.dataset.order)}
        act(row,c.name,()=>hearLesson(c.ivs.map(v=>lessonRoot(inst5.value,c.root)+v),undefined,inst5.value))
        step5(row,'@ beats',c.beats,1,128,v=>{c.beats=v;save5()})
        act(row,'×',()=>{w.items.splice(i,1);render()})
      })
    }
    render()
  }
  const earLevels5={
    Beginner:{ids:['maj','min'],tip:'Listen for major and minor chords.'},
    Intermediate:{ids:['maj','min','dim','aug','sus2','sus4'],tip:'Compare major, minor, diminished, augmented and suspended chords.'},
    Advanced:{ids:['maj','min','dim','aug','sus2','sus4','maj7','7','m7','dim7'],tip:'Ten chord types, including four kinds of seventh chord.'},
    Expert:{tip:'All 14 chord types, including sixths, add9 and half-diminished chords.'}
  }
