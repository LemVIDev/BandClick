  /* ---------------- tuner ---------------- */
  const TUNINGS = {
    chromatic: { fmin: 28 }, electric:{fmin:60,strings:[40,45,50,55,59,64]},
    five:{fmin:26,strings:[23,28,33,38,43]},lowg:{fmin:60,strings:[55,60,64,69]},baritone:{fmin:60,strings:[50,55,59,64]},
    guitar: { fmin: 60, strings: [40, 45, 50, 55, 59, 64] },
    dropd: { fmin: 60, strings: [38, 45, 50, 55, 59, 64] },
    dadgad: { fmin: 60, strings: [38, 45, 50, 55, 57, 62] },
    bass: { fmin: 30, strings: [28, 33, 38, 43] },
    ukulele: { fmin: 60, strings: [67, 60, 64, 69] },
  };
  const tn = { on: false, stream: null, src: null, an: null, buf: null, raf: 0, last: 0, hist: [], lastSignal: 0, angle: 0, goal: 0, mutedUntil: 0 };
  const SVGNS = 'http://www.w3.org/2000/svg';
  const PIV = { x: 200, y: 215 };
  const pt = (deg, r) => [PIV.x + r * Math.sin((deg * Math.PI) / 180), PIV.y - r * Math.cos((deg * Math.PI) / 180)];
  function arcPath(a1, a2, r) { const [x1, y1] = pt(a1, r), [x2, y2] = pt(a2, r); return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; }
  function drawGauge() {
    const g = $('tZones'); g.innerHTML = '';
    const add = (cls, d, tag) => { const e = document.createElementNS(SVGNS, tag || 'path'); e.setAttribute('class', cls); if (tag === 'line') { Object.entries(d).forEach(([k, v]) => e.setAttribute(k, v)); } else e.setAttribute('d', d); g.appendChild(e); };
    const deg = (cents) => (cents / 50) * 60;
    add('t-base', arcPath(-60, 60, 170));
    add('t-amber', arcPath(deg(-25), deg(-5), 156));
    add('t-amber', arcPath(deg(5), deg(25), 156));
    add('t-green', arcPath(deg(-5), deg(5), 156));
    [-50, -25, 0, 25, 50].forEach((c) => {
      const [x1, y1] = pt(deg(c), 172), [x2, y2] = pt(deg(c), c === 0 || Math.abs(c) === 50 ? 186 : 180);
      add('t-tick', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1) }, 'line');
    });
  }
  const fmtCents = (c) => `${c > 0 ? '+' : c < 0 ? '−' : ''}${Math.abs(Math.round(c))}`;
  function renderStrings() { tn.lock=null;
    const t = TUNINGS[settings.tuner.mode], box = $('tStrings');
    box.innerHTML = '';
    $('tStrings').classList.toggle('hide', !t.strings); $('tStringsNote').classList.toggle('hide', !t.strings);
    if($('head5'))drawHead5(t.strings)
    if (!t.strings) return;
    t.strings.forEach((m, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.midi = m;
      const n = document.createElement('b'); n.textContent = Pitch.noteName(m);
      const k = document.createElement('small'); k.textContent = settings.tuner.mode === 'ukulele' ? ['G', 'C', 'E', 'A'][i] + ' string' : 'String ' + (t.strings.length - i);
      b.appendChild(n); b.appendChild(k);
      b.setAttribute('aria-label', 'Play ' + Pitch.noteName(m));
      b.addEventListener('click', () => playRef(m));
      box.appendChild(b);
    });
  }
  function highlightString(midi) {
    document.querySelectorAll('#head5 [data-pitch]').forEach(e=>e.classList.toggle('lit',+e.dataset.pitch===(tn.lock??midi)));
    [...$('tStrings').children].forEach((b) => b.classList.toggle('on', +b.dataset.midi === midi));
  }
  function showReading(d, signal) {
    const card = $('tunerCard');
    card.classList.toggle('sig', !!signal);
    $('tTop').textContent = d.name; $('tFlat').textContent = d.flat; $('tSharp').textContent = d.sharp;
    if($('digit5')){$('digit5').textContent=signal?d.name:'—';$('mark5').style.left=(50+(signal?Math.max(-49,Math.min(49,d.cents)):0))+'%'}
    const c = d.cents, inTune = signal && Math.abs(c) <= 5;
    card.classList.toggle('intune', inTune);
    tn.goal = signal ? (Math.max(-50, Math.min(50, c)) / 50) * 60 : 0;
    const st = $('tStatus');
    if (!signal) { st.textContent = tn.on ? 'Play a string' : 'Tuner'; st.className = 'tstatus idle'; $('tReadout').textContent = ' '; highlightString(-1); return; }
    st.textContent = inTune ? 'In tune' : c < 0 ? 'Tune up' : 'Tune down';
    st.className = 'tstatus ' + (inTune ? 'ok' : 'warn');
    $('tReadout').textContent = `${d.freq.toFixed(1)} Hz  ·  ${fmtCents(c)} cents`;
    highlightString(d.midi);
  }
  function idleReading() { showReading(Pitch.describe(Pitch.midiToFreq(45, settings.tuner.a4), settings.tuner.a4), false); }

  function tunerFrame(ts) {
    tn.raf = requestAnimationFrame(tunerFrame);
    // the needle glides toward its goal every frame
    tn.angle += (tn.goal - tn.angle) * 0.22;
    $('tNeedle').setAttribute('transform', `rotate(${tn.angle.toFixed(2)} ${PIV.x} ${PIV.y})`);
    if (ts - tn.last < 45) return;
    tn.last = ts;
    if (!tn.on || ts < tn.mutedUntil) return;
    const sr = ctx.sampleRate, mode = TUNINGS[settings.tuner.mode];
    tn.an.getFloatTimeDomainData(tn.buf);
    let r = null;
    if (Pitch.rms(tn.buf) > 0.006) r = Pitch.yin(tn.buf, sr, { fmin: mode.fmin, fmax: 1200, threshold: 0.13 });
    if (r && r.prob > 0.8) {
      tn.hist.push(r.freq); if (tn.hist.length > 5) tn.hist.shift();
      const sorted = tn.hist.slice().sort((a, b) => a - b), f = sorted[sorted.length >> 1];
      tn.lastSignal = ts;
      showReading(Pitch.describe(f, settings.tuner.a4, tn.lock?[tn.lock]:mode.strings), true);
    } else if (ts - tn.lastSignal > 700) {
      tn.hist = [];
      if ($('tunerCard').classList.contains('sig')) showReading(Pitch.describe(Pitch.midiToFreq(45, settings.tuner.a4), settings.tuner.a4, mode.strings), false);
    }
  }
  function tMsg(t) { $('tMsg').textContent = t || ''; }
  async function startTuner() {
    tMsg('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return tMsg("The microphone isn't available here. Open BandClick in Chrome or Safari, from a secure (https) address.");
    ensureAudio();
    try {
      tn.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) {
      return tMsg(e && e.name === 'NotFoundError' ? 'No microphone found on this device.' : "Microphone access was blocked. Allow it in your browser's site settings, then try again.");
    }
    tn.src = ctx.createMediaStreamSource(tn.stream);
    tn.an = ctx.createAnalyser(); tn.an.fftSize = 4096; tn.an.smoothingTimeConstant = 0;
    tn.buf = new Float32Array(tn.an.fftSize);
    tn.src.connect(tn.an);                     // listen only; never connected to the speaker
    tn.on = true; tn.hist = []; tn.lastSignal = 0;
    $('tToggle').textContent = 'Stop tuning'; $('tToggle').className = 'big stop';
    $('tunerCard').classList.add('on');
    showReading(Pitch.describe(Pitch.midiToFreq(45, settings.tuner.a4), settings.tuner.a4), false);
    cancelAnimationFrame(tn.raf); tn.raf = requestAnimationFrame(tunerFrame);
  }
  function stopTuner() {
    if (!tn.on && !tn.stream) return;
    tn.on = false;
    try { if (tn.src) tn.src.disconnect(); } catch (e) {}
    try { if (tn.stream) tn.stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
    tn.stream = tn.src = tn.an = null;
    cancelAnimationFrame(tn.raf);
    $('tToggle').textContent = 'Start tuning'; $('tToggle').className = 'big go';
    $('tunerCard').classList.remove('on', 'intune', 'sig');
    tn.goal = 0; tn.angle = 0; $('tNeedle').setAttribute('transform', `rotate(0 ${PIV.x} ${PIV.y})`);
    $('tStatus').textContent = 'Tuner'; $('tStatus').className = 'tstatus idle'; $('tReadout').textContent = ' ';
    highlightString(-1); idleReading();
  }
  function playRef(midi) {
    ensureAudio();
    const instrument=tunerTones[settings.tuner.mode] || 'Guitar'
    playInstrument(ctx,ctx.destination,instrument,midi,ctx.currentTime+.015,1.8,.78,settings.tuner.a4)
    tn.mutedUntil = performance.now() + 2100;    // do not listen to our own reference tone
  }
  $('tToggle').addEventListener('click', () => { if (tn.on) stopTuner(); else startTuner(); });
  $('tMode').value = settings.tuner.mode;
  $('tMode').addEventListener('change', (e) => { settings.tuner.mode = e.target.value; saveSettings(); tn.hist = []; renderStrings(); if (!tn.on) idleReading(); });
  function setA4(v) { settings.tuner.a4 = Math.max(415, Math.min(466, v)); saveSettings(); $('refVal').textContent = settings.tuner.a4; tn.hist = []; if (!tn.on) idleReading(); }
  $('refMinus').addEventListener('click', () => setA4(settings.tuner.a4 - 1));
  $('refPlus').addEventListener('click', () => setA4(settings.tuner.a4 + 1));
  $('refVal').textContent = settings.tuner.a4;
  drawGauge(); renderStrings(); idleReading();
