  function beatSec(bpm, den) { return (60 / bpm) * (4 / den); }

  function defaultAccent(beats) { return '2' + '1'.repeat(Math.max(0, beats - 1)); }

  // Clean up a song object so the rest of the code can trust it.
  function normalize(song) {
    // One tempo/meter per song lives on the song itself; a section may still override it (older songs, tests).
    const pick = (s, k) => (s[k] !== undefined && s[k] !== null && s[k] !== '' ? s[k] : song[k]);
    const secs = (song.sections && song.sections.length ? song.sections : [{ name: 'Song', startBar: 1 }]).map((s) => {
      const beats = Math.max(1, Math.min(32, parseInt(pick(s, 'beats')) || 4));
      let accent = typeof pick(s, 'accent') === 'string' ? pick(s, 'accent') : '';
      if (accent.length !== beats) accent = defaultAccent(beats);
      return {
        name: s.name || 'Section',
        startBar: Math.max(1, parseInt(s.startBar) || 1),
        bpm: Math.max(20, Math.min(400, Number(pick(s, 'bpm')) || 120)),
        beats,
        den: [1, 2, 4, 8, 16].includes(parseInt(pick(s, 'den'))) ? parseInt(pick(s, 'den')) : 4,
        sub: Math.max(1, Math.min(4, parseInt(pick(s, 'sub')) || 1)),
        accent,
        mute: !!pick(s, 'mute'),
      };
    });
    // Preferred format: every section has a length in bars and start bars follow from the order.
    const raw = song.sections && song.sections.length ? song.sections : [];
    if (raw.length && raw.every((x) => parseInt(x.bars) > 0)) {
      let bar = 1;
      secs.forEach((x, i) => { x.startBar = bar; x.bars = Math.min(999, parseInt(raw[i].bars)); bar += x.bars; });
      return { name: song.name || 'Untitled', sections: secs, endBar: bar - 1 };
    }
    // Older format: sections say where they start and the song says where it ends.
    secs.sort((a, b) => a.startBar - b.startBar);
    secs[0].startBar = 1;
    const last = secs[secs.length - 1];
    const endBar = Math.max(parseInt(song.endBar) || last.startBar + 7, last.startBar);
    return { name: song.name || 'Untitled', sections: secs, endBar };
  }

  function sectionRange(song, i) {
    const s = song.sections;
    return { from: s[i].startBar, to: (i + 1 < s.length ? s[i + 1].startBar : song.endBar + 1) }; // [from, to)
  }

  function sectionIndexForBar(song, bar) {
    let idx = 0;
    for (let i = 0; i < song.sections.length; i++) if (song.sections[i].startBar <= bar) idx = i;
    return idx;
  }

  // Lazy iterator over click events. t is seconds from the start of the count-in.
  // next() returns null when the song (or count-in + song) has finished. A loop never finishes.
  // Space the preparatory beats across bar one. End bar two on GO.
  function introCue(bar, beat, beats) {
    if (bar === 1) return beat === 0 ? 1 : beat === Math.floor(beats / 2) ? 2 : 0;
    if (beat === beats - 1) return 'GO';
    const first = Math.max(0, beats - 4);
    return beat >= first ? beat - first + 1 : 0;
  }

  class ClickIterator {
    constructor(rawSong, opts) {
      opts = opts || {};
      this.song = normalize(rawSong);
      this.loop = !!opts.loop;
      this.fromBar = Math.max(1, Math.min(this.song.endBar, parseInt(opts.fromBar) || 1));
      this.plain = !!opts.plain;   // plain metronome: no 3-2-1 cues, no part starts
      this.countLeft = Math.max(0, parseInt(opts.countIn) || 0);
      this.plainGo = this.plain && this.countLeft > 0;   // plain metronome: say GO once, right after a count-in
      this.goDone = false;
      this.twoBarStart = this.countLeft === 2;
      this.t = 0;
      this.bar = this.fromBar;
      this.sec = sectionIndexForBar(this.song, this.bar);
      this.range = sectionRange(this.song, this.sec);
      this.queue = [];
      this.firstBarOfSection = true;
      this.countBars = this.countLeft;
      this.cued = false;   // true once the bar just played was a 3-2-1 bar, so the next part start was announced
      this.done = false;
    }

    _pushBeats(sec, bar, count, secIdx, isCount, countdown) {
      const bs = beatSec(sec.bpm, sec.den);
      for (let b = 0; b < sec.beats; b++) {
        for (let s = 0; s < sec.sub; s++) {
          const lvl = s === 0 ? Number(isCount ? (b === 0 ? 2 : 1) : sec.accent[b]) : 1;
          this.queue.push({
            t: this.t + (s * bs) / sec.sub,
            bar: isCount ? 0 : bar,
            countBar: isCount ? count : 0,
            beat: b,
            beats: sec.beats,
            subIdx: s,
            isSub: s > 0,
            level: lvl, // 0 silent, 1 normal, 2 accent
            sectionIdx: secIdx,
            isCountIn: !!isCount,
            sectionStart: (this.plain ? this.plainGo && !this.goDone : true) && !isCount && b === 0 && s === 0 && this.firstBarOfSection,
            // 3, 2, 1 on the last beats of the bar before a new section (or before the song starts after a count-in)
            intro: isCount && this.twoBarStart && s === 0 ? introCue(count, b, sec.beats) : 0,
            afterIntro: !isCount && this.twoBarStart && !this.goDone && b === 0 && s === 0,
            cueNum: !(isCount && this.twoBarStart) && countdown && s === 0 && b >= sec.beats - Math.min(3, sec.beats) ? sec.beats - b : 0,
            mute: sec.mute,
            bpm: sec.bpm,
            beatSec: bs,
            cued: this.cued,
            cdBar: !!countdown,   // this bar is a 3-2-1 bar
          });
        }
        this.t += bs;
      }
    }

    next() {
      while (this.queue.length === 0) {
        if (this.done) return null;
        const sec = this.song.sections[this.sec];
        if (this.countLeft > 0) {
          this._pushBeats(sec, 0, this.countBars - this.countLeft + 1, this.sec, true, this.countLeft === 1);
          this.cued = this.countLeft === 1;
          this.countLeft--;
          continue;
        }
        if (this.bar >= this.range.to) {
          if (this.loop) { this.bar = this.range.from; this.firstBarOfSection = true; }
          else if (this.bar > this.song.endBar) { this.done = true; return null; }
          else { this.sec = sectionIndexForBar(this.song, this.bar); this.range = sectionRange(this.song, this.sec); this.firstBarOfSection = true; }
        }
        if (this.bar > this.song.endBar && !this.loop) { this.done = true; return null; }
        if (this.bar === this.range.from) this.firstBarOfSection = true;
        const cd = !this.plain && this.bar + 1 === this.range.to && (this.loop || this.range.to <= this.song.endBar);
        this._pushBeats(this.song.sections[this.sec], this.bar, 0, this.sec, false, cd);
        this.cued = cd;
        this.goDone = true;
        this.firstBarOfSection = false;
        this.bar++;
      }
      return this.queue.shift();
    }
  }

  // Convert a shared server timestamp into this device's local clock.
  function toLocalTime(serverMs, offsetMs) { return serverMs - offsetMs; }

  // Average the fastest five round trips to reduce jitter without including long queues.
  // offset = serverTime - localTime, in ms.
  function bestOffset(samples) {
    if (!samples.length) return null;
    const fast = samples.slice().sort((a, b) => a.rtt - b.rtt).slice(0, 5);
    return fast.reduce((sum, s) => sum + s.offset, 0) / fast.length;
  }

  // Map a desired audible instant to the Web Audio rendering clock. Both timestamp
  // fields refer to the same output frame. performanceTime is relative to timeOrigin.
  function speakerDelay(audio, renderTime, perfMs) {
    try {
      const stamp = audio.getOutputTimestamp?.();
      if (stamp && stamp.contextTime > 0 && stamp.performanceTime > 0) {
        const age = (perfMs - stamp.performanceTime) / 1000;
        const delay = renderTime - (stamp.contextTime + age);
        if (age >= -0.1 && age < 0.5 && delay >= 0 && delay < 1) return delay;
      }
    } catch (_) { /* Some browsers expose timestamps before the device is ready. */ }
    // Never add these estimates on top of an output timestamp.
    const valid = (x) => Number.isFinite(x) && x > 0 && x < 0.5 ? x : 0;
    return valid(audio.baseLatency) + valid(audio.outputLatency);
  }

  function followClock(current, target, elapsed) {
    // Re-anchor after a suspended audio clock. Otherwise slew by at most 2 ms/s.
    const error = target - current;
    if (Math.abs(error) > 0.2) return target;
    const limit = Math.min(1, Math.max(0, elapsed)) * 0.002;
    return current + Math.max(-limit, Math.min(limit, error));
  }
