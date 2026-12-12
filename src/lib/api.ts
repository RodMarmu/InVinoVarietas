import type { PriceResult, WineId } from "../../netlify/lib/schemas";

export class ApiError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
  }
}

const CODE_KEY = "invino-code";
export function getCode(): string {
  try { return localStorage.getItem(CODE_KEY) ?? ""; } catch { return ""; }
}
export function setCode(code: string): void {
  try { localStorage.setItem(CODE_KEY, code.trim()); } catch { /* stockage indisponible */ }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json", "x-app-code": getCode() }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError("Pas de connexion. Réessaie quand tu auras du réseau.", "offline");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Erreur ${res.status}`, data.code);
  return data as T;
}

export const recognize = (image: string, mediaType: string) => post<WineId>("/api/recognize", { image, mediaType });

export const searchPrice = (w: { producer: string; cuvee: string; vintage: number | null; appellation: string }) =>
  post<PriceResult & { searchedAt: string }>("/api/price", w);

/** Réduit la photo avant envoi : plus rapide et moins cher. */
export async function shrink(file: File, max = 1400, quality = 0.85): Promise<{ base64: string; dataUrl: string; thumb: string }> {
  const bmp = await createImageBitmap(file);
  const draw = (m: number, q: number) => {
    const s = Math.min(1, m / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", q);
  };
  const dataUrl = draw(max, quality);
  return { dataUrl, base64: dataUrl.split(",")[1], thumb: draw(240, 0.7) };
}
