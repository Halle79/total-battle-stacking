// Matcha bara redan bekräftade porträtt. Liknande bilder måste granskas på nytt.
function rememberedUnit(signature, choices) {
  const matches = choices
    .filter((c) => state.portraits?.[c.id])
    .map((c) => {
      const saved = state.portraits[c.id];
      const distance = signature.reduce(
        (n, value, i) => n + Math.abs(value - saved[i]),
        0,
      );
      return { id: c.id, score: distance / signature.length };
    })
    .sort((a, b) => a.score - b.score);
  if (!matches.length || matches[0].score > 9) return '';
  if (matches[1] && matches[1].score - matches[0].score < 3) return '';
  return matches[0].id;
}

function imageImport(root, available) {
  const panel = make(root, 'section', 'importer');
  make(panel, 'h2', '', 'Importera från Best Troops');
  make(
    panel,
    'p',
    'hint',
    'Välj en eller flera bilder från Best Troops. Namn, nivå och You have läses på enheten. Tydliga träffar ersätter tidigare saldon direkt. När bara porträtt syns i Start march kan du behöva välja trupp.',
  );
  const picker = make(panel, 'input');
  picker.type = 'file';
  picker.accept = 'image/png,image/jpeg,image/webp';
  picker.multiple = true;
  picker.ariaLabel = 'Välj skärmbilder';
  const status = make(panel, 'p', 'hint');
  status.setAttribute('role', 'status');
  const results = make(panel, 'div');
  const apply = make(panel, 'button', 'on', 'Spara valda rader');
  apply.hidden = true;
  const message = make(panel, 'p', 'hint');
  const choices = keys.flatMap((key) =>
    roster[key].map((row, j) => ({
      key,
      j,
      id: key + ':' + j,
      name: labels[key[0]] + ' · ' + unitName(key, row),
    })),
  );
  // Visa senaste ändringarna även efter en omladdning.
  if (state.lastImport?.length) {
    const log = make(panel, 'details');
    log.open = true;
    make(
      log,
      'summary',
      '',
      state.lastImport.length + ' saldon · senaste import',
    );
    for (const change of state.lastImport) {
      make(
        log,
        'p',
        'hint',
        change.name +
          '  ' +
          (change.before || '–') +
          ' → ' +
          fmt(+change.after),
      );
    }
    make(log, 'button', '', 'Ångra senaste import').onclick = () => {
      for (const change of state.lastImport) {
        const item = stockItem(choices.find((c) => c.id === change.id));
        if (item.have === change.after) item.have = change.before;
      }
      delete state.lastImport;
      save();
      render();
    };
  }
  const entries = [];
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function review(row, amount, fileIndex) {
    const card = make(results, 'div', 'review');
    make(
      card,
      'small',
      '',
      'Bild ' + fileIndex + ' · kontrollera nivå och saldo',
    );
    card.append(row.preview);
    const select = make(card, 'select');
    select.ariaLabel = 'Trupp och nivå';
    select.add(new Option('Välj enhet eller hoppa över', ''));
    choices.forEach((c) => select.add(new Option(c.name, c.id)));
    select.value = row.signature
      ? rememberedUnit(row.signature, choices)
      : row.id || '';
    const label = make(card, 'label', '', 'Tillgängligt antal');
    const input = make(label, 'input');
    input.inputMode = 'numeric';
    input.value = amount;
    input.placeholder = 'Kontrollera talet';
    const before = make(card, 'small');
    select.onchange = () => {
      const option = choices.find((c) => c.id === select.value);
      before.textContent = option
        ? 'Tidigare saldo ' + (stockItem(option).have || 'okänt')
        : 'Raden sparas inte utan vald enhet.';
    };
    select.onchange();
    entries.push({ select, input, signature: row.signature });
  }

  picker.onchange = async () => {
    const files = Array.from(picker.files);
    if (!files.length) return;
    picker.disabled = true;
    entries.length = 0;
    results.replaceChildren();
    apply.hidden = true;
    message.textContent = '';
    let worker,
      skipped = 0,
      failed = false;
    const scans = [];
    try {
      // Alla filer laddas från samma webbserver. Inga bilddata skickas till OCR-tjänster.
      const dir = new URL('ocr/', document.baseURI).href;
      for (const [i, file] of files.entries()) {
        if (!panel.isConnected) break;
        status.textContent =
          'Läser bild ' + (i + 1) + ' av ' + files.length + ' …';
        const image = new Image();
        const url = URL.createObjectURL(file);
        image.src = url;
        let rows;
        try {
          await image.decode();
          const height = Math.round(
            (694 * image.naturalHeight) / image.naturalWidth,
          );
          if (height > 6000) throw Error('format');
          const source = canvas(694, height);
          source.getContext('2d').drawImage(image, 0, 0, 694, height);
          rows = bestRows(source, canvas);
          if (!rows.length) rows = marchRows(source, canvas);
        } catch {
          skipped++;
          continue;
        } finally {
          URL.revokeObjectURL(url);
        }
        if (!rows.length) {
          skipped++;
          continue;
        }
        if (!worker && !failed) {
          try {
            worker = await Promise.race([
              Tesseract.createWorker('eng', 1, {
                workerBlobURL: false,
                workerPath: dir + 'worker.min.js',
                langPath: dir,
                corePath: dir + 'core.js',
                gzip: false,
                cacheMethod: 'none',
                errorHandler: () => {
                  failed = true;
                },
              }),
              new Promise((_, reject) =>
                setTimeout(() => reject(Error('OCR')), 30000),
              ),
            ]);
            await worker.setParameters({
              tessedit_char_whitelist: '0123456789,.',
              tessedit_pageseg_mode: '7',
            });
          } catch {
            failed = true;
          }
        }
        if (worker && !failed)
          await worker.setParameters({
            tessedit_char_whitelist: rows[0].title ? '' : '0123456789,.',
          });
        for (const row of rows) {
          if (!panel.isConnected) break;
          let amount = '';
          if (worker && !failed) {
            try {
              if (row.title) {
                const result = await readBest(worker, row, choices);
                scans.push({ ...result, row, fileIndex: i + 1 });
                continue;
              }
              const { data } = await worker.recognize(row.read);
              amount = parseAmount(data.text);
            } catch {
              failed = true;
            }
          }
          scans.push({ row, value: amount, fileIndex: i + 1 });
        }
      }
      if (!panel.isConnected) return;
      const changes = autoImport(scans, choices);
      if (changes.length) {
        // Bygg om lagersidan så alla fält speglar de uppdaterade värdena.
        render();
        const current = $('extra').querySelector('.importer');
        current.querySelector('p').textContent =
          changes.length +
          ' saldon uppdaterade automatiskt.' +
          (skipped ? ' Bilder utan träff: ' + skipped + '.' : '');
        current.showPending(scans.filter((entry) => !entry.saved));
        return;
      }
      panel.showPending(scans);
      status.textContent = entries.length
        ? entries.length +
          ' rader hittades. Kontrollera alla förslag. Välj varje enhet en gång. Endast valda saldon ersätts.'
        : 'Inga hela rader hittades. Prova en bild av Best Troops med hela listans bredd och gröna saldon.';
      if (skipped && entries.length)
        status.textContent += ' Bilder utan träff: ' + skipped + '.';
      if (failed)
        status.textContent +=
          ' Sifferläsningen kunde inte starta. Fyll i saknade tal för hand.';
      apply.hidden = !entries.length;
    } finally {
      picker.disabled = false;
      picker.value = '';
      if (worker) worker.terminate();
    }
  };

  panel.showPending = (list) => {
    for (const record of list) {
      record.row.id = record.id;
      review(record.row, record.value, record.fileIndex);
    }
    if (list.length)
      status.textContent =
        list.length + ' osäkra träffar. Kontrollera dessa innan du sparar.';
    apply.hidden = !list.length;
  };
  apply.onclick = () => {
    // Validera hela urvalet innan vi ändrar något. Överlappande bilder får inte dubblera saldon.
    const updates = new Map();
    for (const entry of entries) {
      const id = entry.select.value;
      if (!id) continue;
      if (updates.has(id)) {
        message.textContent =
          'Samma enhet är vald två gånger. Hoppa över den ena raden.';
        return;
      }
      const amount = number(entry.input.value);
      if (!Number.isInteger(amount)) {
        message.textContent = 'Kontrollera antalet på alla valda rader.';
        return;
      }
      updates.set(id, { amount, signature: entry.signature });
    }
    if (!updates.size) {
      message.textContent = 'Välj minst en trupp och nivå.';
      return;
    }
    state.portraits ??= {};
    for (const [id, update] of updates) {
      const { key, j } = choices.find((c) => c.id === id);
      stockItem({ key, j }).have = String(update.amount);
      if (update.signature) state.portraits[id] = update.signature;
      if (available.includes(key)) page.stockKey = key;
    }
    save();
    render();
    $('extra').querySelector('.importer p').textContent =
      updates.size + ' saldon uppdaterade. Övriga är oförändrade.';
  };
}
