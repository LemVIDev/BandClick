  /* ---------------- metronome mode ---------------- */
  const clampBpm = (n) => Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(Number(n) || settings.metro.bpm)));
  let restartTimer = null;
  function metroRestart() {
    clearTimeout(restartTimer);
    restartTimer = setTimeout(() => { if (play && play.plain && role !== 'member') startFrom(1); }, 300);   // new tempo takes effect after a short pause
  }
  function metroShow() {
    const m = settings.metro;
    if (document.activeElement !== $('bpmInput')) $('bpmInput').value = m.bpm;
    $('bpmSlider').value = m.bpm; $('metroBeats').value = m.beats; $('metroDen').value = m.den;
    $('metroSub').value = m.sub; $('metroAccent').checked = !!m.accent; $('metroCountIn').value = String(m.countIn);
  }
  function metroSet(patch) {
    Object.assign(settings.metro, patch); saveSettings(); metroShow();
    if (!play) { dotsFor = ''; idleDots(); }
    if (play && play.plain && role !== 'member') {
      stageTitle(String(settings.metro.bpm));
      metroRestart();
    }
  }
  let metroTaps = [];
  $('bpmMinus').addEventListener('click', () => metroSet({ bpm: clampBpm(settings.metro.bpm - 1) }));
  $('bpmPlus').addEventListener('click', () => metroSet({ bpm: clampBpm(settings.metro.bpm + 1) }));
  $('stMinus').addEventListener('click', () => metroSet({ bpm: clampBpm(settings.metro.bpm - 1) }));
  $('stPlus').addEventListener('click', () => metroSet({ bpm: clampBpm(settings.metro.bpm + 1) }));
  $('bpmSlider').addEventListener('input', (e) => metroSet({ bpm: clampBpm(e.target.value) }));
  $('bpmInput').addEventListener('change', (e) => metroSet({ bpm: clampBpm(e.target.value) }));
  $('metroBeats').addEventListener('change', (e) => metroSet({ beats: Math.max(1, Math.min(32, parseInt(e.target.value) || 4)) }));
  $('metroDen').addEventListener('change', (e) => metroSet({ den: +e.target.value }));
  $('metroSub').addEventListener('change', (e) => metroSet({ sub: +e.target.value }));
  $('metroAccent').addEventListener('change', (e) => metroSet({ accent: e.target.checked }));
  $('metroCountIn').addEventListener('change', (e) => { settings.metro.countIn = +e.target.value; saveSettings(); });
  $('metroTap').addEventListener('click', () => {
    const t = performance.now();
    if (metroTaps.length && t - metroTaps[metroTaps.length - 1] > 2000) metroTaps = [];
    metroTaps.push(t); metroTaps = metroTaps.slice(-8);
    if (metroTaps.length >= 2) metroSet({ bpm: clampBpm(60000 / ((metroTaps[metroTaps.length - 1] - metroTaps[0]) / (metroTaps.length - 1))) });
  });
  function applyMode() {
    const metro = isMetro();
    $('modeSwitch').classList.toggle('hide', role === 'member');
    $('modeSongs').classList.toggle('on', !metro); $('modeMetro').classList.toggle('on', metro);
    $('modeSongs').setAttribute('aria-selected', String(!metro)); $('modeMetro').setAttribute('aria-selected', String(metro));
    const member = role === 'member';
    const waiting = member && !remoteSong;
    $('tab-play').classList.toggle('metro', metro);
    $('metroPane').classList.toggle('hide', !metro);
    $('metroTop').classList.toggle('hide', !metro);
    $('songsTop').classList.toggle('hide', metro || waiting);
    $('songOpts').classList.toggle('hide', metro || member);
    $('loopButton').classList.toggle('hide', member);
    $('songSections').classList.toggle('hide', metro || waiting || (member && remoteSong.plain));
    if($('practice'))$('practice').hidden=metro
    if (metro) { metroShow(); dotsFor = ''; idleDots(); }
    else renderSections();
  }
  function setMode(m) {
    if (settings.mode === m) return;
    if (play) { stopPlayback(); sendStop(); }
    settings.mode = m; saveSettings(); applyMode();
  }
  $('modeSongs').addEventListener('click', () => setMode('songs'));
  $('modeMetro').addEventListener('click', () => setMode('metro'));
