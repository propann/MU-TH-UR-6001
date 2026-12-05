# FIX-07 — Convergence Sonic Native V4

Date : 2026-11-30. Branche `fix/v2-sonic-convergence` (depuis `990dbfad`). Mode BUILD contrôlé. Aucune fusion de branche, aucun déploiement, aucun changement du moteur de trading. Aucune réécriture du studio (Phase D = cartographie seule).

## Phase A — Audit différentiel (81 commits, 110 fichiers depuis le merge-base `22eb2d4`)

| Domaine | Fichiers | Décision |
|---|---|---|
| Moteur audio Strudel + éditeur + UI (CodeMirror, pistes, rack) | `sonic-repl/src/*` (13) | **récupéré** |
| Corpus Strudel + bibliothèques + recettes | `sonic-repl/strudel/**` (33) | **récupéré** |
| Sample Engine / banques de sons | `sonic-repl/src/sample-*`, scripts | **récupéré** |
| Tests moteur | `sonic-repl/tests/*` (20) | **récupéré** (66/66 OK) |
| Scripts (audit, build corpus, benchmark) | `sonic-repl/scripts/*` (21) | **récupérés** |
| Intégration Obsidian (bridge) | `superia-bridge/main.js` | **fusion manuelle** : V4 + protections FIX-03/04/05 réappliquées |
| Communication Mother | `server.ts` prompt musique | **adapté** : `SONIC_WRITING_PROFILE` externalisé, protections réseau intactes |
| Tests globaux | `sonic-bridge-v2.test.mjs` récupéré ; `obsidian-bridge.test.mjs` ajusté au nouveau contrat UI | OK |
| Workflow `sonic-lab.yml` | version branche écartée (moins couvrante) | **nôtre conservé** (filtres de chemins FIX-01) |
| Documentation | docs SONIC/STRUDEL + AGENTS.md (gel) | **récupérée** |

## Phase B — Ce qui est préservé
Transport PLAY/STOP/UPDATE, audio, commandes mélodie/nappe/arpège/rythme, bibliothèques, corpus, édition/sauvegarde, samples, compatibilité Mother, fonctionnement indépendant d'Obsidian (app Vite autonome). **Non écrasé** : server.ts (FIX-02..06 intact), Tool Guard, aucun fournisseur IA distant réintroduit.

## Phase C — Sécurité audio (vérifiée)
- iframe `sandbox="allow-scripts"` (pas allow-same-origin), `allow="autoplay"` (`main.js:1136,1465`)
- postMessage : `e.source===frame.contentWindow && e.origin==='null' && channel==='sonic-v2'` (`main.js:1196`)
- CSP moteur : `default-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'` (index.html)
- STOP : arrêt complet (`engine.stop()`, samples, oscillateur diagnostic, `main.js:35`)
- Le moteur évalue du Strudel (eval) **uniquement** dans cette iframe isolée ; la CSP du cockpit n'a plus `unsafe-eval` (FIX-04)
- Corpus/samples : provenance locale (`~/.superia/sonic-lab`), licences dans le coffre musical ; audit via `scripts/audit-sonic-vault.mjs`

## Phase D — Cartographie dépendances Obsidian restantes
Moteur musical (sonic-repl) : **indépendant** (Vite autonome). UI studio : autonome. Stockage compositions : local (projets 3 partitions). Bibliothèque : corpus local. Adaptateur Mother : prompts via server.ts (SONIC_WRITING_PROFILE). **Reste couplé à Obsidian** : le bridge `superia-bridge/main.js` (vues, postMessage). Proposition Sonic Studio autonome : servir `dist/sonic-engine.html` par le futur cockpit (module `lan-auth` réutilisable), sans iframe Obsidian.

## Phase E — Qualification (résultats réels)

| Commande | Résultat |
|---|---|
| `npm run build` (super-ia, tsc) | OK |
| `node --test tests/*.test.mjs` (super-ia) | **310/310 OK** |
| `node --test tests/*.test.mjs` (sonic-repl) | **66/66 OK** |
| `npm run build` (Vite) + `node build-embedded.mjs` | OK, `dist/sonic-engine.html` généré |
| `node tests/browser-audio.mjs` (Chromium headless, bac à sable) | **non abouti dans cet environnement** : Chromium démarre (CDP OK) mais le signal `ready` du moteur n'est pas atteint en iframe srcdoc headless — **aucune mesure audio revendiquée** ; l'écoute physique réelle reste réservée à l'opérateur (recette séparée) |
| `python3 -m unittest tests.test_obsidian_migration` | 2/2 OK |
| `go test ./...` (mother-link) | OK |
| `node --check` bridge, `git diff --check` | OK |

## Risques résiduels
- Test audio navigateur non conclu en headless ici (limitation d'environnement, pas du moteur — 66 tests unitaires OK) ; à rejouer sur poste réel avec écoute physique.
- Le bridge reste le seul couplage Obsidian ; l'app V4 est autonome mais servie via iframe.
- Corpus/samples : dépend de `~/.superia/sonic-lab` présent sur le poste.

## Commits (branche `fix/v2-sonic-convergence`, aucun push)
- `4896ce16259ca09db8c9f435049d9baafc4099be` — application sonic-repl Native V4
- `b47ab58b0482294e87f496fcd7fa998e1768304b` — bridge + server + profil d'écriture
- `6a68984f1fc7984a7f2d3f656049afb04cb96375` — tests + docs
- rapport (ce fichier, commit doc)
