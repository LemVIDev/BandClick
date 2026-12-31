  /* ---------------- device settings ---------------- */
  [['flashChk', 'flash'], ['vibChk', 'vib'], ['clickChk', 'click'], ['voiceChk', 'voice']].forEach(([id, k]) => {
    $(id).checked = settings[k];
    $(id).addEventListener('change', () => { settings[k] = $(id).checked; saveSettings(); });
  });
  $('voiceChk').addEventListener('change', () => {
    if (!settings.voice) silence(voices);
  });
  $('voiceTest').addEventListener('click', testVoice);
  $('soundSel').value = settings.sound;
  $('soundSel').addEventListener('change', (e) => { settings.sound = e.target.value; saveSettings(); });
  $('autoLatency').checked = settings.autoLatency;
  $('autoLatency').addEventListener('change', (e) => {
    settings.autoLatency = e.target.checked;
    if (play) {
      play.autoLatency = settings.autoLatency;
      play.committed = false; // Apply a deliberate calibration change on the next unscheduled beat.
    }
    saveSettings();
  });
  $('latency').value = settings.latency; $('latVal').textContent = settings.latency;
  $('latency').addEventListener('input', (e) => { settings.latency = +e.target.value; $('latVal').textContent = settings.latency; saveSettings(); });
