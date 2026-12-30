// Epic-planen har egna val av nivåer och risk, men använder det gemensamma lagret.
function epicView(root, available, plan) {
  let settings = make(root, 'div', 'controls');
  field(
    settings,
    'Epic (valfritt)',
    state.epic,
    (v) => (state.epic = v),
    'Namn',
    true,
  );
  field(
    settings,
    'Risk per nivå (%)',
    state.risk,
    (v) => (state.risk = v),
    '1–100',
  );
  make(
    root,
    'p',
    'hint',
    'Risk är andelen av varje känt lager du kan tänka dig att skicka. 50 % av 15 000 ger högst 7 500. Faktiska förluster beräknas inte.',
  );
  let controls = make(root, 'div', 'controls');
  field(
    controls,
    'Kapacitet',
    page.caps[page.mode],
    (v) => (page.caps[page.mode] = v),
    'Ange max',
  );
  selectIn(
    controls,
    'Räkna i',
    [
      [0, 'Soldater'],
      [1, resources[state.tab]],
    ],
    page.mode,
    (v) => (page.mode = +v),
  );
  let options = make(root, 'div', 'options');
  for (let key of available) {
    let label = make(options, 'label', 'pick'),
      box = make(label, 'input');
    box.type = 'checkbox';
    box.checked = plan.selected.includes(key);
    label.append(key);
    box.onchange = () => {
      plan.selected = box.checked
        ? [...plan.selected, key]
        : plan.selected.filter((k) => k !== key);
      if (!plan.selected.includes(plan.priority))
        plan.priority = plan.selected[0] || '';
      render();
    };
  }
  selectIn(
    root,
    'Prioritera först',
    [['', 'Dela lika'], ...plan.selected.map((k) => [k, nameOf(k)])],
    plan.priority,
    (v) => (plan.priority = v),
  );
  make(
    root,
    'p',
    'hint',
    'Förstavalet får plats först. Övriga delar lika på resten. Ange lager för lägsta nivån. Tomma högre nivåer visas som behov att kontrollera.',
  );
  make(root, 'aside').id = 'summary';
  for (const key of plan.selected) {
    const list = roster[key],
      merc = key[0] === 'A',
      group = groupFor(key);
    const levels = [...new Set(list.map((r) => r[0]))].reverse();
    let range = (plan.ranges[key] ??= {
      low: merc ? 5 : Math.max(levels[0], 4),
      high: merc ? 9 : Math.max(levels[0], 6),
      want: '',
    });
    let section = make(root, 'section'),
      bar = make(section, 'div', 'bar');
    make(bar, 'h2', '', nameOf(key));
    make(bar, 'button', '', 'Öppna lager').onclick = () => {
      page.stockKey = key;
      state.view = 1;
      render();
    };
    let form = make(section, 'div', 'controls form'),
      opts = levels.map((l) => [l, (merc ? 'T' : key[0]) + l]);
    selectIn(form, 'Från', opts, range.low, (v) => {
      range.low = +v;
      range.high = Math.max(range.low, range.high);
      range.want = '';
    });
    selectIn(
      form,
      'Till',
      opts.filter((o) => o[0] >= range.low),
      range.high,
      (v) => (range.high = +v),
    );
    if (!merc) {
      let item = group.items[list.findIndex((r) => r[0] === range.low)];
      field(
        form,
        'Jag har ' + key[0] + range.low,
        item.have,
        (v) => (item.have = v),
        'Ange antal',
      );
      field(form, 'Ta högst', range.want, (v) => (range.want = v), 'Auto');
    } else
      make(
        section,
        'footer',
        '',
        'Alla Mercs med positivt lager i intervallet ingår.',
      );
    make(section, 'div').id = 'result' + keys.indexOf(key);
  }
  save();
  calculatePlan();
}
// Begränsa varje känt lager med vald risk innan prioritet och kapacitet tillämpas.
function calculatePlan() {
  const cap = number(page.caps[page.mode]),
    risk = number(state.risk, true),
    plan = page.plan;
  const summary = $('summary');
  summary.replaceChildren();
  let selected = [...plan.selected].sort(
    (a, b) => Number(b === plan.priority) - Number(a === plan.priority),
  );
  for (let k of selected) $('result' + keys.indexOf(k)).replaceChildren();
  if (!selected.length) {
    summary.textContent = 'Välj truppslag.';
    return;
  }
  if (!(cap > 0 && risk > 0 && risk <= 100)) {
    summary.textContent = 'Ange kapacitet och en risk över 0 och högst 100 %.';
    return;
  }
  let left = cap,
    total = 0,
    unknown = false,
    partial = false;
  for (const [index, key] of selected.entries()) {
    let output = $('result' + keys.indexOf(key)),
      range = plan.ranges[key],
      group = groupFor(key),
      rows = [],
      problem = '';
    let budget =
      key === plan.priority
        ? left
        : Math.ceil(left / (selected.length - index));
    roster[key].forEach((r, j) => {
      let [level, n, s, cost] = r,
        item = group.items[j],
        known = !!item.have.trim(),
        have = known ? number(item.have) : Infinity;
      if (
        level < range.low ||
        level > range.high ||
        (key[0] === 'A' && (!known || have === 0))
      )
        return;
      if (!known && level === range.low && key[0] !== 'A')
        problem = 'Fyll i hur många du har på lägsta nivån.';
      let limit = known
        ? Math.floor((have * Math.round(risk * 10000)) / 1000000)
        : Infinity;
      if (level === range.low && range.want.trim())
        limit = Math.min(limit, number(range.want));
      if (!(number(item.s, true) > 0 && limit >= 0))
        problem = 'Kontrollera lager, Strength och maxantal.';
      rows.unshift({
        title: unitName(key, r),
        s: number(item.s, true),
        have: limit,
        known,
        cost: page.mode ? cost : 1,
      });
    });
    if (problem || !rows.length) {
      make(
        output,
        'footer',
        '',
        problem || 'Ange lager för minst en Merc inom intervallet.',
      );
      partial = true;
      continue;
    }
    let { result, used } = stack(rows, budget);
    left -= used;
    let h = make(output, 'div', 'line');
    for (let label of ['Nivå', 'Ta med', 'Strength totalt'])
      make(h, 'small', '', label);
    for (let r of result) {
      let line = make(output, 'div', 'line' + (r.bound ? ' bound' : ''));
      let name = make(line, 'span', '', r.title);
      if (r.bound) make(name, 'small', '', 'Begränsar');
      if (!r.known && r.n) {
        make(name, 'small', '', 'Kontrollera lager');
        unknown = true;
      }
      make(line, 'b', '', fmt(r.n));
      make(line, 'span', '', fmt(r.n * r.s));
    }
    let count = result.reduce((a, r) => a + r.n, 0);
    total += count;
    make(
      output,
      'footer',
      '',
      !budget
        ? 'Ingen kapacitet kvar'
        : !count
          ? 'Inga enheter ryms. Kontrollera lager och risk.'
          : fmt(used) +
            ' av ' +
            fmt(budget) +
            ' ' +
            (page.mode ? resources[state.tab] : 'platser'),
    );
    let line = make(summary, 'div');
    make(line, 'span', '', nameOf(key));
    make(line, 'b', '', fmt(count) + ' st');
  }
  make(summary, 'hr');
  make(
    summary,
    'strong',
    '',
    fmt(total) +
      ' enheter · ' +
      fmt(left) +
      ' ' +
      (page.mode ? resources[state.tab] : 'platser') +
      ' kvar',
  );
  if (partial)
    make(summary, 'div', '', 'Ofullständig plan. Fyll i uppgifterna nedan.');
  if (unknown)
    make(
      summary,
      'div',
      '',
      'Preliminärt behov. Kontrollera okända saldon före marsch.',
    );
}
