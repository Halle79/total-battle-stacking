import test from "node:test";
import assert from "node:assert/strict";
import { planMarch, example, catalog, schema } from "../src/domain.ts";
test("v1: samma G3–G6 vid 25 000 Leadership", () => {
  const a = planMarch(example())[0];
  assert.equal(a.used, 24998);
  assert.deepEqual(
    a.rows.filter((r) => r.group === "G Mounted").map((r) => r.qty),
    [519, 940, 1703, 3087],
  );
});
test("gränser för alla resurser och strategier", () => {
  for (const strategy of ["balanced", "power", "protect"]) {
    const b = example();
    b.plan.selected = catalog.map((u) => u.id);
    b.plan.strategy = strategy;
    b.plan.caps = [67804, 33366, 16255];
    b.plan.reserve = 346;
    b.plan.risk = 50;
    for (const u of catalog) {
      b.stock[u.id] = 10000;
      b.hp[u.id] = u.strength * 3;
    }
    for (const a of planMarch(b)) {
      assert.ok(a.remaining >= 0);
      assert.equal(
        a.used,
        a.rows.reduce((s, r) => s + r.qty * r.cost, 0),
      );
      assert.ok(
        a.rows.every(
          (r) => Number.isSafeInteger(r.qty) && r.qty >= 0 && r.qty <= 5000,
        ),
      );
    }
  }
});
test("saknade värden, noll och prioritet", () => {
  const b = example();
  b.plan.strategy = "protect";
  assert.equal(planMarch(b)[0].used, 0);
  b.plan.strategy = "balanced";
  b.plan.priority = "G Mounted";
  b.plan.caps[0] = 10000;
  assert.ok(
    planMarch(b)[0]
      .rows.filter((r) => r.group === "G Archers")
      .every((r) => !r.qty),
  );
  b.stock["G Mounted:5"] = 0;
  assert.ok(
    planMarch(b)[0].rows.some((r) => r.group === "G Mounted" && r.qty > 0),
  );
  b.plan.selected = ["not a unit"];
  assert.equal(schema.safeParse(b).success, false);
});

test("HP-marginal inom varje grupp", () => {
  const b = example();
  b.plan.strategy = "protect";
  for (const u of catalog) b.hp[u.id] = 3 * u.strength;
  const rows = planMarch(b)[0].rows.filter((r) => r.group === "G Mounted");
  assert.ok(rows[0].qty > 0);
  for (let i = 1; i < rows.length; i++)
    assert.ok(
      rows[i].qty * rows[i].health >=
        rows[i - 1].qty * rows[i - 1].health * 1.01,
    );
});
test("Import av v1 lämnar originalet orört", async () => {
  const { repository } = await import("../src/storage.ts");
  const data = new Map([
    [
      "tbMarch5",
      JSON.stringify({
        pages: [
          {
            caps: ["", "67804"],
            groups: { "G Mounted": { items: [{ have: "12" }] } },
          },
        ],
      }),
    ],
  ]);
  globalThis.localStorage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  };
  const before = data.get("tbMarch5");
  const b = repository.load();
  assert.equal(b.stock["G Mounted:0"], 12);
  assert.equal(b.plan.caps[0], 67804);
  repository.save(b);
  assert.equal(before, data.get("tbMarch5"));
  assert.deepEqual(repository.load(), b);
});
test("Import av v1 tolkar tydliga antal och gissar aldrig", async () => {
  const { parseCount } = await import("../src/storage.ts");
  for (const [text, n] of [
    ["0", 0],
    ["1234", 1234],
    ["1 234", 1234],
    ["1\u00a0234", 1234],
    ["1.234", 1234],
    ["1,234", 1234],
    ["1.234.567", 1234567],
    ["12k", 12000],
    ["12 K", 12000],
    ["1.5k", 1500],
    ["1,25k", 1250],
    ["2m", 2000000],
    ["999999999", 999999999],
  ])
    assert.equal(parseCount(text), n, text);
  for (const text of [
    "",
    "?",
    "k",
    "-5",
    "12,5",
    "1.23",
    "0.500",
    "1.234,567",
    "1.234k",
    "12kk",
    "1e3",
    "1000m",
    "9999999999",
  ])
    assert.equal(parseCount(text), undefined, text);
});
test("Import av v1 behåller armén när enstaka värden är oläsbara", async () => {
  const { repository } = await import("../src/storage.ts");
  const v1 = {
    quick: { low: 1, high: 9, reserved: "1 000" },
    pages: [
      {
        caps: ["", "67.804"],
        groups: {
          "G Mounted": {
            items: [
              { have: "1.234", s: "1 234,5" },
              { have: "12k", s: "2e9" },
              { have: "about 40" },
              { have: "", s: "" },
              { have: "77" },
            ],
          },
        },
      },
      { caps: ["", "20k"], groups: {} },
      { caps: ["", "full"], groups: {} },
    ],
  };
  const data = new Map([["tbMarch5", JSON.stringify(v1)]]);
  globalThis.localStorage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  };
  const skipped = [];
  const b = repository.load(skipped);
  assert.deepEqual(b.stock, {
    "G Mounted:0": 1234,
    "G Mounted:1": 12000,
    "G Mounted:4": 77,
  });
  assert.deepEqual(b.strength, { "G Mounted:0": 1234.5 });
  assert.deepEqual(b.plan.caps, [67804, 20000, 0]);
  assert.equal(b.plan.reserve, 1000);
  assert.deepEqual(b.plan.selected, [
    "G Mounted:0",
    "G Mounted:1",
    "G Mounted:4",
  ]);
  assert.deepEqual(skipped, [
    { field: "strength", id: "G Mounted:1", text: "2e9" },
    { field: "stock", id: "G Mounted:2", text: "about 40" },
    { field: "cap", id: "Authority", text: "full" },
  ]);
  // När armén har sparats i v2 läses v1 inte igen.
  repository.save(b);
  const again = [];
  assert.deepEqual(repository.load(again), b);
  assert.deepEqual(again, []);
});
test("v1 och v2 använder samma truppkostnader och nivåer", async () => {
  const fs = await import("node:fs");
  const vm = await import("node:vm");
  const legacy = vm.runInNewContext(
    ["guardsmen", "troops"]
      .map((k) => fs.readFileSync("public/" + k + ".js", "utf8"))
      .join("\n") + "\nroster",
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(legacy)),
    JSON.parse(fs.readFileSync("src/units.json", "utf8")),
  );
});

test("Enhetsnamn följer spelets nivåer och motsvarar bildimporten", async () => {
  const { unitName } = await import("../src/unitNames.ts");
  const fs = await import("node:fs"),
    vm = await import("node:vm");
  const read = vm.runInNewContext(
    fs.readFileSync("public/best.js", "utf8") + "\ninGameName",
  );
  for (const u of catalog) {
    assert.equal(
      unitName(u)
        .replace(/ [IVX]+$/, "")
        .toLowerCase(),
      read(u.group, [u.level, u.name]).toLowerCase(),
    );
  }
  assert.equal(
    unitName(catalog.find((u) => u.group === "G Flying" && u.level === 6)),
    "Battle Griffin VI",
  );
});
test("Tomma monster utesluts även när profilen valt dem", () => {
  const b = example();
  b.plan.caps[1] = 14465;
  const giants = catalog.filter((u) => u.group === "M Giant");
  b.plan.selected = giants.map((u) => u.id);
  for (const [tier, count] of [
    [3, 89],
    [4, 0],
    [5, 28],
  ])
    b.stock[giants.find((u) => u.level === tier).id] = count;
  const result = planMarch(b)[1];
  assert.deepEqual(
    result.rows.map((r) => r.level),
    [5, 3],
  );
  assert.ok(result.rows.every((r) => r.qty > 0 && r.qty <= b.stock[r.id]));
});
test("Alla truppslag och strategier ignorerar saknade saldon före kapacitetsfördelningen", () => {
  for (const mode of ["balanced", "protect", "power"]) {
    const b = example();
    b.plan.strategy = mode;
    b.plan.caps = [67804, 14465, 29592];
    b.stock = {};
    b.plan.selected = catalog.map((u) => u.id);
    assert.ok(planMarch(b).every((a) => a.used === 0 && a.rows.length === 0));
    for (const [i, u] of catalog.entries()) {
      if (i % 3 === 0) {
        b.stock[u.id] = 55;
        b.hp[u.id] = u.strength * 3;
      }
      if (i % 3 === 1) b.stock[u.id] = 0;
    }
    const result = planMarch(b);
    assert.ok(
      result.every(
        (a) =>
          a.rows.length &&
          a.rows.every((r) => b.stock[r.id] > 0 && r.qty <= b.stock[r.id]),
      ),
    );
    b.plan.selected = b.plan.selected.filter((id) => b.stock[id] > 0);
    assert.deepEqual(planMarch(b), result);
  }
});

import { topTiers, sortRows, initial } from "../src/domain.ts";
test("Marsch – 46 073 enheter, 67 802 Leadership oavsett visningsordning", () => {
  const b = initial();
  b.plan.caps[0] = 67804;
  const amounts = {
    "G Mounted": [0, 8544, 10190, 7446],
    "G Archers": [0, 11828, 11639, 11376],
    "G Flying": [0, 0, 427, 1229],
    "G Spearmen": [8545, 5582, 5973, 9825],
  };
  for (const u of catalog) b.stock[u.id] = amounts[u.group]?.[u.level - 3] || 0;
  b.plan.selected = catalog.map((u) => u.id);
  const a = planMarch(b)[0];
  assert.equal(a.used, 67802);
  assert.equal(
    a.rows.reduce((n, r) => n + r.qty, 0),
    46073,
  );
  const sorted = sortRows(a.rows, true);
  assert.equal(
    sorted.reduce((n, r) => n + r.qty * r.cost, 0),
    a.used,
  );
  assert.deepEqual(
    sorted.slice(5, 8).map((r) => r.tier),
    ["G6", "G5", "G4"],
  );
  assert.equal(sortRows(a.rows, false)[1].level, 6);
});
test("Förslag och separat Dominance-tak även i äldre profiler", () => {
  const b = example();
  for (const u of catalog) b.stock[u.id] = u.level <= 6 ? 1000 : 0;
  const { levels, selected } = topTiers(b);
  assert.deepEqual(levels, [6, 5]);
  for (const u of catalog)
    assert.equal(
      selected.includes(u.id),
      u.level <= 6 &&
        (u.pool === 2 || (!u.group.startsWith("E ") && u.level >= 5)),
    );
  b.plan.selected = selected;
  b.plan.caps = [67804, 14465, 25000];
  const orig = planMarch(schema.parse(b));
  assert.equal(orig[1].budget, 14465);
  for (const pct of [0, 25, 50, 100]) {
    b.plan.monsterPct = pct;
    const plans = planMarch(schema.parse(b));
    assert.deepEqual(plans[0], orig[0]);
    assert.deepEqual(plans[2], orig[2]);
    assert.equal(plans[1].budget, Math.floor((14465 * pct) / 100));
    assert.ok(plans[1].used <= plans[1].budget);
  }
});

import { armyGroups } from "../src/army.ts";
test("My army – Riders G3–5, ny G6, tomma kort och filter", () => {
  const b = initial();
  const riders = catalog.filter((u) => u.group === "G Mounted");
  const levels = () =>
    armyGroups(b, "G Mounted", true)[0].units.map((u) => u.level);
  for (const u of riders) b.stock[u.id] = u.level >= 3 && u.level <= 5 ? 10 : 0;
  assert.deepEqual(levels(), [3, 4, 5]);
  const id = riders.find((u) => u.level === 6).id;
  b.stock[id] = 12;
  assert.deepEqual(levels(), [3, 4, 5, 6]);
  assert.equal(armyGroups(b, "G", true)[0].count, 42);
  assert.equal(armyGroups(b, "M", true).length, 0);
  assert.equal(
    armyGroups(b, "", false).flatMap((g) => g.units).length,
    catalog.length,
  );
  delete b.stock[id];
  assert.equal(armyGroups(b, "", true, id)[0].units.length, 4);
  assert.deepEqual(levels(), [3, 4, 5]);
});
test("Gamla lager fungerar och porträtt tillåter inte externa länkar", () => {
  const b = example();
  delete b.portraits;
  assert.deepEqual(schema.parse(b).portraits, {});
  b.portraits = { "G Mounted:3": "https://example.com/image.jpg" };
  assert.equal(schema.safeParse(b).success, false);
});

import { cityTotals, similar, cityCards } from "../src/city.ts";
test("Stadsvy – tidsgrupper summeras bara inom en bild", () => {
  const a = { id: "A Mercs:1", source: 1, value: "420" };
  const b = { ...a, value: "320" };
  const same = cityTotals([a, b]);
  assert.equal(same.totals.get(a.id), 740);
  assert.equal(same.conflicts.size, 0);
  assert.ok(cityTotals([a, { ...b, source: 2 }]).conflicts.has(a.id));
  assert.ok(
    cityTotals([a, b].map((x) => ({ ...x, id: "G Mounted:3" }))).conflicts.size,
  );
  assert.equal(cityTotals([{ ...a, id: "" }]).totals.size, 0);
});
test("Stadsvy – nivåer hålls isär och blank bild ger inga kort", () => {
  assert.ok(similar("9-" + "a".repeat(108), "9-" + "a".repeat(108)));
  assert.ok(!similar("9-" + "a".repeat(108), "5-" + "a".repeat(108)));
  assert.deepEqual(
    cityCards({
      width: 672,
      height: 250,
      data: new Uint8ClampedArray(672 * 250 * 4),
    }),
    [],
  );
});
