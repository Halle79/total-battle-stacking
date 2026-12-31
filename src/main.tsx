import { Overview } from "./Overview.tsx";
import { LayoutDashboard } from "lucide-react";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Shield,
  Layers,
  Boxes,
  BookOpen,
  Users,
  ScrollText,
  Globe,
  Download,
  ArrowRight,
} from "lucide-react";
import {
  type Book,
  config,
  example,
  initial,
  planMarch,
  schema,
  catalog,
} from "./domain.ts";
import { repository, type Skipped } from "./storage.ts";
import { unitName } from "./unitNames.ts";
import { Language, useText, Amount, fmt } from "./ui.tsx";
import { Inventory } from "./Inventory.tsx";
import { Planner } from "./Planner.tsx";
import "./theme.css";

// En delad länk är en förhandsvisning. Inga lokala data ersätts utan ett aktivt val.
function linkPlan() {
  try {
    if (location.hash.startsWith("#plan=") && location.hash.length < 16000)
      return config.parse(
        JSON.parse(decodeURIComponent(location.hash.slice(6))),
      );
  } catch {
    return null;
  }
}
function storedLanguage() {
  try {
    return localStorage.getItem("march.lang");
  } catch {
    return null;
  }
}
function App() {
  const [sv, setSv] = useState(
    () =>
      storedLanguage() === "sv" ||
      (!storedLanguage() && navigator.language.startsWith("sv")),
  );
  return (
    <Language.Provider value={sv}>
      <Shell
        switchLang={() => {
          setSv(!sv);
          try {
            localStorage.setItem("march.lang", sv ? "en" : "sv");
          } catch {}
        }}
      />
    </Language.Provider>
  );
}
function Shell({ switchLang }: { switchLang: () => void }) {
  const t = useText(),
    [page, open] = useState(0),
    [demo, show] = useState(false),
    [sample, setSample] = useState(example);
  const [error, warn] = useState(""),
    [shared, invite] = useState(linkPlan);
  const [loaded] = useState(() => {
    const skipped: Skipped[] = [];
    try {
      return { book: repository.load(skipped), skipped };
    } catch {
      return { book: null, skipped: [] };
    }
  });
  const [saved, setSaved] = useState(loaded.book);
  const [skipped, setSkipped] = useState(loaded.skipped);
  useEffect(() => {
    document.documentElement.lang = t("en", "sv");
  }, [t]);
  const book = demo ? sample : (saved ?? initial());
  const edit = (patch: Partial<Book>) => {
    const next = { ...book, ...patch };
    if (demo) {
      setSample(next);
      return;
    }
    try {
      repository.save(next);
      setSaved(next);
      warn("");
    } catch {
      warn(
        t(
          "Could not save. Check the values or local storage.",
          "Kunde inte spara. Kontrollera värden eller lokal lagring.",
        ),
      );
    }
  };
  useEffect(() => {
    window.onhashchange = () => invite(linkPlan());
    return () => {
      window.onhashchange = null;
    };
  }, []);
  const nav = [
    t("March planner", "Marschplan"),
    t("My army", "Mitt lager"),
    t("Profiles", "Profiler"),
    t("Battle reports", "Stridsrapporter"),
    t("Academy", "Guide"),
    t("Overview", "Översikt"),
  ];
  const icons = [Layers, Boxes, Users, ScrollText, BookOpen, LayoutDashboard];
  const [name, setName] = useState(""),
    [report, setReport] = useState({ sent: 0, loss: 0, damage: 0 });
  const p = book.plan;
  const skippedName = ({ field, id }: Skipped) => {
    if (field === "cap") return id;
    if (field === "reserve") return t("Other ", "Övrig ") + id;
    const u = catalog.find((u) => u.id === id)!;
    return (
      u.tier + " " + unitName(u) + (field === "strength" ? " Strength" : "")
    );
  };
  const backup = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(book)], { type: "application/json" }),
    );
    link.download = "marchbook.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return (
    <>
      <header>
        <nav>
          <strong>
            <Shield size={25} />
            Marchbook
          </strong>
          <button className="plain" onClick={switchLang}>
            <Globe size={16} />
            {t("Svenska", "English")}
          </button>
        </nav>
      </header>
      <main>
        <div className="nav">
          {nav.map((n, i) => {
            const Icon = icons[i];
            return (
              <button key={i} aria-pressed={i === page} onClick={() => open(i)}>
                <Icon size={16} />
                {n}
              </button>
            );
          })}
        </div>
        <div className="split intro">
          <div>
            <div className="tag">
              TOTAL BATTLE /{" "}
              {demo
                ? t("EXAMPLE", "EXEMPEL")
                : t("LOCAL PROFILE", "LOKAL PROFIL")}
            </div>
            <h1>{nav[page]}</h1>
          </div>
          <button
            onClick={() => {
              show(!demo);
              open(0);
            }}
          >
            {demo
              ? t("Back to my army", "Till min armé")
              : t("Try an example", "Testa exempel")}
            <ArrowRight size={15} />
          </button>
        </div>
        {demo && (
          <p className="alert">
            {t(
              "Example only. Changes stay separate from your inventory.",
              "Exempelläge. Ändringar påverkar inte ditt lager.",
            )}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {!saved && (
          <p className="alert">
            {t(
              "Stored data could not be read. Restore a backup before editing.",
              "Sparade data kunde inte läsas. Återställ en säkerhetskopia före ändringar.",
            )}
          </p>
        )}
        {!demo && skipped.length > 0 && (
          <div className="alert" role="status">
            {t(
              "Your army was imported from version 1, but these values could not be read. Enter them again:",
              "Armén importerades från version 1, men de här värdena kunde inte läsas. Ange dem igen:",
            )}
            <ul>
              {skipped.map((s) => (
                <li key={s.field + s.id}>
                  {skippedName(s)}: “{s.text}”
                </li>
              ))}
            </ul>
            <button onClick={() => setSkipped([])}>
              {t("Dismiss", "Avvisa")}
            </button>
          </div>
        )}
        {shared && (
          <div className="panel">
            {t("Shared plan", "Delad plan")} · {shared.captain} {shared.epic} ·{" "}
            {shared.caps.join(" / ")} · {shared.strategy}
            <button
              onClick={() => {
                edit({ plan: shared });
                invite(undefined);
                history.replaceState(null, "", location.pathname);
              }}
            >
              {t("Apply", "Använd")}
            </button>
            <button
              onClick={() => {
                invite(undefined);
                history.replaceState(null, "", location.pathname);
              }}
            >
              {t("Dismiss", "Avvisa")}
            </button>
          </div>
        )}
        {page === 5 && (
          <Overview
            book={book}
            open={open}
            apply={(plan) => {
              edit({ plan });
              open(0);
            }}
          />
        )}
        {page === 0 && <Planner book={book} edit={edit} open={open} />}
        {page === 1 && <Inventory key={String(demo)} book={book} edit={edit} />}
        {page === 2 && (
          <section className="panel">
            <h2>{t("Saved marches", "Sparade marscher")}</h2>
            <p>
              {t(
                "Profiles remember limits, priorities and unit selection. Captain and Epic are labels. Inventory stays current.",
                "Profiler sparar gränser, prioritet och val av trupper. Kapten och Epic är etiketter. Aktuellt lager används alltid.",
              )}
            </p>
            <div className="fields">
              {(["captain", "epic"] as const).map((k) => (
                <label key={k}>
                  {k === "epic" ? "Epic" : t("Captain", "Kapten")}
                  <input
                    maxLength={48}
                    value={p[k]}
                    onChange={(e) =>
                      edit({ plan: { ...p, [k]: e.target.value } })
                    }
                  />
                </label>
              ))}
              <label>
                {t("Profile name", "Profilnamn")}
                <input
                  value={name}
                  maxLength={48}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            </div>
            <button
              className="primary"
              disabled={!name.trim() || book.profiles.length >= 30}
              onClick={() => {
                edit({ profiles: [...book.profiles, { name, plan: p }] });
                setName("");
              }}
            >
              {t("Save current plan", "Spara aktuell plan")}
            </button>
            {book.profiles.map((a, i) => (
              <div className="split item" key={i}>
                <strong>
                  {a.name} · {a.plan.captain} {a.plan.epic}
                </strong>
                <button
                  onClick={() => {
                    edit({ plan: a.plan });
                    open(0);
                  }}
                >
                  {t("Use", "Använd")}
                </button>
                <button
                  onClick={() =>
                    edit({ profiles: book.profiles.filter((_, j) => i !== j) })
                  }
                >
                  {t("Remove", "Ta bort")}
                </button>
              </div>
            ))}
            <hr />
            <h2>{t("Move your inventory", "Flytta ditt lager")}</h2>
            <p>
              {t(
                "Your army is stored in this browser. Export here, then restore the JSON on your new device or website. Your file includes portraits and reports.",
                "Armén sparas i den här webbläsaren. Exportera här och återställ JSON-filen på den nya enheten eller webbplatsen. Porträtt och rapporter ingår.",
              )}
            </p>
            <div className="split">
              <button onClick={backup}>
                <Download size={15} />
                {t("Export backup", "Exportera kopia")}
              </button>
              <label className="fill">
                {t("Restore JSON", "Återställ JSON")}
                <input
                  hidden
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      if (file.size > 4000000) throw Error();
                      const restored = schema.parse(
                        JSON.parse(await file.text()),
                      );
                      if (
                        confirm(
                          t("Replace local data?", "Ersätt lokala data?") +
                            "\n" +
                            Object.values(restored.stock).filter((n) => n > 0)
                              .length +
                            t(" units in stock · ", " truppslag i lager · ") +
                            Object.keys(restored.portraits).length +
                            t(" portraits", " porträtt"),
                        )
                      )
                        edit(restored);
                    } catch {
                      warn(t("Invalid backup", "Ogiltig säkerhetskopia"));
                    }
                  }}
                />
              </label>
            </div>
          </section>
        )}
        {page === 3 && (
          <section className="panel">
            <h2>{t("Record an attack", "Registrera ett anfall")}</h2>
            <p>
              {t(
                "Enter actual battle results to compare losses.",
                "Ange utfall från spelet för att jämföra förluster.",
              )}
            </p>
            <label>
              Epic
              <input
                maxLength={48}
                value={p.epic}
                onChange={(e) => edit({ plan: { ...p, epic: e.target.value } })}
              />
            </label>
            <div className="fields">
              {(["sent", "loss", "damage"] as const).map((k, i) => (
                <label key={k}>
                  {
                    [
                      t("Sent", "Skickade"),
                      t("Lost", "Förlorade"),
                      t("Damage", "Skada"),
                    ][i]
                  }
                  <Amount
                    label={k}
                    value={report[k]}
                    max={k === "damage" ? Number.MAX_SAFE_INTEGER : 999999999}
                    onChange={(v) => setReport({ ...report, [k]: v ?? 0 })}
                  />
                </label>
              ))}
            </div>
            <button
              onClick={() =>
                setReport({
                  ...report,
                  sent: planMarch(book)
                    .flatMap((a) => a.rows)
                    .reduce((sum, r) => sum + r.qty, 0),
                })
              }
            >
              {t("Use planned count", "Hämta planerat antal")}
            </button>
            <button
              className="primary"
              disabled={!report.sent || report.loss > report.sent}
              onClick={() => {
                edit({
                  reports: [
                    {
                      ...report,
                      target: p.epic,
                      date: new Date().toISOString(),
                    },
                    ...book.reports,
                  ].slice(0, 200),
                });
                setReport({ sent: 0, loss: 0, damage: 0 });
              }}
            >
              {t("Save", "Spara")}
            </button>
            {book.reports.map((r, i) => (
              <p key={i} className="item">
                {r.date.slice(0, 10)} · {r.target} · {fmt(r.damage)}{" "}
                {t("damage", "skada")} · {fmt(r.loss)} / {fmt(r.sent)} (
                {((100 * r.loss) / r.sent).toFixed(1)}% {t("lost", "förlust")}){" "}
                <button
                  onClick={() =>
                    edit({ reports: book.reports.filter((_, j) => j !== i) })
                  }
                >
                  ×
                </button>
              </p>
            ))}
          </section>
        )}
        {page === 4 && (
          <section className="panel">
            <h2>{t("Your first march", "Din första marsch")}</h2>
            {[
              [
                t("1. Choose limits", "1. Välj kapacitet"),
                t(
                  "Enter the helmet value from Start march. Guardsmen, Specialists and Engineers share Leadership. Monsters use Dominance and mercenaries use Authority. Select each meter to edit it.",
                  "Ange hjälmens maxvärde i Start march. Guardsmen, Specialists och Engineers delar Leadership. Monsters använder Dominance och Mercs Authority. Tryck på varje mätare för att ändra.",
                ),
              ],
              [
                t("2. Add stock", "2. Fyll i lager"),
                t(
                  "Use My army for screenshots or manual entry. Blank and zero balances are excluded automatically.",
                  "Använd Mitt lager för skärmbilder eller manuell inmatning. Tomma saldon och nollor utesluts automatiskt.",
                ),
              ],
              [
                t("3. Choose tiers", "3. Vilka nivåer ska jag välja?"),
                t(
                  "Compare your current selection with the two highest Guardsmen tiers in stock. Fewer tiers can make each stack larger. Check all three limits before applying. Test against the same Epic to compare losses.",
                  "Jämför dina val med de två högsta Guardsmen-nivåerna i lager. Färre nivåer kan ge större stackar. Kontrollera alla tre gränser innan du väljer. Testa mot samma Epic och jämför förlusterna.",
                ),
              ],
              [
                t("4. Read your march", "4. Så läser du marschen"),
                t(
                  "Send is the number to enter in the game. For example, 224 Battle Griffin VI cost 224 × 20 = 4,480 Leadership. Stock and rounding can leave points unused. A 50% Dominance limit allows up to half your points for monsters.",
                  "Skriv in antalet under Ta med i spelet. Exempelvis kostar 224 Battle Griffin VI totalt 224 × 20 = 4 480 Leadership. Lager och avrundning kan lämna poäng över. Med 50 % Dominance får monster använda högst halva poängutrymmet.",
                ),
              ],
              [
                t("5. Balance stacks", "5. Balansera stackar"),
                t(
                  "7,000 G3 Archers × 160 / 290 gives 3,862 G4 after rounding down. Every stack gets the same Strength across all types and tiers. The weakest tier always has the most troops. If Leadership troops run short, all stacks shrink together. Click a result to see your math. A priority group gets its share first.",
                  "7 000 G3 Archers × 160 / 290 ger 3 862 G4 efter avrundning nedåt. Alla stackar får samma Strength oavsett trupptyp och nivå. Den svagaste nivån har alltid flest trupper. Räcker lagret inte minskar alla Leadership-stackar tillsammans. Tryck på resultatet för att se din uträkning. Prioriterad grupp får plats först.",
                ),
              ],
              [
                t("6. Advanced strategies", "6. Avancerade strategier"),
                t(
                  "Protection gives lower tiers more HP so they are hit first. With a 1% gap each tier has at least 1% more HP than the next. Base HP is built in. Enter your own in My army to include bonuses. Strength per point fills efficient units first within each group. Neither predicts enemy targeting or damage.",
                  "Skydd ger lägre nivåer mer HP så att de tar slagen först. Med 1 % marginal har varje nivå minst 1 % mer HP än nästa. Grundvärden för HP finns inbyggda. Ange egna i Mitt lager för att räkna med bonusar. Styrka per poäng fyller effektiva enheter först inom varje grupp. Inget läge förutsäger fiendens mål eller skada.",
                ),
              ],
              [
                t("7. Compare", "7. Jämför"),
                t(
                  "Save a profile per captain and Epic. Log actual attacks under Battle reports. Settings links include these names, never your stock.",
                  "Spara en profil per kapten och Epic. Logga anfall under Stridsrapporter. Delade länkar innehåller namnen men aldrig ditt lager.",
                ),
              ],
            ].map(([title, body]) => (
              <div key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </section>
        )}
        <footer>
          <span>
            Marchbook · v2 beta ·{" "}
            {t("Saved in this browser", "Sparas i webbläsaren")}
          </span>
          <a href="/classic.html">{t("Classic v1", "Klassisk v1")}</a>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
