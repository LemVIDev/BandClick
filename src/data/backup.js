  function backup5(){
    const d=sheet5('Backup & restore','Save your songs and saved progressions as JSON. Audio files and device settings stay on this device.')
    const file=node2('input');file.type='file';file.accept='.json,application/json';file.hidden=true;d.append(file)
    act(d,'Export backup',()=>{
      const payload=JSON.stringify({format:'BC5',songs,gig:queue2,gaps,progressions:store.get('bc.progressions',[])})
      if(androidBuild&&localPort){localPort.postMessage('0|backup|'+payload);return}
      const link=node2('a','Download backup')
      link.href=URL.createObjectURL(new Blob([payload],{type:'application/json'}))
      link.download='BandClick-backup.json';d.append(link);link.click()
      d.addEventListener('close',()=>URL.revokeObjectURL(link.href))
    },'wide')
    const msg=node2('p')
    file.onchange=async()=>{
      if(!file.files.length)return
      if(play||dirty||role!=='solo'){msg.textContent='Stop playback, save edits and leave your session first.';return}
      try{
        const data=JSON.parse(await file.files[0].text())
        const valid=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h
        if(data.format!=='BC5'||!Array.isArray(data.songs)||!data.songs.length||!Array.isArray(data.progressions))throw Error()
        for(const song of data.songs){
          if(typeof song.name!=='string'||!valid(song.bpm,20,400)||!Array.isArray(song.sections)||!song.sections.length||!song.sections.every(s=>typeof s.name==='string'&&valid(s.bars,1,999)))throw Error()
          sanitizeSong(song)
        }
        for(const {title,data:w} of data.progressions){
          if(typeof title!=='string'||!valid(w.bpm,20,400)||!valid(w.key,0,11)||!Array.isArray(w.items)||!w.items.every(c=>typeof c.name==='string'&&valid(c.beats,1,128)&&valid(c.root,0,11)&&Array.isArray(c.ivs)&&c.ivs.length===3&&c.ivs.every(n=>valid(n,0,11))))throw Error()
        }
        if(!await confirmAction('Restore backup','Replace local songs and saved progressions with '+data.songs.length+' songs and '+data.progressions.length+' progressions?','Replace'))return
        const prev=localStorage.getItem('bc.songs')
        if(!store.set('bc.songs',data.songs))throw Error()
        if(!store.set('bc.progressions',data.progressions)){
          if(prev===null)localStorage.removeItem('bc.songs');else localStorage.setItem('bc.songs',prev)
          throw Error()
        }
        store.set('bc.gaps',Array.isArray(data.gaps)?data.gaps.map(gapSeconds):[])
        store.set('bc.gig',Array.isArray(data.gig)?data.gig.filter(id=>typeof id==='string'):[]);location.reload()
      }catch{msg.textContent='Restore failed. Check the backup format and available storage.'}
      finally{file.value=''}
    }
    act(d,'Restore backup',()=>file.click(),'wide')
    d.append(msg);act(d,'Close',()=>d.close(),'wide go')
  }

  if (location.hash === '#song-finder') {
    document.querySelector('[data-tab="songs"]').click();
    $('song-finder').open = true;
  }
