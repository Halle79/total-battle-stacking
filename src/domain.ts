import { z } from "zod";
import data from "./units.json" with { type: "json" };

// En enda identitet per lagerrad, även när två Mercs har samma nivå.
export const resources = ["Leadership", "Dominance", "Authority"];
export const catalog = Object.entries(data).flatMap(([group, rows]) =>
  rows.map(([level, name, strength, cost], index) => ({
    id: group + ":" + index,
    group,
    level: +level,
    name: String(name),
    strength: +strength,
    cost: +cost,
    pool: group.startsWith("M ") ? 1 : group.startsWith("A ") ? 2 : 0,
    tier: (group.startsWith("A ") ? "T" : group[0]) + level,
  })),
);
export type Unit = (typeof catalog)[number];
export const groups = [...new Set(catalog.map((u) => u.group))];
const count = z.number().int().min(0).max(999999999);
const stats = z.record(z.string().max(64), z.number().positive().max(1e9));
export const config = z.object({
  caps: z.array(count).length(3),
  reserve: count,
  monsterPct: z.number().int().min(0).max(100).optional(),
  selected: z
    .array(z.string())
    .max(250)
    .refine(
      (a) =>
        a.every((id) => catalog.some((u) => u.id === id)) &&
        new Set(a).size === a.length,
    ),
  priority: z.string().max(60),
  strategy: z.enum(["balanced", "protect", "power"]),
  risk: z.number().int().min(1).max(100),
  gap: z.number().min(0).max(50),
  captain: z.string().max(48),
  epic: z.string().max(48),
});
export type Config = z.infer<typeof config>;
export const schema = z.object({
  plan: config,
  // Endast små lokala porträtt. Äldre säkerhetskopior saknar fältet.
  portraits: z
    .record(
      z.string().max(64),
      z
        .string()
        .max(4200)
        .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/),
    )
    .default({}),
  cityNames: z
    .record(z.string().regex(/^[0-9]-[0-9a-g]{108}$/), z.string().max(64))
    .default({}),
  stock: z.record(z.string().max(64), count),
  strength: stats,
  hp: stats,
  profiles: z
    .array(z.object({ name: z.string().min(1).max(48), plan: config }))
    .max(30),
  reports: z
    .array(
      z.object({
        target: z.string().max(100),
        sent: count,
        loss: count,
        damage: z.number().min(0).max(Number.MAX_SAFE_INTEGER),
        date: z.string().max(48),
      }),
    )
    .max(200),
});
export type Book = z.infer<typeof schema>;
export function initial(): Book {
  return {
    cityNames: {},
    portraits: {},
    stock: {},
    strength: {},
    hp: {},
    profiles: [],
    reports: [],
    plan: {
      caps: [0, 0, 0],
      reserve: 0,
      priority: "",
      risk: 100,
      gap: 1,
      epic: "",
      captain: "",
      strategy: "balanced",
      selected: catalog
        .filter(
          (u) =>
            ["G Mounted", "G Archers"].includes(u.group) &&
            u.level >= 3 &&
            u.level <= 6,
        )
        .map((u) => u.id),
    },
  };
}
export function example() {
  const book = initial();
  book.plan.caps = [25000, 0, 0];
  for (const u of catalog.filter((u) => book.plan.selected.includes(u.id)))
    book.stock[u.id] =
      u.level === 3 ? (u.group === "G Mounted" ? 8000 : 7000) : 5000;
  return book;
}

export type Row = Unit & {
  max: number;
  power: number;
  health: number;
  qty: number;
};
export type Allocation = { rows: Row[]; used: number };

// Gemensamt styrkemål i balanserat läge. För Guardsmen räknas uppåt från lägsta nivå.
// Skyddsläget kräver användarens verkliga HP. Varje högre rad får en lägre HP-gräns.
function allocate(rows: Row[], budget: number, p: Config): Allocation {
  const result = rows.map((r) => ({ ...r, qty: 0 }));
  let left = budget;
  if (p.strategy === "power") {
    // Girig uppskattning per resursenhet, inte en simulering av striden.
    for (const r of [...result].sort(
      (a, b) => b.power / b.cost - a.power / a.cost,
    )) {
      r.qty = Math.min(r.max, Math.floor(left / r.cost));
      left -= r.qty * r.cost;
    }
  } else {
    const protect = p.strategy === "protect";
    if (protect && rows.some((r) => !r.health))
      return { rows: result, used: 0 };
    const candidate = (n: number) => {
      let prev = n * rows[0].health;
      return rows.map((r, i) => {
        if (!i) return n;
        const qty = protect
          ? Math.floor(prev / (1 + p.gap / 100) / r.health)
          : Math.floor((n * rows[0].power) / r.power + 1e-9);
        prev = qty * r.health;
        return qty;
      });
    };
    let lo = 0,
      hi = Math.min(rows[0].max, Math.floor(budget / rows[0].cost));
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2),
        q = candidate(mid);
      if (
        q.every((v, i) => v <= rows[i].max) &&
        q.reduce((s, n, i) => s + n * rows[i].cost, 0) <= budget
      )
        lo = mid;
      else hi = mid - 1;
    }
    const q = candidate(lo);
    if (q.every((n) => n > 0))
      result.forEach((r, i) => {
        r.qty = q[i];
        left -= r.qty * r.cost;
      });
  }
  return { rows: result, used: budget - left };
}
// Urval från en gammal profil eller länk är aldrig ett lagersaldo.
// Kontrollera aktuellt lager innan grupperna får dela på kapaciteten.
export function inStock(book: Book, id: string): boolean {
  const count = book.stock[id];
  return Number.isSafeInteger(count) && count > 0;
}

export function planMarch(b: Book) {
  const p = b.plan;
  return resources.map((label, pool) => {
    const budget =
      pool === 1
        ? Math.floor((p.caps[1] * (p.monsterPct ?? 100)) / 100)
        : Math.max(0, p.caps[pool] - (pool === 0 ? p.reserve : 0));
    const rows: Row[] = catalog
      .filter(
        (u) => u.pool === pool && p.selected.includes(u.id) && inStock(b, u.id),
      )
      .map((u) => ({
        ...u,
        max: Math.floor((b.stock[u.id] * p.risk) / 100),
        power: b.strength[u.id] ?? u.strength,
        health: b.hp[u.id] ?? 0,
        qty: 0,
      }))
      .filter((row) => row.max > 0);
    const queues = groups
      .map((group) =>
        rows
          .filter((r) => r.group === group)
          .sort((a, b) => a.level - b.level || a.power - b.power),
      )
      .filter((a) => a.length);
    // Begränsade grupper behandlas tidigt så deras överskott går vidare.
    const sorted = queues
      .map((q) => ({ q, limit: allocate(q, budget, p).used }))
      .sort(
        (a, b) =>
          Number(b.q[0].group === p.priority) -
            Number(a.q[0].group === p.priority) || a.limit - b.limit,
      );
    let remaining = budget;
    const planned = sorted.flatMap(({ q }, i) => {
      const share =
        q[0].group === p.priority
          ? remaining
          : Math.ceil(remaining / (sorted.length - i));
      const result = allocate(q, share, p);
      remaining -= result.used;
      return result.rows;
    });
    return {
      label,
      budget,
      remaining,
      used: budget - remaining,
      rows: planned.sort(
        (a, b) => b.level - a.level || a.group.localeCompare(b.group),
      ),
    };
  });
}

// Utgå från två faktiska lagernivåer, även om en mellannivå saknas.
export function topTiers(book: Book) {
  const stock = catalog.filter((u) => inStock(book, u.id));
  const levels = [
    ...new Set(
      stock.filter((u) => u.group.startsWith("G ")).map((u) => u.level),
    ),
  ]
    .sort((a, b) => b - a)
    .slice(0, 2);
  const selected = stock
    .filter(
      (u) =>
        u.pool === 2 || (!u.group.startsWith("E ") && levels.includes(u.level)),
    )
    .map((u) => u.id);
  return { levels, selected };
}

// Sortering påverkar bara presentationen och urklippet.
export function sortRows(rows: Row[], byType: boolean) {
  return byType
    ? [...rows].sort(
        (a, b) => a.group.localeCompare(b.group) || b.level - a.level,
      )
    : rows;
}
