import { useState } from "react";
import { catalog } from "./domain.ts";
import { cityTotals, similar, type CityItem } from "./city.ts";
import { unitName, groupName } from "./unitNames.ts";
import { Amount, fmt, useText } from "./ui.tsx";

export function CityReview({
  cards,
  save,
  close,
}: {
  cards: CityItem[];
  save: (a: CityItem[]) => void;
  close: () => void;
}) {
  const t = useText(),
    [items, set] = useState(cards);
  const { totals, conflicts } = cityTotals(items);
  const ready = items.filter((a) => a.id && a.value);
  return (
    <section className="cityReview">
      <h3>
        Troops in the City · {items.length} {t("cards", "kort")}
      </h3>
      <p>
        {t(
          "Check portraits and counts. Only matched cards with a number replace stock. Other balances stay unchanged. Matching Mercs in one image are added together.",
          "Kontrollera porträtt och antal. Bara kort med vald trupp och antal ersätter saldot. Övriga saldon behålls. Samma Merc på en bild summeras.",
        )}
      </p>
      <div className="cityGrid">
        {items.map((a, i) => (
          <div
            key={i}
            className={
              a.id && a.value && !conflicts.has(a.id) ? "" : "unmatched"
            }
          >
            <img alt={t("Card", "Kort") + " " + (i + 1)} src={a.image} />
            <label>
              {t("Image", "Bild")} {a.source} · {t("Count", "Antal")}
              <Amount
                label={t("Count", "Antal") + " " + (i + 1)}
                value={a.value ? Number(a.value) : undefined}
                onChange={(v) =>
                  set(
                    items.map((b) =>
                      b === a ? { ...a, value: String(v ?? "") } : b,
                    ),
                  )
                }
              />
            </label>
            <select
              aria-label={t("Unit", "Trupp") + " " + (i + 1)}
              value={a.id}
              onChange={(e) =>
                set(
                  items.map((b) =>
                    b === a || (!b.id && similar(a.key, b.key))
                      ? { ...b, id: e.target.value }
                      : b,
                  ),
                )
              }
            >
              <option value="">
                {t("Choose unit or skip", "Välj trupp eller hoppa över")}
              </option>
              {[...catalog]
                .sort(
                  (u, v) =>
                    Number(v.level === a.tier) - Number(u.level === a.tier),
                )
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.tier} {unitName(u)} · {groupName(u.group)}
                  </option>
                ))}
            </select>
            {conflicts.has(a.id) ? (
              <small>
                {t(
                  "Duplicate. Clear one selection.",
                  "Dublett. Ta bort ett av valen.",
                )}
              </small>
            ) : (
              a.id &&
              a.value && (
                <small>
                  {t("New balance", "Nytt saldo")} · {fmt(totals.get(a.id)!)}
                </small>
              )
            )}
          </div>
        ))}
      </div>
      <div className="split">
        <button
          disabled={!ready.length || !!conflicts.size}
          className="primary"
          onClick={() => save(ready)}
        >
          {t("Save", "Spara")} {ready.length} / {items.length}{" "}
          {t("cards", "kort")}
        </button>
        <button onClick={close}>{t("Cancel", "Avbryt")}</button>
      </div>
    </section>
  );
}
