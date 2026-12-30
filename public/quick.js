// Snabbvyn använder samma sparade saldon och Strength som Mitt lager.
// Ledarskapstaket delas med armén. Antal soldater är ett separat testläge.
state.quick ??= { low: 3, high: 6, mode: 0, limits: ['', ''], priority: '' };
const quick = state.quick;
// Engångsbyte från det gamla standardläget. Behåll lager och tidigare val av styrkor.
const army = state.pages[0];
if (!state.leadershipV8) {
  army.mode = quick.mode = 1;
  army.caps[1] = '67804';
  quick.reserved = '';
  state.leadershipV8 = true;
}
const types = [
  ['G Archers', 'Archers'],
  ['G Spearmen', 'Melee'],
  ['G Mounted', 'Riders'],
  ['G Flying', 'Flying'],
];
function quickView(root) {
  $('title').textContent = 'Guardsmen';
  const controls = make(root, 'div', 'controls');
  const levels = Array.from({ length: 9 }, (_, i) => [i + 1, 'G' + (i + 1)]);
  selectIn(controls, 'Från nivå', levels, quick.low, (v) => {
    quick.low = +v;
    quick.high = Math.max(quick.high, quick.low);
    if (quick.low < 5 && quick.priority === 'G Flying') quick.priority = '';
  });
  selectIn(
    controls,
    'Till nivå',
    levels.slice(quick.low - 1),
    quick.high,
    (v) => (quick.high = +v),
  );
  const available = types.filter(
    ([key]) => key !== 'G Flying' || quick.low >= 5,
  );
  selectIn(
    controls,
    'Prioritet',
    [['', 'Dela lika'], ...available],
    quick.priority,
    (v) => (quick.priority = v),
  );
  make(
    root,
    'p',
    'hint',
    'Ange maxantal på G' +
      quick.low +
      '. Tomt eller 0 på startnivån utesluter truppslaget. Du kan fylla i kända lagertak på högre nivåer under Mitt lager.',
  );
  const start = make(root, 'div', 'controls');
  for (const [key, name] of available) {
    const stock = groupFor(key).items[9 - quick.low];
    field(
      start,
      name + ' G' + quick.low,
      stock.have,
      (v) => (stock.have = v),
      '–',
    );
  }
  const settings = make(root, 'div', 'controls hint');
  field(
    settings,
    quick.mode ? 'Max Leadership' : 'Soldater (valfritt)',
    quick.mode ? army.caps[1] : quick.limits[0],
    (v) => {
      if (quick.mode) army.caps[1] = v;
      else quick.limits[0] = v;
    },
    quick.mode ? 'Ange max' : 'Hela behovet',
  );
  selectIn(
    settings,
    'Räkna i',
    [
      [0, 'Soldater'],
      [1, 'Leadership'],
    ],
    quick.mode,
    (v) => (quick.mode = +v),
  );
  if (quick.mode) {
    field(settings, 'Övrig Leadership', quick.reserved, v => quick.reserved = v, '0');
    make(root, 'p', 'hint', 'Ange max från hjälmsymbolen. Dra bara av Leadership för trupper utanför denna plan, till exempel Specialists och Engineers. Monsters och Mercs har egna tak.');
  } else {
    make(root, 'p', 'hint', 'Testläge för antal soldater. Spelets Leadership-tak kontrolleras inte.');
  }
  make(root, 'aside').id = 'quickSummary';
  make(root, 'div').id = 'tables';
  const note = make(root, 'details');
  make(note, 'summary', '', 'Så räknas fördelningen');
  make(
    note,
    'p',
    '',
    'Behov utgår från alla angivna soldater på lägsta nivån. För varje högre nivå delas basens totala Strength med enhetens Strength och avrundas nedåt. Ta med begränsas av registrerade lager och eventuell kapacitet. Saknas en högre nivå helt i lagret, ange 0. Tomma högre nivåer antas räcka.',
  );
  make(
    note,
    'p',
    '',
    'Kapaciteten delas lika mellan truppslagen efter eventuell prioritet. Outnyttjad andel går vidare till nästa truppslag. Hela stackar och avrundning kan lämna platser över. Riskinställningen på Epic-planen gäller bara där.',
  );
  save();
  updateQuick();
}

// Läs endast valda nivåer. Kontrollera inmatningen innan den skickas till algoritmen.
function readGroups() {
  const groups = [];
  for (const [key, name] of types) {
    if (key === 'G Flying' && quick.low < 5) continue;
    const items = groupFor(key).items;
    const first = items[9 - quick.low].have.trim();
    if (!first || number(first) === 0) continue;
    const rows = [];
    for (let level = quick.low; level <= quick.high; level++) {
      const item = items[9 - level];
      const strength = number(item.s, true);
      const stock = item.have.trim() ? number(item.have) : Infinity;
      if (!(strength > 0 && stock >= 0))
        throw Error(
          'Kontrollera lager och Strength för ' + name + ' G' + level + '.',
        );
      rows.push({
        level,
        stock,
        strength,
        cost: quick.mode ? roster[key][9 - level][3] : 1,
      });
    }
    groups.push({ key, name, rows });
  }
  return groups;
}
function updateQuick() {
  const summary = $('quickSummary'),
    tables = $('tables');
  summary.replaceChildren();
  tables.replaceChildren();
  const limit = (quick.mode ? army.caps[1] : quick.limits[0]).trim();
  const max = limit || quick.mode ? number(limit) : Infinity;
  const reserved = quick.mode && quick.reserved.trim() ? number(quick.reserved) : 0;
  const cap = max - reserved;
  if (!(cap > 0)) {
    summary.textContent =
      quick.mode
        ? 'Kontrollera max och övrig Leadership. Minst 1 måste vara ledig.'
        : 'Ange ett positivt heltal eller lämna kapaciteten tom.';
    return;
  }
  let groups;
  try {
    groups = readGroups();
  } catch (error) {
    summary.textContent = error.message;
    return;
  }
  if (!groups.length) {
    summary.textContent =
      'Fyll i minst ett antal på G' + quick.low + ' för att se din marsch.';
    return;
  }
  const { plans, remaining } = planGuards(groups, cap, quick.priority);
  const unit = quick.mode ? 'Leadership' : 'soldatplatser';
  let total = 0,
    cost = 0,
    unknown = false;
  for (const { key, name, rows } of groups) {
    const result = plans.get(key);
    const card = make(tables, 'section');
    const header = make(card, 'div', 'bar');
    make(header, 'h2', '', name + (quick.mode ? ' · ' + rows[0].cost + ' Leadership/st' : ''));
    make(header, 'button', '', 'Ändra lager').onclick = () => {
      page.stockKey = key;
      state.view = 1;
      render();
    };
    const table = make(card, 'table');
    const headings = make(make(table, 'thead'), 'tr');
    for (const text of ['Nivå', 'I lager', 'Behov', 'Ta med'])
      make(headings, 'th', '', text);
    const body = make(table, 'tbody');
    rows.forEach((row, i) => {
      const line = make(
        body,
        'tr',
        result.shortages.includes(row) ? 'bound' : '',
      );
      make(line, 'td', '', 'G' + row.level);
      make(line, 'td', '', row.stock === Infinity ? '?' : fmt(row.stock));
      make(line, 'td', '', fmt(result.full.counts[i]));
      make(line, 'td', '', fmt(result.counts[i]));
      if (row.stock === Infinity && result.counts[i] > 0) unknown = true;
    });
    const count = result.counts.reduce((sum, n) => sum + n, 0);
    total += count;
    cost += result.cost;
    make(
      card,
      'footer',
      '',
      fmt(count) +
        ' soldater' +
        (quick.mode ? ' · ' + fmt(result.cost) + ' Leadership' : '') +
        (result.shortages.length
          ? ' · Lager under behov på ' +
            result.shortages.map((r) => 'G' + r.level).join(', ')
          : ''),
    );
  }
  make(summary, 'strong', '', fmt(total) + ' soldater');
  if (quick.mode) {
    make(summary, 'div', '', fmt(cost + reserved) + ' / ' + fmt(max) + ' Leadership');
    if (reserved) make(summary, 'div', '', fmt(cost) + ' i planen + ' + fmt(reserved) + ' övrigt');
  }
  if (limit) make(summary, 'div', '', fmt(remaining) + ' ' + unit + ' kvar');
  if (unknown)
    make(
      summary,
      'div',
      '',
      '? = okänt lager. Kontrollera att de högre nivåerna räcker.',
    );
}
