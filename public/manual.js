// Fristående jämförelse mot ett känt antal på den översta nivån.

const $ = (id) => document.getElementById(id),
  kind = $('kind'),
  tier = $('tier'),
  qty = $('qty'),
  rows = $('rows'),
  add = $('add');
for (let i = 10; i >= 2; i--) tier.add(new Option(i, i));
let data = {},
  d;
try {
  data = JSON.parse(localStorage.tbStack4 || '{}');
} catch {}
function load() {
  d = data[kind.value] ??= { top: 6, n: '100', levels: [6, 5, 4], values: {} };
  if (kind.selectedIndex === 3) {
    d.top = Math.max(5, d.top);
    d.levels = d.levels.filter((l) => l >= 5);
    if (!d.levels.length) d.levels = [d.top];
  }
  for (let o of tier.options)
    o.disabled = kind.selectedIndex === 3 && +o.value < 5;
  tier.value = d.top;
  qty.value = d.n;
  render();
}
function render() {
  rows.replaceChildren();
  for (let l of d.levels) {
    let r = document.createElement('div');
    r.className = 'row';
    r.innerHTML =
      '<strong></strong><input inputmode="decimal" placeholder="Ange"><b></b><span></span><button>×</button>';
    let [label, input, count, total, remove] = r.children;
    label.textContent = 'Nivå ' + l;
    input.value = d.values[l] ?? base(kind.selectedIndex, l);
    input.ariaLabel = 'Strength nivå ' + l;
    input.oninput = () => {
      d.values[l] = input.value;
      calc();
    };
    remove.hidden = l === d.top;
    remove.ariaLabel = 'Ta bort nivå ' + l;
    remove.onclick = () => {
      d.levels = d.levels.filter((x) => x !== l);
      render();
    };
    rows.append(r);
  }
  add.hidden = d.levels.length === d.top - (kind.selectedIndex === 3 ? 4 : 0);
  calc();
}
function num(s) {
  s = s.replace(/\s/g, '').replace(',', '.');
  return /^\d+([.]\d{1,4})?$/.test(s) && +s <= 1e12
    ? BigInt(Math.round(+s * 10000))
    : 0n;
}
function needed(target, s) {
  return (target + s - 1n) / s;
}
function fmt(v) {
  return v.toLocaleString('sv-SE');
}
function calc() {
  try {
    localStorage.tbStack4 = JSON.stringify(data);
  } catch {}
  let n = /^\d{1,12}$/.test(d.n.replace(/\s/g, ''))
    ? BigInt(d.n.replace(/\s/g, ''))
    : 0n;
  let target = n * num(d.values[d.top] ?? base(kind.selectedIndex, d.top)),
    sum = 0n,
    bad = false;
  for (let r of rows.children) {
    let [, input, count, total] = r.children,
      s = num(input.value);
    let amount = s && target ? needed(target, s) : 0n;
    sum += amount;
    let invalid = input.value && !s;
    bad ||= !!invalid;
    count.textContent = invalid ? 'Fel' : amount ? fmt(amount) : '–';
    let t = amount * s;
    total.textContent = t
      ? fmt(t / 10000n) +
        (t % 10000n
          ? ',' +
            String(t % 10000n)
              .padStart(4, '0')
              .replace(/0+$/, '')
          : '')
      : '–';
  }
  $('sum').textContent = !n
    ? 'Ange heltal över 0'
    : bad
      ? 'Kontrollera Strength'
      : sum
        ? fmt(sum)
        : '–';
}
qty.oninput = () => {
  d.n = qty.value;
  calc();
};
tier.onchange = () => {
  d.top = +tier.value;
  d.levels = Array.from(
    {
      length: Math.min(
        d.top - (kind.selectedIndex === 3 ? 4 : 0),
        d.levels.length,
      ),
    },
    (_, i) => d.top - i,
  );
  render();
};
kind.onchange = load;
add.onclick = () => {
  let l = d.top - 1;
  while (d.levels.includes(l)) l--;
  d.levels.push(l);
  d.levels.sort((a, b) => b - a);
  render();
  rows.children[d.levels.indexOf(l)].querySelector('input').focus();
};
$('clearBtn').onclick = () => {
  d.values = {};
  render();
  rows.querySelector('input').focus();
};
document.onfocusin = (e) => {
  if (e.target.tagName === 'INPUT') e.target.select();
};
load();
