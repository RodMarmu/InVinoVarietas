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
| IA | Deux fonctions Netlify dans `netlify/functions/` qui appellent l'API Claude. La clé API ne quitte jamais le serveur. |
| Reconnaissance | `netlify/functions/recognize.mts` (route `/api/recognize`) : image + sortie structurée (schéma Zod dans `netlify/lib/schemas.ts`) |
| Prix | `netlify/functions/price.mts` (route `/api/price`) : outil de recherche web côté serveur + sortie structurée avec sources et résumé |

Sans clé API, l'application fonctionne quand même : la saisie se fait à la main et les prix peuvent être entrés manuellement.

## Lancer en local

```bash
npm install
npm run dev          # interface seule sur http://localhost:5173
```

Pour tester aussi l'IA en local, avec la CLI Netlify (`npm i -g netlify-cli`) :

```bash
cp .env.example .env # et renseigner ANTHROPIC_API_KEY
netlify dev          # sert l'interface et les fonctions /api
```

## Déployer sur Netlify (offre gratuite suffisante pour un usage perso)

1. Sur app.netlify.com : *Add new project > Import an existing project > GitHub*, puis choisir `InVinoVarietas`.
2. Les réglages de build sont lus dans `netlify.toml` (commande `npm run build`, dossier `dist`, fonctions dans `netlify/functions`) : il suffit de valider.
3. Dans *Project configuration > Environment variables*, ajouter `ANTHROPIC_API_KEY` et `APP_PASSCODE` (le code d'accès choisi), portée : Functions, puis relancer un déploiement.
4. Ouvrir l'URL `*.netlify.app` sur le téléphone, puis « Ajouter à l'écran d'accueil ».

Chaque push sur `main` redéploie automatiquement.

Coût indicatif : un scan et une recherche de prix consomment chacun quelques centimes d'API. La recherche de prix utilise jusqu'à 4 recherches web et doit tenir dans la limite de 60 secondes des fonctions Netlify.

## À savoir

- Les données restent sur l'appareil : penser à exporter une sauvegarde de temps en temps.
- Les estimations de prix sont indicatives et à recouper avant une vente.
- Les fonctions IA exigent le code d'accès `APP_PASSCODE` (en-tête `x-app-code`), saisi une fois dans les réglages de l'appli. Sans cette variable, l'IA est désactivée. Préférer un code long.
