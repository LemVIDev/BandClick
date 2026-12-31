  function side(data,id='*'){
    if(!net.ws||net.ws.readyState!==1||role==='solo')return
    if(localMode){
      if(role==='member'&&!net.ws.v2)return
      net.ws.post('data',id+'|'+JSON.stringify(data))
    }else send({t:'band2',data,id})
  }
  function receiveSide(value){
    const cut=value.indexOf('|')
    try{readBand(JSON.parse(value.slice(cut+1)),value.slice(0,cut))}catch{}
  }
  function readBand(d,id){
    if(!d||typeof d!=='object')return
    if(d.kind==='hello'&&role==='member'){net.ws.v2=true;announce2();return}
    if(d.kind==='status'&&role==='host'){
      roster2.set(id,{name:String(d.name||'Player').slice(0,30),part:roles2.includes(d.part)?d.part:'Everyone',ready:d.ready===true,file:d.file,at:Date.now()})
      drawRoster()
    }
    if(d.kind==='resync'&&role==='host'&&play?.cmd)send({t:'cmd',payload:play.cmd})
    if(!localMode||sessionServer.secret)fileMessage(d,id).catch(()=>transferText('Transfer failed. Try sending again.'))
  }
  function drawRoster(){
    const list=$('roster');list.replaceChildren()
    if(role==='host'){
      for(const [id,v] of roster2){
        if(Date.now()-v.at>11000){roster2.delete(id);continue}
        list.append(node2('p',(v.ready?'✓ ':'○ ')+v.name+' · '+v.part+(backing?(v.file===backing.id?' · Audio ready':' · Click only') :'')))
      }
      const unknown=Math.max(0,net.n-1-roster2.size)
      if(unknown)list.append(node2('small',unknown+' waiting for status or using an earlier version'))
    }
  }
  function announce2(){
    if(role==='member')side({kind:'status',name:mix2.name,part:mix2.instrument,ready:ready2,file:backing?.id||''})
    if(role==='host')drawRoster()
  }
  function refreshBand(){
    if(!$('ready2'))return
    $('ready2').disabled=role!=='member';$('sync2').disabled=role==='solo'
    $('ready2').textContent=ready2?'✓ Ready':'Mark ready'
    if(role==='host')side({kind:'hello'})
    if(localMode&&role==='member'&&!sessionServer.secret)transferText('Scan the host QR to receive shared audio.')
    if(role!=='solo')$('playerPanel').open=true
    if($('sendFile'))$('sendFile').hidden=role!=='host'
    announce2()
  }
  function resetBand(){
    roster2.clear();ready2=false;retryLocal=0;cancelTransfer()
    if(backing?.received)resetTrack()
    $('quality').textContent='';$('roster').replaceChildren()
  }
  $('ready2').onclick=()=>{ready2=!ready2;refreshBand()}
  $('sync2').onclick=()=>{
    net.samples=[];startClockSync()
    if(role==='member'){if(play)play.cmdStart=null;side({kind:'resync'})}
    if(role==='host'&&play?.cmd)startFrom(play.it.bar>1?Math.min(play.song.endBar,play.it.bar-1):1,0)
    toast2('Refreshing clock samples…')
  }
  setInterval(()=>{
    if(role==='solo')return
    announce2()
    const rtt=net.samples.slice(-5).map(x=>x.rtt).sort((a,b)=>a-b)
    const ms=Math.round(rtt[Math.floor(rtt.length/2)]||0)
    $('quality').textContent=net.ws?.readyState!==1?'Reconnecting…':!rtt.length?'Measuring…':(ms<40?'Good':ms<120?'Fair':'Slow')+' · '+ms+' ms round trip · '+(net.n||1)+' connected'
  },3000)
