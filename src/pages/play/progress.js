  /* ---------------- UI during playback ---------------- */
  let flashTimer = null;
  function doFlash() {
    const f = $('flash'); f.classList.add('on');
    clearTimeout(flashTimer); flashTimer = setTimeout(() => f.classList.remove('on'), 60);
  }
  let dotsFor = '';
  function ensureDots(beats, accent, isCount) {
    const key = beats + accent + isCount;
    if (key === dotsFor) return;
    dotsFor = key;
    ['beatDots', 'stDots'].forEach((id) => {
      const box = $(id); box.innerHTML = '';
      const rows = Math.ceil(beats / 8);
      box.style.setProperty('--cols', Math.ceil(beats / rows));
      box.classList.toggle('dense', beats > 6);
      box.classList.toggle('multi', rows > 1);
      for (let i = 0; i < beats; i++) {
        const d = document.createElement('div');
        d.className = 'dot' + (accent[i] === '2' ? ' accent' : '') + (isCount ? ' count' : '');
        d.textContent = i + 1;
        box.appendChild(d);
      }
    });
  }
  function applyEvent(ev) {
    const sec = play.song.sections[ev.sectionIdx];
    ensureDots(ev.beats, sec.accent, ev.isCountIn);
    for (const id of ['beatDots', 'stDots']) {
      const box = $(id);
      box.querySelector('.lit')?.classList.remove('lit');
      box.children[ev.beat].classList.add('lit');
    }
    const changed = play.lastSec !== ev.sectionIdx;
    play.lastSec = ev.sectionIdx;
    if (changed) updatePart(ev.sectionIdx);
    const beat = 'Beat ' + (ev.beat + 1);
    if (ev.isCountIn) {
      $('nowSection').textContent = 'Count-in';
      $('nowInfo').textContent = ev.countBar + ' · ' + beat;
      $('nextUp').textContent = 'Then ' + sec.name;
      $('stPosition').textContent = 'Count-in · Bar ' + ev.countBar;
      $('stBar').textContent = 'Up first';
      $('stNext').textContent = sec.name;
      stageTitle('Count-in');
    } else if (play.plain) {
      $('nowSection').textContent = 'Metronome';
      $('nowInfo').textContent = beat + ' · ' + sec.bpm + ' BPM · ' + sec.beats + '/' + sec.den;
      $('stPosition').textContent = beat + ' of ' + ev.beats;
      $('nextUp').textContent = '';
      stageTitle(String(sec.bpm));
    } else {
      const rg = T.sectionRange(play.song, ev.sectionIdx);
      const next = play.loop ? sec : play.song.sections[ev.sectionIdx + 1];
      const position = 'Bar ' + ev.bar + ' of ' + play.song.endBar;
      $('stPosition').textContent = position;
      $('stBar').textContent = bars(rg.to - ev.bar) + ' left';
      $('stNext').textContent = play.loop ? 'Repeat' : next ? next.name : 'End';
      $('nowSection').textContent = sec.name;
      $('nowInfo').textContent = position + ' · ' + beat + ' · ' + sec.bpm + ' BPM';
      $('nextUp').textContent = play.loop ? 'Looping this part' : next ? 'Next · ' + next.name : 'Last part';
      stageTitle(sec.name);
      const progress = (ev.bar - rg.from + ev.beat / ev.beats) / (rg.to - rg.from);
      $('stParts').children[ev.sectionIdx].style.setProperty('--p', progress);
    }
    const part=play.parts2[ev.sectionIdx]||{}
    $('stageMemo').textContent=[part.note,(!part.forRole||part.forRole==='Everyone'||part.forRole===mix2.instrument)?part.cue:''].filter(Boolean).join(' · ')
    updateCountdown(ev, sec);
    if (ev.level === 2 && settings.flash) doFlash();
    if (ev.level > 0 && settings.vib && navigator.vibrate) navigator.vibrate(ev.level === 2 ? 40 : 15);
  }

  function frame() {
    if (ctx && play) {
      const t = ctx.currentTime;
      while (uiQueue.length && uiQueue[0].at <= t) applyEvent(uiQueue.shift().ev);
      if(play?.request2.o.gap && t<play.startCtx){
        $('stLabel').textContent='Next song in'
        $('stCount').textContent=Math.ceil(play.startCtx-t)+'s'
      }
      if (play && play.endAt && t > play.endAt) finishSong(play);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
