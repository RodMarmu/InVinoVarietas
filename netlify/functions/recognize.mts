import type { Config } from "@netlify/functions";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { WineIdSchema } from "../lib/schemas";
import { MODEL, NO_KEY, checkAccess, errorResponse, getClient, json } from "../lib/claude";

const MEDIA = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type Media = (typeof MEDIA)[number];

export default async (request: Request): Promise<Response> => {
  const denied = await checkAccess(request);
  if (denied) return denied;
  const client = getClient();
  if (!client) return NO_KEY();

  let body: { image?: string; mediaType?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Requête invalide." }, 400);
  }
  const { image, mediaType } = body;
  if (!image || !MEDIA.includes(mediaType as Media)) return json({ error: "Image manquante ou format non pris en charge." }, 400);
  if (image.length > 7_000_000) return json({ error: "Image trop lourde." }, 413);

  const year = new Date().getFullYear();
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(WineIdSchema) },
      system:
        "Tu es sommelier. Tu identifies un vin à partir de la photo de son étiquette et tu donnes sa fiche en français. " +
        `Nous sommes en ${year}. La fenêtre de dégustation doit refléter le millésime, l'appellation et le style du producteur. ` +
        "Pour un vin non millésimé, compte la fenêtre à partir de l'année en cours. N'invente pas un millésime illisible : mets null.",
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType as Media, data: image } },
            { type: "text", text: "Identifie ce vin et remplis sa fiche." },
          ],
        },
      ],
    });
    if (response.stop_reason === "refusal") return json({ error: "L'IA n'a pas pu analyser cette image." }, 422);
    if (!response.parsed_output) return json({ error: "Réponse illisible, réessaie." }, 502);
    return json(response.parsed_output);
  } catch (err) {
    return errorResponse(err);
  }
};

export const config: Config = {
  path: "/api/recognize",
  method: "POST",
};
