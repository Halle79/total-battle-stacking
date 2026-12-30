// Appens gemensamma tillstånd. Behåll nyckeln tbMarch5 så att tidigare lager följer med.
// Varje resurstyp har en egen sida. Index 0 är alltid armén.
// Vid första starten flyttas äldre Guardsmen-värden till det nya formatet.
const $ = (id) => document.getElementById(id),
  fmt = (n) => n.toLocaleString('sv-SE');
const titles = ['Guardsmen', 'Monsters', 'Mercs'],
  resources = ['Leadership', 'Dominance', 'Authority'];
const labels = {
  G: 'Guardsmen',
  S: 'Specialists',
  E: 'Engineers',
  M: 'Monsters',
  A: 'Mercs',
};
const keys = [
  ...guardNames.map((n) => 'G ' + n),
  ...Object.keys(roster).filter((k) => k[0] !== 'G'),
];
let state, old;
try {
  state = JSON.parse(localStorage.tbMarch5);
} catch {}
try {
  old = JSON.parse(localStorage.tbMarch1);
} catch {}
if (!state) {
  state = {
    tab: 0,
    pages: resources.map((r, i) => ({
      mode: 1,
      caps: [i ? '' : (old?.cap ?? '25000'), ''],
      chosen: i === 2 ? ['A Mercs'] : [],
      groups: {},
    })),
  };
  if (old)
    for (let i of old.order) {
      let g = old.groups[i],
        key = 'G ' + guardNames[i];
      state.pages[0].chosen.push(key);
      state.pages[0].groups[key] = {
        top: Math.min(9, g.top),
        items: roster[key].map(([l, n, s]) => ({
          on: g.enabled?.[l] ?? !!g.values[l],
          s: g.values[l] || String(s),
          have: '',
        })),
      };
    }
}
let page, views;
const modes = ['Epic-plan', 'Mitt lager', 'Kalkylator', 'Snabbval'];
if (!state.quick) state.view = 3;
state.risk ??= '100';
state.epic ??= '';
// Samma objekt används av alla vyer. En ändring i snabbval syns därför även i lagret.
function groupFor(key) {
  return (page.groups[key] ??= {
    top: 6,
    items: roster[key].map(([l, n, s]) => ({
      s: String(s),
      have: '',
      on: l === 5 || l === 6,
    })),
  });
}
function nameOf(key) {
  return key[0] === 'A' ? 'Mercs' : labels[key[0]] + ' · ' + key.slice(2);
}
function unitName(key, row) {
  return (key[0] === 'A' ? 'T' : key[0]) + row[0] + ' ' + row[1];
}
function save() {
  try {
    localStorage.tbMarch5 = JSON.stringify(state);
  } catch {
    $('warning').textContent = 'Lokal lagring är blockerad.';
  }
}
