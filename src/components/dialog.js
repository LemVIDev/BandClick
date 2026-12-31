  function sheet(title,action,fields=[],message='',danger=false){
    return new Promise(resolve=>{
      const panel=add(document.body,'dialog','')
      panel.className='bc-form'
      const form=add(panel,'form','')
      form.noValidate=true
      const heading=add(form,'h2',title)
      heading.id='bc-'+crypto.randomUUID()
      panel.setAttribute('aria-labelledby',heading.id)
      if(message)add(form,'p',message).style.whiteSpace='pre-line'
      for(const [name,label,config,value='',required=false] of fields){
        if(config==='saved'){
          const field=add(form,'div','')
          add(field,'label',label)
          const pick=add(field,'select','')
          pick.name=name
          pick.setAttribute('aria-label',label)
          songs.forEach((song,i)=>pick.add(new Option(song.name||'Untitled',String(i))))
          pick.value=String(value)
          const summary=add(field,'small','')
          const preview=()=>{
            const selected=songs[Number(pick.value)]
            const artist=form.elements.namedItem('artist')
            const sections=selected.sections||[]
            summary.textContent=selected.bpm+' BPM · '+selected.beats+'/'+(selected.den||4)+' · '+sections.reduce((sum,x)=>sum+(Number(x.bars)||0),0)+' bars'
            artist.value=selected.name?.split(/\s+[—–-]\s+/).slice(1).join(' — ')||''
          }
          pick.onchange=preview
          queueMicrotask(preview)
          continue
        }
        if(Array.isArray(config)){
          const group=add(form,'fieldset','')
          add(group,'legend',label)
          const choices=add(group,'div','')
          choices.className='choices'
          const hint=add(group,'small','')
          for(const [key,text,detail] of config){
            const option=add(choices,'label','')
            const radio=add(option,'input','')
            radio.type='radio'
            radio.name=name
            radio.value=key
            radio.checked=key===value
            radio.onchange=()=>{hint.textContent=detail||''}
            if(radio.checked)radio.onchange()
            add(option,'span',text)
          }
          continue
        }
        const secret=name==='password'||name==='confirmPassword'
        const wrapper=secret?block(form,'passwordField'):form
        const field=add(wrapper,'label',label)
        const input=add(field,config>200?'textarea':'input','')
        if(secret){
          input.type='password'
          input.autocomplete=action==='Sign in'?'current-password':'new-password'
          input.autocapitalize='none'
          input.spellcheck=false
          const toggle=add(wrapper,'button','')
          toggle.type='button'
          const reveal=visible=>{
            input.type=visible?'text':'password'
            toggle.replaceChildren(icon(visible?'eyeOff':'eye'))
            toggle.setAttribute('aria-pressed',String(visible))
            toggle.setAttribute('aria-label',(visible?'Hide ':'Show ')+label.toLowerCase())
          }
          reveal(false)
          toggle.onclick=()=>reveal(input.type==='password')
        }else if(config<=200)input.type='text'
        if(name==='username'){input.autocomplete='username';input.autocapitalize='none';input.spellcheck=false}
        input.name=name
        input.value=value
        input.maxLength=config
        input.required=required
        input.placeholder=label==='Song name'?songNameExample:label.split(' (')[0]
      }
      const error=add(form,'p','')
      error.setAttribute('role','alert')
      error.style.color='var(--danger)'
      error.hidden=true
      const actions=add(form,'div','')
      actions.className='actions'
      if(action){
        const cancel=add(actions,'button','Cancel')
        cancel.type='button'
        cancel.onclick=()=>panel.close()
      }
      const submit=add(actions,'button',action||'Done')
      submit.type='submit'
      submit.className=danger?'remove':'go'
      let result=null
      form.onsubmit=e=>{
        e.preventDefault()
        if(form.elements.namedItem('rating') && !form.querySelector('[name=rating]:checked')){
          error.textContent='Choose a star rating.'
          error.hidden=false
          return
        }
        for(const input of form.querySelectorAll('[required]')){
          if(!input.value.trim()){
            error.textContent='Please enter '+input.parentElement.firstChild.textContent.toLowerCase()+'.'
            error.hidden=false
            input.focus()
            return
          }
        }
        const repeat=form.elements.namedItem('confirmPassword')
        if(repeat){
          const password=form.elements.namedItem('password')
          const username=form.elements.namedItem('username')
          const invalid=username&&!/^[a-zA-Z0-9_]{3,24}$/.test(username.value.trim())
          if(invalid || password.value.length<8 || repeat.value!==password.value){
            error.textContent=invalid?'Use 3–24 letters, numbers or underscores. Replace spaces with underscores.':
              password.value.length<8?'Use at least 8 characters for your password.':'Passwords don’t match. Enter the same password twice.'
            error.hidden=false
            const target=invalid?username:password.value.length<8?password:repeat
            target.focus()
            return
          }
        }
        const data=new FormData(form)
        data.delete('confirmPassword')
        result=Object.fromEntries([...data].map(([k,v])=>[k,k==='password'?v:v.trim()]))
        panel.close()
      }
      panel.onkeydown=e=>e.stopPropagation()
      panel.onclose=()=>{panel.remove();resolve(result)}
      panel.showModal()
    })
  }
