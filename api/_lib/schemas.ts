import { z } from "zod";

/** Ce que l'IA renvoie après lecture d'une étiquette. */
export const WineIdSchema = z.object({
  found: z.boolean().describe("false si l'image ne montre pas d'étiquette de vin lisible"),
  confidence: z.number().describe("Confiance de 0 à 100 dans l'identification"),
  producer: z.string().describe("Domaine, château ou maison"),
  cuvee: z.string().describe("Nom de la cuvée, vide si aucune"),
  vintage: z.number().nullable().describe("Millésime, null si non millésimé ou illisible"),
  appellation: z.string(),
  region: z.string().describe("Grande région viticole, ex. Bordeaux, Bourgogne, Rhône"),
  country: z.string(),
  color: z.enum(["rouge", "blanc", "rosé", "bulles", "liquoreux"]),
  grapes: z.string().describe("Cépages et proportions si connues"),
  abv: z.string().describe("Degré d'alcool, ex. 13,5 %, vide si inconnu"),
  tasting: z.string().describe("Deux phrases de profil aromatique typique"),
  drinkFrom: z.number().describe("Première année où le vin est buvable"),
  drinkTo: z.number().describe("Dernière année recommandée"),
  peakFrom: z.number().describe("Début de l'apogée"),
  peakTo: z.number().describe("Fin de l'apogée"),
  windowNote: z.string().describe("Une phrase qui justifie la fenêtre de dégustation"),
  alternatives: z
    .array(z.object({ producer: z.string(), cuvee: z.string(), vintage: z.number().nullable() }))
    .describe("Jusqu'à 3 autres vins possibles si l'étiquette est ambiguë"),
});
export type WineId = z.infer<typeof WineIdSchema>;

/** Résultat d'une recherche de prix. */
export const PriceSchema = z.object({
  estimate: z.number().describe("Prix estimé en euros pour une bouteille de 75 cl"),
  low: z.number(),
  high: z.number(),
  confidence: z.enum(["faible", "moyenne", "bonne"]),
  sources: z
    .array(
      z.object({
        name: z.string().describe("Nom du site, ex. Wine-Searcher, Vivino, iDealwine"),
        kind: z.enum(["marchand", "enchères", "communauté", "autre"]),
        price: z.number().describe("Prix relevé en euros pour 75 cl"),
        url: z.string(),
        note: z.string().describe("Précision courte : moyenne, frais inclus, date d'enchère…"),
      }),
    )
    .describe("Chaque prix trouvé, au moins 2 sources différentes si possible"),
  summary: z.string().describe("Résumé de la recherche en 3 à 5 phrases, en français"),
  trend: z.string().describe("Tendance récente du prix en une phrase, ou vide si inconnue"),
});
export type PriceResult = z.infer<typeof PriceSchema>;
