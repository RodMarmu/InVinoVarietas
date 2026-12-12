import Anthropic from "@anthropic-ai/sdk";

export const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

export function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return new Anthropic();
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof Anthropic.RateLimitError) return json({ error: "Trop de demandes, réessaie dans un instant." }, 429);
  if (err instanceof Anthropic.AuthenticationError) return json({ error: "Clé API invalide." }, 500);
  if (err instanceof Anthropic.APIError) return json({ error: `Erreur du service IA (${err.status ?? "?"}).` }, 502);
  if (err instanceof Anthropic.APIConnectionError) return json({ error: "Service IA injoignable." }, 502);
  console.error(err);
  return json({ error: "Erreur inattendue." }, 500);
}

export const NO_KEY = () =>
  json({ error: "IA non configurée : ajoute ANTHROPIC_API_KEY dans les variables d'environnement.", code: "no_key" }, 503);

/**
 * Vérifie le code d'accès envoyé par l'appli (en-tête x-app-code)
 * contre la variable d'environnement APP_PASSCODE. Sans variable, tout est refusé.
 */
export async function checkAccess(request: Request): Promise<Response | null> {
  const expected = process.env.APP_PASSCODE;
  if (!expected) return json({ error: "Code d'accès non configuré sur le serveur (variable APP_PASSCODE).", code: "no_passcode" }, 503);
  const given = request.headers.get("x-app-code") ?? "";
  const { timingSafeEqual, createHash } = await import("node:crypto");
  const h = (s: string) => createHash("sha256").update(s).digest();
  if (!timingSafeEqual(h(given), h(expected))) {
    await new Promise((r) => setTimeout(r, 800)); // ralentit les essais au hasard
    return json({ error: "Code d'accès manquant ou incorrect.", code: "bad_code" }, 401);
  }
  return null;
}
