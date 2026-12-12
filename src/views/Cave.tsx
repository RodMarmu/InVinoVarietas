import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { changeQty, db, unitPrice } from "../lib/db";
import { drinkNow, eur, status } from "../lib/status";
import { useUi } from "../App";
import { WineVisual } from "./Bottle";
import { Settings } from "./Settings";

export function Cave() {
  const { openWine, toast, go } = useUi();
  const wines = useLiveQuery(() => db.wines.orderBy("updatedAt").reverse().toArray(), []);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("Toutes");
  const [selMode, setSelMode] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [settings, setSettings] = useState(false);

  const all = wines ?? [];
  const bottles = all.reduce((a, w) => a + w.qty, 0);
  const value = all.reduce((a, w) => a + w.qty * unitPrice(w), 0);
  const now = all.filter((w) => w.qty && drinkNow(w)).reduce((a, w) => a + w.qty, 0);
  const chips = useMemo(() => ["Toutes", "À boire", "Épuisées", ...new Set(all.map((w) => w.region).filter(Boolean))], [all]);

  const shown = all
    .filter((w) => (filter === "Épuisées" ? w.qty === 0 : filter === "Toutes" ? true : filter === "À boire" ? w.qty > 0 && drinkNow(w) : w.region === filter))
    .filter((w) => !q || [w.producer, w.cuvee, w.appellation, w.region, w.vintage, w.location].join(" ").toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.qty > 0 ? 1 : 0) - (a.qty > 0 ? 1 : 0));

  const step = async (id: string, d: number) => {
    await changeQty([id], d);
    if (d < 0) {
      const w = all.find((x) => x.id === id);
      toast(`1 ${w?.producer ?? "bouteille"} sortie`, () => changeQty([id], 1));
    }
  };

  const exitSel = () => { setSelMode(false); setSel(new Set()); };
  const removeSelected = async () => {
    const ids = [...sel].filter((id) => (all.find((w) => w.id === id)?.qty ?? 0) > 0);
    await changeQty(ids, -1);
    exitSel();
    toast(`${ids.length} bouteille${ids.length > 1 ? "s" : ""} sortie${ids.length > 1 ? "s" : ""}`, () => changeQty(ids, 1));
  };
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <section>
      <header className="top">
        <div className="row">
          <h1>Ma cave</h1>
          <span style={{ display: "flex", gap: 8 }}>
            {all.length > 0 && <button className="ghost" onClick={() => (selMode ? exitSel() : setSelMode(true))}>{selMode ? "Terminé" : "Sélectionner"}</button>}
            <button className="ghost" aria-label="Réglages et sauvegarde" onClick={() => setSettings(true)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></svg>
            </button>
          </span>
        </div>
        <div className="kpi">
          <div><b>{bottles}</b><span>bouteilles</span></div>
          <div><b>{eur(value)}</b><span>valeur estimée</span></div>
          <div><b>{now}</b><span>à boire maintenant</span></div>
        </div>
      </header>
      <main>
        {wines && all.length === 0 ? (
          <div className="empty">
            <p>Ta cave est vide pour l'instant.</p>
            <button className="btn pri" onClick={() => go("scan")}>Scanner ma première bouteille</button>
          </div>
        ) : (
          <>
            <input className="search" type="search" placeholder="Chercher un vin, une région, un millésime…" aria-label="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="chips">
              {chips.map((c) => <button key={c} className="chip" aria-pressed={c === filter} onClick={() => setFilter(c)}>{c}</button>)}
            </div>
            <div className="list">
              {shown.map((w) => {
                const s = status(w);
                return (
                  <div key={w.id} className={`item${sel.has(w.id) ? " sel" : ""}${w.qty === 0 ? " zero" : ""}`} onClick={selMode ? () => toggle(w.id) : undefined}>
                    {selMode ? <input type="checkbox" className="check" aria-label={`Sélectionner ${w.producer}`} checked={sel.has(w.id)} onChange={() => toggle(w.id)} onClick={(e) => e.stopPropagation()} /> : <WineVisual wine={w} />}
                    <button className="info" onClick={(e) => { if (selMode) return; e.stopPropagation(); openWine(w.id); }}>
                      <h3>{w.producer}</h3>
                      <small>{[w.cuvee, w.vintage ?? "NM"].filter(Boolean).join(" · ")}</small>
                      <small>{w.appellation}{w.location ? ` · ${w.location}` : ""}</small>
                      <span className={`badge b-${s.key}`}>{s.label}</span>
                    </button>
                    <div className="qty" onClick={(e) => e.stopPropagation()}>
                      <div className="step">
                        <button aria-label="Sortir une bouteille" disabled={w.qty === 0} onClick={() => step(w.id, -1)}>−</button>
                        <b>{w.qty}</b>
                        <button aria-label="Ajouter une bouteille" onClick={() => step(w.id, 1)}>+</button>
                      </div>
                      <span className="price">{unitPrice(w) ? `${eur(unitPrice(w))} / btl` : "prix ?"}</span>
                    </div>
                  </div>
                );
              })}
              {shown.length === 0 && <div className="empty">Aucun vin ne correspond.</div>}
            </div>
          </>
        )}
      </main>

      {selMode && (
        <div className="bar">
          <div className="in">
            <span>{sel.size ? `${sel.size} vin${sel.size > 1 ? "s" : ""} sélectionné${sel.size > 1 ? "s" : ""}` : "Touche les vins à sortir"}</span>
            <span>
              <button className="no" onClick={exitSel}>Annuler</button>
              <button className="go" disabled={!sel.size} onClick={removeSelected}>Sortir 1 de chaque</button>
            </span>
          </div>
        </div>
      )}
      {settings && <Settings onClose={() => setSettings(false)} />}
    </section>
  );
}
