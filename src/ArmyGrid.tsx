import { useState } from "react";
import { catalog, groups, type Book, type Unit } from "./domain.ts";
import { UnitIcon, Portrait } from "./UnitLabel.tsx";
import { unitName, groupName, family } from "./unitNames.ts";
import { fmt, useText, Amount } from "./ui.tsx";

import { families, armyGroups } from "./army.ts";
type Change = (
  key: "stock" | "hp" | "strength",
  id: string,
  value?: number,
) => void;
function Card({
  book,
  u,
  update,
  editing,
  toggle,
}: {
  editing: boolean;
  toggle: () => void;
  book: Book;
  u: Unit;
  update: Change;
}) {
  const t = useText();
  const image = book.portraits?.[u.id],
    name = unitName(u);
  return (
    <article className="armyCard">
      <button aria-expanded={editing} onClick={toggle}>
        <Portrait unit={u} src={image} />
        <span>
          <em data-level={u.level}>{u.tier}</em> {name}
          <strong>
            {book.stock[u.id] === undefined ? "–" : fmt(book.stock[u.id])}
          </strong>
        </span>
      </button>
      {editing && (
        <div className="cardFields">
          {(["stock", "strength", "hp"] as const).map((key) => (
            <label key={key}>
              {key === "stock"
                ? t("Stock", "Antal")
                : key === "hp"
                  ? "HP"
                  : "Strength"}
              <Amount
                label={name + " " + key}
                value={
                  book[key][u.id] ??
                  (key === "strength"
                    ? u.strength
                    : key === "hp"
                      ? u.hp
                      : undefined)
                }
                onChange={(v) => update(key, u.id, v)}
              />
            </label>
          ))}
          <button className="fill" onClick={toggle}>
            {t("Done", "Klar")}
          </button>
        </div>
      )}
    </article>
  );
}

export function ArmyGrid({ book, update }: { book: Book; update: Change }) {
  const t = useText(),
    [filter, setFilter] = useState(""),
    [owned, setOwned] = useState(true);
  const [editing, setEditing] = useState("");
  const list = armyGroups(book, filter, owned, editing);
  const totals = (prefix: string) =>
    fmt(
      catalog.reduce(
        (s, u) =>
          s + (u.group.startsWith(prefix) ? (book.stock[u.id] ?? 0) : 0),
        0,
      ),
    );
  return (
    <>
      <div className="armyTotals">
        {["", ...families].map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => {
              setEditing("");
              setFilter(f);
            }}
          >
            <small>{f ? family(f) : t("Entire army", "Hela armén")}</small>
            <strong>{totals(f)}</strong>
          </button>
        ))}
      </div>
      <div className="split armyFilter">
        <select
          aria-label={t("Troop type", "Trupptyp")}
          value={filter}
          onChange={(e) => {
            setEditing("");
            setFilter(e.target.value);
          }}
        >
          <option value="">{t("Entire army", "Hela armén")}</option>
          {families.map((f) => (
            <optgroup key={f} label={family(f)}>
              <option value={f}>
                {t("All", "Alla")} {family(f)}
              </option>
              {groups
                .filter((g) => g.startsWith(f + " "))
                .map((g) => (
                  <option key={g} value={g}>
                    {groupName(g)}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={owned}
            onChange={(e) => {
              setEditing("");
              setOwned(e.target.checked);
            }}
          />
          {t("Only show units in stock", "Visa endast trupper i lager")}
        </label>
      </div>
      {list.length ? (
        <p>
          {t(
            "Tap a card to edit stock, Strength or HP. Changes save automatically. Zero or blank removes a unit from the march.",
            "Tryck på ett kort för att ändra antal, Strength eller HP. Ändringar sparas direkt. Noll eller tomt saldo tar bort truppen från marschen.",
          )}
        </p>
      ) : (
        <div className="why">
          <p>
            {t(
              "No units in stock here. Import screenshots or enter quantities manually.",
              "Inga trupper i lager här. Importera bilder eller fyll i antal manuellt.",
            )}
          </p>
          <button onClick={() => setOwned(false)}>
            {t("Show empty cards", "Visa tomma kort")}
          </button>
        </div>
      )}
      {list.map(({ group, units, count }) => (
        <section key={group}>
          <h3 className="armyHeading">
            <UnitIcon group={group} />
            {groupName(group)}
            <strong>{fmt(count)}</strong>
          </h3>
          <div className="armyGrid">
            {units.map((u) => (
              <Card
                key={u.id}
                editing={editing === u.id}
                toggle={() => setEditing(editing === u.id ? "" : u.id)}
                book={book}
                u={u}
                update={update}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
