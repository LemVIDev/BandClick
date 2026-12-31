  function markDirty() {
    dirty = true; updateSaveBar();

  }
  function updateSaveBar() {
    const st = $('saveStatus'), btn = $('saveBtn'), dis = $('discardBtn');
    if (!st) return;
    st.textContent = dirty ? 'Unsaved changes' : 'All changes saved';
    st.className = 'savestat' + (dirty ? ' dirty' : '');
    btn.disabled = !dirty; dis.disabled = !dirty;
  }
  function bind(input, obj, key, num) {
    input.value = obj[key];
    input.addEventListener('input', () => { obj[key] = num ? (input.value === '' ? '' : Number(input.value)) : input.value; markDirty(); });
    return input;
  }
  let taps = [];
  function tapTempo(obj, bpmInput) {
    const t = performance.now();
    if (taps.length && t - taps[taps.length - 1] > 2000) taps = [];
    taps.push(t); taps = taps.slice(-7);
    if (taps.length >= 2) {
      const avg = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
      obj.bpm = Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(60000 / avg))); bpmInput.value = obj.bpm; markDirty();
    }
  }
  // Make a song safe to store and play. Returns the names of anything that had to be corrected.
  // Only the known fields are touched, so any extra fields you add to a song are left alone.
  function sanitizeSong(sg) {
    const fixed = new Set();
    const num = (v, lo, hi, d) => { if (v === '' || v == null) return d; const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
    sg.name = String(sg.name || '').trim() || 'Untitled';
    const bpm = num(sg.bpm, BPM_MIN, BPM_MAX, 120); if (bpm !== Number(sg.bpm)) fixed.add('tempo'); sg.bpm = bpm;
    const beats = num(sg.beats, 1, 32, 4); if (beats !== Number(sg.beats)) fixed.add('beats per bar'); sg.beats = beats;
    sg.den = [1, 2, 4, 8, 16].includes(Number(sg.den)) ? Number(sg.den) : 4;
    sg.sub = num(sg.sub, 1, 4, 1);
    const acc = String(sg.accent == null ? '' : sg.accent);
    if (!/^[012]+$/.test(acc) || acc.length !== beats) { if (acc !== '') fixed.add('accent pattern'); sg.accent = '2' + '1'.repeat(beats - 1); } else sg.accent = acc;
    if (!Array.isArray(sg.sections)) sg.sections = [];
    sg.sections = sg.sections.filter((x) => x && typeof x === 'object');
    if (!sg.sections.length) sg.sections.push({ name: 'Part', bars: 4 });
    sg.sections.forEach((x) => {
      x.name = String(x.name || '').trim() || 'Part';
      const b = num(x.bars, 1, 999, 4); if (b !== Number(x.bars)) fixed.add('bars'); x.bars = b;
    });
    return [...fixed];
  }
  function saveDraft() {
    if (!dirty) return;
    const fixed = sanitizeSong(draft);
    const previous = songs[editIdx];
    songs[editIdx] = {...clone(draft), editedAt:Date.now()};
    if (backing?.song === previous) backing.song = songs[editIdx];
    const ok = saveSongs(); afterEdit(); draft = clone(songs[editIdx]); dirty = !ok;
    renderEditor();
    const st = $('saveStatus');
    st.textContent = !ok ? "Couldn't save: browser storage is full or blocked" : fixed.length ? 'Saved. Fixed: ' + fixed.join(', ') : 'Saved';
    st.className = 'savestat ' + (ok ? 'ok' : 'dirty');
    if (ok) setTimeout(() => { if (!dirty) updateSaveBar(); }, fixed.length ? 4000 : 1800);
  }
  function afterEdit() { renderSongSelect(); renderSections(); }
  const finderPanel=$('song-finder'), tools=el('div',{class:'songTools'})
  document.querySelector('.apphead').append(tools)
  const cmd=(name,text,click)=>el('button',{type:'button','aria-label':name,title:name,text,on:{click}})
  const find=cmd('Song finder','',()=>{
    finderPanel.open=!finderPanel.open
    if(finderPanel.open)window.scrollTo(0,0)
  })
  find.append(finderPanel.querySelector('svg').cloneNode(true))
  function choosePartName(add) {
    const panel=el('dialog',{class:'editorMenu partPicker','aria-label':'Add part'})
    const grid=el('div',{class:'partChoices'})
    function pick(name){
      panel.close()
      add(name)
    }
    const names=['Intro','Verse','Pre-chorus','Chorus','Post-chorus','Bridge','Instrumental','Solo','Interlude','Break','Breakdown','Refrain','Tag','Hook','Ending','Outro']
    for(const name of names) grid.append(cmd(name,name,()=>pick(name)))
    const other=cmd('Other — type a name','Other — type a name',()=>pick(''))
    other.className='go'
    panel.append(el('h2',{text:'Add part'}),grid,other,cmd('Cancel','Cancel',()=>panel.close()))
    panel.onclose=()=>panel.remove()
    document.body.append(panel)
    panel.showModal()
  }
  const songMenu=el('dialog',{class:'editorMenu','aria-label':'Song options'})
  const toolbar=$('newSong').parentElement
  songMenu.append(toolbar)
  document.body.append(songMenu)
  toolbar.addEventListener('click',e=>{if(e.target.closest('button'))songMenu.close()},true)
  toolbar.prepend(cmd('Rename song','Rename song',()=>{
    $('editTitle').hidden=false
    $('editTitle').querySelector('input').select()
  }))
  songMenu.append(cmd('Cancel','Cancel',()=>songMenu.close()))
  tools.append(find,cmd('New song','+',()=>$('newSong').click()))

  // Preview shifts with transforms. Only commit the order on pointer release.
