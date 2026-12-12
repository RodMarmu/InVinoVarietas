import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Cave } from "./views/Cave";
import { Scan } from "./views/Scan";
import { Valeur } from "./views/Valeur";
import { Fiche } from "./views/Fiche";
import { snapshot } from "./lib/db";

export type View = "cave" | "scan" | "val";

interface Ui {
  go: (v: View) => void;
  openWine: (id: string) => void;
  toast: (text: string, undo?: () => void) => void;
}
const UiContext = createContext<Ui>(null!);
export const useUi = () => useContext(UiContext);

const VIEWS: View[] = ["cave", "scan", "val"];
const fromHash = (): View => (VIEWS.includes(location.hash.slice(1) as View) ? (location.hash.slice(1) as View) : "cave");

export function App() {
  const [view, setView] = useState<View>(fromHash);
  const [wineId, setWineId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<number>(undefined);

  useEffect(() => {
    snapshot(); // un point par jour sur la courbe, même sans mouvement
    const onHash = () => setView(fromHash());
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  const go = useCallback((v: View) => {
    history.replaceState(null, "", v === "cave" ? location.pathname : `#${v}`);
    setView(v);
    scrollTo(0, 0);
  }, []);

  const toast = useCallback((text: string, undo?: () => void) => {
    setMsg({ text, undo });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 5000);
  }, []);

  return (
    <UiContext.Provider value={{ go, openWine: setWineId, toast }}>
      <div className="app">
        {view === "cave" && <Cave />}
        {view === "scan" && <Scan />}
        {view === "val" && <Valeur />}
      </div>

      <nav className="tabs">
        <div className="in">
          <button aria-current={view === "cave"} onClick={() => go("cave")}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 21V9l9-6 9 6v12" /><path d="M7 21v-8h10v8M7 17h10" /></svg>
            Cave
          </button>
          <button className="scan" aria-label="Scanner une bouteille" aria-current={view === "scan"} onClick={() => go("scan")}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          </button>
          <button aria-current={view === "val"} onClick={() => go("val")}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 20h18" /><path d="M4 16l5-5 4 3 7-8" /></svg>
            Valeur
          </button>
        </div>
      </nav>

      {wineId && <Fiche id={wineId} onClose={() => setWineId(null)} />}

      {msg && (
        <div className="toast" role="status">
          <span>{msg.text}</span>
          {msg.undo && (
            <button onClick={() => { msg.undo!(); setMsg(null); }}>Annuler</button>
          )}
        </div>
      )}
    </UiContext.Provider>
  );
}
