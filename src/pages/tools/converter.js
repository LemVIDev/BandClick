  function converter5(p){
    const tabs=group5(p,'row5 convertTabs5'),body=group5(p,'convert5')
    function show(mode){
      body.replaceChildren()
      ;[...tabs.children].forEach((b,i)=>b.classList.toggle('go',i===mode))
      transposeTool(body,mode>0,mode===2)
    }
    ;['Transpose','Capo','Easy Chords'].forEach((label,i)=>act(tabs,label,()=>show(i)))
    show(0)
  }
  function capoBoard5(p,fret){
    const first=Math.max(1,fret-3)
    const board=group5(p,'capo5')
    for(const n of ['e','B','G','D','A','E']){
      const row=group5(board,'string5')
      row.append(node2('b',n))
      for(let j=first;j<first+5;j++)row.append(node2('span',n==='G'&&[3,5,7,9,12].includes(j)?'●':'',j===fret?'lit':''))
    }
    const nums=group5(board,'string5 nums5');nums.append(node2('b'))
    for(let j=first;j<first+5;j++)nums.append(node2('span',j))
  }
  function diagram5(p,text){
    const details=node2('details');p.append(details);details.append(node2('summary','View chord diagrams'))
    details.ontoggle=()=>{
      if(!details.open||details.children.length>1)return
      for(const symbol of new Set(text.split(/[\s|,]+/).filter(Boolean))){
        const m=symbol.replaceAll('♭','b').replaceAll('♯','#').match(/^([A-G])([b#]?)([^/]*)(.*)$/)
        const type=m&&labTypes.find(t=>t.sym===m[3])
        details.append(node2('h3',symbol))
        if(!type){details.append(node2('small','Diagram unavailable'));continue}
        const root=('C D EF G A B'.indexOf(m[1])+12+(m[2]==='b'?-1:m[2]?1:0))%12
        if(m[4])details.append(node2('small','Base shape · play '+m[4].slice(1)+' in the bass'))
        guitarShapes(details,root,type)
      }
    }
  }
  function results5(out,r){
    let bpm=r.bpm
    out.replaceChildren(node2('h3','✓  Analysis complete'))
    const pair=group5(out,'two results5')
    const tempo=group5(pair),keyDisplay=group5(pair)
    tempo.append(node2('span','Tempo'),node2('div',bpm?bpm+' BPM':'Unclear','big5'))
    keyDisplay.append(node2('span','Likely key'),node2('div',r.key||'Unclear','big5'))
    out.append(node2('small',(r.strong?'Strong':'Uncertain')+' pulse · '+(r.clear?'Check by ear':'Key uncertain')))
    if(bpm){
      const row=group5(out,'row5','Beat options')
      for(const v of [Math.round(bpm/2),bpm,bpm*2]){
        const button=act(row,v+' BPM',()=>{bpm=v;out.querySelector('.big5').textContent=v+' BPM';for(const b of row.children)b.classList.toggle('go',b===button)})
        button.classList.toggle('go',v===bpm)
      }
      act(out,'Use in metronome',()=>{metroSet({bpm});setMode('metro');q('[data-tab=play]').click()},'wide go')
    }
    if(r.key){
      const key=noteNames.indexOf(r.key.split(' ')[0]),minor=r.key.endsWith('minor')
      const names=minor?['m','dim','','m','m','','']:['','m','m','','','m','dim']
      out.append(node2('p','Chords in '+r.key+' · '+(minor?scaleTypes['Natural minor']:scaleTypes.Major).map((x,i)=>note2(x+key)+names[i]).join('  ')))
      act(out,'Open Progression Builder',()=>{Object.assign(work5,{key,minor,bpm:bpm||work5.bpm});save5();openTool(6)},'wide')
    }
    act(out,'Listen again',()=>openTool(1),'wide')
  }
