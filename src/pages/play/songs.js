  /* ---------------- songs: play tab ---------------- */
  function metroSong() {
    const m = settings.metro;
    return { name: 'Metronome', plain: true, bpm: m.bpm, beats: m.beats, den: m.den, sub: m.sub,
      accent: (m.accent ? '2' : '1') + '1'.repeat(Math.max(0, m.beats - 1)), sections: [{ name: 'Metronome', bars: 1 }] };
  }
  const isMetro = () => role !== 'member' && settings.mode === 'metro';
  function currentSong() { return role === 'member' && remoteSong ? remoteSong : isMetro() ? metroSong() : songs[Math.min(settings.selected, songs.length - 1)]; }
  function renderSongSelect() {
    const sel = $('songSelect'); sel.innerHTML = '';
    songs.forEach((s, i) => { const o = document.createElement('option'); o.value = i; o.textContent = s.name || 'Untitled'; sel.appendChild(o); });
    settings.selected = Math.min(settings.selected, songs.length - 1);
    sel.value = settings.selected;
    sel.disabled = role === 'member';
  }
  function renderSections() {
    if($('trackName'))refreshTrack()
    const box = $('sectionList'); box.innerHTML = '';
    const song = T.normalize(currentSong());
    const g0 = song.sections[0];
    if (role === 'member') {
      const sel = $('songSelect');
      sel.replaceChildren(new Option(song.name));
      sel.disabled = true;
    }
    $('songInfo').textContent = `${g0.bpm} BPM  ·  ${g0.beats}/${g0.den}${g0.sub > 1 ? '  ·  ' + ({ 2: 'eighths', 3: 'triplets', 4: 'sixteenths' }[g0.sub]) : ''}`;
    song.sections.forEach((s, i) => {
      const r = T.sectionRange(song, i);
      const n = r.to - r.from;
      const d = document.createElement('div'); d.className = 'sec';
      const b = document.createElement('b'); b.textContent = s.name;
      const sp = document.createElement('span'); sp.className = 'secbars'; sp.textContent = `${n} bar${n === 1 ? '' : 's'}`;
      d.appendChild(b); d.appendChild(sp);
      if (role !== 'member') {
        const g = document.createElement('button'); g.type = 'button'; g.innerHTML = ICON.play; g.setAttribute('aria-label', 'Start from ' + s.name);
        d.appendChild(g); d.addEventListener('click', () => startFrom(s.startBar));
      }
      box.appendChild(d);
    });
    $('followNote').classList.toggle('hide', role !== 'member');
    $('partTip').classList.toggle('hide', role === 'member');
    idleDots();
  }
  $('songSelect').addEventListener('change', (e) => { settings.selected = +e.target.value; saveSettings(); if (play) { stopPlayback(); sendStop(); } renderSections(); });
  $('loopChk').addEventListener('change', () => {
    if (play && role !== 'member') startFrom(play.song.sections[currentPartIndex()].startBar, 0);
  });

  /* ---------------- start / stop (solo + host) ---------------- */
  function lead() { return role === 'solo' ? 250 : 1200; }
  function startFrom(bar, countOverride, setlist=!!play?.request2.o.setlist, gap=0) {
    if(!isMetro() && preparingTrack)return toast2('Preparing audio. Start when the track is ready.')
    if (!play && role !== "member" && !isMetro()) recordUse(currentSong());
    if (role === 'member') return;
    ensureAudio();
    let song = currentSong();
    const countIn = countOverride !== undefined ? countOverride : play ? 0 : +$('countIn').value;
    const o = isMetro() ? { fromBar: 1, loop: true, countIn: countOverride !== undefined ? countOverride : play ? 0 : settings.metro.countIn } : { fromBar: bar, loop: $('loopChk').checked, countIn };
    if(setlist&&!isMetro()){o.setlist=true;o.gap=gap;o.loop=false}
    song=playOptions(song,o);
    let l = gap ? gap*1000 : play ? 350 : lead();
    if (!play && (settings.voice || role === 'host') && !song.plain && o.countIn > 0) {
      const ns = T.normalize(song);
      const sc = ns.sections[T.sectionIndexForBar(ns, o.fromBar || 1)];
      l = Math.max(l, T.countLead(sc, o.countIn, phraseLength(announcement(sc.name))) + Math.max(0, settings.latency));
    }
    if (role === 'host') {
      const startAt = serverNow() + l;
      const payload = { cmd: 'play', song, ...o, startAt };
      send({ t: 'cmd', payload });
      startPlayback(song, o, startAt, true);
      if (play) play.cmd = payload;   // kept so a member who joins late can be caught up
    } else startPlayback(song, o, nowMs() + l);
  }
  function sendStop() { if (role === 'host') send({ t: 'cmd', payload: { cmd: 'stop' } }); }
  $('playBtn').addEventListener('click', () => {
    ensureAudio();
    if (play) { stopPlayback(); sendStop(); } else startFrom(1);
  });
