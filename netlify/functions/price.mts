import type { Config } from "@netlify/functions";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { PriceSchema } from "../lib/schemas";
import { MODEL, NO_KEY, checkAccess, errorResponse, getClient, json } from "../lib/claude";

export default async (request: Request): Promise<Response> => {
  const denied = await checkAccess(request);
  if (denied) return denied;
  const client = getClient();
  if (!client) return NO_KEY();

  let body: { producer?: string; cuvee?: string; vintage?: number | null; appellation?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Requête invalide." }, 400);
  }
  if (!body.producer) return json({ error: "Vin non précisé." }, 400);
  const label = [body.producer, body.cuvee, body.appellation, body.vintage ?? "non millésimé"].filter(Boolean).join(", ");

  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(PriceSchema) },
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 4, user_location: { type: "approximate", country: "FR" } }],
      system:
        "Tu estimes le prix de marché actuel d'une bouteille de vin (75 cl) en euros pour un particulier en France. " +
        "Cherche sur plusieurs sources : Wine-Searcher, Vivino, iDealwine (cote et enchères), et des cavistes en ligne. " +
        "Ne garde que des prix du bon vin et du bon millésime. Convertis les autres devises en euros. " +
        "N'invente aucune source : chaque prix doit venir d'une page que tu as consultée, avec son URL. " +
        "Si tu trouves peu de prix, dis-le dans le résumé et mets la confiance à faible.",
      messages: [{ role: "user", content: `Estime le prix de : ${label}.` }],
    });
    if (response.stop_reason === "refusal") return json({ error: "La recherche de prix a échoué." }, 422);
    if (!response.parsed_output) return json({ error: "Réponse illisible, réessaie." }, 502);
    return json({ ...response.parsed_output, searchedAt: new Date().toISOString() });
  } catch (err) {
    return errorResponse(err);
  }
};

export const config: Config = {
  path: "/api/price",
  method: "POST",
};
