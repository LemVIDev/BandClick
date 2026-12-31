  function renderEditor() {
    const box = $('editor'); box.innerHTML = '';
    editIdx = Math.min(editIdx, songs.length - 1);
    if (!draft || draftIdx !== editIdx) loadDraft();
    const song = draft;
    const pick = el('select', { 'aria-label': 'Song to edit' });
    songs.forEach((s, i) => pick.appendChild(el('option', { value: i, text: s.name || 'Untitled' })));
    pick.value = editIdx;
    pick.addEventListener('change', async () => {
      const next=+pick.value
      pick.value=editIdx
      if(dirty && !await confirmLeave())return
      editIdx=next;loadDraft();renderEditor()
    });
    const title=el('div',{class:'editHeading'},[pick,cmd('Song options','•••',()=>songMenu.showModal())])
    const name=bind(el('input',{type:'text'}),song,'name',false)
    const rename=field('Song name',name)
    name.placeholder=songNameExample
    rename.append(el('small',{class:'note',text:songNameHint}))
    rename.id='editTitle'
    rename.hidden=song.name!=='New song'
    name.oninput=()=>{pick.options[editIdx].textContent=name.value||'Untitled'}
    box.append(title,rename)
    const bpm = bind(el('input', { type: 'number', inputmode: 'numeric', min: BPM_MIN, max: BPM_MAX }), song, 'bpm', true);
    const den = el('select'); [1, 2, 4, 8, 16].forEach((d) => den.appendChild(el('option', { value: d, text: String(d) }))); den.value = song.den || 4;
    den.addEventListener('change', () => { song.den = +den.value; markDirty(); });
    const sub = el('select'); [[1, 'Quarter notes'], [2, 'Eighths'], [3, 'Triplets'], [4, 'Sixteenths']].forEach(([v, t]) => sub.appendChild(el('option', { value: v, text: t }))); sub.value = song.sub || 1;
    sub.addEventListener('change', () => { song.sub = +sub.value; markDirty(); });
    const accIn = el('input', { type: 'text', autocapitalize: 'off', inputmode: 'numeric', maxlength: 32 });
    accIn.addEventListener('input', () => { accIn.value = accIn.value.replace(/[^012]/g, ''); });   // registered before bind's listener, so it runs first
    const acc = bind(accIn, song, 'accent', false);
    acc.placeholder = '2111';
    bpm.setAttribute('aria-label','Tempo in BPM')
    const beats=bind(el('input',{type:'number',min:1,max:32,inputmode:'numeric'}),song,'beats',true)
    const meter=cmd('Time signature','',()=>{rhythm.open=true;beats.select()})
    const slider=el('input',{type:'range',min:BPM_MIN,max:BPM_MAX,'aria-label':'Adjust tempo'})
    const overview=el('span')
    const rhythm=el('details',{class:'rhythm'},[
      el('summary',{},[el('strong',{text:'Rhythm'}),overview]),
      el('div',{class:'grid'},[field('Beats per bar',beats),field('Note value',den)]),
      field('Subdivision',sub),field('Accent pattern (2 loud, 1 normal, 0 off)',acc)
    ])
    const stepButton=(delta)=>cmd(delta<0?'Decrease tempo by 1 BPM':'Increase tempo by 1 BPM',delta<0?'−':'+',()=>{
      slider.value=String(+slider.value+delta)
      slider.dispatchEvent(new Event('input'))
    })
    const slower=stepButton(-1),faster=stepButton(1)
    function syncTempo(){
      slider.value=bpm.value
      slower.disabled=+slider.value<=BPM_MIN
      faster.disabled=+slider.value>=BPM_MAX
      bpm.classList.toggle("wide",+bpm.value>=100)
      slider.style.setProperty('--position',100*(slider.value-BPM_MIN)/(BPM_MAX-BPM_MIN)+'%')
      meter.textContent=(beats.value||'–')+'/'+den.value
      overview.textContent=sub.selectedOptions[0].text+'  ·  '+acc.value
    }
    for(const input of [bpm,beats,den,sub,acc])input.addEventListener('input',syncTempo)
    slider.oninput=()=>{bpm.value=slider.value;bpm.dispatchEvent(new Event('input'))}
    syncTempo()
    box.append(el('div',{class:'tempoLine'},[
      el('label',{class:'bpmLabel'},[bpm,el('span',{text:'BPM'})]),meter,
      cmd('Tap tempo','Tap tempo',()=>{tapTempo(song,bpm);syncTempo()})
    ]),el('div',{class:'tempoSteps'},[slower,slider,faster]),rhythm)
    const total=el('span',{id:'barTotal'})
    const scale=el('div',{class:'barScale','aria-hidden':'true'})
    const strip=el('div',{class:'barStrip','aria-label':'Song timeline'})
    const parts=el('div',{class:'editParts'})
    const palette=['#bda3ff','#c8ff55','#65ded0','#ffb276','#ffaac8','#87beff']
    const pad=n=>String(n).padStart(2,'0')
    function refresh(){
      const lengths=song.sections.map(p=>Math.max(1,Math.min(999,parseInt(p.bars)||1)))
      const n=lengths.reduce((a,b)=>a+b,0)
      total.textContent=n+(n===1?' bar':' bars')
      scale.replaceChildren()
      const step=Math.max(1,Math.ceil(n/6))
      for(let v=1;v<=n;v+=step){
        if(v>1 && n-v<step*.65)break
        const tick=el('span',{text:v})
        tick.style.left=100*(v-1)/n+'%'
        scale.append(tick)
      }
      if(n>1)scale.append(el('span',{text:n}))
      let start=1
      const colors=new Map()
      song.sections.forEach((part,i)=>{
        const count=lengths[i],end=start+count-1,key=part.name.trim().toLowerCase()
        if(!colors.has(key))colors.set(key,palette[colors.size%palette.length])
        const row=parts.children[i],segment=strip.children[i]
        row.style.setProperty('--tint',colors.get(key))
        row.querySelector('small').textContent=pad(start)+'–'+pad(end)
        segment.style.backgroundColor=colors.get(key)
        segment.style.flex=count+' 1 0'
        segment.style.backgroundSize=100/count+'% 100%'
        segment.style.boxShadow=n>48?'inset -1px 0 var(--bg)':'none'
        segment.style.backgroundImage=n<=48?'linear-gradient(to right,transparent calc(100% - 2px),var(--bg) 0)':'none'
        segment.setAttribute('aria-label',(part.name||'Part')+', bars '+start+' to '+end)
        start=end+1
      })
    }
    function redraw(i){
      markDirty();renderEditor()
      const row=document.querySelector('.editParts').children[i]
      row.scrollIntoView({block:'center'})
      return row
    }
    function move(i,j){
      if(i===j||j<0||j>=song.sections.length)return
      song.sections.splice(j,0,song.sections.splice(i,1)[0])
      moveRow(parts,i,j)
      moveRow(strip,i,j)
      markDirty()
      refresh()
    }
    const addPart=cmd('Add part','+',()=>choosePartName(name=>{
      name=T.nextPartName(name,song.sections.map(part=>part.name))
      song.sections.push({name,bars:+song.sections.at(-1).bars||4})
      const row=redraw(song.sections.length-1)
      const field=row.querySelector(name?'input[type=number]':'input[type=text]')
      field.focus()
      field.select()
    }))
    box.append(el('div',{class:'partsHeading'},[el('strong',{text:'Parts'}),total,addPart]),scale,strip,parts)
    song.sections.forEach(part=>{
      const label=bind(el('input',{type:'text','aria-label':'Part name',placeholder:'Part name'}),part,'name',false)
      const length=bind(el('input',{type:'number','aria-label':'Number of bars',min:1,max:999,inputmode:'numeric'}),part,'bars',true)
      label.oninput=length.oninput=refresh
      function removePart(){
        const i=song.sections.indexOf(part)
        if(i<0||song.sections.length<=1)return
        song.sections.splice(i,1)
        redraw(Math.min(i,song.sections.length-1))
      }
      const remove=cmd('Remove part','×',removePart)
      remove.className='removePart'
      remove.disabled=song.sections.length===1
      const handle=cmd('Part options and reorder','',()=>{
        const i=song.sections.indexOf(part)
        const panel=el('dialog',{class:'editorMenu','aria-label':'Part options'})
        function action(text,fn,disabled){
          const b=cmd(text,text,()=>{panel.close();fn()})
          b.disabled=disabled
          panel.append(b)
          return b
        }
        panel.append(el('h2',{text:part.name||'Part'}))
        action('Move up',()=>move(i,i-1),i===0)
        action('Move down',()=>move(i,i+1),i===song.sections.length-1)
        action('Remove part',removePart,song.sections.length===1).className='danger'
        action('Cancel',()=>{},false)
        panel.onclose=()=>panel.remove()
        document.body.append(panel);panel.showModal()
      })
      handle.append(el('span'))
      const row=el('div',{class:'partLine'},[label,el('small'),length,el('span',{text:'bars'}),handle,remove])
      const wrap=node2('div');wrap.append(row,partOptions(part));parts.append(wrap)
      strip.append(cmd('Go to part','',()=>{row.scrollIntoView({block:'center'});label.select()}))
      enableSectionDrag(handle,wrap,move)
    })
    refresh()
    box.appendChild(el('div', { class: 'savebar' }, [
      el('span', { id: 'saveStatus', class: 'savestat' }),
      el('button', { type: 'button', id: 'discardBtn', class: 'ghost', text: 'Discard', on: { click: () => { loadDraft(); renderEditor(); } } }),
      el('button', { type: 'button', id: 'saveBtn', class: 'go', text: 'Save song', on: { click: saveDraft } }),
    ]));
    updateSaveBar();
    $('delSong').disabled = songs.length < 2;
  }
  $('dupSong').addEventListener('click', async () => {
    if (dirty && !await confirmLeave()) return;
    const c = clone(songs[editIdx]); delete c.gigId; c.name += ' copy'; songs.push(c);
    editIdx = songs.length - 1; songs[editIdx].editedAt=Date.now(); saveSongs(); afterEdit(); loadDraft(); renderEditor();
  });
  $('delSong').addEventListener('click', async () => {
    if (songs.length < 2) return;
    if (!await confirmAction('Delete song','Delete "' + songs[editIdx].name + '"?','Delete')) return;
    songs.splice(editIdx, 1); editIdx = 0; settings.selected = 0; saveSongs(); saveSettings(); afterEdit(); loadDraft(); renderEditor();
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
