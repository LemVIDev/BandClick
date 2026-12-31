  const paths={
    back:'M20 12H4m7-7-7 7 7 7',close:'M6 6l12 12M18 6 6 18',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    plus:'M12 5v14M5 12h14',more:'M4 12h.1M12 12h.1M20 12h.1',
    heart:'M12 21 3.5 12C-2 4 7 0 12 6c5-6 14-2 8.5 6Z',
    play:'M7 4 20 12 7 20Z',stop:'M5 5h14v14H5Z',
    save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    parts:'M3 6h18M3 12h13M3 18h8',lists:'M3 5h15M3 10h10M3 15h7m8-3v9m-4-4h8',
    link:'M10 14l4-4m-6 1-3 3a4 4 0 0 0 6 6l3-3m2-4 3-3a4 4 0 0 0-6-6l-3 3',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    logout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
    login:'M14 4h6v16h-6M3 12h12m-5-5 5 5-5 5',
    eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    eyeOff:'M3 3l18 18M9 5q8-2 13 7l-3 4M5 8l-3 4q6 10 14 6M10 10a3 3 0 0 0 4 4',
    edit:'M4 16 17 3l4 4L8 20l-5 1Z',
    remove:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0'
  }
  function icon(key,fill=false){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 24 24')
    svg.setAttribute('class','lib-icon')
    svg.setAttribute('aria-hidden','true')
    svg.innerHTML='<path stroke="currentColor" stroke-width="'+(key==='more'?4:1.8)+'" stroke-linecap="round" stroke-linejoin="round" fill="'+(fill?'currentColor':'none')+'" d="'+paths[key]+'"/>'
    return svg
  }
  function block(parent,style){
    const el=add(parent,'div','')
    el.className=style
    return el
  }
  function control(parent,key,label,fn,compact=false){
    const el=button(parent,compact?'':label,fn)
    el.prepend(icon(key))
    if(compact){el.className='lib-round';el.setAttribute('aria-label',label);el.title=label}
    return el
  }
  function actions(title){
    const panel=add(document.body,'dialog','')
    panel.className='lib-more'
    panel.setAttribute('aria-label',title)
    const head=block(panel,'lib-top')
    add(head,'h2',title)
    control(head,'close','Close menu',()=>panel.close(),true)
    panel.onclose=()=>panel.remove()
    panel.onkeydown=e=>e.stopPropagation()
    panel.showModal()
    function item(key,name,fn){
      const b=control(panel,key,name,()=>{panel.close();return fn()})
      if(key==='remove')b.className='danger'
    }
    return {panel,item}
  }
  function cover(el,id){
    const n=Array.from(id).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0)
    const [base,ink]=[['#374d1e','#ceff62'],['#403473','#c8a4ff'],['#853920','#ffb885'],['#13535b','#62e2de'],['#832e51','#ff95ba']][n%5]
    el.style.setProperty('--cover',base)
    const graphic=icon('parts')
    graphic.setAttribute('viewBox','0 0 64 64')
    graphic.innerHTML=Array.from({length:27},(_,i)=>'<ellipse cx="32" cy="32" rx="'+(8+i*1.6)+'" ry="'+(3+i*.86)+'" transform="rotate('+(n%180+i*3)+' 32 32)" fill="none" stroke="'+ink+'" stroke-width="1.25"/>').join('')
    el.prepend(graphic)
  }
