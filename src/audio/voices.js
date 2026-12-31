  // Decode the embedded PCM once per audio context, before scheduling any
  // beats. Neither a network request nor phone speech synthesis is on this path.
  const clips = new Map();
  const active = new Set(), voices = new Set();
  function prepareVoices() {
    const voiceIds = {0:'voiceData',3:'voiceCalm',4:'voiceMale'};
    const data = JSON.parse($(voiceIds[store.get('bc.mixer',{}).voiceIndex] || 'voiceCalm').textContent);
    clips.clear();
    // Use the existing Calm female recording for the entire missing Refrain cue.
    if (data.refrain === data.next) {
      const fallback=JSON.parse($('voiceCalm').textContent);
      data.refrain=fallback.refrain;
      for(const key of ['in','ord1','ord2','ord3','ord4','ord5','ord6','ord7','ord8']) {
        data['refrain:'+key]=fallback[key];
      }
    }
    for (const [key, encoded] of Object.entries(data)) {
      const pcm = atob(encoded);
      const buffer = ctx.createBuffer(1, pcm.length / 2, 16000);
      const dst = buffer.getChannelData(0);
      for (let i = 0; i < dst.length; i++) {
        const word = pcm.charCodeAt(i * 2) | (pcm.charCodeAt(i * 2 + 1) << 8);
        dst[i] = (word << 16 >> 16) / 32768;
      }
      clips.set(key, buffer);
    }
  }

  function trackSource(source, group) {
    group.add(source);
    source.onended = () => group.delete(source);
  }
  function silence(group) {
    for (const source of group) {
      try { source.stop(); } catch (_) {}
      source.disconnect();
    }
    group.clear();
  }

  // Overlap-add at matching waveform phases. Keep 16 kHz speech at
  // its original pitch even when the countdown leaves less room.
  function fitSpeech(sample, seconds){
    const x=sample.getChannelData(0)
    const size=Math.floor(seconds*sample.sampleRate)
    if(size>=x.length-1)return sample
    const buffer=ctx.createBuffer(1,size,sample.sampleRate)
    const y=buffer.getChannelData(0)
    const hop=240
    y.set(x.subarray(0,2*hop))
    for(let pos=hop;pos+hop<size;pos+=hop){
      const len=Math.min(2*hop,size-pos)
      const target=Math.round(pos*x.length/size)
      const end=Math.min(target+100,x.length-len)
      let best=end,peak=-Infinity
      for(let j=Math.max(0,target-100);j<=end;j++){
        let cross=0,power=1e-8
        for(let k=0;k<hop;k+=4){
          cross+=y[pos+k]*x[j+k]
          power+=x[j+k]**2
        }
        const score=cross/Math.sqrt(power)
        if(score>peak){peak=score;best=j}
      }
      for(let k=0;k<len;k++){
        const w=Math.min(1,k/hop)
        y[pos+k]=y[pos+k]*(1-w)+x[best+k]*w
      }
    }
    return buffer
  }
  function voiceAt(key, at, available = Infinity) {
    const sample = clips.get(key);
    if (!sample || at < ctx.currentTime - 0.01 || available < 0.085) return at;
    const src = ctx.createBufferSource();
    src.buffer = fitSpeech(sample, Math.max(available,sample.duration/1.65));
    const duration = Math.min(available,src.buffer.duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.87, at);
    gain.gain.setValueAtTime(0.87, at + duration - 0.008);
    gain.gain.linearRampToValueAtTime(0, at + duration);
    src.connect(gain).connect(bus('voice'));
    trackSource(src, voices);
    src.start(at);
    src.stop(at + duration);
    return at + duration;
  }
  function partClip(name) {
    const key = T.voicePart(name);
    return clips.has(key) && !key.includes(':') && key !== 'in' && !key.startsWith('ord') ? key : 'next';
  }
  // Blend the trimmed speech at word boundaries in a single 16 kHz buffer.
  // Keep the cache with its source voice, never across voice changes.
  function connectedCue(key, number) {
    const id='cue:'+key+':'+number;
    if (clips.has(id)) return id;
    const word=k=>clips.get(key+':'+k) || clips.get(k);
    const prefix=word('ord'+number);
    const parts=prefix ? [prefix, clips.get(key), word('in')] : [clips.get(key), word('in')];
    const overlap=parts.map((part,i)=>i ? Math.min(i===parts.length-1 ? 280 : 140,
      Math.floor(part.length/4),Math.floor(parts[i-1].length/4)) : 0);
    const size=parts.reduce((sum,part,i)=>sum+part.length-overlap[i],0);
    const buffer=ctx.createBuffer(1,size,16000);
    const dst=buffer.getChannelData(0);
    let offset=0;
    parts.forEach((part,i)=>{
      const samples=part.getChannelData(0);
      const n=overlap[i];
      offset-=n;
      const level=i===parts.length-1 ? .84 : 1;
      for(let j=0;j<samples.length;j++){
        const mix=j<n ? j/n : 1;
        dst[offset+j]=dst[offset+j]*(1-mix)+samples[j]*level*mix;
      }
      offset+=samples.length;
    });
    clips.set(id,buffer);
    return id;
  }
  function announcement(name, countdown=true) {
    const key=partClip(name);
    const number=Number(String(name).trim().match(/(\d+)$/)?.[1]);
    const ordinal='ord'+number;
    const numbered=key!=='next' && clips.has(ordinal);
    if(countdown) return [connectedCue(key,numbered ? number : 0)];
    return numbered ? [clips.has(key+':'+ordinal) ? key+':'+ordinal : ordinal,key] : [key];
  }
  function phraseLength(words) {
    return words.reduce((sum,key)=>sum+clips.get(key).duration,0);
  }
  // Shorten the announcement before sacrificing any beats of the count.
  function sayPart(name, earliest, latest, countdown=true) {
    const words=announcement(name,countdown);
    const room=latest-earliest;
    if(countdown && phraseLength(words)>room*1.65) {
      const key=partClip(name);
      words[0]=connectedCue(key,0);
      if(phraseLength(words)>room*1.65) words[0]=key;
    } else if(words.length>1 && phraseLength(words)>room*1.65) words.shift();
    const length=phraseLength(words);
    if(length>room*1.65) return;
    const scale=Math.min(1,room/length);
    let at=countdown ? latest-length*scale : earliest;
    for(const word of words) at=voiceAt(word,at,clips.get(word).duration*scale);
  }
  function nextPartOf(ev) {
    const secs = play.song.sections;
    return ev.isCountIn || play.loop ? secs[ev.sectionIdx] : secs[ev.sectionIdx + 1] || secs[ev.sectionIdx];
  }
  // Names can start before the click scheduling window. Reserve the whole
  // countdown when choosing the available gap for a subsequent part name.
  function planName(p, ev, when, now) {
    if (!settings.voice || ev.isSub || p.plain) return;
    const introStart = ev.countBar === 1 && ev.beat === 0 && ev.intro;
    if (introStart || ev.cueNum === Math.min(3, ev.beats)) {
      sayPart(nextPartOf(ev).name, Math.max(now + 0.012, p.voiceFree), when - 0.065);
      p.voiceFree = when + (introStart ? 2 * ev.beats : ev.cueNum) * ev.beatSec;
    } else if (ev.sectionStart && !ev.cued && !ev.cdBar) {
      p.voiceFree = when + clips.get('go').duration + 0.04 + phraseLength(announcement(p.song.sections[ev.sectionIdx].name,false));
    }
  }
  function countAt(value, at, beatSec) {
    const key = beatSec < 0.45 ? 'fast' + value : String(value);
    return voiceAt(key, at, beatSec * 0.92);
  }
  function voiceBeat(p, ev, at) {
    if (!settings.voice || ev.isSub) return;
    if (ev.intro === 'GO') voiceAt('go', at, ev.beatSec * 0.92);
    else if (ev.intro) countAt(ev.intro, at, ev.beatSec);
    else if (ev.cueNum) countAt(ev.cueNum, at, ev.beatSec);
    else if (ev.sectionStart && !ev.afterIntro && (p.plain || (!ev.cued && !ev.cdBar))) {
      const end = voiceAt('go', at);
      if (!p.plain) {
        const name = p.song.sections[ev.sectionIdx].name;
        const untilNext = p.song.sections[ev.sectionIdx + 1]?.startBar;
        const remaining = (untilNext || p.song.endBar + 1) - ev.bar;
        const room = at + Math.max(0, remaining * ev.beats - Math.min(3, ev.beats)) * ev.beatSec - end - 0.08;
        sayPart(name,end + 0.04,end + 0.04 + room,false);
      }
    }
  }
  function testVoice() {
    if (play) return;
    ensureAudio();
    silence(voices);
    const first = ctx.currentTime + 0.2 + phraseLength(announcement('Verse 2'));
    sayPart('Verse 2',ctx.currentTime,first-0.065);
    [1, 0, 2, 0, 1, 2, 3].forEach((n, i) => { if (n) countAt(n, first + i * 0.6, 0.6); });
    voiceAt('go', first + 4.2);
  }


  let play = null;       // current playback
  let timer = null;
  let uiQueue = [];
  let wakeLock = null;

  function updateAudioClock(p) {
    const now = ctx.currentTime;
    const perf = performance.now();
    if (p.serverStart == null || ctx.state !== 'running') return;
    const elapsed = (perf - p.lastSync) / 1000;
    if (elapsed < 0.1 && p.committed) return;
    p.lastSync = perf;
    const output = p.autoLatency ? T.speakerDelay(ctx, now, perf) : 0;
    const localStart = T.toLocalTime(p.serverStart, net.offset);
    const target = now + (localStart - performance.timeOrigin - perf) / 1000 - output;
    // Use the latest estimate up to the first scheduled click, then correct gradually.
    p.startCtx = p.committed ? T.followClock(p.startCtx, target, elapsed) : target;
    p.output = output;
  }
