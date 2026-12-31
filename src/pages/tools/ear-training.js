  function earGrade5(score,total){
    const percent=Math.round(score*100/total)
    const letter=percent>=90?'A':percent>=80?'B':percent>=70?'C':percent>=60?'D':'F'
    return letter+' · '+percent+'%'
  }
  function earDeck5(chords,types,level){
    function shuffled(values){
      const copy=values.slice()
      for(let i=copy.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1))
        ;[copy[i],copy[j]]=[copy[j],copy[i]]
      }
      return copy
    }
    const roots=shuffled(Array.from({length:12},(_,n)=>n))
    const pool=chords?types.filter(t=>!level?.ids || level.ids.includes(t.id)):roots
    const targets=[]
    while(targets.length<10)targets.push(...shuffled(pool))
    return targets.slice(0,10).map((answer,i)=>{
      const root=chords?roots[i]:answer
      const options=shuffled(pool.filter(t=>t!==answer)).slice(0,3)
      if(chords){
        // Beginner pairs each quality with two different roots.
        if(pool.length===2)options.push(...pool)
        const available=shuffled(roots.filter(r=>r!==root))
        answer={...answer,root}
        for(let j=0;j<options.length;j++)options[j]={...options[j],root:available.pop()}
      }
      const notes=chords?answer.ivs.map(v=>48+root+v):[60+root]
      return {root,answer,notes,choices:shuffled([answer,...options])}
    })
  }
  function ear5(p){
    const modes=group5(p,'earModes5')
    const box=group5(p)
    const sessions=new Map()
    const difficulty=choose(modes.parentElement,'Difficulty',Object.keys(earLevels5),()=>{
      store.set('bc.ear.level',difficulty.value)
      select(1)
    })
    difficulty.value=store.get('bc.ear.level','Beginner')
    if(!difficulty.value)difficulty.value='Beginner'
    const levelRow=difficulty.parentElement
    levelRow.className='earLevel5'
    box.before(levelRow)
    function select(mode){
      hushLesson()
      const chords=mode===1
      levelRow.hidden=!chords
      const level=chords?earLevels5[difficulty.value]:null
      const key=chords?'bc.ear.chord.'+difficulty.value:'bc.ear.note'
      const stats=store.get(key,{hits:0,total:0})
      ;[...modes.children].forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
      function start(){
        sessions.set(key,{deck:earDeck5(chords,labTypes,level),index:0,score:0})
        show()
      }
      function show(){
        const game=sessions.get(key)
        const q=game.deck[game.index]
        const title=t=>chords?note2(t.root)+t.sym:note2(t)
        const listen=()=>hearLesson(q.notes,0)
        const total=game.deck.length
        const heading=node2('div','','earHeader')
        const progress=node2('div','','earTrack')
        function updateProgress(){
          heading.replaceChildren(node2('strong','Question '+(game.index+1)+' / '+total),node2('span',game.score+' correct'))
          progress.replaceChildren(...game.deck.map((item,i)=>node2('i','',item.pick===undefined?(i===game.index?'current':''):item.pick===item.answer?'hit':'miss')))
        }
        updateProgress()
        box.replaceChildren(heading,progress)
        const prompt=node2('div',chords?'What chord is playing?':'What note is playing?','earPrompt')
        box.append(prompt)
        const replay=act(box,'Listen again',listen,'wide earReplay')
        const wave=node2('span','','earWave')
        wave.setAttribute('aria-hidden','true')
        for(const h of [6,13,20,10,16,7]){const bar=node2('i');bar.style.height=h+'px';wave.append(bar)}
        replay.prepend(wave)
        const grid=group5(box,'two earAnswers5')
        const answered=()=>q.pick!==undefined
        const buttons=q.choices.map(choice=>{
          const b=act(grid,title(choice),()=>{
            if(answered())return
            q.pick=choice
            stats.total++
            if(choice===q.answer){game.score++;stats.hits++}
            store.set(key,stats)
            feedback()
          })
          if(chords)b.append(node2('small',chordTitle(choice)))
          return b
        })
        function feedback(){
          updateProgress()
          const correct=q.pick===q.answer
          const final=game.index===total-1
          const grade=node2('div','', 'earGrade5')
          grade.setAttribute('role','status')
          const score=earGrade5(game.score,game.index+1)
          const answerText=title(q.answer)+(chords?' · '+q.notes.map(note2).join(' – '):'')
          if(final){
            const [letter,percent]=score.split(' · ')
            const ring=node2('div',letter,'earRing')
            ring.style.setProperty('--score',percent)
            const summary=node2('div')
            summary.append(node2('span','Final grade · '+(chords?difficulty.value:'Note')),
              node2('strong',percent),node2('div',game.score+' of '+total+' correct'))
            grade.classList.add('earFinal')
            grade.append(ring,summary)
            box.replaceChildren(grade,progress)
            box.append(node2('div',(correct?'Correct! ':'Last answer · ')+answerText,'earLast'),
              node2('div','All time · '+stats.hits+' of '+stats.total+' correct','earLast'))
            act(box,'New quiz',start,'wide go')
            const missed=game.deck.filter(item=>item.pick!==item.answer)
            box.append(node2('div',missed.length?'Review missed answers':'Perfect score!','earPrompt'))
            if(missed.length)box.append(node2('div','Tap a row to hear the correct answer.','earLast'))
            game.deck.forEach((item,i)=>{
              if(item.pick===item.answer)return
              const row=act(box,'',()=>hearLesson(item.notes,0),'earReview')
              row.append(node2('span',String(i+1).padStart(2,'0')),node2('span','You chose '+title(item.pick)),node2('strong',title(item.answer)))
            })
            box.scrollIntoView({block:'start'})
            return
          }
          buttons.forEach((b,i)=>{
            b.disabled=true
            if(q.choices[i]===q.answer)b.classList.add('go')
            else if(q.choices[i]===q.pick)b.classList.add('earWrong')
          })
          grade.append(node2('strong',(correct?'Correct! ':'Answer · ')+answerText),
            node2('span','Grade so far '+score+'  ·  '+game.score+'/'+(game.index+1)+' correct'))
          box.append(grade)
          act(box,'Next question',()=>{game.index++;show()},'wide go')
          const advance=box.lastElementChild
          if(chords)board5(box,q.root,q.answer.ivs)
          advance.scrollIntoView({block:'nearest'})
        }
        if(answered())feedback()
        else {
          listen()
          box.scrollIntoView({block:'nearest'})
        }
      }
      if(sessions.has(key))show()
      else {
        box.replaceChildren(node2('strong',chords?'Identify the chord':'Identify the note','earPrompt'),node2('p',chords?level.tip+' Choose from four chords with different roots.':'Listen to a single note and choose its name.'))
        act(box,'Start 10 questions',start,'wide go')
      }
    }
    ;['Note','Chord'].forEach((name,i)=>act(modes,name,()=>select(i)))
    select(1)
  }
