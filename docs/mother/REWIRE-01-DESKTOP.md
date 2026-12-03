# REWIRE-01 — PRIORITÉ : restauration du Desktop (2026-12-02, feat/mother-service-rewire)

Production Alpha préservée : aucune modification sur Alpha (pas d'accès shell agent ; services 3210/3220/3230 intacts).

## 1. Commit réellement exécuté sur Alpha (ports 3210 / 3220 / 3230)
Selon `docs/mother/INSTALLED-VERSIONS.md` (2026-12-01) — à confirmer sur Alpha par l'opérateur
(`systemctl status superia-web`, hash du bundle) faute d'accès shell agent :
- **3210 + 8765 (historique)** : clone `MU-TH-UR-6001`, service user `superia-web.service` (pid 533309) — version pré-NOSTROMO.
- **3220 (recette)** : dist du clone `feat/mother-nostromo-foundation` @ **f4bfc70**.
- **3230 (permanent)** : paquet autonome `~/.local/share/mother-pop-os`, bundle `index-BLaeB3gC.js` (NOSTROMO), même branche @ f4bfc70.

## 2. Branche NOSTROMO la plus complète
**`integration/nostromo-v2-unified` @ c822745** — NOSTROMO-05A : 415/415 tests, V19 Command Deck
(sidebar rétractable, 3 modes, onglets, historique), BootSequence vectorielle, autonomie hors réseau validée.

## 3. Présence du Command Deck et des ateliers (vérifié dans le code)
19 onglets présents dans `apps/mother-desktop/src/App.tsx` : Command Deck, Memory, Graphe, Library,
Watch, Canvas, Sonic Studio, Photo Lab, Darkroom, Creative Lab, Asset Store, Chat·AI Lab, Projects,
Automation, Quant Studio, Machines·Connect, Connections·Link, Diagnostics, Settings.
Fichiers présents : `CommandDeck.tsx`, `CreativeLab.tsx`, `Darkroom.tsx`, `PhotoLab.tsx`, `Watch.tsx`, `Memory.tsx`, etc.

## 4. Build + instance de recette isolée (Beta, production préservée)
- Core buildé (`tsc`) + desktop buildé (`vite build`, bundle `index-Dujo25DO.js`) depuis c822745.
- Instance recette lancée sur Beta : `SUPERIA_HOME=/tmp/rewire01-home node dist/index.js web serve --port 3220 --host 127.0.0.1`.
- **URL exacte : `http://127.0.0.1:3220/desktop`** (healthz 200, /desktop 200).
- ⚠️ Bug constaté : `/desktop/` (slash final) → **403** « Chemin hors du cockpit » (résolution de chemin vide) — utiliser l'URL sans slash final.

## 5. Navigation testée en navigateur réel (Chromium headless + puppeteer)
- Boot : titre « Mother Desktop », Command Deck rendu, **aucune erreur JS**.
- **19/19 onglets cliqués et rendus** avec contenu réel (pas de données fictives) :
  Chat liste les vrais modèles Ollama locaux (qwen2.5:3b, gemma2:9b, …) ; Diagnostics affiche
  l'empreinte machine réelle ; Projects/Automation/Quant affichent explicitement « mission ultérieure ».
- **15/15 endpoints API ateliers → 200** (`/api/modules`, `/api/chat/models`, `/api/docs/status`,
  `/api/watch/status`, `/api/assets`, `/api/photos/health`, `/api/darkroom/health`,
  `/api/creative-lab/health`, `/api/connect/status`, `/api/ai/nodes`, `/api/ai/metrics`,
  `/api/vaults`, `/api/knowledge/status`, `/api/trading/status`, `/api/system/overview`).
- **Connexion cassée identifiée : `GET /sonic` → 404**** sur cette recette (intégration sonic-repl
  non installée dans le home isolé ; l'onglet Sonic Studio pointe vers cette route). À corriger lors
  du recâblage (installer l'intégration ou dégrader explicitement l'onglet).

## 6. AUTH-02 suspendu — vérification ACL (aucune nouvelle ACL appliquée)
- Depuis Beta : `https://mother-alpha.tail872a97.ts.net/` → 401 (inchangé), alpha:22 ouvert (TCP), cloud 443 atteignable (503 Traefik sans SNI).
- Depuis Cloud : alpha:443 et 22 ouverts, alpha autres ports bloqués, beta 443/22 bloqués — **identique aux mesures NETWORK-11**.
- Conclusion : **aucun changement effectif des ACL détecté** depuis les sondes agent ; la lecture du
  JSON ACL lui-même nécessite la console admin (opérateur). L'agent n'a appliqué aucune règle.
