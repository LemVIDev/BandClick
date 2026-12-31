  /* ---- stage screen ---- */
  function bars(n) { return n + (n === 1 ? ' bar' : ' bars'); }

  function updateCountdown(ev, sec) {
    const box = $('stCount');
    const hadCue = !!box.textContent;
    let label = ev.isCountIn ? 'Count-in' : play.plain ? 'BPM' : 'Now playing';
    if (ev.intro) {
      box.textContent = ev.intro;
    } else if (ev.cueNum) {
      label = play.plain ? 'Count-in' : nextPartOf(ev).name + ' in';
      box.textContent = ev.cueNum;
    } else if (ev.sectionStart && !ev.afterIntro) {
      label = play.plain ? sec.bpm + ' BPM' : sec.name;
      box.textContent = 'GO';
    } else {
      box.textContent = '';
      if (hadCue) requestAnimationFrame(fitStageTitle);
    }
    $('stLabel').textContent = label;
    if (box.textContent) {
      box.classList.remove('pop');
      requestAnimationFrame(() => box.classList.add('pop'));
    }
  }

  // Fit the full part name when possible without measuring the layout on every beat.
  function fitStageTitle() {
    const part = $('stPart');
    part.style.fontSize = '';
    if (part.clientWidth && part.scrollWidth > part.clientWidth) {
      const size = parseFloat(getComputedStyle(part).fontSize);
      part.style.fontSize = Math.max(26, Math.floor(size * part.clientWidth / part.scrollWidth)) + 'px';
    }
  }
  function stageTitle(name) {
    const part = $('stPart');
    if (part.textContent === name) return;
    part.textContent = name;
    part.title = name;
    requestAnimationFrame(fitStageTitle);
  }
  window.addEventListener('resize', fitStageTitle);
  document.fonts?.ready.then(fitStageTitle);

  function updatePart(idx, state = play) {
    const sec = state.song.sections[idx];
    $('stBpm').textContent = sec.bpm;
    $('stSig').textContent = sec.beats + '/' + sec.den;
    if (state.plain) return;
    [...$('stParts').children].forEach((item, i) => {
      item.classList.toggle('cur', i === idx);
      item.style.setProperty('--p', i < idx ? 1 : 0);
    });
    document.querySelectorAll('#sectionList .sec').forEach((e, i) => e.classList.toggle('cur', i === idx));
  }

  function prepareStage(state = play) {
    const { song, plain, fromBar } = state;
    const idx = T.sectionIndexForBar(song, fromBar);
    const sec = song.sections[idx];
    const member = role === 'member';
    $('stage').classList.toggle('plain', plain);
    $('stSong').textContent = song.name;
    $('stPosition').textContent = plain ? 'Get ready' : 'Bar ' + fromBar + ' of ' + song.endBar;
    $('stCount').textContent = '';
    $('stLabel').textContent = plain ? 'BPM' : 'Get ready';
    $('stBar').textContent = bars(T.sectionRange(song, idx).to - fromBar);
    $('stNext').textContent = state.loop ? 'Repeat' : song.sections[idx + 1]?.name || 'End';
    $('stLoop').classList.toggle('hide', member);
    $('stLoop').setAttribute('aria-pressed', String(state.loop));
    $('stControls').classList.toggle('hide', member);
    $('stFollowing').classList.toggle('hide', !member);
    for (const id of ['stMinus', 'stPlus']) $(id).classList.toggle('hide', !plain);
    for (const id of ['stPrev', 'stNextPart']) $(id).classList.toggle('hide', plain || song.sections.length === 1);
    const rail = $('stParts');
    rail.replaceChildren();
    rail.classList.toggle('dense', song.sections.length > 12);
    if (!plain) {
      song.sections.forEach((s, i) => {
        const item = document.createElement(member ? 'span' : 'button');
        const range = T.sectionRange(song, i);
        item.style.flexGrow = range.to - range.from;
        item.title = s.name;
        if (!member) {
          item.type = 'button';
          item.setAttribute('aria-label', 'Jump to ' + s.name);
          item.addEventListener('click', () => startFrom(s.startBar, 0));
        }
        rail.appendChild(item);
      });
    }
    updatePart(idx,state);
    ensureDots(sec.beats, sec.accent, false);
    document.querySelectorAll('.dot.lit').forEach(d => d.classList.remove('lit'));
    stageTitle(plain ? String(sec.bpm) : sec.name);
  }

  let beforeStage;
  function showStage(on) {
    const stage = $('stage');
    if (on === !stage.classList.contains('hide')) return;
    if (on) beforeStage = document.activeElement;
    stage.classList.toggle('hide', !on);
    document.body.classList.toggle('onstage', on);
    for (const e of document.querySelectorAll('.apphead, main, #tabs')) e.inert = on;
    if (on) {
      $('stClose').focus({ preventScroll: true });
      requestAnimationFrame(fitStageTitle);
      if (document.fullscreenEnabled && !document.fullscreenElement) {
        document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      }
    } else {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      beforeStage?.focus({ preventScroll: true });
    }
  }

  function currentPartIndex() {
    return play.lastSec < 0 ? T.sectionIndexForBar(play.song, play.fromBar) : play.lastSec;
  }
  function stepPart(direction) {
    if (!play || play.plain || role === 'member') return;
    const sections = play.song.sections;
    const idx = (currentPartIndex() + direction + sections.length) % sections.length;
    startFrom(sections[idx].startBar, 0);
  }
  $('stPrev').addEventListener('click', () => stepPart(-1));
  $('stNextPart').addEventListener('click', () => stepPart(1));
  $('stLoop').addEventListener('click', () => $('loopChk').click());
  $('stStop').addEventListener('click', () => { stopPlayback(); sendStop(); });
  $('stClose').addEventListener('click', () => showStage(false));
  $('openStage').addEventListener('click', () => { if (play) showStage(true); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && play) showStage(false);
  });

  function idleDots() {
    if (play) return;
    const song = T.normalize(currentSong());
    const sec = song.sections[0];
    ensureDots(sec.beats, sec.accent, false);
    document.querySelectorAll('.dot.lit').forEach(d => d.classList.remove('lit'));
    const waiting = role === 'member';
    $('nowLabel').textContent = waiting ? 'Band session' : 'First part';
    $('nowSection').textContent = waiting ? 'Ready' : sec.name;
    $('nowInfo').textContent = waiting ? 'Waiting for the host' :
      bars(T.sectionRange(song, 0).to - sec.startBar) + (song.sections[1] ? '  →  ' + song.sections[1].name : '');
    $('nextUp').textContent = '';
  }
  function showReady() {
    idleDots();
    document.querySelectorAll('#sectionList .sec').forEach(e => e.classList.remove('cur'));
  }
  function setPlayingUI(on) {
    const b = $('playBtn');
    $('openStage').classList.toggle('hide', !on);
    $('nowLabel').textContent = on ? 'Now playing' : 'First part';
    if (role === 'member') { b.textContent = on ? 'Following host' : 'Waiting for host'; b.disabled = true; b.className = 'big'; return; }
    b.disabled = false;
    b.textContent = on ? 'Stop' : 'Start';
    b.className = 'big ' + (on ? 'stop' : 'go');
  }
