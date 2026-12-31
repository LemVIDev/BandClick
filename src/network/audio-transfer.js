  const randomSecret=()=>encode2(crypto.getRandomValues(new Uint8Array(32)))
  const fileKey=secret=>crypto.subtle.importKey('raw',decode2(secret),'AES-GCM',false,['encrypt','decrypt'])
  const chunkSize=32768
  let offer2=null,incoming=null,timeout2
  put($('playerPanel'),'<button id="sendFile" hidden>Share with band</button><div id="transferInfo" aria-live="polite"></div>')
  function transferText(s){$('transferInfo').textContent=s}
  function cancelTransfer(){offer2=incoming=null;clearTimeout(timeout2);transferText('')}
  $('sendFile').onclick=async()=>{
    if(role!=='host'||!backing||backing.song!==currentSong()||play||preparingTrack)return transferText('Stop playback and load your audio under Play → Practice first.')
    if(net.n<2)return toast2('Wait for a band member to join first.')
    if(!await confirmAction('Share audio','Offer “'+backing.name+'” to all connected '+(localMode?'local QR players':'band members via the online relay')+'? Only share files you have permission to distribute.','Share','Cancel',false))return
    cancelTransfer()
    const track=backing,secret=sessionServer.secret,socket=net.ws
    try{
      const iv=crypto.getRandomValues(new Uint8Array(12))
      const bytes=new Uint8Array(!localMode?await track.blob.arrayBuffer():await crypto.subtle.encrypt({name:'AES-GCM',iv},await fileKey(secret),await track.blob.arrayBuffer()))
      if(socket!==net.ws||backing!==track||sessionServer.secret!==secret||role!=='host')return
      const info={kind:'offer',id:track.id,iv:encode2(iv),size:bytes.length,name:track.name.slice(0,100),offset:+$('offset2').value}
      offer2={bytes,info}
      side(info);transferText('Offered to connected players. Share again for late arrivals.');toast2('Track offered. Check readiness in Band.')
    }catch{transferText('Could not prepare this track.')}
  }
  function pull2(t){
    clearTimeout(timeout2)
    timeout2=setTimeout(()=>{if(incoming===t){incoming=null;transferText('Transfer timed out. Ask the host to share again.')}},15000)
    side({kind:'pull',id:t.id,seq:t.seq,iv:t.iv})
    transferText('Receiving · '+Math.floor(t.pos*100/t.size)+'%')
    act($('transferInfo'),'Cancel',cancelTransfer)
  }
  async function fileMessage(d,sender){
    if(role==='host'&&d.kind==='pull'&&offer2&&d.id===backing?.id&&d.id===offer2.info.id&&d.iv===offer2.info.iv){
      const start=d.seq*chunkSize
      if(Number.isSafeInteger(d.seq)&&start>=0&&start<offer2.bytes.length)
        side({kind:'bytes',iv:d.iv,seq:d.seq,bytes:encode2(offer2.bytes.subarray(start,start+chunkSize))},sender)
      return
    }
    if(role!=='member'||sender!=='host')return
    if(d.kind==='offer'&&!play&&!incoming&&Number.isInteger(d.size)&&d.size>(localMode?16:0)&&d.size<=(localMode?33554448:33554432)&&/^[a-f0-9]{64}$/.test(d.id)&&decode2(d.iv).length===12){
      if(d.id===backing?.id)return announce2()
      $('playerPanel').open=true
      toast2('Host offered audio. Open Band to accept.')
      transferText(String(d.name).slice(0,100)+' · '+(d.size/1048576).toFixed(1)+' MB · For this session only')
      act($('transferInfo'),'Accept audio',()=>{ensureAudio();incoming={...d,seq:0,pos:0,bytes:new Uint8Array(d.size)};pull2(incoming)})
      act($('transferInfo'),'Clicks only',cancelTransfer)
    }
    const t=incoming
    if(!t||d.kind!=='bytes'||d.iv!==t.iv||d.seq!==t.seq)return
    const part=decode2(d.bytes)
    if(part.length!==Math.min(chunkSize,t.size-t.pos))return
    t.bytes.set(part,t.pos);t.pos+=part.length;t.seq++
    if(t.pos<t.size)return pull2(t)
    clearTimeout(timeout2);transferText('Checking audio…')
    try{
      const raw=!localMode?t.bytes.buffer:await crypto.subtle.decrypt({name:'AES-GCM',iv:decode2(t.iv)},await fileKey(sessionServer.secret),t.bytes)
      if(incoming!==t)return
      await loadTrack(new Blob([raw]),String(t.name),t.id,Number(t.offset)||0,t)
      if(incoming===t)transferText(backNode?'Playing with host.':'Audio ready for next start.')
    }finally{if(incoming===t)incoming=null}
  }

  // Rebuild bar columns from OCR word positions. Keep cues and chord numbers out.
