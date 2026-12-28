const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { createFinder, normalize } = require('../song-finder');

function request(handler, title, artist = '') {
  const req = Readable.from([JSON.stringify({title, artist})]);
  req.headers = {'content-type':'application/json'};
  req.method = 'POST';
  const res = {
    writeHead(status) { this.status = status; },
    end(body) { this.data = JSON.parse(body); }
  };
  return handler(req, res).then(() => res);
}

function provider(answer, status = 200) {
  return async url => {
    if (url.includes('itunes.apple')) return Response.json({results:[{
      trackName:'Captivated', artistName:'IV of Spades', trackTimeMillis:220000, trackViewUrl:'https://music.apple.com/test'
    }]});
    if (url.includes('wikipedia')) return Response.json({query:{pages:[]}});
    return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(answer)}]}}]}, {status});
  };
}

test('normalizes the five example timing formats without inferring missing counts', () => {
  const sections = [{name:'Verse', bars:8}, {name:'Chorus', bars:8}, {name:'Verse', bars:8}];
  const captivated = normalize({bpm:113, meter:'4/4', sections});
  assert.deepEqual(captivated.counts.map(c => c.name), ['Verse','Chorus','Verse']);
  const goddess = normalize({bpm:56, beatUnit:'dotted-quarter', meter:'6/8', variableTempo:true, sections});
  assert.equal(goddess.primaryTempo, 84);
  assert.equal(goddess.primaryMeter, '6/8');
  assert.ok(goddess.variableTempo);
  const fragile = normalize({bpm:75, alternateBpms:[149,149], sections});
  assert.deepEqual(fragile.tempos, [75,149]);
  assert.equal(fragile.counts[0].bars, 8);
  const face = normalize({bpm:107, sections:[{name:'Chorus',range:[12,13],bars:12}]});
  assert.equal(face.counts[0].bars, null);
  assert.deepEqual(face.counts[0].range, [12,13]);
  const cherry = normalize({bpm:105, sections:[{name:'Pre-Chorus',bars:2},{name:'Outro',bars:null}]});
  assert.deepEqual(cherry.counts.map(c => c.bars), [2,null]);
  assert.ok(cherry.counts[1].uncertain);
});

test('coalesces searches, matches recording, caches drafts and expires them', async () => {
  let time = 0, calls = 0;
  const fetchMock = provider({bpm:113, sections:[{name:'Intro', bars:8}]});
  const handler = createFinder({key:'test', now:()=>time, fetcher:(url,options)=>{
    if (url.includes('googleapis')) {
      ++calls;
      assert.equal(options.headers['x-goog-api-key'],'test');
      assert.ok(!url.includes('test'));
    }
    return fetchMock(url);
  }});
  const search = () => request(handler, 'Captivated','IV of Spades');
  const results = await Promise.all([search(),search()]);
  assert.equal(results[0].data.duration,220);
  assert.deepEqual(results[0].data,results[1].data);
  await search();
  assert.equal(calls,1);
  time += 3600001;
  await search();
  assert.equal(calls,2);
});

test('safe fallback for no key, upstream quota, or unusable model output', async () => {
  for (const [key, status, reason] of [['',200,'disabled'],['test',429,'quota'],['test',200,'unavailable']]) {
    const handler = createFinder({key,fetcher:provider({},status)});
    const res = await request(handler,'Captivated','Different artist');
    assert.equal(res.data.reason,reason);
    assert.equal(res.data.duration,null);
  }
});

test('validates input and enforces both limits, resetting at Pacific midnight', async () => {
  let time = Date.parse('2026-01-02T07:35:00Z');
  const handler = createFinder({key:'',now:()=>time,fetcher:provider({})});
  assert.equal((await request(handler,' ')).status,400);
  for (let i = 0; i < 100; i++) {
    if (i && i % 5 === 0) {
      assert.equal((await request(handler,'limited')).status,429);
      time += 60000;
    }
    assert.equal((await request(handler,'Song')).status,200);
  }
  time += 60000;
  assert.equal((await request(handler,'limited')).status,429);
  time = Date.parse('2026-01-02T08:00:00Z');
  assert.equal((await request(handler,'Song')).status,200);
});

test('labels suggested parts as estimates and preserves section order and ranges', async () => {
  const handler = createFinder({key:'test', fetcher:provider({
    bpm:91, meter:'4/4', rehearsal:true,
    sections:[{name:'Intro',bars:8},{name:'Verse 1',bars:20},{name:'Outro',range:[16,20]}]
  })});
  const {data} = await request(handler, 'Silver lining', 'Grent perez');
  assert.equal(data.rehearsal,true);
  assert.deepEqual(data.counts.map(c => c.name), ['Intro','Verse 1','Outro']);
  assert.ok(data.counts.every(c=>c.uncertain));
  assert.deepEqual(data.counts[2].range,[16,20]);
});

test('tempo-only responses leave the arrangement unknown without caching an empty search', async () => {
  let calls = 0;
  const handler = createFinder({key:'test',fetcher:(url,options)=>{
    if (url.includes('googleapis')) calls++;
    return provider({bpm:92,meter:'4/4',sections:[]})(url,options);
  }});
  const search = () => request(handler, 'Silver lining', 'Grent perez');
  assert.deepEqual((await search()).data.counts, []);
  assert.equal((await search()).data.primaryTempo,92);
  assert.equal(calls,2);
});

test('fits only entirely estimated steady-tempo practice plans to the recording', async () => {
  async function search(overrides) {
    const handler = createFinder({key:'test',fetcher:provider({
      rehearsal:true, bpm:91, meter:'4/4', sections:[8,20,16,10,12,16,16,20].map((bars,i) => ({
        name:'Part '+i, bars, uncertain:true
      })), ...overrides
    })});
    return (await request(handler,'Captivated','IV of Spades')).data;
  }
  const fit = await search({});
  assert.equal(fit.fitted,true);
  assert.equal(fit.counts.reduce((n,c)=>n+c.bars,0),83);
  assert.ok(fit.counts.every(c=>c.bars>0 && c.uncertain));
  for (const input of [{variableTempo:true},{rehearsal:false},
      {sections:[{name:'Intro',bars:8,uncertain:false},{name:'Verse',bars:100,uncertain:true}]}]) {
    const original = await search(input);
    assert.equal(original.fitted,undefined);
    assert.equal(original.counts[0].bars,8);
  }
});

test('starts the Gemini request with the tutorial query and keeps metadata separate', async () => {
  const queries = [];
  const handler = createFinder({key:'test', fetcher:(url, options)=>{
    if (url.includes('googleapis')) {
      const [question, context] = JSON.parse(options.body).contents[0].parts;
      queries.push(question.text);
      assert.match(context.text, /"seconds":/);
    }
    return provider({bpm:91, sections:[]})(url, options);
  }});
  await request(handler,'Silver Lining','grentperez');
  await request(handler,'Captivated');
  await request(handler,'Unmatched');
  assert.deepEqual(queries, [
    'Silver Lining by grentperez bpm and bars per part',
    'Captivated by IV of Spades bpm and bars per part',
    'Unmatched bpm and bars per part'
  ]);
});
