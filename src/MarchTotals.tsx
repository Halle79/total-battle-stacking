import { type planMarch } from "./domain.ts";
import { groupName } from "./unitNames.ts";
import { fmt, useText } from "./ui.tsx";

type Plan = ReturnType<typeof planMarch>[number];
export function MarchTotals({ plan, cap }: { plan: Plan; cap: number }) {
  const t = useText();
  const totals = new Map<string, number>();
  let count = 0;
  for (const r of plan.rows) {
    count += r.qty;
    if (r.qty) totals.set(r.group, (totals.get(r.group) ?? 0) + r.qty * r.cost);
  }
  const percent = (n: number, d: number) =>
    d
      ? ((100 * n) / d).toLocaleString(t("en-US", "sv-SE"), {
          maximumFractionDigits: 3,
        }) + " %"
      : "–";
  return (
    <>
      <div className="metrics">
        <div>
          <small>{t("Units", "Antal trupper")}</small>
          <strong>{fmt(count)}</strong>
        </div>
        <div>
          <small>
            {t("Used", "Använd")} {plan.label}
          </small>
          <strong>
            {fmt(plan.used)} <span>/ {fmt(cap)}</span>
          </strong>
        </div>
        <div>
          <small>{t("Left", "Kvar")}</small>
          <strong>{fmt(cap - plan.used)}</strong>
        </div>
        <div>
          <small>{t("Utilization", "Utnyttjande")}</small>
          <strong>{percent(plan.used, cap)}</strong>
        </div>
      </div>
      {cap !== plan.budget && (
        <p>
          {t("Plan limit", "Planens tak")} {fmt(plan.budget)} ·{" "}
          {fmt(plan.remaining)} {t("left within limit", "kvar inom taket")}
        </p>
      )}
      {count > 0 && (
        <details className="breakdown">
          <summary>
            {plan.label} {t("by troop type", "per trupptyp")}
          </summary>
          {[...totals]
            .sort((a, b) => b[1] - a[1])
            .map(([g, n]) => (
              <div key={g}>
                <div className="split">
                  <span>{groupName(g)}</span>
                  <b>
                    {fmt(n)} · {percent(n, plan.used)}
                  </b>
                </div>
                <progress value={n} max={plan.used} />
              </div>
            ))}
          <small>
            {t(
              "Share of points used. Each row costs units × points per unit.",
              "Andel av använda poäng. Varje rad kostar antal × poäng per enhet.",
            )}
          </small>
        </details>
      )}
    </>
  );
}
