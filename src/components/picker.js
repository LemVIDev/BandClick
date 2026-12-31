(() => {
  if (!window.HTMLDialogElement) return;
  const dialog = document.getElementById('bcPicker');
  const rows = document.getElementById('bcOptions');
  const search = dialog.querySelector('input');
  const heading = document.getElementById('bcTitle');
  const titles = {songSelect:'Choose a song',countIn:'Count-in',metroCountIn:'Count-in',
    metroDen:'Note value',metroSub:'Subdivision',finderMode:'Part format',finderDen:'Note value',
    tMode:'Tuning',soundSel:'Click sound'};
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('click', e => {
    const r = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
  });
  dialog.addEventListener('keydown', e => {
    e.stopPropagation();
    if (!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
    if (e.target === search && e.key !== 'ArrowDown') return;
    const choices = [...rows.querySelectorAll('button:enabled')];
    if (!choices.length) return;
    e.preventDefault();
    const i = choices.indexOf(e.target);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? choices.length-1 :
      (i + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
    choices[next].focus();
  });
  function enhance(select) {
    if (select.multiple || select.size > 1 || select.hasAttribute('data-enhanced')) return;
    const label = select.getAttribute('aria-label');
    const title = titles[select.id] || label || (select.closest('#communityLibrary') ? 'Add to setlist' :
      select.options[0]?.text === '1' ? 'Note value' : 'Subdivision');
    const isList = title === 'Setlist' || title === 'Add to setlist';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'bc-choice';
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-controls','bcPicker');
    const caption = document.createElement('span');
    trigger.append(caption);
    let lastSongLabel
    const observer = select.id === 'songSelect' && window.ResizeObserver && new ResizeObserver(() => {
      for (const line of caption.children) {
        const distance = line.offsetWidth - caption.clientWidth
        line.classList.toggle('sway',distance > 0)
        line.style.setProperty('--travel',-distance+'px')
        line.style.setProperty('--sway-time',Math.max(4,distance/24)+'s')
      }
    })
    function sync() {
      const text = select.selectedOptions[0]?.label || title;
      if (select.id === 'songSelect') {
        if (text !== lastSongLabel) {
          lastSongLabel = text
          observer?.disconnect()
          caption.replaceChildren()
          const parts = text.match(/^(.+?)\s+[—–-]\s+(.+)$/)
          const lines = parts ? parts.slice(1) : [text]
          lines.forEach((value,i) => {
            const line = document.createElement(i ? 'small' : 'span')
            line.textContent = value
            if (observer) line.className = 'songLine'
            caption.append(line)
            observer?.observe(line)
          })
          observer?.observe(caption)
        }
      } else if (caption.textContent !== text) caption.textContent = text;
      trigger.disabled = select.disabled;
      trigger.setAttribute('aria-label',title + ': ' + text);
      trigger.classList.toggle('hide',select.classList.contains('hide'));
    }
    trigger.onclick = () => {
      heading.textContent = title === 'Setlist' ? 'Browse setlists' : title;
      search.hidden = select.options.length < 6;
      search.value = '';
      function populate(){
        rows.replaceChildren();
        const filter = search.value.toLocaleLowerCase().trim();
        for (const option of select.options) {
          if (option.hidden || (isList && !option.value && (title !== 'Setlist' || select.options.length === 1))) continue;
          const name = isList && !option.value ? 'All songs' : option.label;
          if (!name.toLocaleLowerCase().includes(filter)) continue;
          const item = document.createElement('button');
          item.type = 'button';
          item.textContent = name;
          item.disabled = option.disabled;
          item.setAttribute('aria-pressed', String(option.selected));
          item.onclick = () => {
            dialog.close();
            if (!select.isConnected || select.disabled || option.selected || !select.contains(option)) return;
            select.selectedIndex = option.index;
            select.dispatchEvent(new Event('input',{bubbles:true}));
            select.dispatchEvent(new Event('change',{bubbles:true}));
            sync();
          };
          rows.append(item);
        }
        if (!rows.children.length) {
          const empty = document.createElement('p');
          empty.textContent = filter ? 'No matches. Try another search.' : isList ? 'No setlists available yet.' : 'No choices available.';
          rows.append(empty);
        }
        rows.scrollTop = 0;
      }
      search.oninput = populate;
      populate();
      dialog.showModal();
      const active = rows.querySelector('[aria-pressed=true]') || rows.querySelector('button:enabled');
      active?.focus({preventScroll:true});
      active?.scrollIntoView({block:'nearest'});
    };
    select.dataset.enhanced = '';
    select.after(trigger);
    select.addEventListener('change',sync);
    // The player also changes selections programmatically, without a change event.
    for (const key of ['value','selectedIndex']) {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,key);
      Object.defineProperty(select,key,{...descriptor,set(value){descriptor.set.call(this,value);sync();}});
    }
    new MutationObserver(sync).observe(select,{childList:true,subtree:true,attributes:true,characterData:true});
    sync();
  }
  document.querySelectorAll('select').forEach(enhance);
  new MutationObserver(changes => {
    for (const change of changes) for (const node of change.addedNodes) {
      if (node.nodeType !== 1 || !node.isConnected) continue;
      if (node.matches('select')) enhance(node);
      else node.querySelectorAll('select').forEach(enhance);
    }
  }).observe(document.body,{childList:true,subtree:true});
})();
