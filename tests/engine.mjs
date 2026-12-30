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
