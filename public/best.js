// Best Troops: använd de gröna saldofälten som ankare även om en bild börjar mitt i listan.
function bestRows(source, canvas) {
  const { width: w, height: h } = source;
  const pixels = source.getContext('2d').getImageData(0, 0, w, h).data;
  const rows = [];
  let start = -1;
  for (let y = 0; y <= h; y++) {
    let green = 0;
    for (let x = Math.floor(w * 0.69); x < w * 0.97; x += 2) {
      const p = 4 * (y * w + x);
      if (pixels[p + 1] > pixels[p] + 22 && pixels[p + 1] > pixels[p + 2] + 12)
        green++;
    }
    if (green > 34) {
      if (start < 0) start = y;
      continue;
    }
    if (start < 0) continue;
    const top = start;
    start = -1;
    if (y - top < 17 || y - top > 42) continue;
    const mid = Math.round((top + y) / 2);
    if (mid < 106) continue;
    // Isolera namnet och antalet utan att ta med porträtt eller beskrivning.
    function crop(x, dy, width, height, light = false, threshold = 148) {
      const c = canvas(width * 3, height * 3),
        ctx = c.getContext('2d');
      ctx.drawImage(
        source,
        x,
        mid + dy,
        width,
        height,
        0,
        0,
        c.width,
        c.height,
      );
      const image = ctx.getImageData(0, 0, c.width, c.height);
      const data = image.data;
      for (let i = 0; i < data.length; i += 4) {
        const ink = light ? data[i] > threshold : data[i + 1] < 140;
        data[i] = data[i + 1] = data[i + 2] = ink ? 0 : 255;
      }
      ctx.putImageData(image, 0, 0);
      return c;
    }
    const preview = canvas(w, 132);
    preview
      .getContext('2d')
      .drawImage(source, 0, mid - 112, w, 132, 0, 0, w, 132);
    rows.push({
      preview,
      mid,
      title: crop(155, -105, 515, 37),
      banner: crop(469, -13, 213, 26, true),
      // En annan kontrast och ett snävare utsnitt för svårlästa saldon.
      retry: () => crop(482, -12, 193, 24, true, 165),
    });
  }
  return rows;
}

// Spelets Guardsmen byter namn när nivån ökar. Behåll kopplingen till befintligt lager.
function inGameName(key, row) {
  const [tier, name] = row;
  if (key[0] !== 'G') return name;
  const names = {
    'G Mounted': ['Rider', 'Mounted knight', 'Smiter'],
    'G Archers': ['Archer', 'Heavy arbalester', 'Purifier'],
    'G Spearmen': ['Spearman', 'Heavy halberdier', 'Punisher'],
    'G Flying': ['Battle griffin', 'Battle griffin', 'Corax'],
  };
  return names[key][tier <= 5 ? 0 : tier <= 7 ? 1 : 2];
}
function matchBest(title, choices) {
  const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
  const matches = choices.filter(({ key, j }) => {
    const row = roster[key][j];
    const name = normalize(inGameName(key, row));
    // OCR förväxlar ofta romerskt I med siffran 1.
    const text = normalize(title.trim().replace(/ [1Il]{2,3}$/i, suffix => suffix.replace(/[1l]/gi,'I')));
    return (
      text === name + roman[row[0]].toLowerCase() ||
      text === name + row[0] ||
      (text === name && 'AM'.includes(key[0]))
    );
  });
  return matches.length === 1 ? matches[0].id : '';
}
async function readBest(worker, row, choices) {
  const name = await worker.recognize(row.title);
  const amount = await worker.recognize(row.banner);
  const primary = amount.data.text.trim().match(/^you\s+have\s*[:.]?\s*([0-9., ]+)$/i);
  const first = primary ? parseAmount(primary[1]) : '';
  let value = first;
  let verified = !!first && amount.data.confidence >= 75;
  if (!verified) {
    // Läs siffrorna oberoende av om orden You have blev rätt.
    const alternate = await worker.recognize(row.retry());
    const readEnd = text => {
      const match = text.trim().match(/(?:^|[^0-9.,])([0-9][0-9., ]*)$/);
      return match ? parseAmount(match[1]) : '';
    };
    const a = first || readEnd(amount.data.text);
    const b = readEnd(alternate.data.text);
    value = a && b && a !== b ? '' : a || b;
    // En ensam reservträff får visas men aldrig automatiskt ersätta lagret.
    verified = !!value && a === b && Math.max(amount.data.confidence, alternate.data.confidence) >= 60;
    if (!value && !(a && b)) {
      try {
        await worker.setParameters({tessedit_char_whitelist:'0123456789,.'});
        const digits = await worker.recognize(row.retry());
        value = parseAmount(digits.data.text);
      } finally {
        await worker.setParameters({tessedit_char_whitelist:''});
      }
    }
  }
  const id = matchBest(name.data.text, choices);
  return {
    id,
    value,
    safe: !!(
      id &&
      value &&
      name.data.confidence >= 70 &&
      verified
    ),
  };
}

// Gruppera överlappande bilder före lagerskrivning. Motstridiga saldon granskas manuellt.
function autoImport(entries, choices) {
  const groups = new Map();
  for (const entry of entries) {
    if (!entry.id) continue;
    if (!groups.has(entry.id)) groups.set(entry.id, []);
    groups.get(entry.id).push(entry);
  }
  const changes = [];
  for (const [id, items] of groups) {
    const first = items.find((r) => r.safe);
    if (!first || items.some((r) => r.value !== first.value)) continue;
    const option = choices.find((c) => c.id === id);
    const item = stockItem(option);
    changes.push({
      id,
      before: item.have,
      after: first.value,
      name: option.name,
    });
    item.have = first.value;
    for (const entry of items) entry.saved = true;
  }
  if (changes.length) {
    state.lastImport = changes;
    save();
  }
  return changes;
}

// Importen kan innehålla flera arméflikar. Använd aldrig den öppna fliken som lagernyckel.
function stockItem({ key, j }) {
  const target = state.pages[key[0] === 'M' ? 1 : key[0] === 'A' ? 2 : 0];
  target.groups[key] ??= {
    top: 6,
    items: roster[key].map(([l, n, s]) => ({
      s: String(s),
      have: '',
      on: l === 5 || l === 6,
    })),
  };
  return target.groups[key].items[j];
}
