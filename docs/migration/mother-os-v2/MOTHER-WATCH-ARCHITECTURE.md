# Mother Watch — Architecture (V09)

Veille RSS/Atom intégrée à Mother Desktop (espace **Watch**), en remplacement progressif du plugin Obsidian RSS Dashboard. Aucun traitement IA en fonctionnement courant.

## Vue d'ensemble

```
Flux RSS/Atom (HTTPS) ──webFetch──▶ WatchEngine ──▶ WatchStore (SQLite, <SUPERIA_HOME>/watch.sqlite)
                                        │  parse RSS/Atom, assainissement HTML, dédup, filtres
                                        ▼
                              API /api/watch/* (loopback) ──▶ apps/mother-desktop/src/Watch.tsx
```

- **Transport** : `webFetch` de `server.ts` réutilisé — DNS épinglé (anti-TOCTOU), IP privées/réservées refusées (anti-SSRF), redirections re-validées (5 max), TLS vérifié, taille plafonnée, timeout.
- **Stockage** : SQLite local (`node:sqlite`), base dans le home de contrôle, jamais dans le coffre documentaire.
- **Planification** : intervalle unref'd toutes les 15 min, déclenchement selon `refreshMinutes` (défaut 120 min, hérité de la config historique). Actualisation manuelle à tout moment.

## API (`src/web/routes/watch.ts`)

`GET /status` · `GET|POST /settings` · `GET|POST /feeds` · `POST /feeds/delete` · `POST /refresh {id?}` · `POST /opml/import` · `GET /opml/export` · `GET /items?state&category&q` · `GET /items/:id` · `POST /items/:id/state` (unread/read/favorite/archived) · `POST /items/:id/save` (→ note `Veille/` dans Mother Memory, jamais d'écrasement) · `POST /items/:id/summary` (IA locale, **désactivé par défaut**).

## Moteur (`src/web/watch/engine.ts`)

- Parse RSS 2.0 + Atom (entités XML, CDATA), erreur sur XML malformé.
- Assainissement HTML au stockage : scripts/styles/iframes/objets/formulaires supprimés, attributs `on*` et `javascript:` neutralisés. Le frontend n'exécute jamais de script issu d'un article.
- Déduplication par `feedId+guid` (UNIQUE SQLite) + hash de secours.
- Détection de langue (xml:lang + accents) pour la préférence francophone.
- Filtres éditoriaux : mots-clés d'exclusion sur les titres, plafonds par catégorie, plafond quotidien (`dailyCap`).

## Phase E — IA facultative

`POST /api/watch/items/:id/summary` : résumé français par modèle **local** (Ollama loopback) sur demande explicite, `summaryEnabled=false` par défaut (409 sinon). L'article est traité comme donnée non fiable (jamais comme instruction). Aucun article n'est analysé automatiquement.

## Limites

- Pas de rendu HTML riche des articles (texte assaini uniquement, par conception).
- Pas de synchronisation multi-appareils (V06).
