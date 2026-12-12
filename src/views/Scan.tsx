import { useRef, useState } from "react";
import type { WineId } from "../../netlify/lib/schemas";
import { ApiError, recognize, searchPrice, shrink } from "../lib/api";
import { changeQty, db, snapshot, wineKey, type Color, type Wine } from "../lib/db";
import { useUi } from "../App";
import { Window } from "./Fiche";
import { AccessCode } from "./AccessCode";

type Draft = Omit<WineId, "found" | "confidence" | "alternatives">;
const YEAR = new Date().getFullYear();
const EMPTY: Draft = {
  producer: "", cuvee: "", vintage: null, appellation: "", region: "", country: "France", color: "rouge",
  grapes: "", abv: "", tasting: "", drinkFrom: YEAR, drinkTo: YEAR + 5, peakFrom: YEAR + 1, peakTo: YEAR + 4, windowNote: "",
};
const COLORS: Color[] = ["rouge", "blanc", "rosé", "bulles", "liquoreux"];

export function Scan() {
  const { go, toast } = useUi();
  const file = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<"idle" | "busy" | "form">("idle");
  const [preview, setPreview] = useState("");
  const [thumb, setThumb] = useState<string>();
  const [result, setResult] = useState<WineId | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const lastFile = useRef<File | undefined>(undefined);

  const reset = () => { setNeedCode(false); setPhase("idle"); setPreview(""); setThumb(undefined); setResult(null); setDraft(EMPTY); setQty(1); setErr(""); if (file.current) file.current.value = ""; };

  const onFile = async (f?: File) => {
    if (!f) return;
    lastFile.current = f;
    setErr(""); setNeedCode(false);
    let img;
    try { img = await shrink(f); } catch { setErr("Impossible de lire cette image."); return; }
    setPreview(img.dataUrl); setThumb(img.thumb); setPhase("busy");
    try {
      const r = await recognize(img.base64, "image/jpeg");
      if (!r.found) { setErr("Je ne trouve pas d'étiquette lisible. Essaie une photo plus nette et bien de face, ou saisis le vin à la main."); setPhase("form"); return; }
      const { found: _f, confidence: _c, alternatives: _a, ...d } = r;
      setResult(r); setDraft(d); setPhase("form");
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "La reconnaissance a échoué.");
      if (e instanceof ApiError && e.code === "bad_code") { setNeedCode(true); setPhase("idle"); return; }
      setPhase("form");
    }
  };

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const num = (v: string) => (v === "" ? null : parseInt(v, 10));

  const add = async () => {
    if (!draft.producer.trim()) { setErr("Indique au moins le domaine ou le château."); return; }
    const id = wineKey(draft.producer, draft.cuvee, draft.vintage);
    const existing = await db.wines.get(id);
    if (existing) {
      await changeQty([id], qty);
    } else {
      const w: Wine = { ...draft, id, qty: 0, photo: thumb, createdAt: Date.now(), updatedAt: Date.now() };
      await db.wines.add(w);
      await changeQty([id], qty);
    }
    const name = draft.producer;
    toast(`${qty} ${name} ajoutée${qty > 1 ? "s" : ""}`, async () => {
      await changeQty([id], -qty);
      if (!existing) { await db.wines.delete(id); await snapshot(); }
    });
    // Prix en arrière-plan, sans bloquer l'ajout.
    if (!existing?.price) {
      searchPrice(draft)
        .then(async (price) => { await db.wines.update(id, { price }); await snapshot(); })
        .catch(() => {});
    }
    reset();
    go("cave");
  };

  return (
    <section>
      <header className="top">
        <h1>Scanner</h1>
        <p>Prends l'étiquette en photo, l'IA reconnaît le vin.</p>
      </header>
      <main>
        <input ref={file} id="photo" type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />

        {phase === "idle" && (
          <div className="stack">
            <label className="drop" htmlFor="photo">
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="4" /></svg>
              <b>Photographier l'étiquette</b>
              <span className="price">Bien de face, avec le millésime visible</span>
            </label>
            {err && <div className="err">{err}</div>}
            {needCode && <div className="sec flat" style={{ marginTop: 0 }}><AccessCode onSaved={() => onFile(lastFile.current)} /></div>}
            <button className="btn sec2" onClick={() => setPhase("form")}>Saisir un vin à la main</button>
          </div>
        )}

        {phase === "busy" && (
          <div className="stack">
            <div className="drop" style={{ cursor: "default" }}><img src={preview} alt="Photo de l'étiquette" /></div>
            <p style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "center", margin: 0 }}><span className="spin" /> Lecture de l'étiquette…</p>
          </div>
        )}

        {phase === "form" && (
          <div className="stack">
            {preview && <img src={preview} alt="Photo de l'étiquette" style={{ maxHeight: 160, objectFit: "contain", borderRadius: 14 }} />}
            {err && <div className="err">{err}</div>}
            {result && <p style={{ margin: 0 }}><span className="badge b-ready">Reconnu à {Math.round(result.confidence)} %</span> Vérifie et corrige si besoin.</p>}
            {result && result.alternatives.length > 0 && (
              <details style={{ marginTop: 0 }}>
                <summary>Ce n'est pas ce vin ?</summary>
                <div className="alt">
                  {result.alternatives.map((a, i) => (
                    <button key={i} onClick={() => setDraft((d) => ({ ...d, producer: a.producer, cuvee: a.cuvee, vintage: a.vintage }))}>
                      {[a.producer, a.cuvee, a.vintage].filter(Boolean).join(" · ")}
                    </button>
                  ))}
                </div>
              </details>
            )}

            <div className="sec flat stack" style={{ marginTop: 0 }}>
              <label className="f">Domaine, château ou maison<input id="producer" value={draft.producer} onChange={(e) => set("producer", e.target.value)} /></label>
              <label className="f">Cuvée<input id="cuvee" value={draft.cuvee} onChange={(e) => set("cuvee", e.target.value)} /></label>
              <div className="row2">
                <label className="f">Millésime<input id="vintage" inputMode="numeric" value={draft.vintage ?? ""} placeholder="NM" onChange={(e) => set("vintage", num(e.target.value))} /></label>
                <label className="f">Couleur
                  <select id="color" value={draft.color} onChange={(e) => set("color", e.target.value as Color)}>{COLORS.map((c) => <option key={c}>{c}</option>)}</select>
                </label>
              </div>
              <div className="row2">
                <label className="f">Appellation<input id="appellation" value={draft.appellation} onChange={(e) => set("appellation", e.target.value)} /></label>
                <label className="f">Région<input id="region" value={draft.region} onChange={(e) => set("region", e.target.value)} /></label>
              </div>
            </div>

            <div className="sec flat" style={{ marginTop: 0 }}>
              <h3>Quand le boire</h3>
              <Window w={draft} />
              <div className="row2" style={{ marginTop: 12 }}>
                <label className="f">Apogée de<input id="peak-from" inputMode="numeric" value={draft.peakFrom} onChange={(e) => set("peakFrom", num(e.target.value) ?? YEAR)} /></label>
                <label className="f">à<input id="peak-to" inputMode="numeric" value={draft.peakTo} onChange={(e) => set("peakTo", num(e.target.value) ?? YEAR)} /></label>
                <label className="f">Buvable de<input id="drink-from" inputMode="numeric" value={draft.drinkFrom} onChange={(e) => set("drinkFrom", num(e.target.value) ?? YEAR)} /></label>
                <label className="f">à<input id="drink-to" inputMode="numeric" value={draft.drinkTo} onChange={(e) => set("drinkTo", num(e.target.value) ?? YEAR)} /></label>
              </div>
              {draft.windowNote && <p className="price" style={{ margin: "8px 0 0" }}>{draft.windowNote}</p>}
            </div>

            <div className="sec flat" style={{ marginTop: 0, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <b>Quantité</b>
              <div className="step">
                <button aria-label="Moins" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
                <b>{qty}</b>
                <button aria-label="Plus" onClick={() => setQty((q) => q + 1)}>+</button>
              </div>
            </div>

            <button className="btn pri" onClick={add}>Ajouter {qty} bouteille{qty > 1 ? "s" : ""} à la cave</button>
            <button className="btn sec2" onClick={reset}>Recommencer</button>
            <p className="note">Le prix est recherché automatiquement après l'ajout.</p>
          </div>
        )}
      </main>
    </section>
  );
}
