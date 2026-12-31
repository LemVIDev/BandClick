  const READY_SAMPLES = 5;
  function disconnectSocket() {
    clearTimeout(net.pingTimer);
    clearTimeout(net.retry);
    clearTimeout(net.syncTimeout);
    if (net.ws) {
      net.ws.onclose = null;
      net.ws.close();
      net.ws = null;
    }
  }

  function connect(joinCode = '') {
    return new Promise((resolve, reject) => {
      const url = sessionServer;
      if (!url) { msg('Open BandClick online or scan a host QR code to join.'); return reject(); }
      disconnectSocket();
      if (typeof url !== 'string' && !localPort) { msg('Local sessions need the updated Android app.'); return reject(); }
      let ws;
      try { ws = typeof url === 'string' ? new WebSocket(url + (joinCode ? '/session/join/' + encodeURIComponent(joinCode) : '/session/new')) : new LocalLink(url); } catch (e) { msg('Could not connect. Try again.'); return reject(); }
      net.ws = ws; net.samples = [];
      // Collect a few independent samples before creating/joining. This also
      // prevents a late joiner from seeking with a zero or stale clock offset.
      let ready = false, failed = false;
      net.syncTimeout = setTimeout(() => {
        if (ws !== net.ws) return;
        failed = true;
        msg('Could not sync the clock. Check your connection and try again.');
        ws.close();
        reject();
      }, 8000);
      ws.onopen = () => { if (ws === net.ws) startClockSync(); };
      ws.onerror = () => {
        if (ws !== net.ws || failed) return;
        failed = true;
        msg("Can't connect to BandClick. Check your internet connection and try again.");
      };
      ws.onmessage = (e) => {
        if (ws !== net.ws || ws.readyState !== WebSocket.OPEN) return;
        try {
          handle(JSON.parse(e.data));
          if (!ready && net.samples.length >= READY_SAMPLES) {
            ready = true;
            clearTimeout(net.syncTimeout);
            resolve();
          }
        } catch (err) { console.warn('Bad message from server', err); }
      };
      ws.onclose = () => {
        if (ws !== net.ws) return;
        clearTimeout(net.syncTimeout);
        clearTimeout(net.pingTimer);
        if (!ready) {
          if (!failed) msg('Disconnected before clock sync finished.');
          return reject();
        }
        if(localMode){if(ws.ended&&role==='member'&&net.wantCode){msg('Reconnecting…');net.retry=setTimeout(rejoin,1200);return}leave();msg('Session ended or disconnected.');return}
        if (role === 'member' && net.wantCode) { msg('Connection lost, reconnecting…'); net.retry = setTimeout(rejoin, 2000); }
        else if (role === 'host') { msg('Connection lost. Host again to get a new code.'); }
      };
    });
  }
  function startClockSync() {
    clearTimeout(net.pingTimer);
    let n = 0;
    function ping() {
      send({ t: 'ping', c: nowMs() });
      n++;
      net.pingTimer = setTimeout(ping, n < READY_SAMPLES ? 30 : n < 20 ? 100 : 2000);
    }
    ping();
  }
  function handle(m) {
    if(m.t==='band2'){readBand(m.data,m.id);return}
    if (m.t === 'pong') {
      const t1 = nowMs(); const rtt = t1 - m.c;
      if (!Number.isFinite(rtt) || rtt < 0 || !Number.isFinite(m.s)) return;
      net.samples.push({ rtt, offset: m.s + rtt / 2 - t1 });
      if (net.samples.length > 20) net.samples.shift();
      net.offset = T.bestOffset(net.samples);
      const best = Math.min(...net.samples.map((s) => s.rtt));
      $('syncInfo').textContent = `Clock sync: best round trip ${best.toFixed(0)} ms, ${net.samples.length} samples`;
    } else if (m.t === 'created') { sessionCode = m.code; net.n = m.n; showHostQR(); setStatus(); msg(''); }
    else if (m.t === 'joined') { sessionCode = m.code; net.n = m.n; role = 'member'; retryLocal=0;net.wantCode = m.code; setStatus(); renderSongSelect(); renderSections(); setPlayingUI(!!play); msg(play ? '' : 'Joined. Waiting for the host to start.');  stopScan(); }
    else if (m.t === 'members') {
      const grew = m.n > (net.n || 0);
      net.n = m.n; setStatus();
      // someone joined while a click is running: send the same start again, they skip ahead to the current beat
      if (grew && role === 'host' && play && play.cmd) send({ t: 'cmd', payload: play.cmd });
    }
    else if (m.t === 'error') { msg(m.error); net.wantCode = null; }
    else if (m.t === 'host-left') { msg('Host disconnected. Waiting…'); }
    else if (m.t === 'closed') { msg('Session ended.'); leave(); }
    else if (m.t === 'cmd') {
      if (m.cmd === 'play') {
        if (play && play.cmdStart != null && play.cmdStart === m.startAt) return;   // same start as the one already playing (host re-sent it)
        const { t: _t, cmd: _c, song, startAt, ...opts } = m;   // every other field is a playback option, so new options reach members too
        remoteSong = song; msg(''); applyMode();
        startPlayback(song, opts, startAt, true);
        if (play) play.cmdStart = startAt;
      } else if (m.cmd === 'stop') stopPlayback();
    }
  }
  function rejoin() {
    if (!net.wantCode || role !== 'member') return;
    if(localMode&&++retryLocal>3){leave();msg('Disconnected. Scan again.');return}
    connect(net.wantCode).then(() => send({ t: 'join', code: net.wantCode })).catch(() => {
      if (net.wantCode && role === 'member') net.retry = setTimeout(rejoin, localMode?1000:3000);
    });
  }

  function showHostQR() {
    $('codeText').textContent = sessionCode;
    const payload = localMode ? `BC2|${sessionServer.ip}|${sessionCode}|${sessionServer.secret}` : `BC1|${homeServer}|${sessionCode}`;
    window.QRCode.toCanvas($('qr'), payload, { width: 260, margin: 2 }, () => {});
  }
  $('hostHelp').onclick = () => {
    $('localGuide').classList.toggle('hide', !localMode);
    $('onlineGuide').classList.toggle('hide', localMode);
    $('hostGuide').showModal();
    $('hostGuide').scrollTop = 0;
  };
  $('hostBtn').addEventListener('click', async () => {
    const ip = $('bindIP').value.trim();
    if (localMode && !privateIP(ip)) {
      $('networkSettings').open=true
      return msg('Turn on your hotspot or connect to Wi-Fi, then tap Refresh.')
    }
    if (play) stopPlayback();
    sessionServer = localMode ? {ip,secret:randomSecret()} : homeServer;
    ensureAudio(); msg('Connecting…');
    try { await connect(); } catch (e) { return; }
    role = 'host'; net.wantCode = null; remoteSong = null;
    send({ t: 'create' });
    renderSongSelect(); renderSections(); setPlayingUI(!!play); setStatus();
  });
  function joinWith(code, server = homeServer,secret) {
    if (localMode) {
      const ip = $('joinIP').value.trim();
      if (!privateIP(ip) || !/^[0-9]{6}$/.test(code)) return msg('Enter the host address and six-digit code.');
      server = {ip,pin:code,secret};
    }
    if (play) stopPlayback();
    sessionServer = server;
    ensureAudio();
    code = (code || '').toUpperCase().trim();
    if (!localMode && code.length !== 4) return msg('Enter the 4-letter code');
    msg('Joining…'); net.wantCode = code;
    connect(code).then(() => send({ t: 'join', code })).catch(() => {});
  }
  $('joinBtn').addEventListener('click', () => joinWith($('codeInput').value));
  function leave() {
    resetBand()
    net.wantCode = null;
    disconnectSocket();
    $('syncInfo').textContent = '';
    if (play) stopPlayback();
    role = 'solo'; sessionCode = null; remoteSong = null; net.n = 0;
    setStatus(); renderSongSelect(); renderSections(); setPlayingUI(false); showReady();
  }
  $('leaveBtn').addEventListener('click', () => { leave(); msg('Left the session.'); });
