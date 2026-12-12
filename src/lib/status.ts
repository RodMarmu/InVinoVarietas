import type { Wine } from "./db";

export type StatusKey = "keep" | "ready" | "peak" | "soon" | "late";

export function status(w: Wine, year = new Date().getFullYear()): { key: StatusKey; label: string } {
  if (year < w.drinkFrom) return { key: "keep", label: "À garder" };
  if (year > w.drinkTo) return { key: "late", label: "À boire vite" };
  if (year >= w.peakFrom && year <= w.peakTo) return { key: "peak", label: "À son apogée" };
  if (year > w.peakTo) return { key: "soon", label: "À boire bientôt" };
  return { key: "ready", label: "Prêt, peut attendre" };
}

export const drinkNow = (w: Wine) => ["peak", "soon", "late"].includes(status(w).key);

export const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;
