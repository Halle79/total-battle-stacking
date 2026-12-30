// Equal strength per selected row, with a hard upper bound from inventory.
function stack(rows, budget) {
  const rate = rows.reduce((a, r) => a + r.cost / r.s, 0);
  const ceiling = Math.min(...rows.map((r) => r.have * r.s));
  const target = Math.min(budget / rate, ceiling);
  let left = budget;
  const result = rows.map((r) => {
    const exact = target / r.s;
    const n = Math.min(r.have, Math.floor(exact), Math.floor(left / r.cost));
    left -= n * r.cost;
    return {
      ...r,
      n,
      rest: exact - n,
      bound: ceiling <= budget / rate && r.have * r.s === ceiling,
    };
  });
  for (const r of [...result].sort((a, b) => b.rest - a.rest)) {
    if (
      r.rest > 0 &&
      r.cost <= left &&
      r.n < r.have &&
      (r.n + 1) * r.s <= ceiling + 1e-8
    ) {
      r.n++;
      left -= r.cost;
    }
  }
  return { result, used: budget - left };
}
