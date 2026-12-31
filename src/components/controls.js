  const node2=(tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e}
  function put(parent,html,before=null){const t=document.createElement('template');t.innerHTML=html;parent.insertBefore(t.content,before)}
  function act(parent,label,fn,cls=''){const b=node2('button',label,cls);b.type='button';b.onclick=fn;parent.append(b);return b}
  let toastTimer
  function toast2(s){$('v2Toast').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('v2Toast').textContent='',3200)}
  const toolTab=$('tab-tuner'),originalTuner=node2('div')
  originalTuner.append(...toolTab.childNodes)
  put(toolTab,'<div id="toolMenu"><h2>Music tools</h2><input type="search" id="toolSearch" placeholder="Find a tool" aria-label="Find a tool"><p class="note">Choose a tool to practice offline.</p><div id="toolTiles" class="toolgrid"></div></div><button id="toolReturn" hidden>‹ All tools</button><div id="toolWork" hidden></div>')
  const noteNames='C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split(' ')
  const note2=n=>noteNames[(n%12+12)%12]
  const instruments={'Guitar':[40,45,50,55,59,64],Bass:[28,33,38,43],Ukulele:[67,60,64,69],Piano:[],'5-string bass':[23,28,33,38,43],'Low G ukulele':[55,60,64,69],'Baritone ukulele':[50,55,59,64],'Electric guitar':[40,45,50,55,59,64]}
  const scaleTypes={Major:[0,2,4,5,7,9,11],'Natural minor':[0,2,3,5,7,8,10],'Major pentatonic':[0,2,4,7,9],'Minor pentatonic':[0,3,5,7,10],Blues:[0,3,5,6,7,10],Dorian:[0,2,3,5,7,9,10],Lydian:[0,2,4,6,7,9,11],Phrygian:[0,1,3,5,7,8,10],Locrian:[0,1,3,5,6,8,10],Mixolydian:[0,2,4,5,7,9,10]}
  function choose(parent,title,items,cb){
    const l=node2('label',title),s=node2('select');s.setAttribute('aria-label',title)
    for(const n of items)s.add(new Option(n,n))
    s.onchange=cb;l.append(s);parent.append(l);return s
  }
  // The scale practice transport is local. Only its own sources are stopped.
  const scalePrefs={bpm:80,guide:false}
