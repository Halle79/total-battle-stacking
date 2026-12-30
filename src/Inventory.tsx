import { CityReview } from "./CityReview.tsx";
import { similar, cityTotals, type CityItem } from "./city.ts";
import { ArmyGrid } from "./ArmyGrid.tsx";
import { unitName } from "./unitNames.ts";
import { useEffect, useRef, useState } from "react";
import { Upload, Undo2 } from "lucide-react";
import { catalog, type Book } from "./domain.ts";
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
    [revision, reset] = useState(0),
    [cards, setCards] = useState<CityItem[]>([]),
    [pending, setPending] = useState<Scan[]>([]),
    [busy, setBusy] = useState(false),
    [message, notify] = useState(""),
    [previous, setPrevious] =
      useState<Pick<Book, "stock" | "portraits" | "cityNames">>();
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
      const { entries: all, city } = await inspect(files);
      if (!active.current) return;
      setCards(
        city.map((c) => {
          const match = Object.keys(book.cityNames).find((k) =>
            similar(k, c.key),
          );
          const id = match ? book.cityNames[match] : c.id;
          return { ...c, id: catalog.some((u) => u.id === id) ? id : "" };
        }),
      );
      const portraits = { ...book.portraits },
        stock = { ...book.stock },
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
        if (line.portrait) portraits[line.id] = line.portrait;
        seen.add(line.id);
      }
      if (seen.size) {
        setPrevious({
          stock: book.stock,
          portraits: book.portraits,
          cityNames: book.cityNames,
        });
        edit({ stock, portraits });
        reset((n) => n + 1);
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
          : city.length
            ? ""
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
            disabled={busy || cards.length > 0}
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
          "Review Troops in the City before saving. Best Troops updates clear matches automatically. Check uncertain rows and Start march images below. Up to 10 images, 12 MB each. Portraits from Best Troops are saved locally.",
          "Granska Troops in the City före sparande. Best Troops uppdaterar tydliga träffar automatiskt. Granska osäkra träffar och Start march nedan. Högst 10 bilder, 12 MB per bild. Porträtt från Best Troops sparas lokalt.",
        )}
      </p>
      <strong role="status">{message}</strong>
      {previous && (
        <button
          onClick={() => {
            edit(previous);
            setPrevious(undefined);
            notify("");
          }}
        >
          <Undo2 size={16} />
          {t("Undo", "Ångra")}
        </button>
      )}
      {cards.length > 0 && (
        <CityReview
          cards={cards}
          close={() => setCards([])}
          save={(items) => {
            const stock = { ...book.stock },
              portraits = { ...book.portraits },
              cityNames = { ...book.cityNames };
            const { totals } = cityTotals(items);
            for (const [id, n] of totals) stock[id] = n;
            for (const a of items) {
              if (a.portrait) portraits[a.id] = a.portrait;
              for (const k of Object.keys(cityNames))
                if (similar(k, a.key)) delete cityNames[k];
              cityNames[a.key] = a.id;
            }
            setPrevious({
              stock: book.stock,
              portraits: book.portraits,
              cityNames: book.cityNames,
            });
            edit({ stock, portraits, cityNames });
            reset((n) => n + 1);
            setCards([]);
            notify(
              t("Updated balances", "Uppdaterade saldon") + " · " + totals.size,
            );
          }}
        />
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
              edit({
                stock: { ...book.stock, [r.id]: +r.value },
                portraits: r.portrait
                  ? { ...book.portraits, [r.id]: r.portrait }
                  : book.portraits,
              });
              setPrevious(undefined);
              reset((n) => n + 1);
              setPending(pending.filter((_, j) => i !== j));
            }}
          >
            {t("Save", "Spara")}
          </button>
        </div>
      ))}
      <fieldset className="roster" disabled={busy}>
        <ArmyGrid key={revision} book={book} update={update} />
      </fieldset>
    </div>
  );
}
