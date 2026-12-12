import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { changeQty, db, snapshot, unitPrice, type Wine } from "../lib/db";
import { eur, status } from "../lib/status";
import { ApiError, searchPrice } from "../lib/api";
import { useUi } from "../App";
import { WineVisual } from "./Bottle";

export function Window({ w }: { w: Pick<Wine, "drinkFrom" | "drinkTo" | "peakFrom" | "peakTo"> }) {
  const year = new Date().getFullYear();
  const lo = Math.min(w.drinkFrom, year) - 1, hi = Math.max(w.drinkTo, year) + 1;
  const pc = (y: number) => ((y - lo) / (hi - lo)) * 100;
  const now = pc(year + 0.5);
  return (
    <>
      <div className="win">
        <div className="r" style={{ left: `${pc(w.drinkFrom)}%`, width: `${pc(w.drinkTo + 1) - pc(w.drinkFrom)}%` }} />
        <div className="p" style={{ left: `${pc(w.peakFrom)}%`, width: `${pc(w.peakTo + 1) - pc(w.peakFrom)}%` }} />
        <div className={`now${now > 70 ? " right" : ""}`} style={{ left: `${now}%` }}><span>{year}</span></div>
      </div>
      <div className="yrs"><span>{lo}</span><span>{hi}</span></div>
    </>
  );
}

export function Fiche({ id, onClose }: { id: string; onClose: () => void }) {
  const { toast } = useUi();
  const w = useLiveQuery(() => db.wines.get(id), [id]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [editPrice, setEditPrice] = useState(false);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);

  if (!w) return null;
  const s = status(w);
  const p = w.price;
  const max = p ? Math.max(...p.sources.map((x) => x.price), 1) : 1;

  const refresh = async () => {
    setBusy(true); setErr("");
    try {
      const price = await searchPrice(w);
      await db.wines.update(w.id, { price, updatedAt: Date.now() });
      await snapshot();
    } catch (e) {
      setErr(e instanceof ApiError ? (e.code === "bad_code" ? `${e.message} Saisis-le dans les réglages (bouton ⋯ en haut de la cave).` : e.message) : "La recherche a échoué.");
    } finally { setBusy(false); }
  };

  const remove = async () => {
    const copy = { ...w };
    await db.wines.delete(w.id);
    await snapshot();
    onClose();
    toast(`${w.producer} supprimé de la cave`, async () => { await db.wines.put(copy); await snapshot(); });
  };

  return (
    <div className="sheet" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pane" role="dialog" aria-label={w.producer}>
        <div className="hero">
          <div>
            <h2>{w.producer}</h2>
            <p>{[w.cuvee, w.vintage ?? "Non millésimé", w.appellation].filter(Boolean).join(" · ")}</p>
            <span className={`badge b-${s.key}`}>{s.label}</span>
          </div>
          <div className="side">
            <button className="close" aria-label="Fermer" onClick={onClose} autoFocus>×</button>
            <WineVisual wine={w} />
          </div>
        </div>

        <div className="sec">
          <h3>Quand le boire</h3>
          <Window w={w} />
          <p style={{ margin: "10px 0 0" }}>Meilleure période : <b>{w.peakFrom} à {w.peakTo}</b>. Buvable de {w.drinkFrom} à {w.drinkTo}.</p>
          {w.windowNote && <p className="price" style={{ margin: "6px 0 0" }}>{w.windowNote}</p>}
        </div>

        <div className="sec">
          <h3>Prix estimé</h3>
          {unitPrice(w) ? (
            <>
              <div className="big">{eur(unitPrice(w))}</div>
              <span className="price">
                par bouteille
                {w.manualPrice != null ? " · prix saisi à la main" : p ? ` · ${eur(p.low)} à ${eur(p.high)} · ${p.sources.length} sources · confiance ${p.confidence}` : ""}
              </span>
            </>
          ) : <p style={{ margin: 0 }}>Pas encore de prix.</p>}
          {p && (
            <>
              <div className="src">
                {p.sources.map((x, i) => (
                  <div key={i}>
                    <a href={x.url} target="_blank" rel="noreferrer">{x.name}</a><b>{eur(x.price)}</b>
                    <span className="meter"><u style={{ width: `${(x.price / max) * 100}%` }} /></span>
                    {x.note && <small>{x.note}</small>}
                  </div>
                ))}
              </div>
              <details>
                <summary>En savoir plus : résumé de la recherche</summary>
                <p>{p.summary}</p>
                {p.trend && <p>{p.trend}</p>}
                <p className="price">Recherche du {new Date(p.searchedAt).toLocaleDateString("fr-FR", { dateStyle: "long" })}. Estimation indicative, à recouper avant une vente.</p>
              </details>
            </>
          )}
          {err && <div className="err">{err}</div>}
          <div className="row2" style={{ marginTop: 14 }}>
            <button className="btn sec2" onClick={refresh} disabled={busy}>{busy ? <><span className="spin" /> Recherche…</> : p ? "Mettre à jour" : "Chercher le prix"}</button>
            <button className="btn sec2" onClick={() => setEditPrice((v) => !v)}>Saisir un prix</button>
          </div>
          {editPrice && (
            <form style={{ marginTop: 10 }} onSubmit={async (e) => {
              e.preventDefault();
              const v = new FormData(e.currentTarget).get("p") as string;
              const n = v.trim() === "" ? undefined : Number(v.replace(",", "."));
              await db.wines.update(w.id, { manualPrice: Number.isFinite(n) ? n : undefined, updatedAt: Date.now() });
              await snapshot(); setEditPrice(false);
            }}>
              <label className="f">Prix par bouteille en euros (vide pour revenir à l'estimation)
                <input id="manual-price" name="p" inputMode="decimal" defaultValue={w.manualPrice ?? ""} />
              </label>
              <button className="btn pri" style={{ marginTop: 8 }}>Enregistrer</button>
            </form>
          )}
        </div>

        <div className="sec">
          <h3>Fiche</h3>
          <dl>
            <dt>Région</dt><dd>{[w.region, w.country].filter(Boolean).join(", ")}</dd>
            <dt>Appellation</dt><dd>{w.appellation}</dd>
            {w.grapes && <><dt>Cépages</dt><dd>{w.grapes}</dd></>}
            {w.abv && <><dt>Degré</dt><dd>{w.abv}</dd></>}
            {w.tasting && <><dt>Dégustation</dt><dd>{w.tasting}</dd></>}
            <dt>En cave</dt><dd>{w.qty} bouteille{w.qty > 1 ? "s" : ""}{unitPrice(w) ? ` · ${eur(w.qty * unitPrice(w))}` : ""}</dd>
          </dl>
          <label className="f" style={{ marginTop: 12 }}>Emplacement
            <input id="location" defaultValue={w.location ?? ""} placeholder="Ex. casier B, rangée 3" onBlur={(e) => db.wines.update(w.id, { location: e.target.value.trim() || undefined })} />
          </label>
        </div>

        <div style={{ margin: "14px 16px 0" }} className="stack">
          <div className="row2">
            <button className="btn dan" disabled={!w.qty} onClick={() => changeQty([w.id], -1)}>Sortir une</button>
            <button className="btn pri" onClick={() => changeQty([w.id], 1)}>Ajouter une</button>
          </div>
          <button className="btn dan" onClick={remove}>Supprimer ce vin de la cave</button>
        </div>
      </div>
    </div>
  );
}
