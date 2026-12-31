  const prefs5=group5(q('main'),'prefs5')
  prefs5.hidden=true
  const gear5=act(q('.apphead'),'⚙︎',()=>{if(toolTab.classList.contains('on'))toolsHome();prefs5.hidden=false;window.scrollTo(0,0);back5.focus()},'info5')
  gear5.setAttribute('aria-label','Settings')
  gear5.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round"><path d="M10 2h4l1 3 2 1 3-.6 2 3.5-2 2v2l2 2-2 3.5-3-.6-2 1-1 3h-4l-1-3-2-1-3 .6-2-3.5 2-2v-2l-2-2L4 5.4 7 6l2-1Z"/><circle cx="12" cy="12" r="3.5"/></svg>'
  const back5=act(prefs5,'‹  Settings',()=>{prefs5.hidden=true;gear5.focus()},'back5')
  q('#tabs').addEventListener('click',()=>prefs5.hidden=true)
  for(const [i,id] of ['play','songs','band'].entries()){
    const section=$('tab-'+id)
    const b=act(section,'ⓘ',()=>explain5(i+8),'info5')
    section.prepend(b);b.setAttribute('aria-label',topics5[i+8]+' help')
  }
  const old5=$('clickChk').closest('.panel')
  old5.previousElementSibling.hidden=true
  const sound5=group5(prefs5,'box5','Sound & playback')
  sound5.append($('clickChk').parentElement,$('soundSel').parentElement,$('mix'))
  function toggle5(p,label,key,on=false){
    const l=node2('label',label,'row5'),c=node2('input')
    c.type='checkbox';c.checked=settings[key]??on
    c.onchange=()=>{settings[key]=c.checked;saveSettings();apply5()}
    l.append(c);p.append(l)
  }
  if(androidBuild)toggle5(sound5,'Background playback','background',true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&androidBuild&&settings.background===false&&play){stopPlayback();if(role==='host')sendStop()}})
  const feedback5=group5(prefs5,'box5','Beat & feedback')
  feedback5.append($('flashChk').parentElement,$('vibChk').parentElement,$('voiceChk').parentElement,$('voiceTest').closest('.slide'))
  const music5=group5(prefs5,'box5','Music preferences')
  const inst5=choose(music5,'Instrument',Object.keys(instruments).filter(n=>n!=='Piano'),()=>{
    settings.instrument5=inst5.value;saveSettings();apply5()
    $('tMode').value=['guitar','bass','ukulele','five','lowg','baritone'][inst5.selectedIndex];$('tMode').dispatchEvent(new Event('change'))
  })
  inst5.value=settings.instrument5||'Guitar'
  music5.append($('refVal').closest('label'))
  toggle5(music5,'Prefer flats','flat5');toggle5(music5,'Left-handed fretboards','left5')
  const display5=group5(prefs5,'box5','Display')
  toggle5(display5,'Keep screen awake during playback','awake',true)
  toggle5(display5,'Reduce animations','reduce5')
  const colors5={Lime:'#c6ff48',Mint:'#75ffd2',Sky:'#91d5ff',Amber:'#ffce75'}
  const accent5=choose(display5,'Accent color',Object.keys(colors5),()=>{settings.color5=accent5.value;saveSettings();apply5()})
  accent5.value=settings.color5||'Lime'
  function apply5(){
    document.body.classList.toggle('left5',!!settings.left5)
    document.body.classList.toggle('reduce5',!!settings.reduce5)
    document.documentElement.style.setProperty('--accent',colors5[settings.color5]||colors5.Lime)
    chordDraft.flats=!!settings.flat5
    noteNames.splice(0,12,...(settings.flat5?'C D♭ D E♭ E F G♭ G A♭ A B♭ B':'C C♯ D D♯ E F F♯ G G♯ A A♯ B').split(' '))
    labState.instrument=Object.keys(instruments).indexOf(inst5.value)
  }
  apply5()
  prefs5.append(node2('h3','Band & sync'),old5)
  const about5=group5(prefs5,'box5','Help & about')
  $('tourAgain').textContent='Replay tutorial';$('tourAgain').onclick=()=>intro5()
  about5.append($('tourAgain'))
  act(about5,'Help center',()=>{
    const d=sheet5('Help center','Select a topic.')
    topics5.forEach((n,i)=>act(d,n,()=>explain5(i),'wide'))
    act(d,'Close',()=>d.close(),'wide go')
  },'wide')
  act(about5,'Backup & restore',backup5,'wide')
  act(about5,'About BandClick',()=>{const d=sheet5('BandClick','2.0 RC13 · '+(androidBuild?'Android':'Web'));act(d,'Close',()=>d.close(),'wide')},'wide')
  document.addEventListener('DOMContentLoaded',()=>{
    if(!store.get('bc.tourDone',false))welcome5()
  },{once:true})
  window.back5=()=>{
    if(!prefs5.hidden){back5.click();return true}
    if(toolTab.classList.contains('on')&&!$('toolWork').hidden){toolsHome();return true}
    return false
  }
