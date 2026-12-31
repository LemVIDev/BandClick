  function group5(p,cls='box5',title){
    if(title)p.append(node2('h3',title))
    const el=node2('div','',cls);p.append(el);return el
  }
  function step5(p,label,value,min,max,set){
    const row=group5(p,'row5'),v=node2('strong')
    function change(n){value=Math.max(min,Math.min(max,value+n));v.textContent=label.replace('@',value);if(n)set(value)}
    act(row,'−',()=>change(-1));row.append(v);act(row,'+',()=>change(1));change(0)
    return row
  }
  function drawHead5(strings){
    const box=$('head5');box.replaceChildren()
    const mode=settings.tuner.mode
    if(!strings){pipe(box);return}
    const line=['electric','bass','five'].includes(mode),n=strings.length
    const wood=line?'#e4a75f':n===4?'#963e14':'#29282b'
    const shape=line?'M133 280 Q130 230 110 218 L147 40 C163 -12 266 9 242 66 Q181 119 220 190 L197 280Z':'M126 280 Q126 240 91 222 L79 37 Q134 32 165 9 Q197 32 251 37 L239 222 Q204 240 204 280Z'
    let svg='<svg viewBox="0 0 330 292"><defs><filter id="texture5"><feTurbulence type="fractalNoise" baseFrequency=".34 .036" numOctaves="4"/><feComposite in2="SourceGraphic" operator="in"/></filter><radialGradient id="post5"><stop stop-color="#171615"/><stop offset=".36" stop-color="#999"/><stop offset=".47" stop-color="#fff"/><stop offset=".58" stop-color="#222"/><stop offset=".85" stop-color="#ccc"/><stop offset="1" stop-color="#444"/></radialGradient><linearGradient id="metal5" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".5" stop-color="#666"/><stop offset="1" stop-color="#eee"/></linearGradient><linearGradient id="grain5"><stop stop-color="#24160b"/><stop offset=".5" stop-color="'+wood+'"/><stop offset="1" stop-color="'+wood+'"/></linearGradient></defs><path d="'+shape+'" fill="url(#grain5)" stroke="#cca97e" stroke-width="2"/><path d="'+shape+'" filter="url(#texture5)" opacity=".28"/><rect x="124" y="269" width="82" height="10" fill="#ede2cf"/>'
    strings.forEach((m,i)=>{
      const right=!line&&i>=n/2,x=line?131+i*8:right?211:119,y=224-(right?n-1-i:i)*(line?179/(n-1):148/(n/2-1)),side=right?1:-1
      svg+='<g data-pitch="'+m+'"><path stroke="#aaa" stroke-width="6" d="M'+x+' '+y+'h'+side*49+'"/><ellipse cx="'+(x+side*50)+'" cy="'+y+'" rx="11" ry="15" fill="url(#metal5)"/><circle cx="'+x+'" cy="'+y+'" r="12" fill="url(#post5)" stroke="#ddd"/><path class="wire" fill="none" stroke="#eee" stroke-width="'+(1+(n-i)*.28)+'" d="M'+x+' '+y+'L'+(134+i*62/(n-1))+' 270v22"/></g>'
      const b=act(box,Pitch.noteName(m),()=>{if(box.manual)tn.lock=m;highlightString(m);playRef(m)})
      b.dataset.pitch=m;b.style.cssText='top:'+y/2.92+'%;'+(right?'right':'left')+':0'
    })
    box.insertAdjacentHTML('afterbegin',svg+'</svg>')
    const row=group5(box,'row5')
    const auto=act(row,'Auto',()=>{box.manual=false;tn.lock=null;sync()})
    const manual=act(row,'Manual',()=>{box.manual=true;tn.lock=strings[0];sync()})
    function sync(){auto.classList.toggle('go',!box.manual);manual.classList.toggle('go',!!box.manual);highlightString(-1)}
    box.manual=false;sync()
  }
  originalTuner.querySelector('h2')?.remove()
  const gauge5=$('tunerCard')
  gauge5.before($('tMode').parentElement)
  gauge5.insertAdjacentHTML('afterbegin','<div id="digit5">—</div><div class="meter5"><i id="mark5"></i></div><div class="row5"><small>−50</small><small>0</small><small>+50</small></div>')
  gauge5.insertAdjacentHTML('afterend','<div id="head5"></div>')
  originalTuner.querySelector('h3')?.remove()
  $('tStrings').parentElement.hidden=true
  if(!store.get('bc.settings',{}).tuner){$('tMode').value=settings.tuner.mode='guitar'}
  renderStrings()
  function board5(p,root,ivs){
    const pcs=ivs.map(v=>(root+v)%12)
    neckView(p,instruments[settings.instrument5]||instruments.Guitar,root,pcs,pcs.map(note2))
  }
  let work5=store.get('bc.builder',{key:0,minor:false,bpm:90,items:[],loop:true,click:true})
