// Växla vy utan att ladda om sidan. Körs sist när data och alla vyer är inlästa.
function render() {
  if (state.view === 3) state.tab = 0;
  classic();
  $('tabs').hidden = state.view === 3;
  $('tools').replaceChildren();
  [3, 0, 1, 2].forEach(
    (i) =>
      (make(
        $('tools'),
        'button',
        state.view === i ? 'on' : '',
        modes[i],
      ).onclick = () => {
        state.view = i;
        render();
      }),
  );
  $('classic').hidden = state.view !== 2;
  let root = $('extra');
  root.replaceChildren();
  if (state.view === 2) return;
  $('tabs').children[0].textContent = 'Armé';
  $('title').textContent = modes[state.view];
  make(root, 'small').id = 'warning';
  if (state.view === 3) return quickView(root);
  const available = keys.filter((k) =>
    ['GSE', 'M', 'A'][state.tab].includes(k[0]),
  );
  page.plan ??= {
    selected: [available[0]],
    priority: available[0],
    ranges: {},
  };
  let plan = page.plan;
  if (state.view === 1) return inventoryView(root, available, plan);
  epicView(root, available, plan);
}
render();
