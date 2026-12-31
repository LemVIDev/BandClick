  function guitarShapes(parent,root,t,instrument){
    const {OPEN,CHORDS,shapesFor,altVoicing,shapeTitle,chordSVG,ALTS}=guitarLab
    const cards=node2('div','','labShapes'),seen=new Set()
    function card(c,title,subtitle){
      if(!c||seen.has(c.f.join()))return
      seen.add(c.f.join())
      const notes=c.f.flatMap((f,i)=>f==='x'?[]:[OPEN[i]+f])
      const b=act(cards,'',()=>{
        for(const e of cards.children)e.setAttribute('aria-pressed',String(e===b))
        hearLesson(notes,undefined,instrument)
      })
      const desc=c.f.map(f=>f==='x'?'×':f).join(' ')
      b.setAttribute('aria-label','Play '+title+', frets '+desc)
      b.append(node2('strong','▷ '+title),node2('small',subtitle))
      b.insertAdjacentHTML('beforeend',chordSVG(c))
      b.append(node2('span',desc))
    }
    const forms=shapesFor(t,root)
    for(const c of CHORDS)if(c.n===guitarLab.NOTES[root]+t.sym&&!forms.some(f=>f.f.join()===c.f.join()))card(c,'Standard',c.b?'Barre':'Open strings')
    for(const shape of forms){
      const c=CHORDS.find(c=>c.f.join()===shape.f.join())||shape
      const omit=t.ivs.includes(7)&&!c.f.some((f,i)=>f!=='x'&&(OPEN[i]+f)%12===(root+7)%12)
      card(c,shapeTitle(shape),(c.b?'Barre':c.f.includes(0)?'Open':'Movable')+(omit?' · no 5th':''))
    }
    ALTS.forEach(([ss,degree],i)=>{
      const c=altVoicing(root,t.ivs,ss,degree)
      card(c,['High strings','1st inversion','2nd inversion'][i],note2(root+t.ivs[degree])+' in bass')
    })
    parent.append(node2('h3','Guitar voicings'),node2('p','Tap a shape to hear it. Lime marks the root. Numbers show suggested fingers, × means mute and ○ means open.'),cards)
    return ()=>(cards.querySelector('[aria-pressed=true]')||cards.firstElementChild)?.click()
  }
  function neckView(parent,strings,root,pcs,names,scale=false){
    const instrument=Object.keys(instruments).find(name=>instruments[name]===strings)
    const box=node2('div','','labNeck')
    const h=36*strings.length+44
    let svg='<svg viewBox="0 0 554 '+h+'" aria-label="Strings and frets 0 to 12" xmlns="http://www.w3.org/2000/svg">'
    svg+='<rect class="wood5" x="70" y="26" width="480" height="'+(h-60)+'" fill="#57392a" opacity=".46"/>'
    const text=(x,y,t,color='currentColor')=>'<text text-anchor="middle" x="'+x+'" y="'+y+'" fill="'+color+'">'+t+'</text>'
    for(let f=0;f<=12;f++){
      const x=70+40*f
      svg+='<path d="M'+x+' 36V'+(h-44)+'" stroke="'+(f?'#c7bab0':'#ddd')+'" stroke-width="'+(f?1:4)+'"/>'
      if(f)svg+=text(x-20,15,f)
      if([3,5,7,9,12].includes(f))svg+=text(x-20,h/2,f===12?'••':'•','#92968a')
    }
    strings.slice().reverse().forEach((m,i)=>{
      const y=36+36*i
      svg+=text(11,y+5,note2(m))+'<path stroke="#e2d1b9" stroke-width="'+(.7+i*.25)+'" d="M70 '+y+'H550"/>'
      for(let f=0;f<=12;f++){
        const midi=m+f,pc=midi%12,idx=pcs.indexOf(pc)
        const outside=idx<0
        if(outside&&!scale)continue
        const x=f?50+40*f:43,hit=pc===root
        const name=outside?note2(midi):names[idx]
        const fill=hit?'var(--accent)':outside?'#422f24':'#292c25'
        const stroke=hit?'var(--accent)':outside?'none':'#ccc'
        const ink=hit?'#10110f':outside?'#d1baaa':'white'
        svg+='<g class="'+(outside?'outsideScale':'tone')+'" tabindex="0" role="button" aria-label="'+name+', string '+(i+1)+', fret '+f+(outside?', outside scale':'')+'" data-midi="'+midi+'"><circle cx="'+x+'" cy="'+y+'" r="'+(outside?13:15)+'" fill="'+fill+'" stroke="'+stroke+'"/>'+text(x,y+5,name,ink)+'</g>'
      }
    })
    box.innerHTML=svg+'</svg>'
    for(const g of box.querySelectorAll('g')){
      const play=()=>{hearLesson([+g.dataset.midi],0,instrument);box.querySelector('.picked')?.classList.remove('picked');g.classList.add('picked')}
      g.onclick=play;g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();play()}}
    }
    parent.append(node2('h3','Fretboard'))
    const hint=node2('small','Swipe for all 12 frets. Tap a note to hear it. The accent color marks the root.')
    if(scale){
      const label=node2('label','Show all notes','scaleNotesSwitch')
      const toggle=node2('input')
      toggle.type='checkbox'
      toggle.checked=store.get('bc.scaleAllNotes',false)
      function updateNotes(){
        box.classList.toggle('showAllNotes',toggle.checked)
        hint.textContent=toggle.checked?'The accent color marks the root. Outlined notes belong to the scale. Tap any note to hear it.':'Swipe for all 12 frets. Tap a note to hear it. The accent color marks the root.'
      }
      toggle.onchange=()=>{store.set('bc.scaleAllNotes',toggle.checked);updateNotes()}
      updateNotes()
      label.append(toggle)
      parent.append(label)
    }
    parent.append(box,hint)
  }
  const keyLabels=['C','G','D','A','E','B','F♯','D♭','A♭','E♭','B♭','F']
  const signatureSteps=['F♯','C♯','G♯','D♯','A♯','E♯']
