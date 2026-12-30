import { UnitLabel } from "./UnitLabel.tsx";
import { unitName, groupName } from "./unitNames.ts";
import { useEffect, useRef, useState } from "react";
import { Upload, Undo2 } from "lucide-react";
import { catalog, groups, type Book } from "./domain.ts";
import { inspect, type Scan } from "./scan.ts";
import { Amount, useText } from "./ui.tsx";

export function Inventory({
  book,
  edit,
}: {
  book: Book;
  edit: (v: Partial<Book>) => void;
}) {
  const t = useText(),
    [group, setGroup] = useState("G Mounted"),
    [pending, setPending] = useState<Scan[]>([]),
    [busy, setBusy] = useState(false),
    [message, notify] = useState(""),
    [previous, setPrevious] = useState<Book["stock"]>();
  // Ett avslutat bildjobb får inte skriva över nya ändringar efter byte av sida.
  const active = useRef(true);
  useEffect(
    () => () => {
      active.current = false;
    },
    [],
  );
  const update = (
    key: "hp" | "stock" | "strength",
    id: string,
    value?: number,
  ) => {
    if (busy) return;
    const next = { ...book[key] };
    if (value === undefined || (!value && key !== "stock")) delete next[id];
    else next[id] = value;
    edit({ [key]: next });
    setPrevious(undefined);
  };
  async function scan(files: File[]) {
    setBusy(true);
    notify("");
    setPending([]);
    try {
      const all = await inspect(files);
      if (!active.current) return;
      const stock = { ...book.stock },
        review: Scan[] = [];
      const seen = new Set<string>();
      for (const line of all) {
        if (
          !line.id ||
          !line.safe ||
          !line.value ||
          all.some((r) => r.id === line.id && r.value !== line.value)
        ) {
          review.push(line);
          continue;
        }
        stock[line.id] = Number(line.value);
        seen.add(line.id);
      }
      if (seen.size) {
        setPrevious(book.stock);
        edit({ stock });
        setGroup(catalog.find((u) => seen.has(u.id))!.group);
      }
      setPending(review);
      notify(
        all.length
          ? t("Updated ", "Uppdaterade ") +
              seen.size +
              t(
                " balances. Check the results.",
                " saldon. Kontrollera resultatet.",
              )
          : t("No full rows found.", "Inga hela rader hittades."),
      );
    } catch {
      notify(
        t(
          "Could not read the file. Try a smaller PNG or JPEG.",
          "Bilden kunde inte läsas. Prova en mindre PNG eller JPEG.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="panel">
      <div className="split">
        <h2>{t("Troop inventory", "Mitt lager")}</h2>
        <label className="primary">
          <Upload size={17} />
          {busy
            ? t("Reading…", "Läser…")
            : t("Import screenshots", "Importera bilder")}
          <input
            hidden
            disabled={busy}
            type="file"
            multiple
            accept="image/png,image/webp,image/jpeg"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length) scan(files);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <p>
        {t(
          "Best Troops updates clear matches automatically. Check uncertain rows and Start march images below. Up to 10 images, 12 MB each. Processed on this device.",
          "Best Troops uppdaterar tydliga träffar automatiskt. Granska osäkra träffar och Start march nedan. Högst 10 bilder, 12 MB per bild. Behandlas på enheten.",
        )}
      </p>
      <strong role="status">{message}</strong>
      {previous && (
        <button
          onClick={() => {
            edit({ stock: previous });
            setPrevious(undefined);
            notify("");
          }}
        >
          <Undo2 size={16} />
          {t("Undo", "Ångra")}
        </button>
      )}
      {pending.map((r, i) => (
        <div className="review" key={i}>
          <img src={r.image} alt={t("Detected row", "Avläst rad")} />
          <select
            aria-label="Unit"
            value={r.id}
            onChange={(e) =>
              setPending(
                pending.map((p, j) =>
                  j === i ? { ...p, id: e.target.value } : p,
                ),
              )
            }
          >
            <option value="">—</option>
            {catalog.map((u) => (
              <option key={u.id} value={u.id}>
                {u.tier} {unitName(u)}
              </option>
            ))}
          </select>
          <Amount
            label="Stock"
            value={r.value ? +r.value : undefined}
            onChange={(v) =>
              setPending(
                pending.map((p, j) =>
                  i === j ? { ...p, value: String(v ?? "") } : p,
                ),
              )
            }
          />
          <button
            disabled={!r.id || !r.value}
            onClick={() => {
              update("stock", r.id, +r.value);
              setPending(pending.filter((_, j) => i !== j));
            }}
          >
            {t("Save", "Spara")}
          </button>
        </div>
      ))}
      <select
        aria-label="Group"
        value={group}
        onChange={(e) => setGroup(e.target.value)}
      >
        {groups.map((g) => (
          <option key={g} value={g}>
            {groupName(g)}
          </option>
        ))}
      </select>
      <p>
        {t(
          "Blank or zero stock excludes the unit from the march. Use effective stats per unit.",
          "Tomt fält eller 0 gör att truppen utesluts från marschen. Använd effektiva värden per enhet.",
        )}
      </p>
      <div className="inventory head">
        <span>{t("Unit", "Trupp")}</span>
        <span>{t("Stock", "Antal")}</span>
        <span>Strength</span>
        <span>HP</span>
      </div>
      {catalog
        .filter((u) => u.group === group)
        .map((u) => (
          <div className="inventory" key={u.id}>
            <UnitLabel unit={u} />
            {(["stock", "strength", "hp"] as const).map((key) => (
              <Amount
                key={key}
                label={unitName(u) + " " + key}
                value={
                  book[key][u.id] ??
                  (key === "strength" ? u.strength : undefined)
                }
                onChange={(v) => update(key, u.id, v)}
              />
            ))}
          </div>
        ))}
    </div>
  );
}
