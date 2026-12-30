import { Portrait } from "./UnitLabel.tsx";
import { unitName } from "./unitNames.ts";
import { catalog, planMarch, type Book, type Config } from "./domain.ts";
import { fmt, useText } from "./ui.tsx";

// Summera verkliga rapporter per Epic utan att blanda in prognoser.
export function Overview({
  book,
  open,
  apply,
}: {
  book: Book;
  open: (i: number) => void;
  apply: (p: Config) => void;
}) {
  const t = useText();
  const outcomes = new Map<
    string,
    { sent: number; lost: number; hits: number; damage: number }
  >();
  for (const r of book.reports) {
    const key = r.target.trim() || t("Unspecified", "Ej angivet");
    const summary = outcomes.get(key) ?? {
      sent: 0,
      lost: 0,
      hits: 0,
      damage: 0,
    };
    summary.sent += r.sent;
    summary.lost += r.loss;
    summary.hits++;
    summary.damage += r.damage;
    outcomes.set(key, summary);
  }
  return (
    <>
      <div className="meters">
        {planMarch(book).map((a, i) => {
          const types = catalog.filter(
            (u) => u.pool === i && book.stock[u.id] > 0,
          );
          return (
            <button key={a.label} onClick={() => open(1)}>
              <span>{a.label}</span>
              <b>{fmt(types.reduce((s, u) => s + book.stock[u.id], 0))}</b>
              {types.length > 0 && (
                <span className="armyStrip">
                  {types
                    .slice()
                    .sort(
                      (a, b) =>
                        Number(!!book.portraits[b.id]) -
                          Number(!!book.portraits[a.id]) || b.level - a.level,
                    )
                    .slice(0, 4)
                    .map((u) => (
                      <span
                        key={u.id}
                        title={unitName(u) + " · " + fmt(book.stock[u.id])}
                      >
                        <Portrait unit={u} src={book.portraits[u.id]} />
                      </span>
                    ))}
                </span>
              )}
              <small>
                {types.length}{" "}
                {t("recorded units by type", "registrerade lagerrader")}
              </small>
            </button>
          );
        })}
      </div>
      <div className="layout">
        <section className="panel">
          <h2>{t("Captains", "Kaptener")}</h2>
          {book.profiles.map(({ name, plan }, i) => (
            <button className="fill" key={i} onClick={() => apply(plan)}>
              {name} · {plan.captain} {plan.epic}
            </button>
          ))}
          <button className="fill" onClick={() => open(2)}>
            {t("Manage profiles", "Hantera profiler")}
          </button>
        </section>
        <section className="panel">
          <h2>Epic Monsters</h2>
          <p>
            {t(
              "Actual losses and damage per unit sent, grouped by target.",
              "Verkliga förluster och skada per skickad enhet, grupperat per mål.",
            )}
          </p>
          {[...outcomes].map(([key, r]) => (
            <div className="item" key={key}>
              <b>
                {key} · {r.hits} {t("attacks", "anfall")}
              </b>
              <p>
                {((100 * r.lost) / r.sent).toFixed(1)}% {t("lost", "förluster")}{" "}
                · {fmt(Math.round(r.damage / r.sent))}{" "}
                {t("damage per unit", "skada per enhet")}
              </p>
            </div>
          ))}
          <button className="fill" onClick={() => open(3)}>
            {t("Record an attack", "Registrera anfall")}
          </button>
        </section>
      </div>
    </>
  );
}
