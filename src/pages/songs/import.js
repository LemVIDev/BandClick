  async function findSong() {
    if (!searchTitle.reportValidity()) return;
    resetLookup();
    const id = beginAnswer('Song finder', 'Looking up the recording and its sections…');
    findShared(searchTitle.value.trim(),searchArtist.value.trim(),id).catch(()=>{})
    const controller = new AbortController();
    activeRequest = controller;
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const response = await fetch(serviceOrigin + '/api/song-finder', {
        method:'POST', headers:{'Content-Type':'application/json'}, signal:controller.signal,
        body:JSON.stringify({title:searchTitle.value.trim(), artist:searchArtist.value.trim()})
      });
      const data = await response.json();
      if (!isCurrent(id)) return;
      if (!response.ok && response.status !== 429) throw Error('Search unavailable');
      recordingSeconds = data.duration;
      for (const source of data.sources || []) {
        $('songSources').append(el('a', {href:source.url, text:source.label + ' ↗', target:'_blank', rel:'noopener noreferrer'}));
      }
      const facts = T.songFacts(data.article || '');
      const tempos = [...new Set([...facts.tempos, ...(data.tempos || [])])];
      const notes = [];
      if (data.reason === 'quota') notes.push('Search limit reached. Try again later.');
      if (!tempos.length) notes.push('No sourced BPM found.');
      if (tempos.length > 1) notes.push('Choose the tempo for your recording. Bar counts stay unchanged.');
      notes.push(facts.counts.length
        ? 'Wikipedia mentions these parts. Check the order and add missing repeats.'
        : 'No sourced section lengths found. Import a screenshot or enter the bars below.');
      showAnswer({...facts, tempos, artist:data.artist}, notes.join(' '));
    } catch {
      if (isCurrent(id)) showAnswer({}, 'Search unavailable. Import a screenshot or enter timing manually.');
    } finally { clearTimeout(timer); }
  }
  $('lookup').addEventListener('click', findSong);
  for (const field of [searchTitle, searchArtist]) {
    field.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('lookup').click(); }
    });
  }

  function updatePartHint() {
    const timed = partMode.value === 'times';
    partsInput.placeholder = timed ? '0:00 Intro\n0:08 Verse 1\n0:24 End' : 'Intro 4\nVerse 1 8\nChorus 8';
    $('finderHint').textContent = timed
      ? 'Enter each start time and a final End line. Estimates assume a steady quarter-note BPM and round to whole bars.'
      : 'One part per line, with the bar count last. Switch to timestamps if you only know the start times.';
  }

  function previewParts() {
    result.replaceChildren();
    if (!partsInput.value.trim()) return;
    const [bpm, beats, den] = ['finderBpm', 'finderBeats', 'finderDen'].map(id => Number($(id).value));
    if (!$('finderBpm').validity.valid || !$('finderBeats').validity.valid) {
      result.textContent = 'Enter a whole BPM from 20 to 400 and 1 to 32 beats per bar.';
      return;
    }
    try {
      const sections = T.parseParts(partsInput.value, partMode.value, bpm, beats, den);
      const total = sections.reduce((sum, s) => sum + s.bars, 0);
      const estimate = partMode.value === 'times' ? 'Estimated · ' : '';
      result.append(el('b', { text: estimate + bars(total) + ' total' }));
      for (const s of sections) {
        result.append(el('div', {}, [el('span', { text: s.name }), el('span', { text: bars(s.bars) })]));
      }
      return { bpm, beats, den, sections };
    } catch (err) {
      result.textContent = err.message;
    }
  }
  finder.addEventListener('input', previewParts);
  partMode.addEventListener('change', () => { updatePartHint(); previewParts(); });
  finder.addEventListener('submit', event => {
    event.preventDefault();
    const parsed = previewParts();
    if (!parsed) { partsInput.focus(); return; }
    const name = [searchTitle.value.trim(), searchArtist.value.trim()].filter(Boolean).join(' — ');
    saveNewSong(name, parsed, result);
  });
  async function saveNewSong(name, parsed, errorNode) {
    if (dirty && !await confirmLeave()) return false;
    const song = { name, ...parsed, editedAt:Date.now(), sub: 1, accent: '2' + '1'.repeat(parsed.beats - 1) };
    songs.push(song);
    if (!saveSongs()) {
      songs.pop();
      errorNode.textContent = 'Could not save. Check browser storage and try again.';
      return false;
    }
    editIdx = songs.length - 1;
    if (!play && role !== 'member') {
      settings.selected = editIdx;
      settings.mode = 'songs';
      saveSettings();
      applyMode();
    }
    afterEdit();
    loadDraft();
    renderEditor();
    if ($('editor').hidden) document.querySelector('.songNav button:nth-child(2)')?.click();
    finder.reset();
    resetLookup();
    updatePartHint();
    result.replaceChildren();
    $('song-finder').open = false;
    if (location.hash === '#song-finder' && location.protocol.startsWith('http')) history.replaceState(null, '', location.pathname + location.search);
    $('saveStatus').textContent = 'New song saved';
    queueMicrotask(() => $('editor').querySelector('.bc-choice, select:not([data-enhanced])')?.focus({ preventScroll: true }));
    window.scrollTo(0, 0);
    return true;
  }
  updatePartHint();
  resetLookup();
