// Lagret sparas per truppslag. Ett tomt fält och en nolla har olika betydelser.
function inventoryView(root, available, plan) {
  imageImport(root, available);
  let key = page.stockKey ?? available[0];
  selectIn(
    root,
    'Truppslag',
    available.map((k) => [k, nameOf(k)]),
    key,
    (v) => (page.stockKey = v),
  );
  make(
    root,
    'p',
    'hint',
    'Ange ditt totala innehav. Tomt betyder okänt. Skriv 0 om du saknar en nivå. Lagret sparas på den här enheten.',
  );
  const box = make(root, 'section'),
    group = groupFor(key);
  let head = make(box, 'div', 'line');
  for (let h of ['Enhet', 'Strength', 'Jag har']) make(head, 'small', '', h);
  roster[key].forEach((r, j) => {
    const row = make(box, 'div', 'line'),
      item = group.items[j];
    make(row, 'span', '', unitName(key, r));
    for (let a of ['s', 'have']) {
      let input = make(row, 'input');
      input.ariaLabel = unitName(key, r) + (a === 's' ? ' Strength' : ' lager');
      input.inputMode = a === 's' ? 'decimal' : 'numeric';
      input.value = item[a];
      input.placeholder = a === 's' ? String(r[2]) : '–';
      input.oninput = () => {
        item[a] = input.value;
        save();
        input.style.borderColor =
          (!input.value.trim() && a === 'have') ||
          number(input.value, a === 's') >= (a === 's' ? 0.0001 : 0)
            ? ''
            : '#fc8567';
      };
    }
  });
  make(root, 'button', 'on', 'Planera med ' + nameOf(key)).onclick = () => {
    if (!plan.selected.includes(key)) plan.selected.push(key);
    plan.priority = key;
    state.view = 0;
    render();
  };
  save();
  return;
}
