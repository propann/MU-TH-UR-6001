# THINKPAD — qualification live (rapport)

Date : 2026-11-30, 20:45–22:30. Branche : `workstation/thinkpad-v2` (créée depuis `origin/feat/mother-v2-first-contact` @ `1490cef`, checkpoint disponible au fetch du début de session). Mode BUILD + qualification physique, instance **niveau utilisateur** (sudo interactif indisponible → commandes exactes fournies à l'opérateur, aucun mot de passe demandé/stocké).

## 1. Ce qui fonctionne (mesuré)

- **Instance live** : `web serve --host 127.0.0.1 --port 3230`, `/healthz` OK, `/desktop` 200, `localOnly: true`. 15 modules actifs (`/api/modules`), 4 planned.
- **Mother Memory** : coffre `SuperIA-Vault` monté **read-only** (FUSE `ro`, EROFS vérifié) sur `/home/azoth/SuperIA-Vault-RO`, enregistré `vault-61ae6cd3639e` + défaut. **Scan : 685 fichiers** (21:27:44). Recherche 12 résultats « Freqtrade », frontmatter OK, backlinks OK, PNG 200 `image/png`. sha256 identiques rw/RO → **originaux non modifiés**.
- **Mother Watch** : 100 flux / 15 catégories importés depuis le coffre (lecture seule) ; réglages FR, plafond 30/j, pas de résumé IA systématique.
- **Chat IA local** : SSE qwen2.5:3b OK, 11,59 tok/s, ~9,5 s (chaud) ; erreurs 400/403 propres ; fournisseur cloud → 403 (policy locale). 4 modèles locaux listés.
- **Distant** : 15 modèles via 8765 (2 nœuds, routeur mother-link, node-002 mTLS).
- **Mother Connect** : identité persistante `mother-core` (empreinte `f23d6f59…`), invitation TTL 10 min créée, 0 machine appairée (préparé).
- **Quant** : `dry_run: true` des deux côtés, 0 trade, aucun processus local, accès lecture seule uniquement.
- **Tests** : 352/353 PASS (l'échec = test V18B qui exige le binaire Go `mother-link`, absent du ThinkPad — environnement).
- **Ergonomie** : captures headless Chromium 1366×768 + 1920×1080 du cockpit OK (sans données perso) ; node au repos ~0,2 % CPU / ~75 Mo RAM.
- **Paquet autonome** : `stage-thinkpad.sh` → tar.gz 452 Ko ; extrait hors dépôt, lancé depuis `/tmp` sur port 3231 → healthz OK + /desktop 200. **Indépendance du dépôt Git prouvée.**

## 2. Composants manquants / non faits

- Installation permanente `/opt/mother-thinkpad` + `mother-thinkpad.service` : **kit prêt, en attente d'un sudo opérateur** (`install-thinkpad.sh`). L'instance live tourne en user-level (`~/.mother-thinkpad`) en attendant.
- Appairage réel des autres machines (node-002 / serveur) : invitation prête, **pas encore fait** (nécessite échange de certificats).
- Sonic Studio autonome dans le Desktop : espace `planned` (moteur V4 dispo mais non câblé).
- RAG chat sur FUSE froid : budget 5000 ms dépassé → avertissement géré (A2).
- Refresh RSS réel : non lancé (attente validation réseau opérateur).
- WireGuard : préparé (doc), non configuré ; aucun port Internet ouvert ; VPS non touché.

## 3. Corrections effectuées localement (branche dédiée)

Session 1 :
- `components/super-ia/install/thinkpad/` : `stage-thinkpad.sh`, `install-thinkpad.sh` (sudo exacts), `mother-thinkpad.service`, `mother-thinkpad.desktop` (+ README).
- Correction runtime : instance relancée avec `AZOTH_VAULT_PATH=/home/azoth/SuperIA-Vault-RO` (A1).
- Raccourci `~/.local/share/applications/mother-thinkpad.desktop` posé.

Session 2 (2026-12-01) :
- **Install utilisateur permanente** : paquet staging extrait dans `~/.local/mother-thinkpad/`, lanceur `~/.local/bin/mother-thinkpad-start.sh`, **autostart** `~/.config/autostart/mother-thinkpad.desktop` (no-op si 3230 pris). Instance live désormais servie par cette install (indépendance Git prouvée), identité + coffre + veille persistés au redémarrage.
- **Correction A8** : `/usr/bin/node` v20 sans `node:sqlite` → install/unit/launcher résolvent le node effectif (nvm v22.23.2).
- **Route `/sonic`** (correction locale code, commit séparé) : Sonic Studio V4 servi sur http://127.0.0.1:3230/sonic (200, 480 Ko), assets OK, traversal 404 ; moteur embarqué dans le paquet staging.
- Watch : refresh réel testé (CERT-FR, 40 items, 1,8 s). LAN : port 8766 ouvert sur .132 (mTLS mother-link probable).
- Docs : THINKPAD-LIVE-STATUS.md, THINKPAD-DIAGNOSTICS.md, THINKPAD-COMPATIBILITY.md, ce rapport.

## 4. Propositions pour l'agent principal (code commun — PAS modifié ici)

1. RAG chat : repli sur le coffre monté par défaut quand `AZOTH_VAULT_PATH` est vide ; servir les extraits depuis l'index `vault-manager` (évite les lectures FUSE) ou augmenter le budget documentaire côté desktop.
2. Câbler Sonic Studio dans le Desktop (servir `sonic-repl` build, iframe sandboxée) — voir THINKPAD-COMPATIBILITY.md §3.
3. Watch : reprise optionnelle des filtres par flux du plugin rss-dashboard et des états lus/favoris au premier refresh.
4. Build : prévoir un binaire `mother-link` précompilé (CI) pour les machines sans Go.
5. Prévoir un cache de contenu local pour la recherche plein texte du coffre Drive.

## 5. Commits et branches

- Branche locale `workstation/thinkpad-v2` (suivi `origin/feat/mother-v2-first-contact`), commits séparés : (a) kit install ThinkPad, (b) docs live/diagnostics/compatibility/qualification. Aucun merge avec la branche d'intégration commune, aucun force push. Modifications locales préexistantes préservées (`docs/THINKPAD-POP-OS-2026-11-29.md`, `docs/CONVERGENCE-THINKPAD.md` non suivis, conservés).
- Push de la branche dédiée : tenté si credentials disponibles (voir git log de session) — sinon laissé à l'opérateur (`git push -u origin workstation/thinkpad-v2`).

## 6. Commandes de maintenance

Voir THINKPAD-DIAGNOSTICS.md §« Commandes de maintenance » (healthz, vaults, scan, watch, modèles, connect, quant, process, montage RO, install/rollback).

## 7. Garanties respectées

Coffre Drive non modifié (RO + sha256) ; plugin 1.16.0 non écrasé ; anciens services/ports (3210, 8765, 3220, 11434) non modifiés ; aucun secret/clé/chemin privé/artifact Drive dans Git ; aucun trading réel ; aucun port Internet ouvert ; aucun modèle téléchargé ; aucun document transmis à une IA cloud.
