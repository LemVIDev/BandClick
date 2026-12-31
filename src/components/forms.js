  /* ---------------- songs: editor ---------------- */
  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => { if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k === 'on') Object.entries(v).forEach(([ev, fn]) => e.addEventListener(ev, fn)); else e.setAttribute(k, v); });
    (kids || []).forEach((c) => e.appendChild(c));
    return e;
  }
  const songNameHint='Use Song name - Artist to show the artist separately. The artist is optional.'
  const songNameExample='The Reason - Hoobastank'
  function field(label, input) { const l = el('label', { text: label }); l.appendChild(input); return l; }
  // The editor works on a draft copy. Nothing reaches the Play tab or storage until Save is pressed.
  let draft = null, draftIdx = -1, dirty = false;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function loadDraft() { draft = clone(songs[editIdx]); draftIdx = editIdx; dirty = false; }
  function confirmAction(title,message,action,cancel='Cancel',danger=true) {
    return new Promise(resolve=>{
      const panel=el('dialog',{class:'bc-form decision','aria-label':title})
      const stay=el('button',{type:'button',text:cancel})
      const proceed=el('button',{type:'button',text:action})
      const body=el('p',{text:message,id:'decision-'+crypto.randomUUID()})
      panel.setAttribute('aria-describedby',body.id)
      panel.append(el('h2',{text:title}),body,el('div',{class:'actions'},[stay,proceed]))
      ;(danger?stay:proceed).className='go'
      if(danger)proceed.className='danger'
      stay.onclick=()=>panel.close()
      proceed.onclick=()=>panel.close('yes')
      panel.onkeydown=e=>e.stopPropagation()
      panel.onclose=()=>{panel.remove();resolve(panel.returnValue==='yes')}
      document.body.append(panel)
      panel.showModal()
    })
  }
  function confirmLeave(){
    return confirmAction('Unsaved changes','Leave “'+(draft.name||'this song')+'” without saving your edits?','Discard changes','Keep editing')
  }
