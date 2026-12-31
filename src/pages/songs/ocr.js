  let scannerScript;
  function loadScanner() {
    if (window.Tesseract) return Promise.resolve();
    if (!scannerScript) scannerScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/ocr/tesseract.min.js';
      script.onload = () => window.Tesseract ? resolve() : reject();
      script.onerror = reject;
      document.head.append(script);
    }).catch(() => { scannerScript = null; throw Error('Scanner unavailable'); });
    return scannerScript;
  }

  async function scanCanvas(file) {
    const image = new Image();
    const url = URL.createObjectURL(file);
    try {
      image.src = url;
      await image.decode();
      const w = image.naturalWidth, h = image.naturalHeight;
      const scale = Math.min(4, 1280 / w, 5400 / h, Math.sqrt(4200000 / (w * h)));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const g = canvas.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(image, 0, 0, canvas.width, canvas.height);
      // Normalize both dark and light phone screenshots to dark text on white.
      const pixels = g.getImageData(0, 0, canvas.width, canvas.height);
      const data = pixels.data;
      let dark = 0;
      for (let i = 0; i < data.length; i += 64) if (data[i + 1] < 128) dark++;
      const invert = dark > data.length / 128;
      for (let i = 0; i < data.length; i += 4) {
        const gray = (data[i] + 2 * data[i+1] + data[i+2]) / 4;
        data[i] = data[i+1] = data[i+2] = ((invert ? 255 - gray : gray) - 128) * 1.55 + 128;
      }
      g.putImageData(pixels, 0, 0);
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function readScreenshot(files) {
    const id = beginAnswer('Screenshot', 'Preparing the on-device reader…');
    const progress = $('readProgress');
    progress.removeAttribute('value');
    progress.classList.remove('hide');
    let canvas, worker;
    function scanFailed() {
      if (!isCurrent(id)) return;
      cancelLookup();
      showAnswer({}, 'The scanner could not finish. Try a smaller screenshot.');
    }
    ocrDeadline = setTimeout(scanFailed,90000*Math.min(files.length,8));
    try {
      if(files.length>8)return showAnswer({},'Select up to 8 screenshots of one song in order.')
      if(files.some(f=>f.size>20*1024*1024))throw Error('large')
      await loadScanner();
      if (!isCurrent(id)) return;
      worker = await Tesseract.createWorker('eng', Tesseract.OEM.LSTM_ONLY, {
        workerPath: '/ocr/worker.min.js', corePath: '/ocr/', langPath: '/ocr/',
        // Android packages the uncompressed language file. The web server serves gzip.
        gzip: !androidBuild,
        workerBlobURL: false,
        errorHandler: scanFailed,
        logger: m => {
          if (!isCurrent(id)) return;
          if (m.status === 'recognizing text') {
            $('answerStatus').textContent = 'Reading timing on this device…';
            progress.value = m.progress;
          }
        }
      });
      if (!isCurrent(id)) return;
      reader = worker;
      await worker.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
      const pages=[]
      for(const file of files){
      canvas=await scanCanvas(file)
      if(!isCurrent(id))return
      const { data } = await worker.recognize(canvas, {}, {text:true,blocks:true});
      if (!isCurrent(id)) return;
      const facts = T.scanFacts(data.text)
      const table2=tableScan(data)
      if(table2 && table2.counts.length>=Math.max(2,facts.counts.filter(x=>x.bars).length)){
        Object.assign(facts,table2)
      }
      // Multi-column screenshots sometimes merge chord names into the bar
      // column. Read the left side again if the table labels are present.
      if (facts.table && !facts.paired && /\bchord|bar breakdown|progression/i.test(data.text)) {
        const rect = { left: 0, top: 0, width: Math.round(canvas.width * 0.46), height: canvas.height };
        const left = await worker.recognize(canvas, { rectangle: rect });
        if (!isCurrent(id)) return;
        const narrow = T.scanFacts(left.data.text);
        if (narrow.counts.filter(c => c.bars).length > facts.counts.filter(c => c.bars).length) facts.counts = narrow.counts;
      }
      pages.push(facts)
      canvas.width=canvas.height=0
      }
      const facts=mergeScans(pages)
      const found = facts.counts.length || facts.tempos.length || facts.meters.length;
      showAnswer({ ...facts, scanned: true }, found
        ? (facts.warning || (facts.paired ? 'Using the first bar-count column. Check the tempo and counts.' : 'Read on this device. Check each value before saving.'))
        : 'No timing found. Try a clearer crop with BPM, meter or section names and bars.');
    } catch (e) {
      if (isCurrent(id)) showAnswer({}, e?.message === 'large'
        ? 'Choose a smaller screenshot under 20 MB.'
        : 'Could not read this image. Try a clear PNG or JPEG.');
    } finally {
      if (id === revision) clearTimeout(ocrDeadline);
      if (reader === worker) reader = null;
      worker?.terminate();
      if (canvas) canvas.width = canvas.height = 0;
    }
  }
  for (const button of document.querySelectorAll('.import-help')) {
    button.onclick = () => {
      const title = (answer.open ? $('answerTitle') : searchTitle).value.trim();
      const artist = (answer.open ? $('answerArtist') : searchArtist).value.trim();
      const example = title && artist ? `"${title}" by "${artist}"` : '"Will You Ever Learn" by "Typecast"';
      $('scanExample').textContent = example + ' bpm and bars per part';
      $('scanGuide').showModal();
      $('scanGuide').scrollTop = 0;
    };
  }
  $('scanImage').onclick = $('scanInstead').onclick = () => scanInput.click();
  scanInput.onchange = () => {
    const file = Array.from(scanInput.files);
    scanInput.value = '';
    if (file.length) readScreenshot(file);
  };
