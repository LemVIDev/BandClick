  /* ---------------- networking + clock sync ---------------- */
  const net = { ws: null, offset: 0, samples: [], pingTimer: null, syncTimeout: null, wantCode: null, retry: null };
  const serverNow = () => nowMs() + net.offset;
  function send(o) { if (net.ws && net.ws.readyState === 1) net.ws.send(JSON.stringify(o)); }
  $('status').addEventListener('click', () => document.querySelector('[data-tab="band"]').click());
  function setStatus() {
    for (const id of ['status', 'stStatus']) {
      const c = $(id);
      c.className = 'session ' + role;
      c.textContent = role === 'solo' ? 'Solo' : role === 'host' ? 'Hosting' : 'Joined';
      if (role === 'solo') continue;
      if (id === 'status' && sessionCode) {
        const code = document.createElement('span');
        code.className = 'session-code';
        code.textContent = sessionCode;
        c.appendChild(code);
      }
      if (net.n) {
        c.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#people"/></svg>');
        c.append(String(net.n));
      }
    }
    $('leaveBtn').classList.toggle('hide', role === 'solo');
    transportUI();refreshBand();
    $('hostBox').classList.toggle('hide', role !== 'host');
    applyMode();
  }
  function msg(t) { $('bandMsg').textContent = t || ''; }

  let localMode = androidBuild, localPort, serial = 0, ips = [];
  let network={}, refreshing=false
  function showNetwork(){
    const ip=$('bindIP').value.trim()
    const wifi=network.wifi?.includes(ip)
    const name=wifi && network.address===ip && network.ssid
    $('networkStatus').textContent=wifi?'Wi-Fi connected':'Local network'
    $('networkName').textContent=name || (wifi?'Wi-Fi name unavailable':ips.includes(ip)?'Local network detected':ip?'Manual address':'Connect to Wi-Fi or turn on a hotspot')
    $('showWifi').classList.toggle('hide',!wifi || !!name || !!network.allowed)
    $('networkFeedback').textContent=wifi && !name && network.allowed?'Android hid the Wi-Fi name. Check Location settings or host without it.':''
  }
  $('showWifi').onclick=async()=>{
    if(await confirmAction('Show Wi-Fi name','Android requires precise location permission to read the Wi-Fi name. BandClick only uses it to display the name here. You can host without it.','Continue','Cancel',false))
      localPort?.postMessage('0|wifiName|')
  }
  $('bindIP').oninput=showNetwork
  function listHosts() { localPort?.postMessage('0|list|'); }
  window.addEventListener('message', e => {
    if (e.data !== 'bandclick-local' || !e.ports.length || e.source || localPort) return;
    localPort = e.ports[0];
    localPort.onmessage = ({data}) => {
      const [id, type, ...rest] = data.split('|');
      const value = rest.join('|');
      if(type==='media'){mediaAction(value);return}
      if (type === 'networks' || type === 'list') {
        network=type==='networks'?JSON.parse(value):{ips:value?value.split(','):[]}
        ips=network.ips
        const previous=$('bindIP').value
        const input = $('bindIP');
        if (!ips.includes(input.value)) input.value = ips[0] || '';
        $('nextIP').classList.toggle('hide', ips.length < 2);
        showNetwork()
        if(refreshing)$('networkFeedback').textContent=!ips.length?'No local address found.':previous===input.value?'Checked just now · Address unchanged':'Network address updated'
        refreshing=false
        if(network.requested && !network.allowed)$('networkFeedback').textContent='Wi-Fi name hidden. You can still host without permission.'
        return;
      }
      if (net.ws?.id === id) net.ws.receive(type,value);
    };
    listHosts();
  });
  $('nextIP').onclick = () => { $('bindIP').value = ips[(ips.indexOf($('bindIP').value)+1)%ips.length] || ''; showNetwork(); };
  $('refreshIP').onclick = ()=>{
    refreshing=true
    $('networkFeedback').textContent='Checking network…'
    listHosts()
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && role === 'solo') listHosts(); });
  document.querySelector('[data-tab="band"]').addEventListener('click',listHosts);
  function privateIP(ip) {
    return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) &&
      ip.split('.').length === 4 && ip.split('.').every(v => /^\d{1,3}$/.test(v) && +v <= 255);
  }
  function transportUI() {
    const busy = role !== 'solo';
    $('localTab').hidden=!androidBuild;
    $('localTab').setAttribute('aria-pressed', localMode);
    $('onlineTab').setAttribute('aria-pressed', !localMode);
    $('localTab').disabled = $('onlineTab').disabled = busy;
    $('bandHint').textContent = localMode
      ? 'Connect everyone to one hotspot or Wi-Fi network. No data needed. Use the Android app and keep it open.'
      : 'Connect over the internet using the app or website.';
    $('localBind').classList.toggle('hide', !localMode || busy);
    $('joinIP').classList.toggle('hide', !localMode);
    $('hostActions').classList.toggle('hide', busy);
    $('joinActions').classList.toggle('hide', busy);
    $('hostTitle').textContent = role === 'member' ? 'Connected to host' : busy ? 'Your session' : 'Host a session';
    $('joinTitle').classList.toggle('hide', busy);
    $('codeInput').maxLength = localMode ? 6 : 4;
    $('codeInput').inputMode = localMode ? 'numeric' : 'text';
    $('codeInput').placeholder = localMode ? '6-digit code' : '4-letter code';
    $('hostBtn').textContent = localMode ? 'Host local session' : 'Host online session';
    $('hostAddress').hidden=!localMode
    $('localAddress').textContent = busy && localMode ? sessionServer.ip : '';
  }
  function switchTransport(local) {
    if (role !== 'solo') return;
    disconnectSocket(); stopScan();
    localMode = local; $('codeInput').value = ''; msg(''); $('syncInfo').textContent = '';
    transportUI();
    if (localMode) listHosts();
  }
  $('localTab').onclick = () => switchTransport(true);
  $('onlineTab').onclick = () => switchTransport(false);
  transportUI();

  // Adapt the private TCP channel to the same clock and playback protocol as online.
  class LocalLink {
    constructor(target) {
      this.id = String(++serial);
      this.readyState = 0;
      this.n = 1;
      this.post(target.pin ? 'join' : 'host', target.ip + (target.pin ? '|' + target.pin : ''));
    }
    post(kind, value='') { localPort.postMessage(this.id+'|'+kind+'|'+value); }
    emit(message) { this.onmessage({data:JSON.stringify(message)}); }
    receive(kind,value) {
      if(kind==='data'){receiveSide(value);return}
      if (kind === 'host' || kind === 'joined') {
        this.pin = value; this.readyState = 1; this.onopen();
      } else if (kind === 'pong') {
        const [c,s] = value.split('|').map(Number);
        this.emit({t:'pong',c,s});
      } else if (kind === 'members') {
        this.n = Number(value);
        if (this.synced) this.emit({t:'members',n:this.n});
      } else if (kind === 'cmd') {
        try {
          const p = JSON.parse(value);
          if(p.cmd==='hello2'){this.v2=true;if(this.synced)announce2();return}
          if (p.cmd !== 'stop' && !(p.cmd === 'play' && Number.isFinite(p.startAt) &&
              typeof p.song?.name === 'string' && Array.isArray(p.song.sections) &&
              p.song.sections.length <= 2000 && p.song.sections.every(s => typeof s?.name === 'string'))) return;
          this.last = {...p,t:'cmd'};
          if (this.synced) this.emit(this.last);
        } catch {}
      } else if (kind === 'error' || kind === 'closed') {
        this.ended=kind==='closed';this.close();
        if (kind === 'error') msg(value);
      }
    }
    send(data) {
      const m = JSON.parse(data);
      if (m.t === 'ping') this.post('ping',m.c);
      if (m.t === 'cmd') this.post('cmd',JSON.stringify(m.payload));
      if (m.t === 'create' || m.t === 'join') {
        this.synced = true;
        this.emit({t:m.t==='create'?'created':'joined',code:this.pin,n:m.t==='create'?this.n:0});
        if (this.last) this.emit(this.last);
      }
    }
    close() {
      if (this.readyState === 3) return;
      this.readyState = 3;
      this.post('close');
      this.onclose?.();
    }
  }
