  /* ---------------- songs: in-app lookup and manual import ---------------- */
  const finder = $('finderForm');
  const partsInput = $('finderParts');
  const searchTitle = $('finderTitle');
  const searchArtist = $('finderArtist');
  const partMode = $('finderMode');
  const result = $('finderResult');

  const answer = $('answer');
  const rows = $('answerRows');
  const answerBpm = $('answerBpm'), answerMeter = $('answerMeter');
  const scanInput = $('scanFile');
  let activeRequest, reader, ocrDeadline;
  let revision = 0;

  function cancelLookup() {
    revision++;
    clearTimeout(ocrDeadline);
    activeRequest?.abort();
    if (reader) {
      reader.terminate();
      reader = null;
    }
  }

  function resetLookup() {
    cancelLookup();
    searchTitle.setCustomValidity(searchTitle.value && !searchTitle.value.trim() ? 'Enter a song title.' : '');
  }
  searchTitle.addEventListener('input', resetLookup);
  searchArtist.addEventListener('input', resetLookup);
  answer.addEventListener('close', () => { if (!answer.open) cancelLookup(); });
  $('dismissAnswer').onclick = () => answer.close();
  let recordingSeconds;
  function beginAnswer(source, message) {
    recordingSeconds = null;
    $('findCommunity').replaceChildren();$('songSources').replaceChildren();
    cancelLookup();
    $('answerHeading').textContent = source;
    $('answerStatus').textContent = message;
    $('answerError').textContent = '';
    for (const id of ['answerFoot','answerData','otherWays','readProgress']) {
      $(id).classList.add('hide');
    }
    if (!answer.open) answer.showModal();
    answer.querySelector('.answer-body').scrollTop = 0;
    return revision;
  }
  function isCurrent(id) { return answer.open && id === revision; }

  function durationText(seconds) {
    const whole = Math.round(seconds);
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
  }
  function updateTotal() {
    const values = Array.from(rows.querySelectorAll('input[type=number]'));
    let min = 0, max = 0, known = values.length > 0;
    for (const input of values) {
      if (input.validity.valid) {
        min += Number(input.value);
        max += Number(input.value);
      } else if (!input.value && input.dataset.low) {
        min += Number(input.dataset.low);
        max += Number(input.dataset.high);
      } else known = false;
    }
    $('unknownParts').classList.toggle('hide', !!values.length);
    const total = $('answerTotal');
    total.classList.toggle('missing', !known);
    total.classList.toggle('interval', known && min !== max);
    const meter = answerMeter.value.trim().match(/^(\d{1,2})\s*\/\s*(1|2|4|8|16)$/);
    const estimate = $('answerDuration');
    const details = [];
    let mismatch = false;
    if (meter && +meter[1] && +meter[1] <= 32 && answerBpm.validity.valid && answerBpm.value) {
      const seconds = 240 * +meter[1] / (+meter[2] * +answerBpm.value);
      if(!known && recordingSeconds)details.push('≈ '+Math.round(recordingSeconds/seconds)+' bars at constant tempo (estimate only)');
      if (known) details.push('Estimated ' + durationText(min * seconds) + (min === max ? '' : '–' + durationText(max * seconds)));
      const margin = Math.max(5, recordingSeconds * .05);
      mismatch = known && !!recordingSeconds && (min * seconds > recordingSeconds + margin || max * seconds < recordingSeconds - margin);
    }
    if (recordingSeconds) details.push('Recording ' + durationText(recordingSeconds));
    if (mismatch) details.push('Lengths differ. Check tempo and repeats.');
    estimate.classList.toggle('mismatch', mismatch);
    estimate.textContent = details.join(' · ');
    total.textContent = !known ? 'Unknown' : min === max ? min : min + '–' + max;
  }
  function addRow(name, count, info = {}) {
    const label = el('input', { type: 'text', 'aria-label': 'Section name', placeholder: 'Section name', maxlength: 100, required: '' });
    const number = el('input', { type: 'number', 'aria-label': 'Bars', inputmode: 'numeric', placeholder: 'Unknown', min: 1, max: 999, required: '' });
    label.value = name;
    number.value = count || '';
    const row = el('div', { class: 'answer-row' }, [label, number, el('button', {
      type: 'button', class: 'ghost iconbtn', 'aria-label': 'Remove section', html: ICON.close,
      on: { click: () => { row.remove(); updateTotal(); } }
    })]);
    if(info.approx)row.append(el('small',{text:'Approximate or open-ended. Confirm this length.'}))
    if (info.measures || info.conflict || info.range) {
      const help = el('div', { class: 'bar-review' });
      const reported = info.range?.join('–');
      if (info.conflict) {
        help.textContent = 'Counts disagree. Check this section.';
      } else if (info.measures) {
        help.textContent = 'Measures ' + info.measures.join('–') + ' give ' + count + ' bars. Check this count.';
      } else {
        const [low, high] = info.range;
        number.dataset.low = low;
        number.dataset.high = high;
        number.placeholder = reported;
        help.textContent = 'Choose a length or enter your own count.';
        if (high - low <= 6) {
          const options = el('div', { class: 'bar-options' });
          for (let n = low; n <= high; n++) {
            const option = el('button', { type: 'button', text: n, 'aria-label': n + ' bars', 'aria-pressed': 'false' });
            option.onclick = () => {
              number.value = n;
              number.dispatchEvent(new Event('input', { bubbles: true }));
            };
            options.append(option);
          }
          number.addEventListener('input', () => {
            for (const button of options.children) button.setAttribute('aria-pressed', String(button.textContent === number.value));
          });
          help.append(options);
        }
      }
      row.append(help);
    }
    row.timing=Object.fromEntries(['bpm','beats','den','sub','accent'].filter(k=>info[k]!=null).map(k=>[k,info[k]]))
    const grip=cmd('Reorder section','',()=>{
      const panel=el('dialog',{class:'editorMenu','aria-label':'Reorder section'})
      panel.append(el('h2',{text:label.value||'Section'}))
      for(const step of [-1,1]){
        const title=step<0?'Move up':'Move down'
        const button=cmd(title,title,()=>{
          const index=Array.from(rows.children).indexOf(row)
          moveRow(rows,index,index+step)
          panel.close()
          grip.focus()
        })
        button.disabled=!(step<0?row.previousElementSibling:row.nextElementSibling)
        panel.append(button)
      }
      panel.append(cmd('Cancel','Cancel',()=>panel.close()))
      panel.onclose=()=>panel.remove()
      document.body.append(panel)
      panel.showModal()
    })
    grip.className='sectionGrip'
    grip.append(el('span'))
    row.prepend(grip)
    rows.append(row)
    enableSectionDrag(grip,row,(from,to)=>moveRow(rows,from,to))
    return label;
  }
  $('addAnswerRow').onclick = () => choosePartName(name=>{
    const existing=Array.from(rows.querySelectorAll('input[type=text]'),field=>field.value)
    const label=addRow(T.nextPartName(name,existing),null)
    const field=name ? label.nextElementSibling : label
    field.focus()
    updateTotal()
  });
  answer.addEventListener('input', () => { $('answerError').textContent = ''; updateTotal(); });
  function showAnswer(data, status) {
    const { tempos = [], meters = [], counts = [] } = data;
    $('answerTitle').value = searchTitle.value.trim() || data.title || '';
    $('answerArtist').value = searchArtist.value.trim() || data.artist || '';
    answerBpm.value = data.primaryTempo || (tempos.length === 1 ? Math.round(tempos[0]) : '');
    answerMeter.value = data.primaryMeter || (meters.length === 1 ? meters[0] : '');
    const choices = $('choices');
    choices.replaceChildren();
    answerBpm.oninput = answerMeter.oninput = null;
    function offer(values, input, unit) {
      if (values.length < 2) return;
      const prompt = unit && data.primaryTempo ? 'Bar counts use ' + data.primaryTempo + ' BPM'
        : unit ? 'Choose the tempo for your recording' : 'Choose the meter for your recording';
      choices.append(el('p', { class: 'note', text: prompt }));
      const group = el('div');
      function refresh() {
        for (const button of group.children) button.setAttribute('aria-pressed', String(button.value === input.value));
      }
      for (const value of values) {
        const caption = value + unit + (unit && value === data.doubleTime ? ' · double-time' : '');
        const button = el('button', { type: 'button', text: caption, value: unit ? Math.round(value) : value });
        button.onclick = () => {
          input.value = button.value;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        };
        group.append(button);
      }
      choices.append(group);
      input.oninput = refresh;
      refresh();
    }
    if(data.columns)for(const col of data.columns){
      const use=el('button',{type:'button',text:'Use '+col.bpm+' BPM column'})
      use.onclick=async()=>{
        if(!await confirmAction('Replace sections','Replace section edits with the selected column?','Replace'))return
        rows.replaceChildren()
        for(const c of col.counts)addRow(c.name,c.bars,c)
        answerBpm.value=col.bpm;answerBpm.dispatchEvent(new Event('input'));updateTotal()
        $('answerStatus').textContent='Using the '+col.bpm+' BPM column. Check each section.'
      }
      choices.append(use)
    }
    offer(tempos, answerBpm, ' BPM');
    offer(meters, answerMeter, '');
    rows.replaceChildren();
    for (const c of counts) addRow(c.name, c.bars, c);
    updateTotal();
    $('answerStatus').textContent = status;
    $('readProgress').classList.add('hide');
    $('answerData').classList.remove('hide');
    $('answerFoot').classList.remove('hide');
    $('otherWays').classList.toggle('hide', !!data.scanned && !!counts.length);
  }
