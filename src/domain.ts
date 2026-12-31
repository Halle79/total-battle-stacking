import { z } from "zod";
import data from "./units.json" with { type: "json" };

// Grundvärden för HP: 3 × Strength, men 6 × för belägringsvapen.
// Kontrollerat mot totalbattlewiki.com/troops (alla fem trupptabeller) 2026-12-31.
const siege = ["Scorpion", "Trebuchet", "Palintone", "Ariel"];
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
    hp:
      +strength *
      (group === "E Siege" ||
      (group === "A Mercs" && siege.includes(String(name)))
        ? 6
        : 3),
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
  // Saknas i äldre profiler och länkar.
  shield: z.boolean().optional(),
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
  // Lagret tar slut innan stacken når samma mål som de andra.
  short: boolean;
  // Antal för full Leadership om lagret räckte. Saknas för övriga resurser.
  ideal?: number;
};
export type Allocation = { rows: Row[]; used: number };

// Girig uppskattning per resursenhet, inte en simulering av striden.
function fillByPower(rows: Row[], budget: number): Allocation {
  const result = rows.map((r) => ({ ...r, qty: 0 }));
  let left = budget;
  for (const r of [...result].sort(
    (a, b) => b.power / b.cost - a.power / a.cost,
  )) {
    r.qty = Math.min(r.max, Math.floor(left / r.cost));
    left -= r.qty * r.cost;
  }
  return { rows: result, used: budget - left };
}

// Ett gemensamt mål för alla stackar i samma resurs, oavsett trupptyp och nivå.
// Balanserat: lika mycket Strength per stack. Skydd: lägre nivåer får mer HP,
// eftersom fienden slår mot stacken med mest HP först.
// strict: förhållandet mellan nivåerna är låst, så den svagaste nivån är alltid flest.
// Lagret av den knappaste truppen begränsar då alla. Används för Leadership.
// Annars skickas en för liten stack hel och resten delar på platsen.
function fillEvenly(
  rows: Row[],
  budget: number,
  p: Config,
  maxHealth: number,
  strict: boolean,
): Allocation {
  const protect = p.strategy === "protect";
  const value = (r: Row) => (protect ? r.health : r.power);
  const order = [...rows].sort((a, b) => a.level - b.level);
  const fill = (target: number) => {
    let level = 0,
      limit = target,
      next = target;
    return order.map((r) => {
      if (protect && r.level !== level) {
        limit = level ? next / (1 + p.gap / 100) : target;
        next = limit;
        level = r.level;
      }
      const wanted = Math.floor(
        Math.min(limit / value(r), maxHealth / r.health) + 1e-9,
      );
      const short = strict ? wanted > r.max : wanted >= r.max;
      const qty = short ? r.max : wanted;
      // En stack som lagret begränsar får inte krympa nivåerna ovanför.
      if (protect && !short) next = Math.min(next, qty * r.health);
      return { ...r, qty, short };
    });
  };
  const cost = (list: Row[]) => list.reduce((s, r) => s + r.qty * r.cost, 0);
  // Högre nivåer får ett lägre mål i skyddsläget, så taket räknas upp med marginalen.
  let lo = 0,
    hi = Math.ceil(
      Math.max(0, ...rows.map((r) => (r.max + 1) * value(r))) *
        (protect ? (1 + p.gap / 100) ** 9 : 1),
    );
  while (lo < hi) {
    const mid = lo + Math.ceil((hi - lo) / 2);
    const list = fill(mid);
    if (cost(list) <= budget && !(strict && list.some((r) => r.short)))
      lo = mid;
    else hi = mid - 1;
  }
  const result = fill(lo);
  let left = budget - cost(result);
  // Avrundningen lämnar några poäng. Ge högst en extra soldat per stack.
  if (!protect)
    for (const r of [...result].sort(
      (a, b) => a.qty * a.power - b.qty * b.power,
    ))
      if (
        r.qty > 0 &&
        r.qty < r.max &&
        r.cost <= left &&
        (r.qty + 1) * r.health <= maxHealth
      ) {
        r.qty++;
        left -= r.cost;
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
  // HP-taket för monster och legosoldater när trupperna ska ta de första slagen.
  let shield = Infinity;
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
        health: b.hp[u.id] ?? u.hp,
        qty: 0,
        short: false,
      }))
      .filter((row) => row.max > 0);
    let remaining = budget;
    const take = (a: Allocation) => {
      remaining -= a.used;
      return a.rows;
    };
    const first = rows.filter((r) => r.group === p.priority);
    const rest = rows.filter((r) => r.group !== p.priority);
    let planned: Row[];
    if (p.strategy === "power") {
      // Begränsade grupper behandlas tidigt så deras överskott går vidare.
      const queues = groups
        .map((group) => rest.filter((r) => r.group === group))
        .filter((q) => q.length)
        .map((q) => ({ q, limit: fillByPower(q, budget).used }))
        .sort((a, b) => a.limit - b.limit);
      planned = take(fillByPower(first, remaining));
      queues.forEach(({ q }, i) =>
        planned.push(
          ...take(fillByPower(q, Math.ceil(remaining / (queues.length - i)))),
        ),
      );
    } else {
      const ceiling = pool ? shield : Infinity;
      let open = budget;
      planned = [first, rest].flatMap((q) => {
        const list = take(fillEvenly(q, remaining, p, ceiling, pool === 0));
        if (pool) return list;
        const goal = fillEvenly(
          q.map((r) => ({ ...r, max: budget + 1 })),
          open,
          p,
          ceiling,
          true,
        );
        open -= goal.used;
        return list.map((r) => ({
          ...r,
          ideal: goal.rows.find((g) => g.id === r.id)!.qty,
        }));
      });
    }
    if (pool === 0 && p.shield && p.strategy !== "power") {
      const front = planned.filter((r) => r.qty);
      if (front.length)
        shield = Math.min(...front.map((r) => r.qty * r.health));
    }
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

// Vilka knappa trupper kan stanna hemma så att resten fyller mer Leadership?
// Provar att utelämna de knappaste i tur och ordning och tar minsta antal
// som når nästan lika långt som det bästa försöket.
export function leaveOut(book: Book) {
  const now = planMarch(book)[0];
  if (
    book.plan.strategy === "power" ||
    !now.rows.some((r) => (r.ideal ?? 0) > r.max)
  )
    return null;
  const value = (r: Row) =>
    r.max * (book.plan.strategy === "protect" ? r.health : r.power);
  const scarce = [...now.rows].sort((a, b) => value(a) - value(b));
  const tries = scarce.slice(1).map((_, i) => {
    const drop = scarce.slice(0, i + 1);
    const selected = book.plan.selected.filter(
      (id) => !drop.some((r) => r.id === id),
    );
    const { used } = planMarch({
      ...book,
      plan: { ...book.plan, selected },
    })[0];
    return { drop, selected, used };
  });
  const best = Math.max(0, ...tries.map((a) => a.used));
  const pick = tries.find((a) => a.used >= best * 0.98);
  return pick && pick.used > now.used * 1.02 ? pick : null;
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
