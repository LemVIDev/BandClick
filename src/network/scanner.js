  /* ---------------- QR scanner ---------------- */
  let stream = null, scanTimer = null;
  let cameraEpoch=0
  $('typeCode').onclick=()=>{stopScan();$(localMode?'joinIP':'codeInput').focus()}
  $('scanBox').oncancel=e=>{e.preventDefault();stopScan()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopScan();if($('reading'))toolsHome();else stopTuner()}})
  window.addEventListener('pagehide',()=>stopScan())
  async function startScan(){
    stopScan();ensureAudio();msg('')
    const token=++cameraEpoch
    const v=$('video')
    v.style.opacity='0';v.muted=true;v.controls=false
    $('opening').hidden=false;$('scanBox').showModal()
    try{
      if(!window.jsQR && window.loadScannerCode)await window.loadScannerCode()
      if(cameraEpoch!==token)return
      const fresh=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})
      if(cameraEpoch!==token){fresh.getTracks().forEach(t=>t.stop());return}
      stream=fresh;v.srcObject=fresh;await v.play()
      const reveal=()=>{if(cameraEpoch===token){v.style.opacity='1';$('opening').hidden=true}}
      if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(reveal)
      else if(v.readyState>=2)reveal()
      else v.onloadeddata=reveal
      if(cameraEpoch!==token)return
    }catch{if(cameraEpoch===token){stopScan();msg('Allow camera access or enter the code manually.')}return}
    const c = $('scanCanvas'); const g = c.getContext('2d', { willReadFrequently: true });
    scanTimer = setInterval(() => {
      if (!v.videoWidth) return;
      c.width = v.videoWidth / 2; c.height = v.videoHeight / 2;
      g.drawImage(v, 0, 0, c.width, c.height);
      const img = g.getImageData(0, 0, c.width, c.height);
      const r = window.jsQR(img.data, c.width, c.height, { inversionAttempts: 'dontInvert' });
      if (localMode && r?.data.startsWith('BC2|')) {
        const [,ip,pin,secret] = r.data.split('|');
        if (!privateIP(ip) || !/^[0-9]{6}$/.test(pin)) return;
        stopScan();
        $('joinIP').value = ip; $('codeInput').value = pin; joinWith(pin,homeServer,secret);
      }
      if (!localMode && r && r.data.startsWith('BC1|')) {
        const body = r.data.slice(4), cut = body.lastIndexOf('|');
        const server = body.slice(0, cut).trim(), code = body.slice(cut + 1).trim();
        if (server!==homeServer || cut < 1 || !/^wss?:\/\//.test(server) || code.length !== 4) return;   // not a valid BandClick code: keep scanning
        stopScan();
        $('codeInput').value = code; joinWith(code, server);
      }
    }, 150);
  }
  function stopScan() {
    cameraEpoch++;$('video').srcObject=null
    if($('scanBox').open)$('scanBox').close()
    clearInterval(scanTimer); scanTimer = null;
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  }
  $('scanBtn').addEventListener('click', startScan);
  $('scanCancel').addEventListener('click', () => { stopScan();  });
