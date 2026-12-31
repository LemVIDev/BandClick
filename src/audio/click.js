  /* ---------------- audio engine ---------------- */
  let ctx = null;
  function ensureAudio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC({ latencyHint: 'interactive' });
      prepareVoices();
      ctx.addEventListener('statechange', () => {
        if (ctx.state !== 'running' && play?.serverStart != null) {
          silence(active); silence(voices);
          uiQueue = [];
          play.committed = false;
          play.voiceFree = 0;
        }
        if (ctx.state === 'running') schedule();
      });
    }
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  }
  document.addEventListener('pointerdown', () => { if (ctx) ensureAudio(); });

  const SOUNDS = {
    click: { type: 'square', hi: 1800, mid: 1200, lo: 900, dur: 0.03 },
    wood: { type: 'triangle', hi: 1100, mid: 800, lo: 600, dur: 0.06 },
    beep: { type: 'sine', hi: 1320, mid: 880, lo: 660, dur: 0.08 },
  };
  function playTone(ev, when) {
    const s = SOUNDS[settings.sound] || SOUNDS.click;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = s.type;
    o.frequency.value = ev.isCountIn ? (ev.level === 2 ? s.hi * 1.25 : s.hi) : ev.isSub ? s.lo : ev.level === 2 ? s.hi : s.mid;
    const vol = ev.isSub ? 0.25 : ev.level === 2 ? 0.9 : 0.6;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, when + s.dur);
    o.connect(g); g.connect(bus('click'));
    o.start(when); o.stop(when + s.dur + 0.02);
    trackSource(o, active);
  }
