  /* ---------------- tabs ---------------- */
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.tab !== 'songs' && document.getElementById('tab-songs').classList.contains('on')) {
      if (dirty && !await confirmLeave()) return;
      dirty = false; draft = null;   // leaving means the unsaved draft is dropped
    }
    if (b.dataset.tab !== 'tuner' && document.getElementById('tab-tuner').classList.contains('on')) stopTuner();
    document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
    if (b.dataset.tab === 'songs') renderEditor();
    window.scrollTo(0, 0);
  }));
