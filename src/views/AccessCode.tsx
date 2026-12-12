import { useState } from "react";
import { getCode, setCode } from "../lib/api";

/** Champ de saisie du code d'accès aux fonctions IA. */
export function AccessCode({ onSaved }: { onSaved?: () => void }) {
  const [v, setV] = useState(getCode);
  const [ok, setOk] = useState(false);
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); setCode(v); setOk(true); onSaved?.(); }}>
      <label className="f">Code d'accès
        <input id="access-code" type="password" inputMode="numeric" autoComplete="current-password" value={v} onChange={(e) => { setV(e.target.value); setOk(false); }} />
      </label>
      <button className="btn pri">{ok ? "Code enregistré" : "Enregistrer le code"}</button>
    </form>
  );
}
