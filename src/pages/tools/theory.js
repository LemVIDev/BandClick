  function theory(parent,scale){
    const types=scale?scaleTypes:Object.fromEntries(labTypes.map(t=>[chordTitle(t),t.ivs]))
    const fromWheel=!scale&&labState.fromWheel
    const scaleLink=scale&&labState.fromScaleWheel
    labState.fromWheel=labState.fromScaleWheel=false
    if(fromWheel||scaleLink)act(parent,'‹ Back to circle',()=>openTool(7),'labBack')
    const sel=node2('div','','labSelect');parent.append(sel)
    const instrument=choose(sel,'Instrument',Object.keys(instruments),draw)
    const spellings=noteNames.slice()
    if(scaleLink)spellings[labState.scaleRoot]=keyNotes(labState.key)[labState.minor?5:0]
    if(fromWheel)spellings[labState.root]=keyNotes(labState.key)[(labState.degree+(labState.minor?5:0))%7]
    const root=choose(sel,'Root',spellings,draw),type=choose(sel,scale?'Scale':'Chord',Object.keys(types),draw)
    const rootKey=scale?'scaleRoot':'root',typeKey=scale?'scale':'type'
    instrument.selectedIndex=labState.instrument;root.selectedIndex=labState[rootKey];type.selectedIndex=labState[typeKey]
    const result=node2('div');parent.append(result)
    function draw(){
      stopPractice();hushLesson()
      labState.instrument=instrument.selectedIndex;labState[rootKey]=root.selectedIndex;labState[typeKey]=type.selectedIndex
      result.replaceChildren()
      const r=root.selectedIndex,t=labTypes[type.selectedIndex],ivs=types[type.value]
      const notes=ivs.map(n=>n+r),pcs=notes.map(n=>n%12),strings=instruments[instrument.value]
      const letters='CDEFGAB'
      const letter=letters.indexOf(root.value[0])
      const degrees=scale?(ivs.length===7?[0,1,2,3,4,5,6]:null):
        ({sus2:[0,1,4],sus4:[0,3,4],add9:[0,1,2,4],'6':[0,2,4,5],m6:[0,2,4,5]}[t.id]||[0,2,4,6])
      const names=pcs.map((pc,i)=>{
        if(!degrees)return note2(pc)
        const idx=(letter+degrees[i])%7,delta=(pc-scaleTypes.Major[idx]+18)%12-6
        return letters[idx]+(delta<0?'♭':'♯').repeat(Math.abs(delta))
      })
      const header=node2('div','','labHear')
      header.append(node2('div',names.join(' · ')))
      const sound=instrument.value
      const base=lessonRoot(sound,r)
      const pitches=ivs.map(interval=>base+interval)
      let playShape
      const preview=act(header,scale?'▷ Scale':'▷ Chord',()=>{
        if(scale)hearLesson([...pitches,base+12],.32,sound)
        else if(playShape)playShape()
        else hearLesson(pitches,undefined,sound)
      })
      result.append(header)
      if(scale)practicePanel(result,pitches,names,preview,sound)
      const board=node2('div','','piano')
      if(strings.length){
        if(!scale&&(sound==='Guitar'||sound==='Electric guitar'))playShape=guitarShapes(result,r,t,sound)
        neckView(result,strings,r,pcs,names,scale)
        if(!scale&&!playShape){
          let best,score=Infinity
          for(let start=1;start<=12;start++){
            const search=(i,a,seen,cost)=>{
              if(cost>=score)return
              if(i===strings.length){if(seen.size===pcs.length){score=cost;best=a}return}
              for(const f of [0,start,start+1,start+2,start+3,-1]){
                const pc=(strings[i]+f)%12
                if(f>=0&&!pcs.includes(pc))continue
                search(i+1,[...a,f<0?'×':f],f<0?seen:new Set([...seen,pc]),cost+(f<0?9:f)+(!seen.size&&f>=0&&pc!==pcs[0]?6:0))
              }
            }
            search(0,[],new Set(),0)
          }
          if(best){
            const voicing=best.flatMap((f,i)=>f==='×'?[]:[strings[i]+f])
            playShape=()=>hearLesson(voicing,undefined,sound)
          }
          if(best)result.append(node2('strong','Frets in string order '+strings.map(note2).join('–')+'  ·  '+best.join(' ')))
        }
      }else{
        let j=0;for(let n=0;n<12;n++){const sharp=[1,3,6,8,10].includes(n);const key=node2('span',note2(n),(sharp?'sharp ':'')+(pcs.includes(n)?'hit':''));if(sharp)key.style.left=(j*100/7-4.5)+'%';else j++;board.append(key)}
      }
      if(!strings.length)result.append(board);const row=node2('div','','chips');result.append(row);notes.forEach((n,i)=>act(row,names[i],()=>hearLesson([pitches[i]],0,sound)))
    }draw()
  }
  // Share the current progression between both calculators for this session.
  const chordDraft={text:'',root:0,quality:0,bass:0,shift:0,fret:2,flats:false}
