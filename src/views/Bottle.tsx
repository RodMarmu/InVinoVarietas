import type { Color, Wine } from "../lib/db";

const FILL: Record<Color, string> = { rouge: "#6d1431", blanc: "#d9c46a", rosé: "#e79aa6", bulles: "#e8d9a0", liquoreux: "#c98a1c" };

export function Bottle({ color, size = 1 }: { color: Color; size?: number }) {
  return (
    <svg className="btl" style={{ width: 34 * size, height: 64 * size }} viewBox="0 0 34 64" aria-hidden="true">
      <path d="M13 2h8v14c0 3 7 6 7 13v31a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V29c0-7 7-10 7-13z" fill={FILL[color] ?? FILL.rouge} />
      <path d="M13 2h8v5h-8z" fill="#2a0a14" opacity=".55" />
      <rect x="8" y="34" width="18" height="16" rx="2" fill="#fbf6ef" />
      <path d="M9 30c0-4 3-7 5-9v38H9z" fill="#fff" opacity=".18" />
    </svg>
  );
}

export function WineVisual({ wine }: { wine: Wine }) {
  return wine.photo ? <img className="thumb" src={wine.photo} alt="" /> : <Bottle color={wine.color} />;
}
