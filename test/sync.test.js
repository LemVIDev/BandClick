const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Exercise the same inline timeline used by the browser and offline app.
const page = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const source = page.split('// Pure click-timeline logic:')[1].split('\n').slice(1).join('\n').split('</script>')[0];
const sandbox = { module: { exports: {} } };
vm.runInNewContext(source, sandbox);
const T = sandbox.module.exports;

test('fastest five filter congested paths without reordering the sample window', () => {
  const samples = [100, 2, 5, 4, 3, 1, 50].map(rtt => ({rtt, offset: rtt > 5 ? 500 : rtt}));
  assert.equal(T.bestOffset([]), null);
  assert.equal(T.bestOffset(samples.slice(1, 3)), 3.5);
  assert.equal(T.bestOffset(samples), 3);
  assert.equal(samples[0].rtt, 100);
});

test('stale, unsupported and uninitialized output clocks use bounded latency estimates', () => {
  for (const stamp of [null, {contextTime:0, performanceTime:0}, {contextTime:8.98, performanceTime:1000}]) {
    const ctx = { baseLatency:0.01, outputLatency:0.03, getOutputTimestamp: () => stamp };
    assert.equal(T.speakerDelay(ctx, 10, 2000), 0.04);
  }
  assert.equal(T.speakerDelay({getOutputTimestamp(){ throw Error(); }}, 10, 2000), 0);
  assert.equal(T.speakerDelay({baseLatency:NaN, outputLatency:-1}, 0, 0), 0);
});

test('phones with different local clocks and output paths target the same audible time', () => {
  function phone(origin, clockOffset, speakerMs, trim = 0) {
    const serverStart = 101200, render = 5;
    const perf = 100000 - clockOffset - origin;
    const audio = {baseLatency:0.02, outputLatency:0.03, getOutputTimestamp() {
      return {contextTime:render - (speakerMs + 13) / 1000, performanceTime:perf - 13};
    }};
    const start = render + (T.toLocalTime(serverStart, clockOffset) - origin - perf) / 1000
      - T.speakerDelay(audio, render, perf) - trim / 1000;
    return 100000 + (start - render) * 1000 + speakerMs;
  }
  assert.equal(phone(70000, 100, 12), 101200);
  assert.equal(phone(90000, -400, 78), 101200);
  assert.equal(phone(90000, -400, 78, 5), 101195);
});

test('bounded drift correction, then a fresh anchor after a suspended audio clock', () => {
  let anchor = 0;
  for (let i = 1; i <= 600; i++) {
    const before = anchor;
    anchor = T.followClock(before, 0.025 + i * 0.00001, 0.1);
    assert.ok(Math.abs(anchor - before) <= 0.000201);
  }
  assert.ok(Math.abs(anchor - 0.031) < 1e-6);
  assert.equal(T.followClock(1, 0.5, 0.2), 0.5);
  assert.equal(T.followClock(1, 0.99, 0.5), 0.999);
});

test('manual song parts preserve repeats, numbering and input order', () => {
  const rows = T.parseParts('Intro: 4 bars\nVerse 1 – 8\nChorus 4\nVerse 2 8\nChorus 4', 'bars');
  assert.deepEqual(Array.from(rows, r => r.name), ['Intro','Verse 1','Chorus','Verse 2','Chorus']);
  assert.deepEqual(Array.from(rows, r => r.bars), [4,8,4,8,4]);
});

test('timestamp estimates match the timeline meter, skip lead-in and round boundaries', () => {
  const parse = (text, beats, den) => Array.from(T.parseParts(text, 'times', 120, beats, den), r => r.bars);
  assert.deepEqual(parse('0:02 Intro\n0:10 Verse 1\n0:26 End', 4, 4), [4,8]);
  assert.deepEqual(parse('0:00 A\n0:06 B\n0:18 End', 6, 8), [4,8]);
  assert.deepEqual(parse('0:00 A\n0:08.8 B\n0:17.6 End', 4, 4), [4,5]);
});

test('bad section data never silently fills in missing lengths', () => {
  for (const text of ['Verse 0', 'Verse -4', 'Intro 1000', 'Intro', 'Verse 2.5']) {
    assert.throws(() => T.parseParts(text, 'bars'));
  }
  for (const text of ['0:00 Intro', '0:68 Intro\n1:20 End', '0:08 Verse\n0:04 End', '0:00 Part\n0:00 End']) {
    assert.throws(() => T.parseParts(text, 'times', 120, 4, 4));
  }
});

test('lookup extracts explicit tempo, meter and section lengths without filling in unknown parts', () => {
  const info = T.songFacts('Tempo of 132 beats per minute in common time. A four-bar intro. The bridge lasts 8 measures. The same 132 BPM.');
  assert.deepEqual([...info.tempos], [132]);
  assert.deepEqual([...info.meters], ['4/4']);
  assert.deepEqual(Array.from(info.counts, c => [c.name,c.bars]), [['Intro',4],['Bridge',8]]);
});

test('lookup preserves conflicting tempo reports and does not invent missing section lengths', () => {
  const info = T.songFacts('3/4 time with 88 BPM, or 176 bpm. A drum fill two bars later leads into a chorus.');
  assert.deepEqual([...info.tempos], [88,176]);
  assert.deepEqual([...info.meters], ['3/4']);
  assert.equal(info.counts.length, 0);
  const missing = T.songFacts('A 2010 single. Released on 12/8/2010.');
  assert.equal(missing.tempos.length + missing.meters.length + missing.counts.length, 0);
});

test('screenshot table keeps order, repeats and wrapped names, ignoring other numbers', () => {
  const data = T.scanFacts([
    'Clementine by grent perez bpm and bars per part',
    '"Clementine" by grentperez has a tempo of 77 BPM in 4/4 time.',
    'Some trackers report 115 BPM (3/4 or 6/8 feel) or 154 BPM (double-time).',
    'In standard 4/4 time at 77 BPM (with 4 beats per bar), the song breaks down as follows.',
    'Section    Bars       Chord Progression',
    'Intro      4 bars     (1) (1) (2)', 'Verse 1    12 bars', 'Chorus 1 12 bars',
    'Verse 2 8 bars', 'Pre- 4 bars', 'Chorus    (1) (1)', 'Chorus 2 12 bars',
    'Bridge /    8 bars', 'Solo (2)', 'Chorus 3 8 bars', 'Outro 8 bars'
  ].join('\n'));
  assert.equal(data.title, 'Clementine');
  assert.equal(data.artist, 'grentperez');
  assert.equal(data.table, true);
  assert.deepEqual([...data.tempos], [77, 115, 154]);
  assert.deepEqual([...data.meters], ['4/4', '3/4', '6/8']);
  assert.equal(data.primaryTempo, 77);
  assert.equal(data.primaryMeter, '4/4');
  assert.equal(data.doubleTime, 154);
  assert.deepEqual(Array.from(data.counts, c => c.name), ['Intro', 'Verse 1', 'Chorus 1', 'Verse 2',
    'Pre-Chorus', 'Chorus 2', 'Bridge / Solo', 'Chorus 3', 'Outro']);
  assert.equal(data.counts.reduce((sum, c) => sum + c.bars, 0), 76);
});

test('parenthesized list uses inclusive measures and splits only explicit sections', () => {
  const data = T.scanFacts([
    '“| Saw Your Face” by Malcolm Todd is played', 'at 107 BPM in 4/4 time.',
    'The song runs for roughly 82–83 bars total using a repeating 4-bar loop.',
    'Section-by-Section Bar Count',
    '• Intro (8 bars): Measures 1–8 (2 cycles of the 4-bar chord loop).',
    '• Verse 1 & Pre-Chorus (16 bars):', 'Measures 9–24 (8 bars for Verse 1,',
    'followed immediately by 8 bars for the', 'Pre-Chorus).',
    '• Chorus 1 (12–13 bars): Measures 25–37 (3 cycles with a 1-bar',
    'tag/turnaround before the next section).',
    '• Verse 2 | Refrain (12 bars): Measures 38–', '49 (3 cycles).',
    '• Chorus 2 (8 bars): Measures 50–57', '• Solo (8 bars): Measures 58–65',
    '• Chorus 3 (8 bars): Measures 66–73', '• Outro (8–9 bars): Measures 74–82'
  ].join('\n'));
  assert.equal(data.title, 'I Saw Your Face');
  assert.equal(data.artist, 'Malcolm Todd');
  assert.deepEqual([...data.tempos], [107]);
  assert.deepEqual([...data.meters], ['4/4']);
  assert.equal(data.table, false);
  assert.deepEqual(Array.from(data.counts, c => [c.name, c.bars]), [
    ['Intro',8], ['Verse 1',8], ['Pre-Chorus',8], ['Chorus 1',13], ['Verse 2 / Refrain',12],
    ['Chorus 2',8], ['Solo',8], ['Chorus 3',8], ['Outro',9]
  ]);
  assert.deepEqual([...data.counts[3].measures], [25, 37]);
  assert.equal(data.counts.reduce((sum, c) => sum + c.bars, 0), 82);
});

test('colon list keeps repeated parts, ignores chord notes and leaves a range open', () => {
  const data = T.scanFacts([
    '4:03', 'kabisado bpm and ba...', 'AI Overview',
    '“Kabisado” by IV of Spades runs at 73 BPM',
    '(or 146 BPM double-time) in 4/4 time, in the key of D flat major.',
    'Here is the standard bar breakdown per', 'section (counted at 73 BPM, where 1 bar = 4 beats).',
    '• Intro: 4 bars (1 bar per chord)', '• Verse 1: 8 bars (played 2x)',
    '• Pre-Chorus: 4 bars', '• Chorus 1: 8 bars (for 2 bars,', 'then 1 bar per chord)',
    '• Verse 2: 4 bars', 'e Pre-Chorus: 4 bars', '• Chorus 2: 8 bars',
    '• Bridge: 8 bars (for 1 bar, then 2 bars, played 2x)', '• Chorus 3: 8 bars',
    '• Guitar Solo / Outro: 8–12 bars (', 'vamp/fade-out)'
  ].join('\n'));
  assert.equal(data.table, false);
  assert.equal(data.title, 'Kabisado');
  assert.equal(data.artist, 'IV of Spades');
  assert.deepEqual([...data.tempos], [73, 146]);
  assert.equal(data.primaryTempo, 73);
  assert.equal(data.doubleTime, 146);
  assert.deepEqual(Array.from(data.counts, c => [c.name, c.bars]), [
    ['Intro',4], ['Verse 1',8], ['Pre-Chorus',4], ['Chorus 1',8], ['Verse 2',4],
    ['Pre-Chorus',4], ['Chorus 2',8], ['Bridge',8], ['Chorus 3',8], ['Guitar Solo / Outro',null]
  ]);
  assert.deepEqual([...data.counts.at(-1).range], [8, 12]);
});

test('scanner requires explicit tempo and bar evidence when labels are ambiguous', () => {
  const data = T.scanFacts([
    'Tempo 72 BPM or 144 BPM', 'Intro: Measures 1–8',
    'Verse 1 + Refrain (16 bars): 4 bars for Verse 1 and 8 bars for Refrain',
    'Chorus (12–13 bars): Measures 25–42', 'Bridge: 8 bars, Measures 9–15',
    'Solo 8–12 bars', 'Outro: 0–9 bars'
  ].join('\n'));
  assert.equal(data.primaryTempo, null);
  assert.equal(data.doubleTime, null);
  assert.deepEqual(Array.from(data.counts, c => c.bars), [8, 16, null, null, null, null]);
  assert.equal(data.counts[1].name, 'Verse 1 + Refrain');
  assert.ok(data.counts[2].conflict && data.counts[3].conflict && data.counts[5].conflict);
  assert.deepEqual([...data.counts[4].range], [8,12]);
  const wrapped = T.scanFacts('Double-time: 144 BPM or 72 BPM\nVerse 2 & Pre-\nChorus: 12 bars (Verse 2: 8 bars, Pre-Chorus: 4 bars)');
  assert.equal(wrapped.primaryTempo, 72);
  assert.equal(wrapped.doubleTime, 144);
  assert.deepEqual(Array.from(wrapped.counts, c => c.bars), [8,4]);
});

test('screenshot shows competing timings and preserves unknown section lengths', () => {
  const data = T.scanFacts('Tempo 77 BPM in 4/4 time or 115 BPM in 6/8, also 154 BPM\nSection Bars\nIntro 4 bars\nVerse 1\nChorus ? (2)\nOutro 0 bars');
  assert.deepEqual([...data.tempos], [77,115,154]);
  assert.deepEqual([...data.meters], ['4/4','6/8']);
  assert.deepEqual(Array.from(data.counts, c => c.bars), [4,null,null,null]);
  assert.equal(data.counts[1].name, 'Verse 1');
  const empty = T.scanFacts('2:44\nPhone 98%\nYour search did not match any results.');
  assert.equal(empty.tempos.length + empty.meters.length + empty.counts.length, 0);
  const simple = T.scanFacts('BPM: 90\nMeter 3/4\nPart | Bars\nIntro | 4\nVerse 2 | 12\nIntro | 4');
  assert.deepEqual(Array.from(simple.counts, c => c.bars), [4,12,4]);
});

test('first spoken cue has room before the countdown in simple and compound meters', () => {
  for (const [beats,den] of [[2,4],[3,4],[4,4],[6,8]]) {
    for (const bpm of [40,96,180,240]) {
      for (const countIn of [1,2]) {
        const section = { name:'Instrumental', bars:2, beats, den, bpm };
        const it = new T.ClickIterator({ sections:[section] }, { countIn });
        let e = it.next();
        while (!e.cueNum && !e.intro) e = it.next();
        const lead = T.countLead(section, countIn, 1) / 1000;
        assert.ok(lead + e.t >= 1.179);
        if(countIn===2) assert.equal(e.intro,1); else assert.equal(e.cueNum, Math.min(3, beats));
      }
    }
  }
});

test('voice assets have audible onsets, including the short countdown and common section names', () => {
  const clips = JSON.parse(page.split('id="voiceData">')[1].split('</script>')[0]);
  for (const name of ['Intro','Verse 1','Chorus 2','Pre-Chorus','Bridge / Solo','Instrumental','Solo','Outro']) {
    assert.ok(clips[T.voicePart(name)]);
  }
  for (const key of ['3','2','1','fast3','fast2','fast1','go','next']) {
    const raw = Buffer.from(clips[key], 'base64');
    assert.ok(raw.length >= 3200);
    let peak = 0;
    for (let i = 0; i < 160; i++) peak = Math.max(peak, Math.abs(raw.readInt16LE(i*2)));
    assert.ok(peak >= 1200, key + ' should be audible within 10 ms');
  }
});

test('audio scheduler locks voice to clicks on first start, restart, loop and resume', () => {
  const audioCode = page.slice(page.indexOf('  const SOUNDS ='), page.indexOf('  /* ---------------- UI during playback'));
  const data = page.split('id="voiceData">')[1].split('</script>')[0];
  const events = [];
  const ctx = {
    state:'running', currentTime:0, destination:{},
    createBuffer: (_, length, sr) => ({ length, sampleRate:sr, duration:length/sr, getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => source('voice'), createOscillator: () => source('click'),
    createGain: () => ({ connect() {}, gain:{ setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} } })
  };
  function source(kind) {
    return {
      kind, frequency:{}, playbackRate:{}, connect(dest) { return dest; },
      start(t) { this.at = t; events.push(this); }, stop(t) { this.end = t; },
      disconnect() { this.disconnected = true; }
    };
  }
  const settings = { sound:'click', click:true, voice:true, latency:0, voiceLead:500 };
  const env = {
    T, ctx, settings, atob, store:{get:()=>({})}, document:{hidden:false}, window:{}, nextGig:{}, role:"solo",queue2:[],bus:()=>ctx.destination,attachTrack(){},refreshTrack(){},nativeControl(){},speakMemo(){},backNode:null, $: () => ({ classList:{contains:()=>false}, textContent:data }), nowMs: () => ctx.currentTime*1000,
    performance:{ now: () => ctx.currentTime*1000 }, clearInterval() {}, setInterval() {},
    ensureAudio() {}, setPlayingUI() {}, prepareStage() {}, showStage() {}, navigator:{}
  };
  vm.runInNewContext(audioCode + '\nprepareVoices();',env);
  const original=new WeakMap();
  const fit=env.fitSpeech;
  env.fitSpeech=(sample,seconds)=>{
    const result=fit(sample,seconds);
    original.set(result,sample);
    return result;
  };
  const identify=vm.runInNewContext('buffer => Array.from(clips).find(([,clip])=>clip===buffer)?.[0]',env);
  const clipKey=buffer=>identify(original.get(buffer)||buffer);
  function exercise(bpm, name, loop, plain, interrupt = false) {
    events.length = 0;
    const song = { bpm, beats:4, den:4, plain, sections:[{ name, bars:2 }] };
    env.startPlayback(song, { countIn:1, loop }, env.nowMs()+1200);
    const finish = ctx.currentTime + 1.2 + (loop ? 12 : 4) * 60/bpm;
    for (; ctx.currentTime < finish; ctx.currentTime += 0.025) {
      if (interrupt && events.length > 1) {
        ctx.state = 'suspended';
        env.schedule();
        ctx.currentTime += 1;
        ctx.state = 'running';
        interrupt = false;
      }
      env.schedule();
    }
    // Names are queued ahead of clicks. Compare actual playback times.
    const voices = events.filter(e => e.kind === 'voice').sort((a,b)=>a.at-b.at);
    for (const v of voices) {
      if (/^(?:fast)?[123]$|^go$/.test(clipKey(v.buffer))) {
        assert.ok(events.some(e => e.kind === 'click' && e.at === v.at), 'same start time');
      }
    }
    for (let i=1; i<voices.length; i++) assert.ok(voices[i].at >= voices[i-1].end, 'voices never overlap');
    env.stopPlayback(true);
    assert.ok(events.every(e => e.disconnected));
    return voices.filter(v => v.at <= finish + 0.001).map(v => clipKey(v.buffer));
  }
  assert.deepEqual(exercise(60,'Verse 1',false,false), ['cue:verse:1','3','2','1']);
  assert.deepEqual(exercise(60,'Chorus 2',false,false), ['cue:chorus:2','3','2','1']);
  assert.deepEqual(exercise(180,'Ad lib',true,false), ['cue:next:0','fast3','fast2','fast1','cue:next:0','fast3','fast2','fast1']);
  assert.deepEqual(exercise(120,'Metronome',false,true), ['3','2','1','go']);
  exercise(120,'Chorus',true,false,true);
  settings.voice = false;
  assert.deepEqual(exercise(120,'Chorus',true,false), []);
});

test('all embedded browser scripts compile together', () => {
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.ok(scripts.some(s => s.includes('function readScreenshot')));
  new vm.Script(scripts.join('\n;\n'));
});

test('Oo keeps the table tempo, rounded double time, wrapped names and fade range', () => {
  const data = T.scanFacts([
    '"Oo" by Up Dharma Down runs at approximately 78 BPM in 4/4 time.',
    'Trackers detect it as 155 BPM in double-time.',
    'Song Section Bars (at 78 BPM)', 'Intro 8 bars', 'Verse 1 8 bars',
    'Pre- 8 bars', 'Chorus 1', 'Verse 2 8 bars', 'Pre-Chorus 2 8 bars',
    'Chorus 1 8 bars', 'Verse 3 8 bars', 'Bridge / 16 bars', 'Pre-', 'Chorus 3',
    'Chorus 2 8 bars', 'Outro 4–8 bars'
  ].join('\n'));
  assert.equal(data.primaryTempo,78);
  assert.equal(data.doubleTime,155);
  assert.equal(data.counts[2].name,'Pre-Chorus 1');
  assert.equal(data.counts[7].name,'Bridge / Pre-Chorus 3');
  assert.equal(data.counts.length,10);
  assert.deepEqual([...data.counts.at(-1).range],[4,8]);
  assert.equal(T.scanFacts('78 BPM or 155 BPM in double-time').primaryTempo,78);
  assert.equal(T.scanFacts('78 BPM or 155 BPM').primaryTempo,null);
  assert.equal(T.scanFacts('Counted at 155 BPM. Section Bars at 78 BPM').primaryTempo,78);
});

test('Silver Lining preserves the reported counts and open outro despite recording length', () => {
  const data = T.scanFacts(['91 BPM or 182 BPM double-time in 4/4 time','Section Bars',
    'Intro 8 bars','Verse 1 20 bars','Chorus 1 16 bars','Verse 2 10 bars',
    'Chorus 2 12 bars','Bridge / Refrain 16 bars','Verse 3 16 bars','(Breakdown)',
    'Chorus 3 & 16–20','Outro bars'].join('\n'));
  assert.equal(data.primaryTempo,91);
  assert.deepEqual(Array.from(data.counts,c=>c.bars),[8,20,16,10,12,16,16,null]);
  assert.equal(data.counts[6].name,'Verse 3 (Breakdown)');
  assert.equal(data.counts[7].name,'Chorus 3 & Outro');
  assert.deepEqual([...data.counts[7].range],[16,20]);
});

test('article mentions stay in order including repeats', () => {
  const data = T.songFacts('The verse lasts 16 bars. An eight-bar chorus. The verse lasts 16 bars.');
  assert.deepEqual(Array.from(data.counts,c=>c.name),['Verse','Chorus','Verse']);
});

test('Song finder keeps the two import methods and excludes the embedded search widget', () => {
  assert.doesNotMatch(page,/Google BPM|Google parts|wikiLookup|bc\.googleEngine|cse\.google\.com|googleResults|displayEngine/);
  assert.match(page,/id="lookup"/);
  assert.equal((page.match(/class="import-help"/g)||[]).length,2);
});

test('Fragile keeps the first labeled column and never treats its bars as verse numbers', () => {
  const draft = T.scanFacts('75 BPM or 149 BPM double-time\nSection Bars (at 75 BPM) Bars (at 149 BPM)\nIntro 4 8\nVerse 1 16 32\nOutro 10–11 21');
  assert.equal(draft.primaryTempo,75);
  assert.deepEqual(Array.from(draft.counts,c=>[c.name,c.bars]),[['Intro',4],['Verse 1',16],['Outro',null]]);
  assert.deepEqual([...draft.counts[2].range],[10,11]);
});

test('preserves labeled sections and repeats in the other sample scans', () => {
  const inputs = [
    ['Captivated', '113 BPM in 4/4 time', 'Intro 8 bars\nChorus 2 (Double) 16 bars\nOutro / Solo 24 bars',[8,16,24]],
    ['Cherry Wine','105 BPM in 4/4 time','Pre-Chorus 2 bars\nInstrumental / Solo 10 bars\nChorus 3 (Final) 12 bars',[2,10,12]],
    ['Goddess','56 BPM in 6/8 time','Intro 2 bars\nVerse 1 16 bars\nChorus 1 8 bars\nVerse 2 16 bars',[2,16,8,16]]
  ];
  for (const [title,heading,rows,counts] of inputs) {
    const draft = T.scanFacts([title,heading,'Section Bars',rows].join('\n'));
    assert.deepEqual(Array.from(draft.counts,c=>c.bars),counts,title);
  }
});

test('approximate, open and free-time bullet counts need review',()=>{
 const d=T.scanFacts('Bar Breakdown (at 126 BPM)\n• Intro (Rubato / Free-Time): ~8 bars\n• Intro Riff (Full Band): 4 bars\n• Post-Chorus / Riff: 4 bars\n• Outro: 16+ bars')
 assert.equal(d.primaryTempo,126)
 assert.deepEqual(Array.from(d.counts,r=>r.bars),[8,4,4,16])
 assert.ok(d.counts[0].approx && d.counts[3].approx)
})
test('two tempos, final section, numeric titles and ranges',()=>{
 const d=T.scanFacts('"14" by Silent Sanctuary has a tempo of 85 BPM\nSection Bars (85 BPM) Bars (170 BPM)\nVerse 1 8 bars 16 bars\nFinal Pre-Chorus 8 bars 16 bars\nOutro 8–12 bars 16–24 bars')
 assert.equal(d.title,'14')
 assert.equal(d.paired,true)
 assert.equal(d.primaryTempo,85)
 assert.deepEqual(Array.from(d.counts,r=>r.bars),[8,8,null])
})
test('each offline voice supplies all the same labels and counts',()=>{
 const keys=id=>Object.keys(JSON.parse(page.split('id="'+id+'">')[1].split('</script>')[0])).sort()
 for(const name of ['voiceMale','voiceCalm']) assert.deepEqual(keys(name),keys('voiceData'))
})

test('first launch seeds editable charts once and keeps pickup timing after reload', () => {
  const state = page.slice(page.indexOf('  const SAMPLE = {'), page.indexOf('  let settings = Object.assign', page.indexOf('  const SAMPLE = {')));
  const data = new Map();
  const store = { get: (k,d) => data.has(k) ? JSON.parse(data.get(k)) : d,
    set: (k,v) => !!data.set(k,JSON.stringify(v)) };
  const launch = () => JSON.parse(JSON.stringify(vm.runInNewContext(state+'\nsongs', {store})));
  const first = launch();
  assert.deepEqual(first.map(s => [s.bpm,T.normalize(s).endBar]), [[83,77],[96,76],[136,124]]);
  assert.deepEqual(launch(),first);
  const parts = T.normalize(first[1]).sections;
  assert.equal(parts.reduce((n,s) => n+s.bars*s.beats,0),300);
  assert.equal(parts[2].beats,2);
  assert.equal(parts[6].beats,2);
  first[0].name = 'My edited song';
  first.splice(1);
  store.set('bc.songs',first);
  assert.deepEqual(launch(),first);
  data.delete('bc.songs');
  assert.equal(launch()[0].name,'Sample song');
});

test('backing follows count-in, part seek, practice speed and a late join', () => {
  const starts = [];
  const audio = {duration:60};
  const ctx = {currentTime:1, createBufferSource:()=>({
    playbackRate:{}, connect(){}, start(at,offset){starts.push([at,offset,this.playbackRate.value])}
  })};
  const env = {T,ctx,role:'member',backing:{id:'track',audio},settings:{latency:100},mix2:{backing:70},
    refreshTrack(){},clearCheck(){},bus(){},toast2(){}};
  vm.runInNewContext(page.slice(page.indexOf('  function attachTrack('),page.indexOf('  function playOptions(')),env);
  const song=T.normalize({bpm:60,beats:4,den:4,sections:[{bars:2},{bars:4}]});
  const state={song,startCtx:3,fromBar:3};
  const opts={countIn:1,firstBeat:0.1,rate:0.5,audioId:'track'};
  env.attachTrack(state,opts);
  assert.deepEqual(starts,[[6.9,4.1,0.5]]);
  ctx.currentTime=8;
  env.attachTrack(state,opts);
  assert.ok(Math.abs(starts[1][1]-(4.1+(8.015-6.9)*0.5))<1e-6);
  env.attachTrack(state,{...opts,audioId:'different'});
  assert.equal(starts.length,2);
});

test('moving setlist entries carries gaps and preserves the selected occurrence', () => {
  const env={queue2:['one','two','one'],gaps:[3,8,5],queuePos:2,drawGig(){}};
  vm.runInNewContext(page.slice(page.indexOf('  function moveGig('),page.indexOf('  function drawGig(')),env);
  env.moveGig(0,2);
  assert.deepEqual(env.queue2,['two','one','one']);
  assert.deepEqual(env.gaps,[8,5,3]);
  assert.equal(env.queuePos,1);
});

test('preset numbers follow the highest suffix without changing existing parts',()=>{
  assert.equal(T.nextPartName('Chorus',['Pre-chorus']),'Chorus')
  assert.equal(T.nextPartName('Chorus',['chorus']),'Chorus 2')
  assert.equal(T.nextPartName('Chorus',['Chorus 3','Chorus 1','Post-chorus 5']),'Chorus 4')
  assert.equal(T.nextPartName('Pre-chorus',['Pre Chorus 2']),'Pre-chorus 3')
  assert.equal(T.nextPartName('', ['Verse']),'')
})
test('all preset cues play as single buffers across voice switches and repeated parts',()=>{
  const audioCode=page.slice(page.indexOf('  const SOUNDS ='),page.indexOf('  /* ---------------- UI during playback'))
  const ctx={createBuffer(_,length,sr){
    const samples=new Float32Array(length)
    return {length,duration:length/sr,getChannelData:()=>samples}
  }}
  let voiceIndex
  const env={ctx,T,atob,store:{get:()=>({voiceIndex})},$:id=>({textContent:page.split('id="'+id+'">')[1].split('</script>')[0]})}
  vm.runInNewContext(audioCode,env)
  const get=vm.runInNewContext('key=>clips.get(key)',env)
  const names=JSON.parse(page.match(/const names=(\['Intro','Verse'.*?\])/)[1].replaceAll("'",'"'))
  assert.equal(names.length,16)
  let previous
  for(voiceIndex of [4,3,0]){
    env.prepareVoices()
    assert.notDeepEqual(get('refrain').getChannelData(0),get('next').getChannelData(0))
    for (const name of names) for(let n=0;n<=8;n++){
      const cue=env.announcement(name+(n?' '+n:''))
      assert.equal(cue.length,1)
      assert.equal(cue[0],'cue:'+T.voicePart(name)+':'+n)
      const samples=get(cue[0]).getChannelData(0)
      assert.ok(samples.some(x=>Math.abs(x)>.1))
      assert.ok(samples.every(x=>Math.abs(x)<=1))
    }
    assert.notEqual(previous,get('cue:verse:2'))
    previous=get('cue:verse:2')
  }
})

test('shortening speech preserves a 200 Hz reference pitch',()=>{
  const ctx={createBuffer(_,size,sampleRate){
    const data=new Float32Array(size);
    return {sampleRate,getChannelData:()=>data};
  }};
  const fit=vm.runInNewContext('('+page.slice(page.indexOf('function fitSpeech('),page.indexOf('  function voiceAt('))+')',{ctx});
  const input=ctx.createBuffer(1,16000,16000);
  const x=input.getChannelData(0);
  for(let i=0;i<x.length;i++)x[i]=Math.sin(2*Math.PI*i/80);
  const y=fit(input,.65).getChannelData(0);
  assert.equal(y.length,10400);
  const cycles=y.filter((v,i)=>v>0&&y[i-1]<=0).length;
  assert.ok(Math.abs(cycles-130)<=1);
});
