import { MarchTotals } from "./MarchTotals.tsx";
import { Fragment } from "react";
import { UnitLabel, UnitIcon, Portrait } from "./UnitLabel.tsx";
import { unitName, groupName } from "./unitNames.ts";
import { useState } from "react";
import { ChevronDown, Copy, Share2, ArrowRight } from "lucide-react";
import {
  catalog,
  groups,
  planMarch,
  inStock,
  topTiers,
  leaveOut,
  sortRows,
  type Config,
  type Book,
} from "./domain.ts";
import { Amount, fmt, useText } from "./ui.tsx";

export function Planner({
  book,
  edit,
  open,
}: {
  book: Book;
  edit: (v: Partial<Book>) => void;
  open: (i: number) => void;
}) {
  const t = useText(),
    p = book.plan,
    change = (a: Partial<Config>) => edit({ plan: { ...p, ...a } });
  const [pool, setPool] = useState(0),
    [advanced, level] = useState(false),
    [focus, select] = useState(""),
    [notice, say] = useState("");
  const [byType, setType] = useState(true);
  const [previous, undo] = useState<string[] | null>(null);
  const preset = topTiers(book);
  const preview = planMarch({
    ...book,
    plan: { ...p, selected: preset.selected },
  });
  const plans = planMarch(book),
    plan = plans[pool],
    rows = sortRows(plan.rows, byType),
    chosen = rows.find((r) => r.id === focus) ?? rows.find((r) => r.qty > 0);
  const available = catalog.filter(
    (u) => u.pool === pool && inStock(book, u.id),
  );
  const local = groups
    .filter((g) => available.some((u) => u.group === g))
    .sort((a, b) => Number(b.startsWith("G ")) - Number(a.startsWith("G ")));
  const order = Array.from(new Set(rows.map((r) => r.group)));
  const protect = p.strategy === "protect",
    unit = protect ? "HP" : "Strength";
  const size = (r: (typeof rows)[number]) =>
    r.qty * (protect ? r.health : r.power);
  const even = p.strategy !== "power" ? rows.filter((r) => r.qty > 0) : [];
  const full = even.filter((r) => !r.short),
    short = even.filter((r) => r.short);
  const sizes = full.map(size);
  const advice = pool === 0 ? leaveOut(book) : null;
  const lacking = rows.some((r) => (r.ideal ?? 0) > r.max);
  // Egna HP-värden innehåller bonusar. Grundvärden gör det inte.
  const own = rows.filter((r) => book.hp[r.id]).length;
  const mixedHP = protect && own > 0 && own < rows.length;

  const modes = {
    balanced: t("Equal stacks", "Lika starka stackar"),
    protect: t("Protect high tiers", "Skydda högre nivåer"),
    power: t("Strength per point", "Styrka per poäng"),
  };
  async function copy(link: boolean) {
    const text = link
      ? location.origin +
        location.pathname +
        "#plan=" +
        encodeURIComponent(JSON.stringify(p))
      : [
          p.epic,
          p.captain,
          ...plans
            .filter((a) => a.used)
            .flatMap((a) => [
              a.label + " " + a.used + "/" + p.caps[plans.indexOf(a)],
              ...sortRows(a.rows, byType)
                .filter((r) => r.qty)
                .map((r) => r.tier + " " + unitName(r) + " × " + r.qty),
            ]),
        ]
          .filter(Boolean)
          .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      say(
        link
          ? t(
              "Settings link copied. Stock is excluded.",
              "Länk till inställningar kopierad. Lagret ingår inte.",
            )
          : t("March copied", "Marschen kopierad"),
      );
    } catch {
      window.prompt(t("Copy", "Kopiera"), text);
    }
  }
  return (
    <>
      <div className="meters">
        {plans.map((a, i) => (
          <button
            key={a.label}
            className={pool === i ? "current" : ""}
            onClick={() => {
              setPool(i);
              select("");
            }}
          >
            <span>
              {a.label} · {["G / S / E", "Monsters", "Mercs"][i]}
            </span>
            <b>
              {fmt(a.used)} <small>/ {fmt(p.caps[i])}</small>
            </b>
            <progress value={a.used} max={p.caps[i] || 1} />
          </button>
        ))}
      </div>
      <div className="layout">
        <div className="panel">
          <div className="split">
            <h2>{t("Build your march", "Din armé")}</h2>
            <button className="plain" onClick={() => level(!advanced)}>
              {advanced ? t("Simple", "Enkel") : t("Advanced", "Avancerat")}
            </button>
          </div>
          <label>
            {t("Maximum", "Max")} {plan.label}
            <Amount
              label={plan.label}
              value={p.caps[pool] || undefined}
              onChange={(n) =>
                change({
                  caps: p.caps.map((v, i) => (i === pool ? (n ?? 0) : v)),
                })
              }
            />
          </label>
          <p>
            {t(
              "Use the number after / in Start march.",
              "Ange talet efter / i Start march.",
            )}
          </p>
          {pool === 1 && (
            <label>
              {t("Dominance limit", "Tak för Dominance")} ·{" "}
              {p.monsterPct ?? 100} % ({fmt(plan.budget)})
              <input
                type="range"
                min="0"
                max="100"
                value={p.monsterPct ?? 100}
                onChange={(e) => change({ monsterPct: Number(e.target.value) })}
              />
              <small>
                {t(
                  "Only affects monsters. Set 0% to leave them at home.",
                  "Gäller bara monster. Välj 0 % för att lämna alla hemma.",
                )}
              </small>
            </label>
          )}
          <button className="fill" onClick={() => open(1)}>
            {t("Import or edit stock", "Importera eller ändra lager")}{" "}
            <ArrowRight size={16} />
          </button>
          <h3>{t("Choose troops", "Välj trupper")}</h3>
          <p>
            {t(
              "Only units in stock are shown. Add more in My army.",
              "Här visas bara trupper med positivt saldo. Lägg till fler i Mitt lager.",
            )}
          </p>
          {pool === 0 && preset.levels.length > 0 && (
            <details className="preset">
              <summary>
                {t("Compare top tiers", "Jämför högsta nivåerna")} ·{" "}
                {preset.levels.map((n) => "G" + n).join(" + ")}
              </summary>
              <p>
                {t(
                  "Replaces selections across all tabs with your top two available Guardsmen tiers, matching Specialists and Monsters, and all Mercs. Engineers excluded. Limits and strategy stay unchanged.",
                  "Ersätter valen på alla flikar med dina två högsta tillgängliga Guardsmen-nivåer, matchande Specialists och monster samt alla Mercs. Engineers utgår. Gränser och strategi behålls.",
                )}
              </p>
              <small>
                {t("Points used now → proposal", "Använda poäng nu → förslag")}
              </small>
              {preview.map((a, i) => (
                <div key={a.label} className="split">
                  <span>{a.label}</span>
                  <b>
                    {fmt(plans[i].used)} → {fmt(a.used)}
                  </b>
                </div>
              ))}
              <button
                className="fill"
                onClick={() => {
                  undo(p.selected);
                  change({ selected: preset.selected });
                }}
              >
                {t("Apply to all tabs", "Använd på alla flikar")}
              </button>
            </details>
          )}
          {previous && (
            <button
              className="fill"
              onClick={() => {
                change({ selected: previous });
                undo(null);
              }}
            >
              {t("Restore prior selection", "Återställ tidigare truppval")}
            </button>
          )}
          {available.length > 0 && (
            <button
              className="fill"
              onClick={() => {
                const outside = p.selected.filter((id) =>
                  catalog.some((u) => u.id === id && u.pool !== pool),
                );
                change({
                  selected: available.every((u) => p.selected.includes(u.id))
                    ? outside
                    : [...outside, ...available.map((u) => u.id)],
                });
              }}
            >
              {available.every((u) => p.selected.includes(u.id))
                ? t("Deselect all", "Avmarkera alla")
                : t("Select all in stock", "Välj alla i lager")}
            </button>
          )}
          {local.map((g) => {
            const units = available.filter((u) => u.group === g).reverse(),
              selected = units.filter((u) => p.selected.includes(u.id));
            return (
              <details
                key={g}
                open={(selected.length > 0 && g.startsWith("G ")) || undefined}
              >
                <summary>
                  <UnitIcon group={g} />
                  {groupName(g)} <small>{selected.length || "–"}</small>
                </summary>
                <div className="chips unitChoices">
                  {units.map((u) => (
                    <button
                      key={u.id}
                      aria-pressed={p.selected.includes(u.id)}
                      title={unitName(u)}
                      aria-label={
                        u.tier +
                        " " +
                        unitName(u) +
                        " · " +
                        fmt(book.stock[u.id])
                      }
                      onClick={() =>
                        change({
                          selected: p.selected.includes(u.id)
                            ? p.selected.filter((id) => id !== u.id)
                            : [...p.selected, u.id],
                        })
                      }
                    >
                      <Portrait unit={u} src={book.portraits[u.id]} />
                      <span>
                        <b>{u.tier}</b> {unitName(u)}
                        <small>
                          {fmt(book.stock[u.id])} {t("in stock", "i lager")}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
                {selected.length > 0 && pool !== 2 && (
                  <label>
                    {t("Available", "Tillgängliga")} {selected[0].tier} ·{" "}
                    {unitName(selected[0])}
                    <Amount
                      label={selected[0].tier + " " + unitName(selected[0])}
                      value={book.stock[selected[0].id]}
                      onChange={(v) => {
                        const stock = { ...book.stock };
                        if (v === undefined) delete stock[selected[0].id];
                        else stock[selected[0].id] = v;
                        edit({ stock });
                      }}
                    />
                  </label>
                )}
              </details>
            );
          })}
          <label>
            {t("Strategy", "Strategi")}
            <select
              value={p.strategy}
              onChange={(e) =>
                change({ strategy: e.target.value as Config["strategy"] })
              }
            >
              {Object.entries(modes).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          {pool > 0 && p.strategy !== "power" && (
            <label className="check">
              <input
                type="checkbox"
                checked={!!p.shield}
                onChange={(e) => change({ shield: e.target.checked })}
              />{" "}
              {t(
                "Keep monsters and mercs below the HP of your troop stacks, so troops are hit first. May leave points unused.",
                "Håll monster och legosoldater under truppstackarnas HP, så att trupperna tar slagen först. Kan lämna poäng oanvända.",
              )}
            </label>
          )}
          <label>
            {t("Priority", "Prioritet")}
            <select
              value={order.includes(p.priority) ? p.priority : ""}
              onChange={(e) => change({ priority: e.target.value })}
            >
              <option value="">{t("Split equally", "Dela lika")}</option>
              {order.map((g) => (
                <option key={g} value={g}>
                  {groupName(g)}
                </option>
              ))}
            </select>
          </label>
          {advanced && (
            <>
              {p.strategy === "protect" && (
                <label>
                  {t("HP gap %", "HP-marginal %")}
                  <Amount
                    max={50}
                    label="HP %"
                    value={p.gap}
                    onChange={(v) => change({ gap: v ?? 0 })}
                  />
                </label>
              )}
              <label>
                {t("Stock limit across all tabs", "Lagertak på alla flikar")} ·{" "}
                {p.risk}%
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={p.risk}
                  onChange={(e) => change({ risk: +e.target.value })}
                />
              </label>
              {pool === 0 && (
                <label>
                  {t("Reserved Leadership", "Reserverad Leadership")}
                  <Amount
                    label="Reserve"
                    value={p.reserve}
                    onChange={(n) => change({ reserve: n ?? 0 })}
                  />
                </label>
              )}
            </>
          )}
        </div>
        <section className="panel result">
          <div className="split">
            <h2>{t("March list", "Marschlista")}</h2>
            <button
              className="primary"
              disabled={!plans.some((a) => a.used)}
              onClick={() => copy(false)}
            >
              <Copy size={16} />
              {t("Copy all tabs", "Kopiera alla flikar")}
            </button>
          </div>
          <p>{[p.captain, p.epic].filter(Boolean).join(" · ")} </p>
          <p>
            {modes[p.strategy]} · {t("Stock limit", "Lagertak")} {p.risk}% ·{" "}
            {plan.label}
          </p>
          <MarchTotals plan={plan} cap={p.caps[pool]} />
          {!available.length ? (
            <p className="alert">
              {t(
                "No stock recorded here. Import or enter amounts in My army.",
                "Inga trupper i lager här. Importera eller ange antal i Mitt lager.",
              )}
            </p>
          ) : pool === 1 && !plan.budget && p.caps[1] > 0 ? (
            <p>
              {t(
                "Increase the Dominance percentage to include monsters.",
                "Höj andelen Dominance för att ta med monster.",
              )}
            </p>
          ) : !plan.budget ? (
            <p className="alert">
              {t(
                "Enter capacity above the reserve.",
                "Ange ett tak högre än reserven.",
              )}
            </p>
          ) : !rows.length &&
            available.some((u) => p.selected.includes(u.id)) ? (
            <p>
              {t(
                "Increase the stock percentage to allow at least one unit.",
                "Höj lagerandelen för att få med minst en enhet.",
              )}
            </p>
          ) : !rows.length ? (
            <p>
              {t(
                "Select a troop and tier to start.",
                "Välj trupp och nivå för att börja.",
              )}
            </p>
          ) : null}
          {rows.some((r) => !r.qty) && !!plan.budget && (
            <p>
              {t(
                "Some stacks do not fit. Check capacity and selected tiers.",
                "Alla stackar ryms inte. Kontrollera kapacitet och valda nivåer.",
              )}
            </p>
          )}
          {full.length > 0 && (
            <p>
              {protect
                ? t("HP per stack", "HP per stack")
                : t("Strength per stack", "Strength per stack")}
              :{" "}
              <strong>
                {fmt(Math.min(...sizes))}
                {Math.max(...sizes) > Math.min(...sizes) &&
                  "–" + fmt(Math.max(...sizes))}
              </strong>
            </p>
          )}
          {short.length > 0 && (
            <p>
              {full.length
                ? t(
                    "Smaller because stock runs out: ",
                    "Mindre för att lagret tar slut: ",
                  ) +
                  short.map((r) => r.tier + " " + unitName(r)).join(", ") +
                  "."
                : t(
                    "All available stock fits, so everything is sent.",
                    "Allt tillgängligt lager får plats, så allt skickas.",
                  )}
            </p>
          )}
          {lacking && (
            <div className="alert">
              <p>
                {t(
                  "Your stock limits the march. All stacks shrink together so they stay equally strong. Goal shows what a full march needs.",
                  "Lagret begränsar marschen. Alla stackar minskar tillsammans för att förbli lika starka. Mål visar vad en full marsch kräver.",
                )}
              </p>
              {advice && (
                <>
                  <p>
                    {t("Leave out ", "Lämna hemma ")}
                    {advice.drop
                      .map((r) => r.tier + " " + unitName(r))
                      .join(", ")}
                    : {fmt(plan.used)} → <strong>{fmt(advice.used)}</strong>{" "}
                    Leadership
                  </p>
                  <button
                    onClick={() => {
                      undo(p.selected);
                      change({ selected: advice.selected });
                    }}
                  >
                    {t("Leave them out", "Lämna dem hemma")}
                  </button>
                </>
              )}
            </div>
          )}
          {mixedHP && (
            <p className="alert">
              {t(
                "Some units use HP you entered and others use base HP. Enter HP for all of them, or clear yours, to compare fairly.",
                "Vissa trupper har HP som du angett och andra har grundvärden. Fyll i alla, eller rensa dina, för en rättvis jämförelse.",
              )}
            </p>
          )}
          {rows.length > 0 && (
            <>
              {" "}
              <p>
                {t(
                  "Tap a unit to see how its count was calculated.",
                  "Tryck på en trupp för att se uträkningen.",
                )}
              </p>
              <div className="chips">
                <button aria-pressed={byType} onClick={() => setType(true)}>
                  {t("By type", "Efter trupptyp")}
                </button>
                <button aria-pressed={!byType} onClick={() => setType(false)}>
                  {t("Highest tier first", "Högsta nivå först")}
                </button>
              </div>
              <div className="line head">
                <span>{t("Unit", "Enhet")}</span>
                <span>{t("Stock", "Lager")}</span>
                <span>{plan.label}</span>
                <span>{t("Send", "Ta med")}</span>
              </div>
            </>
          )}{" "}
          {rows.map((r, i) => (
            <Fragment key={r.id}>
              {byType && rows[i - 1]?.group !== r.group && (
                <div className="groupTitle">{groupName(r.group)}</div>
              )}
              <button
                aria-expanded={focus === r.id}
                onClick={() => select(focus === r.id ? "" : r.id)}
                className={"line " + (focus === r.id ? "chosen" : "")}
              >
                <UnitLabel unit={r} src={book.portraits[r.id]} />
                <span>
                  {fmt(book.stock[r.id])}
                  {r.ideal !== undefined && r.ideal > r.max && (
                    <small>
                      {t("Goal", "Mål")} {fmt(r.ideal)}
                    </small>
                  )}
                </span>
                <span>{fmt(r.qty * r.cost)}</span>
                <b>
                  {fmt(r.qty)} <ChevronDown size={13} />
                </b>
              </button>
              {chosen && focus === r.id && (
                <div className="why">
                  <strong>
                    {t("Why", "Varför")} {fmt(chosen.qty)} {unitName(chosen)}?
                  </strong>
                  <p>
                    {p.strategy === "balanced"
                      ? t(
                          "Every stack aims for the same total Strength, whatever its type or tier.",
                          "Alla stackar siktar på samma totala Strength, oavsett trupptyp och nivå.",
                        )
                      : p.strategy === "protect"
                        ? t(
                            "Lower tiers get more HP so they are hit first. This does not predict actual losses.",
                            "Lägre nivåer får mer HP så att de tar slagen först. Faktiska förluster kan skilja sig.",
                          )
                        : t(
                            "Higher Strength per point is filled first within each group. Not a damage forecast.",
                            "Högst Strength per poäng fylls först inom varje grupp. Skada beräknas inte.",
                          )}
                  </p>
                  {p.strategy !== "power" && (
                    <p>
                      {fmt(chosen.qty)} ×{" "}
                      {fmt(protect ? chosen.health : chosen.power)} ={" "}
                      {fmt(size(chosen))} {unit}
                      {chosen.short &&
                        " · " +
                          t("all available stock", "allt tillgängligt lager")}
                    </p>
                  )}
                  <b>
                    {fmt(chosen.qty)} × {chosen.cost} ={" "}
                    {fmt(chosen.qty * chosen.cost)} {plan.label}
                  </b>
                </div>
              )}
            </Fragment>
          ))}
          <button className="fill" onClick={() => copy(true)}>
            <Share2 size={15} />
            {t("Copy settings link", "Kopiera inställningslänk")}
          </button>
          <small>
            {t(
              "Links include profile labels and limits, never inventory or reports.",
              "Länken innehåller kapten, Epic och gränser. Lager och rapporter är privata.",
            )}
          </small>
          <small role="status">{notice}</small>
        </section>
      </div>
    </>
  );
}
