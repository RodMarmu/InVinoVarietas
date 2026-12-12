import Dexie, { type EntityTable } from "dexie";
import type { PriceResult } from "../../netlify/lib/schemas";

export type Color = "rouge" | "blanc" | "rosé" | "bulles" | "liquoreux";

export interface Wine {
  id: string;
  producer: string;
  cuvee: string;
  vintage: number | null;
  appellation: string;
  region: string;
  country: string;
  color: Color;
  grapes: string;
  abv: string;
  tasting: string;
  drinkFrom: number;
  drinkTo: number;
  peakFrom: number;
  peakTo: number;
  windowNote: string;
  qty: number;
  location?: string;
  photo?: string; // miniature JPEG en data URL
  price?: PriceResult & { searchedAt: string };
  manualPrice?: number;
  createdAt: number;
  updatedAt: number;
}

/** Une entrée ou une sortie de bouteilles. */
export interface Movement {
  id?: number;
  wineId: string;
  delta: number;
  unitValue: number;
  at: number;
}

/** Valeur totale de la cave à une date (un point par jour). */
export interface Snapshot {
  day: string; // AAAA-MM-JJ, date locale
  total: number;
  bottles: number;
}

export const db = new Dexie("invinovarietas") as Dexie & {
  wines: EntityTable<Wine, "id">;
  movements: EntityTable<Movement, "id">;
  snapshots: EntityTable<Snapshot, "day">;
};

db.version(1).stores({
  wines: "id, producer, region, vintage, updatedAt",
  movements: "++id, wineId, at",
  snapshots: "day",
});

export const unitPrice = (w: Wine) => w.manualPrice ?? w.price?.estimate ?? 0;

export function localDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Recalcule le total et enregistre le point du jour. */
export async function snapshot(): Promise<void> {
  const wines = await db.wines.toArray();
  const total = wines.reduce((a, w) => a + w.qty * unitPrice(w), 0);
  const bottles = wines.reduce((a, w) => a + w.qty, 0);
  await db.snapshots.put({ day: localDay(), total: Math.round(total * 100) / 100, bottles });
}

export async function changeQty(ids: string[], delta: number): Promise<void> {
  await db.transaction("rw", db.wines, db.movements, async () => {
    for (const id of ids) {
      const w = await db.wines.get(id);
      if (!w || w.qty + delta < 0) continue;
      await db.wines.update(id, { qty: w.qty + delta, updatedAt: Date.now() });
      await db.movements.add({ wineId: id, delta, unitValue: unitPrice(w), at: Date.now() });
    }
  });
  await snapshot();
}

export function wineKey(producer: string, cuvee: string, vintage: number | null): string {
  const slug = `${producer}-${cuvee}-${vintage ?? "nm"}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || crypto.randomUUID();
}

/* ---------- Sauvegarde ---------- */
export async function exportData(): Promise<string> {
  const [wines, movements, snapshots] = await Promise.all([db.wines.toArray(), db.movements.toArray(), db.snapshots.toArray()]);
  return JSON.stringify({ app: "invinovarietas", version: 1, exportedAt: new Date().toISOString(), wines, movements, snapshots });
}

export async function importData(text: string): Promise<number> {
  const data = JSON.parse(text);
  if (data?.app !== "invinovarietas" || !Array.isArray(data.wines)) throw new Error("Ce fichier n'est pas une sauvegarde InVinoVarietas.");
  await db.transaction("rw", db.wines, db.movements, db.snapshots, async () => {
    await Promise.all([db.wines.clear(), db.movements.clear(), db.snapshots.clear()]);
    await db.wines.bulkPut(data.wines);
    await db.movements.bulkPut((data.movements ?? []).map(({ id: _id, ...m }: Movement) => m));
    await db.snapshots.bulkPut(data.snapshots ?? []);
  });
  return data.wines.length;
}
