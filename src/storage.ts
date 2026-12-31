import { catalog, initial, resources, schema, type Book } from "./domain.ts";
const key = "marchbook.v2";
// Ett v1-värde som inte kunde tolkas. Resten av armén importeras ändå.
export type Skipped = {
  field: "stock" | "strength" | "cap" | "reserve";
  id: string;
  text: string;
};
// Tolka ett antal från v1:s fria textfält. Antal är heltal, så 1.234 och 1,234
// är tusental medan 12,5 är oklart. Oklara värden ger undefined, aldrig en gissning.
export function parseCount(text: string): number | undefined {
  const raw = text.replace(/\s/g, "").toLowerCase();
  let n = NaN;
  if (/^\d+$/.test(raw) || /^[1-9]\d{0,2}(([.,])\d{3})(\2\d{3})*$/.test(raw))
    n = Number(raw.replace(/[.,]/g, ""));
  else {
    // Högst två decimaler: 1.234k kan betyda både 1 234 och 1 234 000.
    const short = raw.match(/^(\d+(?:[.,]\d{1,2})?)([km])$/);
    if (short)
      n = Math.round(
        Number(short[1].replace(",", ".")) * (short[2] === "k" ? 1e3 : 1e6),
      );
  }
  return n <= 999999999 ? n : undefined;
}
// Framtida kontosynk kan ersätta detta gränssnitt. Här lagras inga lösenord eller tokens.
export const repository = {
  load(skipped: Skipped[] = []): Book {
    const saved = localStorage.getItem(key);
    if (saved) return schema.parse(JSON.parse(saved));
    const b = initial();
    const v = JSON.parse(localStorage.getItem("tbMarch5") || "null");
    if (!v) return b;
    for (const u of catalog) {
      const item =
        v.pages?.[u.pool]?.groups?.[u.group]?.items?.[
          Number(u.id.split(":")[1])
        ];
      const have = String(item?.have ?? "").trim();
      if (have) {
        const n = parseCount(have);
        if (n === undefined)
          skipped.push({ field: "stock", id: u.id, text: have });
        else b.stock[u.id] = n;
      }
      const s = String(item?.s ?? "").trim();
      if (s) {
        // Strength är ett decimaltal. Här är både komma och punkt decimaltecken.
        const n = Number(s.replace(/\s/g, "").replace(",", "."));
        if (!(n >= 0 && n <= 1e9))
          skipped.push({ field: "strength", id: u.id, text: s });
        else if (n > 0) b.strength[u.id] = n;
      }
    }
    // Tomt fält betyder 0. Oläsbara gränser blir också 0 men rapporteras.
    const limit = (field: "cap" | "reserve", id: string, value: unknown) => {
      const text = String(value ?? "").trim();
      const n = text ? parseCount(text) : 0;
      if (n === undefined) skipped.push({ field, id, text });
      return n ?? 0;
    };
    b.plan.caps = resources.map((r, i) =>
      limit("cap", r, v.pages?.[i]?.caps?.[1]),
    );
    if (v.quick)
      b.plan.selected = catalog
        .filter(
          (u) =>
            u.group.startsWith("G ") &&
            u.level >= v.quick.low &&
            u.level <= v.quick.high &&
            (b.stock[u.id] ?? 0) > 0,
        )
        .map((u) => u.id);
    if (!b.plan.selected.length) b.plan.selected = initial().plan.selected;
    b.plan.reserve = limit("reserve", resources[0], v.quick?.reserved);
    return schema.parse(b);
  },
  save(book: Book) {
    localStorage.setItem(key, JSON.stringify(schema.parse(book)));
  },
};
