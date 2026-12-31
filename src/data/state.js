  const T = window.Timeline;
  const $ = (id) => document.getElementById(id);
  const q = s => document.querySelector(s);
  const androidBuild = false;
  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M8 5.5v13l11-6.5z"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };
  const nowMs = () => performance.timeOrigin + performance.now();
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };

  /* ---------------- state ---------------- */
  const SAMPLE = {
    name: 'Sample song', bpm: 96, beats: 4, den: 4, sub: 1, accent: '2111',
    sections: [
      { name: 'Intro', bars: 4 },
      { name: 'Verse', bars: 8 },
      { name: 'Chorus', bars: 8 },
      { name: 'Outro', bars: 4 },
    ],
  };
  function starterSongs() {
    function chart(name, bpm, parts) {
      return { name, bpm, beats: 4, den: 4, sub: 1, accent: '2111',
        sections: parts.map(([name, bars, beats]) => beats
          ? { name, bars, beats, den: 4, accent: '21' } : { name, bars }) };
    }
    return [
      chart('The Reason — Hoobastank', 83, [
        ['Intro', 2], ['Verse 1', 12], ['Chorus 1', 8], ['Verse 2', 12],
        ['Chorus 2', 6], ['Bridge', 8], ['Verse 3 (Breakdown)', 8],
        ['Chorus 3', 8], ['Outro Chorus', 8], ['Outro', 5],
      ]),
      chart('Bring Me to Life — Evanescence', 96, [
        ['Intro', 4], ['Verse 1', 8], ['Pickup 1', 1, 2], ['Chorus 1', 8],
        ['Interlude 1', 2], ['Verse 2', 6], ['Pickup 2', 1, 2], ['Chorus 2', 8],
        ['Interlude 2', 8], ['Bridge 1', 8], ['Bridge 2', 8], ['Chorus 3', 8], ['Outro', 6],
      ]),
      chart('Still Into You — Paramore', 136, [
        ['Intro', 4], ['Verse 1', 16], ['Pre-Chorus 1', 4], ['Chorus 1', 16],
        ['Post-Chorus / Turnaround', 2], ['Verse 2', 16], ['Pre-Chorus 2', 4],
        ['Chorus 2', 16], ['Instrumental / Solo', 8], ['Bridge 1 (Breakdown)', 8],
        ['Bridge 2 (Build)', 8], ['Chorus 3 (Final)', 16], ['Outro', 6],
      ]),
    ];
  }
  // Saved-data format. Bump SCHEMA when the song format changes and add a one-time step next to the schemaVer checks below.
  const SCHEMA = 2;
  const BPM_MIN = 20, BPM_MAX = 400;
  const storedSongs = store.get('bc.songs', null);
  let songs = Array.isArray(storedSongs) ? storedSongs.filter((x) => x && typeof x === 'object') : [];
  const schemaVer = store.get('bc.version', 0);
  songs.forEach((sg) => {
    if (sg.bpm == null) {
      const f = (sg.sections && sg.sections[0]) || {};
      sg.bpm = f.bpm || 120; sg.beats = f.beats || 4; sg.den = f.den || 4; sg.sub = f.sub || 1; sg.accent = f.accent || '2111';
    }
    // older songs: sections had a start bar. Turn that into a length in bars.
    if (!Array.isArray(sg.sections) || !sg.sections.length) sg.sections = [{ name: 'Song', bars: 8 }];
    const secs = sg.sections;
    if (secs.some((x) => !(parseInt(x.bars) > 0))) {
      const sorted = secs.slice().sort((p, q) => (parseInt(p.startBar) || 1) - (parseInt(q.startBar) || 1));
      const end = parseInt(sg.endBar) || ((parseInt(sorted[sorted.length - 1].startBar) || 1) + 7);
      sorted.forEach((x, k) => {
        const from = k === 0 ? 1 : parseInt(x.startBar) || 1;
        const to = k + 1 < sorted.length ? parseInt(sorted[k + 1].startBar) || from + 1 : end + 1;
        x.bars = Math.max(1, to - from);
      });
      sg.sections = sorted;
    }
    delete sg.endBar;
    // startBar is always derived from the order of the parts. Per-part tempo/time overrides were dropped once (schema 2);
    // after that they are kept, so a part can carry its own bpm, beats, den, sub, accent or mute.
    sg.sections.forEach((x) => {
      delete x.startBar;
      if (schemaVer < 2) { delete x.bpm; delete x.beats; delete x.den; delete x.sub; delete x.accent; delete x.mute; }
    });
  });
  // Seed after legacy migrations so the two pickup bars retain their meter.
  // Older installs can have a version marker and an unsaved default library.
  const firstLaunch = storedSongs === null && !schemaVer;
  if (!songs.length) songs = firstLaunch ? starterSongs() : [SAMPLE];
  if (schemaVer < SCHEMA) {
    if ((!storedSongs && !firstLaunch) || store.set('bc.songs', songs)) store.set('bc.version', SCHEMA);
  }
  let settings = Object.assign({ flash: true, vib: false, click: true, voice: true, mode: 'songs', tuner: { mode: 'chromatic', a4: 440 }, metro: { bpm: 100, beats: 4, den: 4, sub: 1, accent: true, countIn: 2 }, sound: 'click', latency: 0, server: '', selected: 0 }, store.get('bc.settings', {}));
  // Hosted pages always use their own origin. Keep the legacy Android wrapper's saved host.
  const hosted = /^https?:$/.test(location.protocol) && (location.port || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname));
  const homeServer = hosted ? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host : settings.server;
  let sessionServer = homeServer;
  settings.tuner = Object.assign({ mode: 'chromatic', a4: 440 }, settings.tuner || {});
  settings.metro = Object.assign({ bpm: 100, beats: 4, den: 4, sub: 1, accent: true, countIn: 1 }, settings.metro || {});
  if (!settings.server && /^https?:$/.test(location.protocol) && (location.port || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)))
    settings.server = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
  let role = 'solo';          // solo | host | member
  // Preserve existing manual calibrations until the player opts into automatic timing.
  if (settings.autoLatency == null) settings.autoLatency = !settings.latency;
  let remoteSong = null;      // song currently driven by the host (member view)
  let sessionCode = null;
  let editIdx = 0;
  const saveSongs = () => store.set('bc.songs', songs);
  const saveSettings = () => store.set('bc.settings', settings);
