// Beräkningen är fristående från webbläsaren. Raderna är ordnade från lägsta till högsta nivå.
// En styrka sparas som ett heltal i tiotusendelar så att divisionen aldrig avrundar uppåt.
function formation(rows, capacity = Infinity) {
  const power = rows.map((row) => BigInt(Math.round(row.strength * 10000)));
  const baseCount = rows[0].stock;

  // Antalet på basnivån bestämmer målet. Ingen högre nivå får överskrida den styrkan.
  function candidate(base) {
    const target = BigInt(base) * power[0];
    const counts = power.map((value) => Number(target / value));
    const cost = counts.reduce((sum, n, i) => sum + n * rows[i].cost, 0);
    return { counts, cost };
  }
  const full = candidate(baseCount);
  const shortages = rows.filter((row, i) => full.counts[i] > row.stock);
  // Om basnivån är för stor, sök största möjliga heltal som ryms både i lagret och i marschen.
  let low = 0,
    high = rows.some((row) => row.stock === 0) ? 0 : baseCount;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const test = candidate(mid);
    if (
      test.cost <= capacity &&
      test.counts.every((n, i) => n <= rows[i].stock)
    )
      low = mid;
    else high = mid - 1;
  }
  // En komplett kombination ska innehålla varje vald nivå.
  const best = candidate(low);
  return {
    ...(best.counts.includes(0) ? candidate(0) : best),
    full,
    shortages,
  };
}

// Prioriterat truppslag får första valet. Dela sedan resten lika.
// När ett truppslag når sitt lagertak fördelas överskottet på de andra.
function planGuards(groups, capacity, priority) {
  const plans = new Map();
  let remaining = capacity;
  const queue = groups.map((group) => ({
    ...group,
    max: formation(group.rows).cost,
  }));
  queue.sort(
    (a, b) =>
      Number(b.key === priority) - Number(a.key === priority) || a.max - b.max,
  );
  queue.forEach(({ key, rows }, index) => {
    const share =
      key === priority
        ? remaining
        : Math.ceil(remaining / (queue.length - index));
    const result = formation(rows, share);
    plans.set(key, result);
    remaining -= result.cost;
  });
  return { plans, remaining };
}
