  function moveRow(list,from,to){
    const anchor=list.children[to]
    list.insertBefore(list.children[from],to>from?anchor.nextSibling:anchor)
  }
  function enableSectionDrag(handle,item,commit){
    const list=item.parentElement
    const scroller=list.closest('.answer-body')
    let suppressClick=false
    handle.addEventListener('click',e=>{
      if(suppressClick && e.detail){e.preventDefault();e.stopImmediatePropagation()}
      suppressClick=false
    },true)
    handle.onpointerdown=e=>{
      if(e.button!==0 || !e.isPrimary || list.classList.contains('sortingParts'))return
      suppressClick=false
      const id=e.pointerId
      const start=e.clientY
      let y=start,active=false,animation,previous,from,target,items,tops,heights
      handle.setPointerCapture(id)
      function begin(){
        document.activeElement?.blur()
        items=Array.from(list.children)
        from=target=items.indexOf(item)
        tops=items.map(r=>r.offsetTop)
        heights=items.map(r=>r.offsetHeight)
        list.classList.add('sortingParts')
        item.classList.add('liftedPart')
        active=suppressClick=true
        previous=performance.now()
        animation=requestAnimationFrame(scroll)
      }
      function preview(){
        const delta=y-start+origin-list.getBoundingClientRect().top
        const last=items.length-1
        const offset=Math.max(tops[0]-tops[from],Math.min(delta,tops[last]+heights[last]-tops[from]-heights[from]))
        item.style.transform='translateY('+offset+'px)'
        let next=from
        const top=tops[from]+offset
        while(next>0 && top<tops[next-1]+heights[next-1]/2)next--
        while(next<last && top+heights[from]>tops[next+1]+heights[next+1]/2)next++
        if(next===target)return
        target=next
        items.forEach((r,i)=>{
          if(i===from)return
          const shift=i>=target && i<from?1:i<=target && i>from?-1:0
          r.style.transform=shift?'translateY('+shift*heights[from]+'px)':''
        })
      }
      function scroll(now){
        if(!item.isConnected || !item.getClientRects().length)return finish(false)
        const bounds=scroller?.getBoundingClientRect()
        const top=bounds?.top??document.querySelector('.apphead').getBoundingClientRect().bottom
        const bottom=bounds?.bottom??document.querySelector(list.id==='lineup'?'#tabs':'#editor .savebar').getBoundingClientRect().top
        const edge=Math.min(60,(bottom-top)/4)
        const speed=Math.max(-1,Math.min(1,(y<top+edge?y-top-edge:Math.max(0,y-bottom+edge))/edge))
        if(speed){
          const amount=speed*Math.min(32,now-previous)*.65
          if(scroller)scroller.scrollTop+=amount
          else window.scrollBy(0,amount)
          preview()
        }
        previous=now
        animation=requestAnimationFrame(scroll)
      }
      function finish(drop){
        handle.onpointermove=handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=null
        window.removeEventListener('blur',cancel)
        if(!active)return
        cancelAnimationFrame(animation)
        const before=items.map(r=>r.getBoundingClientRect().top)
        list.classList.remove('sortingParts')
        item.classList.remove('liftedPart')
        items.forEach(r=>r.style.transform='')
        if(drop && target!==from)commit(from,target)
        if(document.body.classList.contains('reduce5') || matchMedia('(prefers-reduced-motion: reduce)').matches)return
        items.forEach((r,i)=>{
          const dy=before[i]-r.getBoundingClientRect().top
          if(Math.abs(dy)>1)r.animate([{transform:'translateY('+dy+'px)'},{transform:'none'}],{duration:170,easing:'ease-out'})
        })
      }
      const origin=list.getBoundingClientRect().top
      const cancel=()=>finish(false)
      window.addEventListener('blur',cancel)
      handle.onpointermove=ev=>{
        if(ev.pointerId!==id)return
        y=ev.clientY
        if(!active && Math.abs(y-start)<6)return
        if(!active)begin()
        preview()
      }
      handle.onpointerup=ev=>{if(ev.pointerId===id)finish(true)}
      handle.onpointercancel=handle.onlostpointercapture=cancel
    }
  }
