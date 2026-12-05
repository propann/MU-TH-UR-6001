# Mother Desktop — Architecture (V07)

Première interface web autonome de Mother OS V2, destinée à remplacer progressivement Obsidian comme environnement principal. Obsidian et son bridge restent disponibles pour la transition.

## Vue d'ensemble

```
Navigateur (Chromium)                Serveur Super IA (loopback 127.0.0.1:3210)
┌──────────────────────┐   HTTP/SSE   ┌──────────────────────────────────────┐
│ apps/mother-desktop  │ ───────────▶ │ GET /desktop, /desktop/assets/*      │
│  Vite + React + TS   │ ◀─────────── │ /healthz, /api/modules, /api/chat…   │
│  (build statique)    │   SSE chat   │ (contrats existants, inchangés)      │
└──────────────────────┘              └──────────────────────────────────────┘
```

- **Aucune réécriture des services métier** : le cockpit consomme les API HTTP/SSE existantes.
- **Build statique local** : `components/super-ia/apps/mother-desktop/dist`, servi par `src/web/server.ts` sur `/desktop` (Cache-Control: no-store, garde-fou anti-traversée, 404 si le build est absent).
- **Mode développement isolé** : `npm run dev` dans l'app → port 5173 (strictPort) avec proxy `/api` → `http://127.0.0.1:3210`. Aucun port de production modifié.

## Espaces (14)

Home, Chat Mother, Memory, Projects, Watch, Sonic Studio, Quant Studio, Engineering, Mother Link, Photo Lab, Darkroom, Creative Lab, Asset Store, Settings.

L'état de chaque espace provient du registre réel (`GET /api/modules`) : `mother-desktop`, `mother-core`, `mother-link`… sont `active` ; `photo-lab`, `darkroom`, `creative-lab`, `asset-store`, `mother-memory` sont `planned` et affichés comme tels.

## Sécurité

- CSP stricte côté HTML (meta) + servie localement : aucune ressource externe chargée (vérifié en recette navigateur via `performance.getEntriesByType('resource')`).
- Jeton Bearer (entrée LAN 8765) saisi dans Settings : **mémoire vive uniquement**, jamais dans localStorage, jamais dans le bundle (vérifié en recette).
- Sur loopback, aucun jeton requis. Host allowlist, Origin, SSRF, Tool Guard, Quant read-only et local-only inchangés côté serveur.
- Authentification navigateur : session loopback par défaut ; le module `lan-auth` reste l'autorité pour l'entrée LAN.

## Commandes de lancement local

```bash
# Build du cockpit
cd components/super-ia/apps/mother-desktop && npm run build

# Serveur Super IA (loopback) puis cockpit embarqué
cd components/super-ia && npm start        # → http://127.0.0.1:3210/desktop

# Mode développement isolé (port distinct)
cd components/super-ia/apps/mother-desktop && npm run dev   # → http://127.0.0.1:5173

# Recette navigateur (bac à sable, serveur de test interne)
CHROME_BIN=/snap/bin/chromium node apps/mother-desktop/tests/browser-smoke.mjs
```

## Limites connues

- Le chat dépend d'un modèle local disponible ; sinon l'erreur réelle est affichée.
- Les espaces `planned` ne simulent rien.
- Pas de mise en ligne, pas d'exposition Internet (TLS/gateway = V12).
