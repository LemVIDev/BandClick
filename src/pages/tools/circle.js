  function keyNotes(k){
    const notes='CDEFGAB'.split(''),changes=k<=6?signatureSteps.slice(0,k):['B♭','E♭','A♭','D♭','G♭'].slice(0,12-k)
    return Array.from({length:7},(_,i)=>{
      const letter=notes[(k*4+i+(k>6?1:0))%7]
      return changes.find(x=>x[0]===letter)||letter
    })
  }
  function circleLesson(p){
    const host=node2('div','','labWheel');p.append(host)
    function draw(){
      hushLesson()
      const k=labState.key,minor=labState.minor,notes=keyNotes(k)
      const order=minor?[5,6,0,1,2,3,4]:[0,1,2,3,4,5,6]
      const roman=minor?['i','ii°','III','iv','v','VI','VII']:['I','ii','iii','IV','V','vi','vii°']
      const qualities=[0,1,1,0,0,1,5]
      const chords=notes.map((n,i)=>n+['','m','m','','','m','°'][i])
      const title=notes[order[0]]+(minor?' minor':' major')
      const signature=notes.filter(n=>n.length>1)
      const sig=signature.length?signature.length+(k<=6?' sharps':' flats').replace(/s$/,signature.length===1?'':'s'):'No sharps or flats'
      host.replaceChildren()
      const choices=node2('div','','two')
      for(const [i,name] of ['Major','Natural minor'].entries()){
        act(choices,name,()=>{labState.minor=!!i;draw()}).setAttribute('aria-pressed',String(i===+minor))
      }
      host.append(choices)
      const pt=(a,r)=>[180+r*Math.sin(a*Math.PI/6),180-r*Math.cos(a*Math.PI/6)]
      const point=(a,r)=>pt(a,r).join(',')
      let svg='<svg viewBox="0 0 360 360" aria-label="Circle of fifths">'
      for(let j=0;j<12;j++){
        const rel=(j-k+12)%12
        for(let ring=0;ring<3;ring++){
          const inner=[61,101,142][ring],outer=[99,140,178][ring],gap=ring===2?.335:.49
          const a=j-gap,b=j+gap
          const active=ring===2?rel===0:[0,1,11].includes(rel)
          const home=rel===0&&ring===+minor
          const idx=ring===2?6:((rel===11?3:rel===1?4:0)+(ring?5:0))%7
          const label=active?chords[idx]:[keyLabels[j],keyNotes(j)[5]+'m',keyNotes(j)[6]+'°'][ring]
          const [x,y]=pt(j,(inner+outer)/2)
          const fill=home?'var(--accent)':active?['#51652c','#304e43','#684a32'][ring]:['#30332d','#242722','#21221f'][ring]
          svg+='<g role="button" tabindex="0" data-j="'+j+'" data-ring="'+ring+'" aria-label="'+label+(ring===0?' major':ring===1?' minor':' diminished')+'"><path d="M'+point(a,inner)+' A'+inner+' '+inner+' 0 0 1 '+point(b,inner)+' L'+point(b,outer)+' A'+outer+' '+outer+' 0 0 0 '+point(a,outer)+'Z" fill="'+fill+'" stroke="'+(active?'#c3ec73':'#41433d')+'"/><text x="'+x+'" y="'+(y+5)+'" fill="'+(home?'#12140e':active?'white':'#cbcdc7')+'" font-size="'+(label.length>2?13:15)+'">'+label+'</text></g>'
        }
      }
      const wheel=node2('div')
      wheel.innerHTML=svg+'<text x="180" y="175" fill="var(--accent)" font-size="21">'+title+'</text><text x="180" y="197" fill="#c2c5b9" font-size="12">'+sig+'</text></svg>'
      const hint=node2('p','Tap a major or minor key. The outer tabs play diminished chords.')
      for(const g of wheel.querySelectorAll('g')){
        const run=()=>{
          const j=+g.dataset.j,ring=+g.dataset.ring
          if(ring===2){
            const n=48+(j*7+11)%12
            hearLesson([n,n+3,n+6],undefined,inst5.value)
            hint.textContent=keyNotes(j)[6]+'° is the diminished chord on degree 7 of '+keyLabels[j]+' major. Its root is a half step below '+keyLabels[j]+'.'
          }else{labState.key=j;labState.minor=!!ring;draw()}
        }
        g.onclick=run;g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.stopPropagation();e.preventDefault();run()}}
      }
      host.append(wheel,hint,node2('h3','Chords in '+title))
      const tiles=node2('div','','labDegrees'),detail=node2('div','','labDetail')
      function select(i,sound){
        const d=order[i],root=(k*7+scaleTypes.Major[d])%12,t=labTypes[qualities[d]]
        const tones=[0,2,4].map(n=>notes[(d+n)%7])
        if(sound)hearLesson(t.ivs.map(n=>lessonRoot(inst5.value,root)+n),undefined,inst5.value)
        for(const [j,b] of [...tiles.children].entries())b.setAttribute('aria-pressed',String(j===i))
        detail.replaceChildren(node2('strong',chords[d]+'  ·  '+tones.join('  ')),node2('p',[
          'The tonic feels like home. Try returning here after the fifth chord.',
          'The second chord often leads to the fifth.',
          'This chord shares two notes with the tonic.',
          'The fourth chord moves away from home and can lead to the fifth.',
          minor?'The natural minor fifth is minor. Raising the seventh scale note gives a stronger major V.':'The fifth pulls back toward home. Try V then I.',
          'This chord shares two notes with the tonic.',
          minor?'The seventh chord sits a whole step below the tonic.':'The diminished triad creates tension that resolves to the tonic.'
        ][i]))
        board5(detail,root,t.ivs)
        act(detail,'View '+chords[d]+' shapes →',()=>{Object.assign(labState,{instrument:0,root,type:qualities[d],fromWheel:true,degree:i});openTool(2)})
      }
      order.forEach((d,i)=>{
        const b=act(tiles,'',()=>select(i,true));b.append(node2('span',roman[i]),node2('strong',chords[d]))
      })
      host.append(tiles,detail);select(labState.degree||0,false);labState.degree=0
      act(detail,'Explore '+title+' scale →',()=>{
        Object.assign(labState,{scaleRoot:(7*k+(minor?9:0))%12,scale:+minor,fromScaleWheel:true})
        openTool(3)
      },'wide')
      const relatives=notes[0]+' major and '+notes[5]+' minor share the same seven notes. '
      host.append(node2('h3','How to read the wheel'),node2('p',signature.length?'Key signature · '+(k<=6?signatureSteps.slice(0,k):['B♭','E♭','A♭','D♭','G♭'].slice(0,12-k)).join('  '):'Every note in this key is natural.'),node2('p',relatives+order.map(i=>notes[i]).join(' · ')),
        node2('p','From '+notes[0]+' major, move clockwise a fifth to '+notes[4]+' or counterclockwise a fourth to '+notes[3]+'. Each neighbor shares six scale notes.'),
        node2('p','The highlighted group shows the three major, three minor and one diminished triad. Tap the numbered chords to hear them.'))
    }
    draw()
  }
