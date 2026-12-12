import { useState } from "react";
import { db, exportData, importData, snapshot } from "../lib/db";
import { ApiError, searchPrice } from "../lib/api";
import { AccessCode } from "./AccessCode";

export function Settings({ onClose }: { onClose: () => void }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    const blob = new Blob([await exportData()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    a.download = `invinovarietas-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg("Sauvegarde téléchargée.");
  };

  const doImport = async (f?: File) => {
    if (!f) return;
    try {
      const n = await importData(await f.text());
      setMsg(`${n} vins restaurés.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Import impossible.");
    }
  };

  const refreshAll = async () => {
    setBusy(true);
    const wines = (await db.wines.toArray()).filter((w) => w.qty > 0);
    let ok = 0;
    for (const [i, w] of wines.entries()) {
      setMsg(`Mise à jour des prix : ${i + 1} sur ${wines.length}…`);
      try {
        const price = await searchPrice(w);
        await db.wines.update(w.id, { price });
        ok++;
      } catch (e) {
        if (e instanceof ApiError && (e.code === "no_key" || e.code === "offline" || e.code === "bad_code" || e.code === "no_passcode")) { setMsg(e.message); setBusy(false); return; }
      }
    }
    await snapshot();
    setMsg(`${ok} prix mis à jour sur ${wines.length}.`);
    setBusy(false);
  };

  return (
    <div className="sheet" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pane" role="dialog" aria-label="Réglages">
        <div className="hero"><div><h2>Réglages</h2><p>Tes données restent sur ce téléphone.</p></div><div className="side"><button className="close" aria-label="Fermer" onClick={onClose}>×</button></div></div>
        <div className="sec stack">
          <h3>Accès à l'IA</h3>
          <p style={{ margin: 0 }}>Le scan et la recherche de prix demandent un code, enregistré sur ce téléphone.</p>
          <AccessCode />
        </div>
        <div className="sec stack">
          <h3>Sauvegarde</h3>
          <p style={{ margin: 0 }}>Exporte régulièrement ta cave : si tu changes de téléphone ou vides le navigateur, c'est ce fichier qui la restaure.</p>
          <button className="btn pri" onClick={doExport}>Exporter ma cave</button>
          <label className="btn sec2" htmlFor="import">Restaurer une sauvegarde</label>
          <input id="import" type="file" accept="application/json,.json" hidden onChange={(e) => doImport(e.target.files?.[0])} />
          <p className="price" style={{ margin: 0 }}>Restaurer remplace la cave actuelle.</p>
        </div>
        <div className="sec stack">
          <h3>Prix</h3>
          <p style={{ margin: 0 }}>Relance la recherche de prix pour toutes les bouteilles en cave. Compte environ une minute par vin.</p>
          <button className="btn sec2" disabled={busy} onClick={refreshAll}>{busy ? "Mise à jour…" : "Mettre à jour tous les prix"}</button>
        </div>
        {msg && <p className="note" style={{ margin: "14px 16px 0" }} role="status">{msg}</p>}
      </div>
    </div>
  );
}
