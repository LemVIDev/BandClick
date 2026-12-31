  function startPlayback(song, o, startAt, shared = false) {
    ensureAudio();
    stopPlayback(true);
    const it = new T.ClickIterator(song, { ...o, plain: !!song.plain });
    const localStart = shared ? T.toLocalTime(startAt, net.offset) : startAt;
    const startCtx = ctx.currentTime + (localStart - nowMs()) / 1000;
    play = { it, song: it.song, plain: !!song.plain, startCtx, next: it.next(), loop: !!o.loop,
      endAt: null, lastSec: -1, fromBar: o.fromBar || 1, serverStart: shared ? startAt : null,
      autoLatency: settings.autoLatency, lastSync: 0, committed: false, output: 0, pending: [], voiceFree: 0 };
    play.parts2=song.sections||[];play.request2={song,o,startAt,shared}
    nextGig.hidden=role==='member'||!queue2.length||!!song.plain
    $('stageMemo').textContent=''
    updateAudioClock(play);attachTrack(play,o);refreshTrack()
    nativeControl(o.preview?'stopped':'playing')
    timer = setInterval(schedule, 25);
    schedule();
    try { if (settings.awake!==false && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => (wakeLock = l)).catch(() => {}); } catch (e) {}
    $('voiceTest').disabled = true;
    setPlayingUI(true);
    prepareStage();
    if (!o.preview) showStage(true);
  }

  function schedule() {
    const p = play;
    if(p?.endAt && ctx.currentTime>p.endAt){finishSong(p);return}
    if (!p || ctx.state !== 'running' || p.endAt != null) return;
    updateAudioClock(p);
    const start = p.startCtx - settings.latency / 1000;
    const now = ctx.currentTime;
    // Plan the name early. Commit numbers and clicks together.
    const ahead = document.hidden?3:settings.voice ? 2.4 : 0.15;
    while (p.next && start + p.next.t <= now + ahead) {
      const ev = p.next;
      p.next = p.it.next();
      const when = start + ev.t;
      if (when < now - 0.01) continue; // join or resume on the next beat
      planName(p, ev, when, now);
      p.pending.push(ev);
    }
    const clickAhead = document.hidden?2:0.15;
    while (p.pending.length && start + p.pending[0].t <= now + clickAhead) {
      const ev = p.pending.shift();
      const when = start + ev.t;
      if (when < now - 0.01) continue;
      const at = Math.max(when, now);
      if (settings.click && !ev.mute && ev.level > 0) playTone(ev, at);
      voiceBeat(p, ev, at); speakMemo(p,ev,at);
      if(document.hidden&&uiQueue.length>150)uiQueue.splice(0,100)
      if (!ev.isSub) uiQueue.push({ at: when + p.output, ev });
      p.committed = true;
      p.lastT = when + p.output;
    }
    if (!p.next && !p.pending.length) p.endAt = p.request2.o.setlist ? start+p.it.t+p.output : (p.lastT ?? now)+0.6;
  }

  function stopPlayback(silent) {
    clearInterval(timer); timer = null;
    if(play&&!silent)nativeControl('stopped')
    if($('stage').classList.contains('locked'))lock2.click()
    if(backNode){backNode.stop();backNode=null}
    window.speechSynthesis?.cancel()
    play = null; uiQueue = [];
    silence(voices);
    silence(active);
    $('voiceTest').disabled = false;
    try { if (wakeLock) wakeLock.release(); } catch (e) {}
    wakeLock = null;
    if($('trackName'))refreshTrack()
    if (!silent) { setPlayingUI(false); showReady(); showStage(false); }
  }
