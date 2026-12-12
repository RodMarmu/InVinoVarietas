import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, unitPrice, type Snapshot } from "../lib/db";
import { eur } from "../lib/status";

const PERIODS = [{ m: 6, l: "6 mois" }, { m: 12, l: "1 an" }, { m: 0, l: "Tout" }];

function Chart({ pts }: { pts: Snapshot[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(320);
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setW(el.clientWidth || 320));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 220, pad = { l: 8, r: 8, t: 16, b: 26 };
  const vs = pts.map((p) => p.total);
  const mn = Math.min(...vs) * 0.96, mx = Math.max(...vs) * 1.02 || 1;
  const t0 = new Date(pts[0].day).getTime(), t1 = new Date(pts[pts.length - 1].day).getTime();
  const x = (p: Snapshot) => pad.l + (t1 === t0 ? 1 : (new Date(p.day).getTime() - t0) / (t1 - t0)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - mn) / (mx - mn || 1)) * (H - pad.t - pad.b);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(p).toFixed(1)},${y(p.total).toFixed(1)}`).join("");
  const n = w < 420 ? 3 : 5;
  const ticks = Array.from({ length: n }, (_, i) => pts[Math.round((i / (n - 1)) * (pts.length - 1))]).filter((p, i, a) => a.indexOf(p) === i);
  const last = pts[pts.length - 1];
  const fmt = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return (
    <svg ref={ref} className="chart" viewBox={`0 0 ${w} ${H}`} role="img" aria-label="Évolution de la valeur totale de la cave">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--wine)" stopOpacity=".35" />
          <stop offset="1" stopColor="var(--wine)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${x(last)},${H - pad.b}L${x(pts[0])},${H - pad.b}Z`} fill="url(#g)" />
      <path d={line} fill="none" stroke="var(--wine)" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx={x(last)} cy={y(last.total)} r="5" fill="var(--gold)" stroke="var(--wine)" strokeWidth="2" />
      {ticks.map((p, i) => (
        <text key={p.day} x={x(p)} y={H - 6} fontSize="12" fill="var(--mute)" textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"}>{fmt(p.day)}</text>
      ))}
    </svg>
  );
}

export function Valeur() {
  const wines = useLiveQuery(() => db.wines.toArray(), []) ?? [];
  const snaps = useLiveQuery(() => db.snapshots.orderBy("day").toArray(), []) ?? [];
  const [months, setMonths] = useState(12);

  const total = wines.reduce((a, w) => a + w.qty * unitPrice(w), 0);
  const bottles = wines.reduce((a, w) => a + w.qty, 0);
  const since = new Date(); since.setMonth(since.getMonth() - months);
  const pts = months ? snaps.filter((s) => new Date(s.day) >= since) : snaps;
  const first = pts[0], last = pts[pts.length - 1];
  const chg = first && first.total ? ((last.total - first.total) / first.total) * 100 : 0;

  const byRegion = Object.entries(
    wines.reduce<Record<string, number>>((a, w) => { a[w.region || "Autre"] = (a[w.region || "Autre"] ?? 0) + w.qty * unitPrice(w); return a; }, {}),
  ).filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]);
  const top = wines.filter((w) => w.qty && unitPrice(w)).sort((a, b) => b.qty * unitPrice(b) - a.qty * unitPrice(a)).slice(0, 5);
  const noPrice = wines.filter((w) => w.qty && !unitPrice(w)).length;

  return (
    <section>
      <header className="top">
        <h1>{pts.length > 1 ? (chg >= 0 ? `Ta cave a pris ${chg.toFixed(0)} %` : `Ta cave a perdu ${Math.abs(chg).toFixed(0)} %`) : "Valeur de la cave"}</h1>
        {pts.length > 1 && <p>De {eur(first.total)} à {eur(last.total)}, entrées, sorties et évolution des prix comprises.</p>}
        <div className="kpi">
          <div><b>{eur(total)}</b><span>aujourd'hui</span></div>
          <div><b>{bottles}</b><span>bouteilles</span></div>
          <div><b>{bottles ? eur(total / bottles) : "–"}</b><span>prix moyen</span></div>
        </div>
      </header>
      <main>
        <div className="sec flat" style={{ marginTop: 0 }}>
          <div className="seg">
            {PERIODS.map((p) => <button key={p.m} aria-pressed={months === p.m} onClick={() => setMonths(p.m)}>{p.l}</button>)}
          </div>
          {pts.length > 1 ? <Chart pts={pts} /> : <p className="empty" style={{ padding: "30px 0" }}>La courbe apparaîtra dès le deuxième jour d'utilisation : un point est enregistré chaque jour et à chaque entrée, sortie ou mise à jour de prix.</p>}
          {noPrice > 0 && <p className="price" style={{ margin: 0 }}>{noPrice} vin{noPrice > 1 ? "s" : ""} sans prix, non compté{noPrice > 1 ? "s" : ""} dans le total.</p>}
        </div>

        {byRegion.length > 0 && (
          <div className="sec flat">
            <h3>Par région</h3>
            <div className="reg">
              {byRegion.map(([r, v]) => (
                <div key={r}><span>{r}</span><b>{eur(v)} <span className="price">{((v / total) * 100).toFixed(0)} %</span></b>
                  <span className="meter" style={{ height: 10 }}><u style={{ width: `${(v / byRegion[0][1]) * 100}%` }} /></span></div>
              ))}
            </div>
          </div>
        )}

        {top.length > 0 && (
          <div className="sec flat">
            <h3>Les plus précieuses</h3>
            <div className="reg">
              {top.map((w) => (
                <div key={w.id}><span>{w.producer} {w.vintage ?? ""} <span className="price">× {w.qty}</span></span><b>{eur(w.qty * unitPrice(w))}</b>
                  <span className="meter" style={{ height: 10 }}><u style={{ width: `${((w.qty * unitPrice(w)) / (top[0].qty * unitPrice(top[0]))) * 100}%`, background: "var(--gold)" }} /></span></div>
              ))}
            </div>
          </div>
        )}
      </main>
    </section>
  );
}
