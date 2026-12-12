# InVinoVarietas

Application web installable (PWA), pensée pour le téléphone, pour gérer sa cave à vin :

- **Scan d'étiquette** : une photo, et l'IA reconnaît le vin (domaine, cuvée, millésime, appellation, cépages) et propose sa fenêtre de dégustation et son apogée. Tout reste modifiable avant l'ajout.
- **Fiche du vin** : période idéale pour le boire sur une frise, profil de dégustation, emplacement dans la cave.
- **Prix estimé** : recherche web sur plusieurs sources (Wine-Searcher, Vivino, iDealwine, cavistes), prix par source avec lien, fourchette, niveau de confiance et résumé de la recherche. Un prix peut aussi être saisi à la main.
- **Valeur de la cave** : total, courbe d'évolution (un point par jour et à chaque mouvement ou mise à jour de prix), répartition par région, bouteilles les plus précieuses.
- **Ajout et retrait rapides** : boutons + et − sur chaque vin, sélection multiple pour sortir plusieurs bouteilles d'un coup, annulation possible pendant 5 secondes.

## Architecture

| Partie | Choix |
|---|---|
| Interface | React 19 + Vite, `vite-plugin-pwa` (installable, fonctionne hors ligne pour consulter la cave) |
| Données | Stockées sur le téléphone (IndexedDB via Dexie). Export et import d'une sauvegarde JSON dans les réglages. |
| IA | Deux fonctions serveur dans `api/` (format Vercel) qui appellent l'API Claude. La clé API ne quitte jamais le serveur. |
| Reconnaissance | `api/recognize.ts` : image + sortie structurée (schéma Zod dans `api/_lib/schemas.ts`) |
| Prix | `api/price.ts` : outil de recherche web côté serveur + sortie structurée avec sources et résumé |

Sans clé API, l'application fonctionne quand même : la saisie se fait à la main et les prix peuvent être entrés manuellement.

## Lancer en local

```bash
npm install
npm run dev          # interface seule sur http://localhost:5173
```

Pour tester aussi l'IA en local, installer la CLI Vercel puis :

```bash
cp .env.example .env # et renseigner ANTHROPIC_API_KEY
vercel dev
```

## Déployer (Vercel, gratuit pour un usage perso)

1. Importer ce dépôt sur vercel.com (le framework Vite est détecté automatiquement).
2. Dans *Settings > Environment Variables*, ajouter `ANTHROPIC_API_KEY`.
3. Ouvrir l'URL sur le téléphone, puis « Ajouter à l'écran d'accueil ».

Coût indicatif : un scan et une recherche de prix consomment chacun quelques centimes d'API. La recherche de prix utilise jusqu'à 6 recherches web.

## À savoir

- Les données restent sur l'appareil : penser à exporter une sauvegarde de temps en temps.
- Les estimations de prix sont indicatives et à recouper avant une vente.
- Une fois en ligne, l'URL donne accès aux fonctions IA à quiconque la connaît : ajouter une protection (mot de passe ou Vercel Authentication) avant de la partager.
