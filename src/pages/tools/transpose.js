  function transposeTool(p,capo,easy=false){
    const draft=chordDraft,amount=capo?'fret':'shift'
    const qualities=[...labTypes.map(t=>[chordTitle(t),t.sym]),['Power 5','5'],['Dominant 9','9'],['Major 9','maj9'],['Minor 9','m9'],['Minor major 7','mMaj7'],['Dominant 11','11'],['Dominant 13','13']]
    const names=()=> (draft.flats?'C D♭ D E♭ E F G♭ G A♭ A B♭ B':'C C♯ D D♯ E F F♯ G G♯ A A♯ B').split(' ')
    const box=node2('div','','composer');p.append(box)
    const top=node2('div','','chordTop'),roots=node2('div','','chordRoots')
    top.append(node2('span','Root note'))
    const spelling=act(top,'',()=>{
      draft.flats=!draft.flats
      names().forEach((name,i)=>{bass.options[i+1].text=name})
      bass.dispatchEvent(new Event('change',{bubbles:true}))
      update()
    })
    spelling.setAttribute('aria-label','Switch between sharp and flat names')
    roots.setAttribute('role','group');roots.setAttribute('aria-label','Root note')
    names().forEach((n,i)=>act(roots,n,()=>{draft.root=i;update()}))
    const pick=node2('div','','two chordChoices')
    box.append(top,roots,pick)
    const type=choose(pick,'Chord type',qualities.map(x=>x[0]),update)
    const bass=choose(pick,'Bass note',['None',...names()],update)
    type.selectedIndex=draft.quality;bass.selectedIndex=draft.bass
    const actions=node2('div','','chordActions')
    const chord=()=>names()[draft.root]+qualities[type.selectedIndex][1]+(bass.selectedIndex?'/'+names()[bass.selectedIndex-1]:'')
    const add=act(actions,'',()=>{
      input.value=input.value.trimEnd()+(input.value.trim()?' ':'')+chord()
      update();input.scrollTop=input.scrollHeight;out.scrollTop=out.scrollHeight
    },'go')
    const undo=act(actions,'Remove last',()=>{
      input.value=input.value.trimEnd().replace(/[^\s,|]+[\s,|]*$/,'').replace(/[\s,|]+$/,'')
      update();input.scrollTop=input.scrollHeight;out.scrollTop=out.scrollHeight
    })
    const row=node2('div','','chordTop')
    row.append(node2('label',capo?'Sounding chords':'Chords'));row.firstChild.htmlFor='chords2'
    const clear=act(row,'Clear',async()=>{if(await confirmAction('Clear chords','Clear all chords from all converter tabs?','Clear')){input.value='';update()}})
    const input=node2('textarea')
    input.id='chords2';input.rows=2;input.placeholder='Add a chord above or paste chords here';input.spellcheck=false
    input.value=draft.text;input.oninput=update
    if(capo){
      const addPanel=node2('details')
      addPanel.open=!draft.text
      addPanel.append(node2('summary','Add chords'),top,roots,pick,actions)
      box.append(addPanel)
    }else box.append(actions)
    box.append(row,input)
    const s=choose(box,capo?'Capo fret':'Semitones',Array.from({length:capo?12:25},(_,i)=>String(capo?i:i-12)),update)
    s.value=String(draft[amount])
    const out=node2('output')
    box.append(node2('small',capo?'Play these shapes':'Transposed chords'),out)
    const more=group5(box,'more5')
    const visual=node2('div','','visual5');out.previousSibling.before(visual)
    const chips=group5(box,'chips converted5')
    if(capo)s.parentElement.hidden=true
    if(!capo){
      const pair=group5(box,'two');box.prepend(pair)
      const from=choose(pair,'Original key',names(),byKey),to=choose(pair,'Target key',names(),byKey)
      function byKey(){s.value=String(to.selectedIndex-from.selectedIndex);s.dispatchEvent(new Event('change'))}
      s.onchange=()=>{to.selectedIndex=(from.selectedIndex+12+Number(s.value))%12;update()}
      to.selectedIndex=(12+Number(s.value))%12
    }
    function update(){
      draft.text=input.value;draft[amount]=+s.value;draft.quality=type.selectedIndex;draft.bass=bass.selectedIndex
      const spell=names()
      spelling.textContent=draft.flats?'♭ Flats ⇄':'♯ Sharps ⇄'
      Array.from(roots.children).forEach((b,i)=>{b.textContent=spell[i];b.setAttribute('aria-pressed',String(i===draft.root))})
      add.textContent='+ Add '+chord()
      undo.disabled=clear.disabled=!draft.text.trim()
      const shift=+s.value*(capo?-1:1)
      const change=(_,space,n,alt)=>space+spell[('C D EF G A B'.indexOf(n)+shift+24+(alt?/[#♯]/.test(alt)?1:-1:0))%12]
      out.textContent=draft.text.trim()?(shift%12?draft.text.replace(/(^|[\s|/,])([A-G])([#b♭♯]?)/g,change):draft.text):'—'
      more.replaceChildren();visual.replaceChildren();chips.replaceChildren()
      if(!easy&&draft.text.trim()){
        for(const c of out.textContent.split(/[\s,|]+/).filter(Boolean))chips.append(node2('b',c))
      }
      out.after(chips);out.hidden=true
      if(easy){
        out.hidden=out.previousSibling.hidden=true
        if(!draft.text.trim())return
        const rows=Array.from({length:12},(_,f)=>{
          const text=draft.text.replace(/(^|[\s|/,])([A-G])([#b♭♯]?)/g,(_,space,n,a)=>space+spell[('C D EF G A B'.indexOf(n)+24-f+(a?/[#♯]/.test(a)?1:-1:0))%12])
          return {f,text,cost:text.trim().split(/[\s|,]+/).filter(x=>!/^([ADE](m|7|m7|sus4)?|[CG](7|maj7)?)$/.test(x)).length}
        }).sort((a,b)=>a.cost-b.cost||a.f-b.f)
        more.append(node2('h3','Recommended positions'))
        for(const {f,text,cost} of rows.slice(0,3)){
          const card=group5(more)
          card.append(node2('strong',f?'Capo '+f:'No capo'),node2('p',text),node2('small',cost+' shapes outside common open chords'))
          act(card,'Use this position',()=>{draft.fret=f;p.previousElementSibling.children[1].click()},'wide')
        }
        return
      }
      if(capo){
        step5(visual,'Fret @',+s.value,0,11,v=>{s.value=String(v);update()})
        capoBoard5(visual,+s.value)
      }
      if(draft.text.trim()){
        act(more,'Copy',async()=>{try{await navigator.clipboard.writeText(out.textContent);toast2('Copied')}catch{out.hidden=false;toast2('Select the result to copy manually.')}})
        diagram5(more,out.textContent)
      }
    }
    update()
  }
