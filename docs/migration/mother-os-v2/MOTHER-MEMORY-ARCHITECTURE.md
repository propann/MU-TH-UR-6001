# Mother Memory — Architecture (V08)

Espace documentaire autonome de Mother OS V2, intégré à Mother Desktop (espace **Memory**). Remplace progressivement Obsidian comme environnement de notes ; le bridge Obsidian reste disponible pour la transition (voir `OBSIDIAN-EXIT-PLAN.md`).

## Vue d'ensemble

```
Mother Desktop (React)          Serveur Super IA (loopback 3210 / recette 3220)
┌────────────────────┐  HTTP    ┌──────────────────────────────────────────┐
│ apps/.../Memory.tsx│ ───────▶ │ /api/docs/*  →  DocumentStore            │
│ explorer/éditeur/  │ ◀─────── │ racine = SUPERIA_DOCS_ROOT ou            │
│ aperçu/recherche   │  JSON    │   <SUPERIA_HOME>/docs                    │
└────────────────────┘          └──────────────────────────────────────────┘
```

- **Racine documentaire explicite** : `SUPERIA_DOCS_ROOT` ou `<SUPERIA_HOME>/docs`. Jamais le système de fichiers global. L'instance de recette 3220 utilise `/tmp/mother-v2-recette/docs`, totalement isolée du coffre Obsidian (aucun `AZOTH_VAULT_PATH`/`AZOTH_INBOX_PATH` dans son environnement).
- **Réutilisation** : `KnowledgeStore`/chat (`vaultContext`, outils `vault_search`/`inbox_save`) inchangés ; le chat V2 peut en plus recevoir `docsContext: true` → extraits du coffre documentaire injectés en contexte système (lecture seule, 100 % local).

## API (`src/web/routes/docs.ts` + `src/web/document-store.ts`)

| Route | Rôle |
|---|---|
| `GET /api/docs/status` | racine, disponibilité |
| `GET /api/docs/tree?path=` | explorateur (récursif à la demande) |
| `GET /api/docs/file?path=` | contenu + SHA256 + frontmatter + tags + liens `[[...]]` |
| `POST /api/docs/file` | création (`.md` uniquement, 409 si existe) |
| `PUT /api/docs/file` | sauvegarde atomique (tmp+rename), version dans `.versions/`, **409 conflit** si `baseSha256` périmé |
| `POST /api/docs/mkdir` · `/rename` · `/delete` | dossiers, renommage, corbeille (`.trash/`) |
| `GET /api/docs/trash` · `POST /api/docs/restore` | corbeille récupérable |
| `POST /api/docs/search` | recherche textuelle locale déterministe (aucun index externe, aucune IA distante) |
| `GET /api/docs/recent` | documents récemment ouverts (50 max) |
| `GET /api/docs/journal?date=` | journal quotidien `Journal/AAAA-MM-JJ.md` (création auto) |
| `POST /api/docs/draft` | brouillon IA dans `Inbox/` (frontmatter `status: brouillon`, confirmation humaine requise) |

## Sécurité documentaire (Phase D)

- Anti-traversée (`..` refusé, `resolve` + préfixe racine) — testé 403.
- Anti-lien symbolique : tout composant symlink est refusé (lstat) — testé 403.
- Répertoires réservés `.versions/.trash/.meta` inaccessibles en écriture/lecture utilisateur.
- Écriture atomique + versionnement ; **aucun écrasement silencieux** (409 + hash courant).
- Taille limitée (2 Mo lecture, 500 ko écriture), `.md` uniquement.
- Aucun contenu envoyé vers un fournisseur distant.

## Frontend (`apps/mother-desktop/src/Memory.tsx`)

Explorateur arborescent, création note/dossier, édition + aperçu Markdown local (liens `[[...]]` cliquables), tags/frontmatter, enregistrement avec détection de conflit (bouton « recharger la version serveur »), renommage, corbeille/restauration, recherche, récents, journal du jour.

## Limites

- Aperçu Markdown volontairement minimal (pas de bibliothèque externe, CSP stricte).
- La recherche est lexicale (pas d'embeddings) ; l'index sémantique reste celui de KnowledgeStore côté chat.
- Pas de synchronisation multi-appareils (V06/Mother Link à venir).
