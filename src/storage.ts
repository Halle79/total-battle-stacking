import { catalog, initial, schema, type Book } from "./domain.ts";
const key = "marchbook.v2";
// Framtida kontosynk kan ersätta detta gränssnitt. Här lagras inga lösenord eller tokens.
export const repository = {
  load(): Book {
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
      if (item?.have?.trim())
        b.stock[u.id] = Number(item.have.replace(/[\s,]/g, ""));
      if (item?.s && Number(item.s.replace(",", ".")) > 0)
        b.strength[u.id] = Number(item.s.replace(",", "."));
    }
    b.plan.caps = b.plan.caps.map((_, i) =>
      Number(String(v.pages?.[i]?.caps?.[1] || 0).replace(/[\s,]/g, "")),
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
    b.plan.reserve = Number(v.quick?.reserved || 0);
    return schema.parse(b);
  },
  save(book: Book) {
    localStorage.setItem(key, JSON.stringify(schema.parse(book)));
  },
};
