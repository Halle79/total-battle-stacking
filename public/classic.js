// Den ursprungliga kalkylatorn har manuella kryssrutor för varje nivå.
function classic() {
  let t = state.tab;
  page = state.pages[t];
  views = [];
  for (let id of ['tabs', 'choices', 'cards', 'mode']) $(id).replaceChildren();
  titles.forEach(
    (name, i) =>
      (make($('tabs'), 'button', i === t ? 'on' : '', name).onclick = () => {
        state.tab = i;
        render();
      }),
  );
  $('title').textContent = ['Armé', 'Monsters', 'Mercs'][t];
  $('resource').textContent = page.mode
    ? 'Max ' + resources[t]
    : 'Max antal soldater';
  $('cap').value = page.caps[page.mode];
  $('mode').add(new Option('Soldater', 0));
  $('mode').add(new Option(resources[t], 1));
  $('mode').value = page.mode;
  for (let prefix of ['GSE', 'M', ''][t]) {
    make($('choices'), 'small', '', labels[prefix]);
    let options = make($('choices'), 'div', 'options');
    for (let key of keys.filter((k) => k[0] === prefix)) {
      let label = make(options, 'label', 'pick'),
        box = make(label, 'input');
      box.type = 'checkbox';
      box.checked = page.chosen.includes(key);
      label.append(key.slice(2));
      box.onchange = () => {
        if (box.checked) page.chosen.push(key);
        else page.chosen = page.chosen.filter((k) => k !== key);
        render();
      };
    }
  }
  page.chosen.forEach((key) => {
    const list = roster[key],
      prefix = key[0],
      merc = prefix === 'A',
      name = merc ? 'Mercs' : labels[prefix] + ' · ' + key.slice(2);
    let top = merc ? 9 : 6;
    let group = (page.groups[key] ??= {
      top,
      items: list.map(([l, n, s]) => ({
        s: String(s),
        have: '',
        on: !merc && l <= top && l >= top - 1,
      })),
    });
    let section = make($('cards'), 'section'),
      bar = make(section, 'div', 'bar');
    make(bar, 'h2', '', name);
    let select = make(bar, 'select');
    select.ariaLabel = 'Högsta nivå för ' + name;
    for (let l of new Set(list.map((r) => r[0])))
      select.add(new Option('Max ' + (merc ? '' : prefix) + l, l));
    select.value = group.top;
    select.onchange = () => {
      group.top = +select.value;
      if (!merc && !group.edited)
        group.items.forEach(
          (item, j) =>
            (item.on = list[j][0] <= group.top && list[j][0] >= group.top - 1),
        );
      render();
    };
    make(bar, 'button', '', 'Återställ styrka').onclick = () => {
      group.items.forEach((it, j) => (it.s = String(list[j][2])));
      render();
    };
    let filter;
    if (merc) {
      filter = make(bar, 'input');
      filter.placeholder = 'Sök bland Mercs';
      filter.type = 'search';
      filter.ariaLabel = 'Sök Mercs';
    }
    let header = make(section, 'div', 'row head');
    for (let h of ['Enhet', 'Strength', 'Jag har', 'Ta med'])
      make(header, 'span', '', h);
    let rows = [];
    list.forEach(([l, n, s, cost], j) => {
      if (l > group.top) return;
      let item = group.items[j],
        row = make(section, 'div', 'row'),
        label = make(row, 'label'),
        check = make(label, 'input');
      check.type = 'checkbox';
      check.checked = item.on;
      let title = (merc ? 'T' : prefix) + l + (prefix === 'G' ? '' : ' ' + n);
      label.append(title);
      make(label, 'small', '', cost + ' ' + resources[t]);
      check.onchange = () => {
        group.edited = true;
        item.on = check.checked;
        calc();
      };
      for (let field of ['s', 'have']) {
        let input = make(row, 'input');
        input.ariaLabel =
          name + ' ' + title + (field === 's' ? ' Strength' : ' lager');
        input.inputMode = field === 's' ? 'decimal' : 'numeric';
        input.value = item[field];
        input.placeholder = field === 's' ? String(s) : '∞';
        input.oninput = () => {
          item[field] = input.value;
          group.edited = true;
          if (input.value.trim()) item.on = check.checked = true;
          calc();
        };
      }
      let out = make(row, 'b');
      rows.push({ row, item, cost, title, out });
    });
    if (filter)
      filter.oninput = () =>
        rows.forEach(
          (r) =>
            (r.row.style.display = r.title
              .toLowerCase()
              .includes(filter.value.toLowerCase())
              ? ''
              : 'none'),
        );
    views.push({ name, rows, foot: make(section, 'footer') });
  });
  calc();
}
// Dela kapaciteten lika och uppdatera antalet på alla markerade rader.
function calc() {
  try {
    localStorage.tbMarch5 = JSON.stringify(state);
  } catch {}
  let cap = number($('cap').value),
    report = $('report'),
    used = 0,
    count = 0,
    problems = [];
  report.replaceChildren();
  let unit = page.mode ? resources[state.tab] : 'platser';
  views.forEach(({ name, rows, foot }, i) => {
    let budget =
      Math.floor(cap / views.length) + Number(i < cap % views.length);
    let active = [];
    for (let r of rows) {
      r.row.className = r.item.on ? 'row' : 'row muted';
      r.out.textContent = '–';
      if (!r.item.on) continue;
      active.push({
        ...r,
        s: number(r.item.s, true),
        have: r.item.have.trim() ? number(r.item.have) : Infinity,
        cost: page.mode ? r.cost : 1,
      });
    }
    let error = !active.length
      ? 'Välj minst en rad'
      : active.some((r) => !(r.s > 0 && r.have >= 0))
        ? 'Kontrollera Strength och lager'
        : '';
    foot.textContent = error;
    if (error) {
      problems.push(name + ' · ' + error);
      return;
    }
    if (!(cap > 0)) return;
    let plan = stack(active, budget),
      qty = 0,
      bound = [];
    for (let r of plan.result) {
      r.out.textContent = fmt(r.n);
      qty += r.n;
      if (r.bound) {
        r.row.classList.add('bound');
        bound.push(r.title);
        make(r.out, 'small', '', 'Styr');
      }
    }
    used += plan.used;
    count += qty;
    foot.textContent =
      fmt(qty) +
      ' st · ' +
      fmt(plan.used) +
      ' / ' +
      fmt(budget) +
      ' ' +
      unit +
      (bound.length ? ' · Lagergräns ' + bound.join(', ') : '');
    let line = make(report, 'div');
    make(line, 'span', '', name);
    make(line, 'b', '', fmt(qty) + ' st');
  });
  if (!(cap > 0)) report.append('Ange ett positivt heltal för kapaciteten.');
  else if (!views.length) report.append('Välj truppslag ovan.');
  else if (problems.length) report.append(problems.join(' / '));
  else {
    make(report, 'hr');
    let line = make(report, 'div');
    make(line, 'strong', '', fmt(count) + ' enheter');
    make(line, 'strong', '', fmt(cap - used) + ' ' + unit + ' kvar');
  }
}
$('cap').oninput = () => {
  page.caps[page.mode] = $('cap').value;
  calc();
};
$('mode').onchange = () => {
  page.mode = +$('mode').value;
  render();
};
document.onfocusin = (e) => {
  if (e.target.type === 'text') e.target.select();
};
