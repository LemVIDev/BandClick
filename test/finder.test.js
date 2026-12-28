const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { createFinder } = require('../song-finder');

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

const article = 'Captivated is a song by IV of Spades. The chorus lasts 8 bars. The remix has 140 BPM. The song has a four-bar intro.';
function provider(answer, status = 200, extract = article) {
  return async url => {
    if (url.includes('itunes.apple')) return Response.json({results:[{
      trackName:'Captivated', artistName:'IV of Spades', trackTimeMillis:220000, trackViewUrl:'https://music.apple.com/test'
    }]});
    if (url.includes('wikipedia')) return Response.json({query:{pages:[{
      title:'Captivated (song)', pageid:11, extract, pageprops:{wikibase_item:'Q123'}
    }]}});
    if (url.includes('wikidata')) {
      assert.equal(new URL(url).searchParams.get('property'),'P1725');
      const claim = (amount, rank='normal') => ({rank, mainsnak:{snaktype:'value',datavalue:{value:{amount}}}});
      return Response.json({claims:{P1725:[claim('+113'),claim('+113'),claim('+90','deprecated'),claim('+999')]}});
    }
    return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(answer)}]}}]}, {status});
  };
}

test('filter only accepts existing sentences in order, preserving the tutorial query and sourced tempo', async () => {
  let time = 0, calls = 0;
  const fetchMock = provider([2,0,0,54,-1,'1']);
  const handler = createFinder({key:'test', now:()=>time, fetcher:(url,options)=>{
    if (url.includes('googleapis')) {
      ++calls;
      assert.equal(options.headers['x-goog-api-key'],'test');
      assert.equal(JSON.parse(options.body).contents[0].parts[0].text,'Captivated by IV of Spades bpm and bars per part');
    }
    return fetchMock(url,options);
  }});
  const search = () => request(handler, 'Captivated','IV of Spades');
  const [first, second] = await Promise.all([search(),search()]);
  assert.equal(first.data.duration,220);
  assert.deepEqual(first.data.tempos,[113]);
  assert.match(first.data.sources.at(-1).url,/Q123#P1725/);
  assert.equal(first.data.article,'The chorus lasts 8 bars.\nThe song has a four-bar intro.');
  assert.deepEqual(first.data,second.data);
  await search();
  assert.equal(calls,1);
  time += 3600001;
  await search();
  assert.equal(calls,2);
});

test('no model value can become a BPM or part count, including on errors', async () => {
  for (const [key,status] of [['',200],['test',429],['test',200]]) {
    const handler = createFinder({key,fetcher:provider({bpm:80,sections:[{name:'Solo',bars:10}]},status)});
    const {data} = await request(handler,'Captivated','IV of Spades');
    assert.deepEqual(data.tempos,[113]);
    assert.deepEqual(data.counts,[]);
    assert.ok(data.article.includes('chorus lasts 8 bars'));
    assert.equal(data.primaryTempo,undefined);
  }
});

test('a missing article, wrong artist or missing tempo leaves the draft incomplete', async () => {
  const handler = createFinder({key:'test',fetcher:async url=>{
    assert.ok(!url.includes('googleapis'));
    return provider([])(url);
  }});
  for (const [title,artist] of [['Oo','Up Dharma Down'],['Silver Lining','grentperez'],['Captivated','Different artist']]) {
    const {data} = await request(handler,title,artist);
    assert.equal(data.article,'');
    assert.deepEqual(data.tempos,[]);
    assert.deepEqual(data.counts,[]);
    assert.equal(data.duration,null);
  }
});

test('a duration alone never generates a tempo, meter or bars', async () => {
  const {data} = await request(createFinder({key:'',fetcher:provider([],200,'')}),'Captivated');
  assert.equal(data.duration,220);
  assert.deepEqual(data.tempos,[]);
  assert.equal(data.article,'');
  assert.deepEqual(data.counts,[]);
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
