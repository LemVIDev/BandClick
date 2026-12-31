  const dialog = document.createElement('dialog')
  document.body.append(dialog)
  let db,user,view='Newest',filter='',creator='',list='',single=new URLSearchParams(location.search).get('track')
  function add(parent,tag,label){
    const e=document.createElement(tag)
    e.textContent=label
    parent.append(e)
    return e
  }
  function button(parent,label,fn){
    const b=add(parent,'button',label)
    b.type='button'
    b.style.margin='4px'
    b.onclick=async()=>{
      b.disabled=true
      try {await fn()} catch(err){notify(err.message)} finally {b.disabled=false}
    }
    return b
  }
  const open=button($('newSong').parentNode,'Community library',show)
  const upload=button(open.parentElement,'Publish song',publishSaved)
  upload.className='go'
  for(const control of [open,upload]){
    control.style.margin='0'
    control.style.flex='1 0 44%'
  }
  open.parentElement.style.flexWrap='wrap'
  dialog.id='communityLibrary'
  dialog.setAttribute('aria-label','Community library')
