  async function applyAnswer(save) {
    const title = $('answerTitle').value.trim();
    const meter = answerMeter.value.trim().match(/^(\d{1,2})\s*\/\s*(1|2|4|8|16)$/);
    function warn(message, input) {
      $('answerError').textContent = message;
      input.focus();
    }
    if (save && !title) return warn('Enter the song title.', $('answerTitle'));
    if ((save || answerBpm.value) && !answerBpm.validity.valid) return warn('Choose a whole BPM from 20 to 400.', answerBpm);
    if ((save || answerMeter.value) && (!meter || +meter[1] < 1 || +meter[1] > 32))
      return warn('Enter a time signature such as 4/4 or 6/8.', answerMeter);
    const parts = [];
    for (const row of rows.children) {
      const [name, count] = row.querySelectorAll('input');
      if (!name.value.trim()) return warn('Name or remove this section.', name);
      if (!count.value && count.dataset.low) return warn('Choose a bar count for ' + name.value.trim() + '.', count);
      if (!count.validity.valid && (save || count.value)) return warn('Fill in the bars or remove this section.', count);
      parts.push({ ...row.timing, name: name.value.trim(), bars: count.value ? Number(count.value) : null });
    }
    if (save && !parts.length) return warn('Add a section and its bar count first.', $('addAnswerRow'));
    if (save) {
      const name = [title, $('answerArtist').value.trim()].filter(Boolean).join(' — ');
      if (await saveNewSong(name, { bpm: +answerBpm.value, beats: +meter[1], den: +meter[2], sections: parts }, $('answerError'))) answer.close();
      return;
    }
    if (parts.length && partsInput.value.trim() && !await confirmAction('Replace draft','Replace the section draft in Song finder?','Replace')) return;
    searchTitle.value = title;
    searchArtist.value = $('answerArtist').value.trim();
    if (answerBpm.value) $('finderBpm').value = answerBpm.value;
    if (meter) {
      $('finderBeats').value = +meter[1];
      $('finderDen').value = meter[2];
    }
    if (parts.length) {
      partMode.value = 'bars';
      partsInput.value = parts.map(part => part.name + ' ' + (part.bars ?? '?')).join('\n');
      updatePartHint();
    }
    answer.close();
    resetLookup();
    previewParts();
    $('finderBpm').focus();
  }
  $('answerEdit').onclick = () => applyAnswer(false);
  $('answerSave').onclick = () => applyAnswer(true);
  // Android serves all scanner resources from the APK.
  // The image stays in memory and is discarded after recognition.
