  // Accept the musician's part counts, or estimate bar lengths from successive
  // section starts and one final end marker at a constant quarter-note tempo.
  function parseParts(text, mode, bpm, beats, den) {
    const rows = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (!rows.length) throw Error('Enter at least one part.');
    const validate = (name, bars, row) => {
      if (!name || !Number.isInteger(bars) || bars < 1 || bars > 999) {
        throw Error('Check part ' + row + '. Each part needs a name and 1 to 999 whole bars.');
      }
      return { name, bars };
    };
    if (mode === 'bars') {
      return rows.map((line, i) => {
        const m = line.match(/^(.+?)(?:\s*[:–—-]\s*|\s+)(\d+)\s*(?:bars?|measures?)?$/i);
        if (!m || /\s-\d+/.test(line)) throw Error('Check line ' + (i + 1) + '. Use a part name followed by its bar count.');
        return validate(m[1].trim(), Number(m[2]), i + 1);
      });
    }
    const barSeconds = beatSec(bpm, den) * beats;
    const times = rows.map((line, i) => {
      const m = line.match(/^(\d{1,3}):([0-5]\d(?:\.\d+)?)\s+(.+)$/);
      if (!m) throw Error('Check line ' + (i + 1) + '. Enter minutes and seconds followed by the part name.');
      return { seconds: Number(m[1]) * 60 + Number(m[2]), name: m[3].trim() };
    });
    if (times.length < 2 || !/^end$/i.test(times[times.length - 1].name)) {
      throw Error('Add the end time on the last line, for example “3:45 End”.');
    }
    // Snap cumulative boundaries so small rounding errors do not accumulate.
    const boundary = t => Math.round((t.seconds - times[0].seconds) / barSeconds);
    return times.slice(0, -1).map((t, i) => {
      if (/^end$/i.test(t.name) || times[i + 1].seconds <= t.seconds) {
        throw Error('Use increasing times with End only on the last line.');
      }
      return validate(t.name, boundary(times[i + 1]) - boundary(t), i + 1);
    });
  }

  // Only show facts explicitly reported in the chosen article. Do not infer a
  // complete song structure from a few mentions of a verse or chorus.
  function songFacts(text) {
    const source = text.replace(/[\u00a0\u202f]/g, ' ').replace(/[–‑−]/g, '-');
    const tempos = new Set();
    const meters = new Set();
    const counts = [];
    const words = ['one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve',
      'thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty','twenty-four','thirty-two'];
    const numbers = [...Array(20)].map((_, i) => i + 1).concat(24, 32);
    const quantity = '(\\d{1,3}|' + words.join('|') + ')';
    const part = '(intro(?:duction)?|pre[ -]?chorus|chorus|verse|bridge|refrain|outro|interlude|coda)';
    const before = new RegExp('\\b' + quantity + '[ -](?:bar|measure) ' + part + '\\b', 'gi');
    const after = new RegExp('\\b' + part + ' (?:is|lasts|contains|consists of|spans|runs for) ' + quantity + ' (?:bars?|measures?)\\b', 'gi');
    function add(partName, count, index) {
      const n = Number(count) || numbers[words.indexOf(count.toLowerCase())];
      const name = partName.toLowerCase().replace('introduction', 'intro').replace(/^pre[ -]?chorus$/, 'pre-chorus');
      if (n) counts.push({ index, name: name[0].toUpperCase() + name.slice(1), bars: n });
    }
    for (const m of source.matchAll(before)) add(m[2], m[1], m.index);
    for (const m of source.matchAll(after)) add(m[1], m[2], m.index);
    for (const m of source.matchAll(/\b(\d{2,3}(?:\.\d+)?)[ -]*(?:beats? (?:per|a) minute|bpm)\b/gi)) {
      if (+m[1] >= 20 && +m[1] <= 400) tempos.add(+m[1]);
    }
    if (/\bcommon time\b/i.test(source) && !/\bcut common time\b/i.test(source)) meters.add('4/4');
    for (const m of source.matchAll(/\b(\d{1,2})\s*[⁄/]\s*(2|4|8|16)\s+(?:time|meter|metre)\b/gi)) {
      if (+m[1] >= 1 && +m[1] <= 32) meters.add(m[1] + '/' + m[2]);
    }
    return { tempos: [...tempos], meters: [...meters], counts: counts.sort((a,b) => a.index - b.index).map(({name,bars}) => ({name,bars})) };
  }

  function voicePart(name) {
    const key = String(name).toLowerCase().trim().replace(/[\s#-]*\d+$/, '').replace(/[\s-]/g, '');
    const alias = { introduction: 'intro', 'bridge/solo': 'bridge', guitarsolo: 'solo', drumsolo: 'solo', end: 'ending' };
    return alias[key] || key;
  }

  function nextPartName(base, names) {
    if (!base) return '';
    let highest = 0;
    for (const name of names) {
      if (voicePart(name) !== voicePart(base)) continue;
      const n = Number(String(name).trim().match(/(\d+)$/)?.[1] || 1);
      if (Number.isSafeInteger(n)) highest = Math.max(highest, n);
    }
    return highest ? base + ' ' + (highest + 1) : base;
  }

  function countLead(section, countIn, seconds) {
    const before = countIn === 2 ? 0 : ((countIn - 1) * section.beats + Math.max(0, section.beats - 3)) * beatSec(section.bpm, section.den);
    return Math.max(0, Math.ceil((seconds + 0.18 - before) * 1000));
  }

  const sectionKind = String.raw`(?:intro(?:duction| riff)?|final (?:pre[ -]?)?chorus|breakdown chorus|string solo|ad[ -]?lib|transition|riff|verse|(?:pre|post)[ -]?chorus|chorus|bridge|(?:guitar |drum )?solo|refrain|instrumental|interlude|outro|break(?:down)?|hook|ending|coda|tag|vamp)`;
  const partName = sectionKind + '(?:\\s*(?:\\d{1,2}|[A-D]))?(?:\\s*\\((?:breakdown|double|final(?: chorus)?|solo|rubato / free-time|full band|half-time/soft|refrain|post-chorus overlap)\\))?';
  const combined = partName + '(?:\\s*(?:[&/+]|\\band\\b)\\s*' + partName + ')*';
  const tableHeading = /^(?:song\s+)?(?:section|part)\s+(?:bars?|measures?)\b/i;
  // Match a count only directly after a section heading, never in the
  // accompanying chord description or in a sentence about the overall song.
  const countedPart = new RegExp('^(' + combined + ')' +
    '(?:\\s*[:(]\\s*\\(?\\s*|\\s+(?:-\\s*)?)(\\d{1,3})(?:\\s*-\\s*(\\d{1,3}))?\\s*(?:bars?|measures?)\\b(.*)$', 'i');
  const measuredPart = new RegExp('^(' + combined + ')\\s*[:( -]+(measures?\\s+\\d+\\s*-.*)$', 'i');
  const uncountedPart = new RegExp('^(' + combined + ')\\s*:?\\s*(?:(?:unknown|\\?|-)\\s*(?:\\(.*)?)?$', 'i');
  const numericRow = new RegExp('^(' + combined + ')\\s+(\\d{1,3})(?:\\s*-\\s*(\\d{1,3}))?$', 'i');
  const slashBeforePart = new RegExp('\\|\\s*(?=' + sectionKind + '\\b)', 'gi');

  // A dual-tempo table uses separate counts, even when both columns lack units.
  // Use the first labeled column only. Never convert one column into the other.
  const pairedRow = new RegExp('^(' + combined + ')\\s+(\\d{1,3}(?:-\\d{1,3})?)(?: bars?)?\\s+\\d{1,3}(?:-\\d{1,3})?(?: bars?)?$', 'i');
  function sectionRows(lines, paired) {
    const records = [];
    const hasUnits = /\d+\s*(?:bars?|measures?)\b/i.test(lines.join(' '));
    let table = false;
    for (let i = 0; i < lines.length; i++) {
      let s = lines[i].replace(/^[^\w]+/, '');
      if (tableHeading.test(s.replace(/\|/g, ' '))) { table = true; continue; }
      // OCR can interpret a slash between names as a table divider.
      s = s.replace(slashBeforePart, '/ ').replace(/\|/g, ' ');
      if (/^[eo]\s+/i.test(s)) s = s.slice(1).trim();
      const next = lines[i + 1] || '';
      // Wrapped cells put the second half of a name beside the next line
      // of the description. Wrapped list headings put the count below it.
      if (/^(verse|chorus)\s+\d+\s+\d+(?:-\d+)?\s+bars?\b/i.test(s) && /^\((breakdown|double|final)\)/i.test(next)) {
        s = s.replace(/^((?:verse|chorus)\s+\d+)/i, '$1 ' + next.match(/^\([a-z]+\)/i)[0]);
        i++;
      } else if (/^chorus\s+\d+\s*&\s*\d+(?:-\d+)?/i.test(s) && /^outro\b/i.test(next)) {
        s = s.replace('&', '& Outro');
        if (!/\bbars?\b/i.test(s) && /\bbars?\b/i.test(next)) s += ' bars';
        i++;
      } else if (/^(pre|post)\s*-?\s+\d/i.test(s) && /^chorus\b/i.test(next)) {
        const number = next.match(/^chorus\s+(\d{1,2})\b/i)?.[1];
        s = s.replace(/^(pre|post)\s*-?\s*/i, '$1-Chorus ' + (number ? number + ' ' : ''));
        i++;
      } else if (/^bridge\s*\/\s*\d/i.test(s) && /^pre-?$/i.test(next) && /^chorus\s+\d+/i.test(lines[i+2] || '')) {
        const part = lines[i+2].match(/^chorus\s+(\d+)/i)[1];
        s = s.replace(/^bridge\s*\/\s*/i, 'Bridge / Pre-Chorus ' + part + ' ');
        i += 2;
      } else if (/^bridge\s*\/\s*\d/i.test(s) && /^solo\b/i.test(next)) {
        s = s.replace(/^bridge\s*\/\s*/i, 'Bridge / Solo ');
        i++;
      } else if (/(?:[&/+]|pre-|post-|\(\d+\s*-)$/i.test(s) ||
                 (uncountedPart.test(s) && /^(?:\(?\d{1,3}\s*(?:bars?|measures?|-)|measures?\s+\d)/i.test(next))) {
        const joined = (s + ' ' + next).replace(/\b(pre|post)-\s+chorus/ig, '$1-Chorus');
        if (countedPart.test(joined) || measuredPart.test(joined)) { s = joined; i++; }
      }
      s = s.replace(/\s+/g, ' ').replace(/\b(pre|post)\s*[- ]?\s*chorus/ig, '$1-Chorus')
        .replace(/([a-z])-(?=\d)/ig, '$1 ')
        .replace(/\b(verse|chorus|bridge)\s*[Il!](?=\s*[:(&/]|\s+\d)/ig, '$1 1');
      if (paired && table) s = s.replace(pairedRow, '$1 $2 bars');
      const approx=/[~≈]\s*\d|\d\s*\+\s*bars?\b/i.test(s)
      s=s.replace(/[~≈]\s*(?=\d)/g,'').replace(/(\d)\s*\+(?=\s*bars?\b)/i,'$1')
      const counted = s.match(countedPart);
      const measured = !counted && s.match(measuredPart);
      const numeric = table && !paired && !hasUnits && s.match(numericRow);
      const match = counted || measured || numeric || s.match(uncountedPart);
      if (match) {
        const name = match[1].replace(/\s*([/&+])\s*/g, ' $1 ').replace(/([a-z])(\d+)/gi, '$1 $2');
        const first = counted || numeric ? +match[2] : null;
        const last = match[3] ? +match[3] : first;
        records.push({ name, first, last, approx, detail: counted?.[4] || measured?.[2] || '' });
      } else if (records.length && !table) {
        // Keep the rest of this bullet only for measure spans and explicit splits.
        const row = records[records.length - 1];
        if (row.detail.length < 600) row.detail += ' ' + lines[i];
      }
    }
    return { table, counts: records.flatMap(resolveSection) };
  }

  function resolveSection({ name, first, last, detail, approx }) {
    if (first === 0 || last < first) return [{ name, bars: null, conflict: true }];
    const row = { name, bars: first === last ? first : null };
    const span = detail.match(/^[\s):.,-]*measures?\s*(\d{1,5})\s*-\s*(\d{1,5})\b/i);
    if(approx)row.approx=true
    if (first !== last) row.range = [first, last];
    if (span) {
      const start = +span[1], end = +span[2], length = end - start + 1;
      if (start < 1 || end < start || length > 999 || (first && (length < first || length > last))) {
        row.bars = null;
        row.conflict = true;
      } else if (!row.bars) {
        row.bars = length;
        row.measures = [start, end];
      }
    }

    // Only split a combined label when all named amounts are explicit and
    // add back up to the stated count. A shared total alone is not a split.
    const names = name.split(/\s+(?:[&/+]|and)\s+/i);
    if (names.length > 1 && row.bars) {
      const amount = new RegExp('\\b(\\d{1,3})\\s+bars?\\s+for\\s+(?:the\\s+)?(' + partName + ')\\b' +
        '|\\b(' + partName + ')\\s*[:(]\\s*(\\d{1,3})\\s+bars?\\b', 'gi');
      const parts = Array.from(detail.matchAll(amount), m => ({ name: m[2] || m[3], bars: +(m[1] || m[4]) }));
      const key = label => label.toLowerCase().replace(/[\s-]/g, '');
      if (parts.length === names.length && parts.every((p, i) => p.bars > 0 && key(p.name) === key(names[i])) &&
          parts.reduce((sum, p) => sum + p.bars, 0) === row.bars) {
        return names.map((name, i) => ({ name, bars: parts[i].bars }));
      }
    }
    return [row];
  }

  function scanFacts(text) {
    const lines = text.replace(/[“”]/g, '"').replace(/[\u00a0\u202f]/g, ' ')
      .replace(/[‐‑‒–—−]/g, '-').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    const body = lines.join(' ');
    const { tempos, meters } = songFacts(body);
    for (const m of body.matchAll(/\bbpm\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\b/gi)) {
      if (+m[1] >= 20 && +m[1] <= 400 && !tempos.includes(+m[1])) tempos.push(+m[1]);
    }
    for (const m of body.matchAll(/(?:^|[^\d/])(\d{1,2})\s*[⁄/]\s*(2|4|8|16)(?![\d/])/g)) {
      const meter = m[1] + '/' + m[2];
      if (+m[1] >= 1 && +m[1] <= 32 && !meters.includes(meter)) meters.push(meter);
    }
    const fast = body.match(/\b(\d{2,3})\s*bpm\s*[(,]?\s*(?:in\s+)?double[ -]*time\b/i)
      || body.match(/\bdouble[ -]*time\s*(?:at|:|\()?\s*(\d{2,3})\s*bpm\b/i);
    const doubleTime = fast && tempos.includes(+fast[1]) ? +fast[1] : null;
    const basis = body.match(/\bin\s+standard\s+(\d{1,2})\s*[⁄/]\s*(2|4|8|16)\s+time\s+at\s+(\d{2,3})\s*bpm\b/i);
    const primaryMeter = basis && meters.includes(basis[1] + '/' + basis[2]) ? basis[1] + '/' + basis[2] : null;
    const counted = body.match(/\b(?:counted|breakdown|bar counts?|per section|per part)\s*\(?at\s+~?(\d{2,3})\s*bpm\b/i);
    const headers = [...new Set(Array.from(body.matchAll(/\bbars?\s*\(?\s*(?:at\s+)?~?(\d{2,3})\s*bpm\b/gi), m => +m[1]))];
    for(const n of headers)if(n>=20&&n<=400&&!tempos.includes(n))tempos.push(n)
    const slower = tempos.find(n => doubleTime && n < doubleTime && Math.abs(2 * n - doubleTime) <= 1);
    const paired = headers.length === 2 && lines.some(line => tableHeading.test(line.replace(/\|/g, ' ')));
    const primaryTempo = (headers.length === 1 || paired) && tempos.includes(headers[0]) ? headers[0]
      : counted && tempos.includes(+counted[1]) ? +counted[1]
      : basis && tempos.includes(+basis[3]) ? +basis[3]
      : tempos.length === 2 && slower ? slower : null;
    const credits = lines.slice(0, 10).map(line => line.replace(/^"\|\s/, '"I ')
      .match(/^"?([^"]{1,80}?)"?\s+by\s+(.{1,65}?)(?=\s+(?:has|is|was|runs\s+at|plays\s+at|bpm|tempo|\d+\s*bpm)\b|$)/i));
    const credit = credits.find(c => c?.[0].startsWith('"')) || credits.find(Boolean);
    return { tempos, meters, primaryTempo, primaryMeter, doubleTime, paired, ...sectionRows(lines, paired),
      title: credit?.[1]?.trim() || '', artist: credit?.[2]?.trim() || '' };
  }
