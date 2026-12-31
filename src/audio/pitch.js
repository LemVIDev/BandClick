// Pitch detection and note maths for the tuner. Pure functions, no DOM, so they can be tested in Node.
(function (root) {
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const noteName = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  const freqToMidi = (f, a4) => 69 + 12 * Math.log2(f / (a4 || 440));
  const midiToFreq = (m, a4) => (a4 || 440) * Math.pow(2, (m - 69) / 12);

  // YIN pitch detector (de Cheveigne and Kawahara, 2002). Returns { freq, prob } or null when there is no clear pitch.
  let dBuf = new Float32Array(0), cBuf = new Float32Array(0);
  function yin(buf, sr, o) {
    o = o || {};
    const fmin = o.fmin || 60, fmax = o.fmax || 1200, thr = o.threshold || 0.12;
    const W = Math.min(o.window || 2048, buf.length >> 1);
    const tauMax = Math.min(Math.floor(sr / fmin), buf.length - W - 1);
    const tauMin = Math.max(2, Math.floor(sr / fmax));
    if (tauMax <= tauMin + 2) return null;
    if (dBuf.length < tauMax + 2) { dBuf = new Float32Array(tauMax + 2); cBuf = new Float32Array(tauMax + 2); }
    const d = dBuf, c = cBuf;
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let j = 0; j < W; j++) { const x = buf[j] - buf[j + tau]; s += x * x; }
      d[tau] = s;
    }
    c[0] = 1;
    let run = 0;
    for (let tau = 1; tau <= tauMax; tau++) { run += d[tau]; c[tau] = run > 0 ? (d[tau] * tau) / run : 1; }
    let tau = -1;
    for (let t = tauMin; t < tauMax; t++) {
      if (c[t] < thr) { while (t + 1 < tauMax && c[t + 1] < c[t]) t++; tau = t; break; }
    }
    if (tau < 0) return null;
    let better = tau;
    if (tau > 1 && tau < tauMax) {
      const s0 = c[tau - 1], s1 = c[tau], s2 = c[tau + 1], den = 2 * (s0 - 2 * s1 + s2);
      if (den !== 0) better = tau + (s0 - s2) / den;
    }
    return { freq: sr / better, prob: 1 - c[tau] };
  }

  function rms(buf) { let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return Math.sqrt(s / buf.length); }

  // Describe a frequency against a reference pitch. targets (MIDI numbers) limits the answer to an instrument's strings.
  function describe(freq, a4, targets) {
    const exact = freqToMidi(freq, a4);
    let target = Math.round(exact);
    if (targets && targets.length) target = targets.reduce((best, t) => (Math.abs(t - exact) < Math.abs(best - exact) ? t : best), targets[0]);
    return {
      freq, cents: 100 * (exact - target), midi: target, name: noteName(target),
      flat: noteName(target - 1), sharp: noteName(target + 1), targetFreq: midiToFreq(target, a4),
    };
  }

  const api = { NAMES, noteName, freqToMidi, midiToFreq, yin, rms, describe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Pitch = api;
})(typeof self !== 'undefined' ? self : this);
