# MU-TH-UR 6001 — Mother Watch — LOT 01 : état des lieux (2026-12-04)

Branche de travail : `feat/mother-watch-veille-quotidienne` (créée depuis `develop` @ 68e33ca).
Le code Watch est identique entre `develop` et l'ancienne branche `docs/network-11` (diff vide) : aucune perte au changement de branche.

## 1. Architecture existante (V09, non modifiée)

- **Backend** `components/super-ia/` :
  - `src/web/watch/store.ts` — SQLite (`feeds`, `items` UNIQUE(feedId,guid), `settings`), base dans le home de contrôle (`watch.sqlite`, chmod 600), jamais dans le coffre.
  - `src/web/watch/engine.ts` — parse RSS 2.0/Atom, assainissement HTML, dédup par hash, plafonds (dailyCap, budgets par catégorie), filtres de titres, import/export OPML, import lecture seule RSS Dashboard.
  - `src/web/routes/watch.ts` — 12 endpoints sous `/api/watch/` (loopback uniquement), câblés dans `src/web/server.ts:807` ; actualisation périodique `server.ts:1701` selon `refreshMinutes`.
- **Frontend** `apps/mother-desktop/src/Watch.tsx` — 3 panneaux (catégories+flux / articles / lecture), module `mother-watch` actif dans `App.tsx`, servi en `/desktop/`.
- **Tests** : `tests/mother-watch.test.mjs` (9/9 PASS au 2026-12-04), smoke navigateur `apps/mother-desktop/tests/watch-smoke.mjs`.

## 2. Inventaire des flux existants

- Base opérateur `~/.mother-thinkpad/watch.sqlite` : **100 abonnements** importés de l'ancien coffre Obsidian (`📥 Veille RSS — import.opml` dans SuperIA-Vault, lu en lecture seule), 90 articles déjà collectés, catégories = dossiers emoji Obsidian (🛡️ SÉCURITÉ, 💻 SYSTÈMES, …, 🖥️ MATOS), dont **48 flux « 90 — Réserve (manuel) » encore marqués actifs**.
- Source documentaire : `docs/mother/VEILLE-RSS-ROADMAP.md` (politique : 30 art./jour, ~70 % FR, budgets, exclusions) et `📥 Veille RSS — Flux configurés.md` (audit du 19/11 : 81/100 flux remplis, liste des flux morts/bloqués).

## 3. Anomalies bloquantes trouvées

1. **BUG majeur — `webFetch` (`server.ts:309`)** : le filtre de content-type `/^(text\/|application\/(json|xml))/` **rejette `application/rss+xml`, `application/atom+xml`, `application/feed+json`** → la majorité des vrais flux échouent avec « Contenu non lisible (application/rss+xml) » (constaté sur ~60 des 100 flux en base). Vérifié en direct le 2026-12-04 : linuxfr.org → `application/atom+xml`, developpez.com → `application/rss+xml`, etc.
2. **Budgets inopérants** : `categoryBudgets` par défaut utilisent des slugs (`linux-devops`, `ia-locale-code`…) mais les catégories réelles sont les emojis Obsidian → aucun budget ne s'applique.
3. **Réserve active** : les 48 flux « 90 — Réserve (manuel) » ont `active=1` → volume non maîtrisé.
4. **Flux morts connus** (audit 19/11 + erreurs en base) : Les Numériques (410), op-forums OP-1 & EP-133 (404), op1repacker (404), LeMagIT (404), Forum PJRC (HTML), Netgate/Azure/Audiofanzine/MusicRadar (HTML), Reddit (429/404), Fortinet (422). **Conservés** (non supprimés) mais à passer inactifs.

## 4. Fonctions backend développées mais non accessibles depuis l'interface

- `GET/POST /api/watch/settings` (réglages), `POST /api/watch/feeds/delete` (partiellement utilisé), `POST /api/watch/import/vault-rss` (import coffre Obsidian), `GET /api/watch/opml/export`, `POST /api/watch/opml/import` (aucun bouton UI), `POST /api/watch/items/:id/summary` (désactivé par défaut, 409), filtres `items?category=&q=` (UI oui) mais **pas de filtre langue ni source**, **pas de marquage collectif**, **pas de bascule actif/inactif**, **pas de vue compacte/détaillée**.

## 5. Plan retenu (LOT 02–05)

- LOT 02 : migration de catégories vers les 10 centres d'intérêt (mapping emojis → slugs, idempotent, aucun flux supprimé, réserve → inactif), budgets recalculés, 8 sources FR de qualité ajoutées après vérification live (Next INpact, 01net, Developpez, Silicon, Framboise314, Minimachines, ActuIA, UnderNews), seed OPML versionné.
- LOT 03 : réécriture de `Watch.tsx` (navigation catégories, non lus, favoris, archives, recherche, filtres source/langue, vue compacte/détaillée, actualisation, gestion abonnements, OPML import/export, article original, marquage individuel/collectif) + endpoints manquants (mise à jour flux, état collectif, filtre langue, catégories avec compteurs) + correctif content-type.
- LOT 04 : qualification sur vrais flux (recette isolée + Chromium + captures).
- LOT 05 : rapport de livraison pour Alpha (branche + recette + limites), sans merge (validation humaine requise).
