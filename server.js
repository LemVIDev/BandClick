// BandClick server: serves index.html and relays sessions over WebSocket.
const http = require('http');
const findSong = require('./song-finder').createFinder();
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const integrate = require('./community/inject');
const {documentPolicy, protectResponse} = require('./security');
const PAGE = path.join(__dirname, 'index.html');
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

// Only serve the files needed for on-device OCR. Images never leave the phone.
const scanner = new Map([
  ['tesseract.min.js', 'tesseract.js/dist/tesseract.min.js'],
  ['worker.min.js', 'tesseract.js/dist/worker.min.js'],
  ['eng.traineddata.gz', '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'],
]);
for (const variant of ['', '-simd', '-relaxedsimd']) {
  const name = 'tesseract-core' + variant + '-lstm.wasm.js';
  scanner.set(name, 'tesseract.js-core/' + name);
}

// Tutorials are fetched only when playback starts. Support seeking in mobile players.
function serveTutorial(req, res) {
  const match = /^\/tutorials\/(Host|Click-Track|Import)\.(mp4|webm)$/.exec(req.url.split('?')[0]);
  if (!match || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(404);
    return res.end();
  }
  const file = path.join(__dirname, 'tutorials', match[1] + '.' + match[2]);
  fs.stat(file, (err, stat) => {
    if (err) { res.writeHead(404); return res.end(); }
    const size = stat.size;
    let start = 0, end = size - 1;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      if (!range[1]) start = Math.max(0, size - Number(range[2]));
      else {
        start = Number(range[1]);
        if (range[2]) end = Math.min(end, Number(range[2]));
      }
      if (start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + size });
        return res.end();
      }
      res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
      res.statusCode = 206;
    }
    res.setHeader('Content-Type', 'video/' + match[2]);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Content-Length', end - start + 1);
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
}

const server = http.createServer((req, res) => {
  protectResponse(res);
  const route = req.url.split('?')[0];
  if (route.startsWith('/icons/') || route === '/favicon.ico') {
    const asset = route === '/favicon.ico' ? 'bandclick-48.png' : route.slice(7);
    if (!['GET', 'HEAD'].includes(req.method) ||
        !/^(site\.webmanifest|bandclick-(48|180|192|512)\.png)$/.test(asset)) {
      res.writeHead(404); return res.end();
    }
    return fs.readFile(path.join(__dirname, 'icons', asset), (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, {
        'Content-Type': asset.endsWith('.png') ? 'image/png' : 'application/manifest+json',
        'Cache-Control': 'public, max-age=3600',
      });
      res.end(data);
    });
  }
  if (req.url.startsWith('/tutorials/')) return serveTutorial(req, res);
  if (req.url === '/api/song-finder') return findSong(req, res);
  if (req.url === '/health') { res.writeHead(200); return res.end('ok'); }
  if (req.url.startsWith('/ocr/')) {
    const name = req.url.split('?')[0].slice(5);
    const file = scanner.get(name);
    if (!file || !['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(404); return res.end();
    }
    res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : 'application/gzip');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const stream = fs.createReadStream(path.join(__dirname, 'node_modules', file));
    stream.on('error', () => {
      if (res.headersSent) return res.destroy();
      res.writeHead(404); res.end();
    });
    stream.pipe(res);
    return;
  }
  fs.readFile(PAGE, (err, data) => {
    if (err) { res.writeHead(500); return res.end('index.html missing'); }
    const page = integrate(data).toString();
    res.setHeader('Content-Security-Policy', documentPolicy(page));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(page);
  });
});

const wss = new WebSocketServer({ server });
const sessions = new Map(); // code -> { host, members:Set }

const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const count = (s) => 1 + s.members.size;
const newCode = () => {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETTERS[Math.floor(Math.random() * LETTERS.length)];
    if (!sessions.has(c)) return c;
  }
};
function everyone(s, o, except) {
  [s.host, ...s.members].forEach((w) => { if (w !== except) send(w, o); });
}
function drop(ws) {
  const s = sessions.get(ws.code);
  if (!s) return;
  if (s.host === ws) {
    s.members.forEach((m) => { send(m, { t: 'closed' }); m.code = null; m.audioOffer = null; });
    sessions.delete(ws.code);
  } else if (s.members.delete(ws)) {
    everyone(s, { t: 'members', n: count(s) });
  }
  ws.code = null;
  ws.audioOffer = null;
}

let peerId=0;
wss.on('connection', (ws) => {
  ws.peerId=String(++peerId);
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t === 'ping') return send(ws, { t: 'pong', c: m.c, s: performance.timeOrigin + performance.now() });
    if (m.t === 'create') {
      drop(ws);
      const code = newCode();
      sessions.set(code, { host: ws, members: new Set() });
      ws.code = code;
      return send(ws, { t: 'created', code, n: 1 });
    }
    if (m.t === 'join') {
      const code = String(m.code || '').toUpperCase();
      const s = sessions.get(code);
      if (!s) return send(ws, { t: 'error', error: 'No session with that code.' });
      drop(ws);
      s.members.add(ws);
      ws.code = code;
      send(ws, { t: 'joined', code, n: count(s) });
      return everyone(s, { t: 'members', n: count(s) }, ws);
    }
    if (m.t === 'band2') {
      const group=sessions.get(ws.code)
      if (!group || !m.data) return
      // A host offers once to current members. Relay only one requested chunk
      // per recipient at a time. No audio is written to storage.
      const d=m.data
      if (d.kind==='bytes' && group.host===ws) {
        const target=[...group.members].find(w=>w.peerId===m.id)
        const offer=target?.audioOffer
        if (!offer?.pending || offer.iv!==d.iv || offer.seq!==d.seq ||
            typeof d.bytes!=='string' || d.bytes.length!==4*Math.ceil(Math.min(32768,offer.remaining)/3)) return
        offer.pending=false
        offer.seq++
        offer.remaining-=32768
        if(offer.remaining<=0)target.audioOffer=null
        send(target,{t:'band2',id:'host',data:{kind:'bytes',iv:d.iv,seq:d.seq,bytes:d.bytes}})
        return
      }
      if (JSON.stringify(d).length>1024) return
      if (group.host===ws && d.kind==='offer' && typeof d.iv==='string' && d.iv.length===16 &&
          Number.isInteger(d.size) && d.size>0 && d.size<=33554432) {
        for (const member of group.members) {
          member.audioOffer={id:d.id,iv:d.iv,remaining:d.size,seq:0,pending:false}
          send(member,{t:'band2',id:'host',data:d})
        }
        return
      }
      if(group.members.has(ws) && d.kind==='pull'){
        const offer=ws.audioOffer
        if(!offer || offer.pending || offer.id!==d.id || offer.iv!==d.iv || offer.seq!==d.seq)return
        offer.pending=true
        send(group.host,{t:'band2',id:ws.peerId,data:d})
        return
      }
      if(group.host===ws && m.data.kind==='hello')
        group.members.forEach(w=>send(w,{t:'band2',id:'host',data:{kind:'hello'}}))
      else if(group.members.has(ws) && ['status','resync'].includes(m.data.kind))
        send(group.host,{t:'band2',id:ws.peerId,data:m.data})
      return
    }
    if (m.t === 'cmd') {
      const s = sessions.get(ws.code);
      if (!s || s.host !== ws || !m.payload) return;
      s.members.forEach((w) => send(w, { ...m.payload, t:'cmd' }));
    }
  });
  ws.on('close', () => drop(ws));
});

// drop dead connections
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.alive) return ws.terminate();
    ws.alive = false;
    ws.ping();
  });
}, 30000);

server.listen(PORT, () => console.log('BandClick on port ' + PORT));
