// Gemensamma HTML-kontroller. Inmatade värden skrivs som text, aldrig som HTML.
function make(parent, tag, cls = '', text = '') {
  let el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  parent.append(el);
  return el;
}
function number(v, decimal = false) {
  // Godta även spelets engelska tusentalsavgränsare i heltalsfält.
  const raw = v.replace(/\s/g, "");
  if (!decimal && /^\d{1,3}(,\d{3})+$/.test(raw)) return number(raw.replaceAll(",", ""));
  const s = raw.replace(",", ".");
  return (decimal ? /^\d{1,12}(\.\d{1,4})?$/ : /^\d{1,12}$/).test(s)
    ? Number(s)
    : NaN;
}
function selectIn(parent, title, opts, value, change) {
  const label = make(parent, 'label', '', title),
    select = make(label, 'select');
  opts.forEach(([id, name]) => select.add(new Option(name, id)));
  select.value = value;
  select.onchange = () => {
    change(select.value);
    render();
  };
  return select;
}
// Uppdatera bara resultatet medan användaren skriver så att markören stannar i fältet.
function field(parent, title, value, fn, placeholder = '', text = false) {
  const input = make(make(parent, 'label', '', title), 'input');
  input.value = value;
  input.placeholder = placeholder;
  input.inputMode = text ? 'text' : 'numeric';
  input.oninput = () => {
    fn(input.value);
    save();
    if (state.view === 0) calculatePlan();
    if (state.view === 3) updateQuick();
  };
  return input;
}
