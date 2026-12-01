# RAPPORT — RC2 / OBSCIDIAN INDEPENDENCE

Date : 2026-12-01. Branche : `integration/mother-os-v2-rc2`. SHA final : voir `git log` (tag `v2.0.0-rc.2` si critères satisfaits).

## LOT 1 — Convergence

- Branche `integration/mother-os-v2-rc2` créée depuis `origin/feat/mother-v2-knowledge-studio` (`00a2ec2`).
- 5 commits ThinkPad (`workstation/thinkpad-v2`) cherry-pickés sans conflit : kit install, route `/sonic` autonome, détection binaire Node effectif (≥ 22.5, `node:sqlite`), moteur Sonic embarqué, docs.
- Routes Knowledge Studio (Reader, Writer, Canvas, Graph, Library, Vault Doctor) préservées.

## LOT 2 — Qualification

- **Cause exacte de l'échec Go signalé sur le ThinkPad** : le test V18B « contenu des distributions produites » exige `distributions/.../bin/mother-link`, binaire produit par `go build` dans `build-distributions.mjs`. Sur le ThinkPad, la chaîne Go était absente au moment du build → binaire manquant → `stat` en échec. **Prérequis d'environnement, pas un défaut de code** ; le test reste strict (non affaibli). Suite complète verte (363/363) ici avec Go 1.27.4 présent.
- Recette Chromium Sonic : voir LOT 4 (12/12).
- Suite : **363/363 PASS** (un conflit transitoire de port 39210 dans un run, vert au relancement — reproductible uniquement quand le port est occupé au lancement).
- `go vet ./...` et `go test ./...` (mother-link) : OK. `tsc` + build Vite : OK. `git diff --check` : OK.

## LOT 3 — Nettoyage du coffre (non destructif)

- `VAULT-CLEANUP-PLAN.md` à jour (audit réel : 819 fichiers, 428 notes, 35,6 Mo, 5 groupes de doublons, 88 orphelines, 258 PJ non référencées). Classification KEEP/MIGRATE/ARCHIVE/CLEAN/REVIEW. **Aucune suppression sur le coffre réel**.
- **3 bugs Vault Doctor corrigés et testés** (`scripts/vault-doctor.mjs`) :
  1. `clean` plantait (ENOENT) en écrivant `clean-done.json` sans créer `outDir` → `mkdirSync` ajouté.
  2. L'empreinte sha256 déclarée dans le manifeste de clean n'était jamais vérifiée → refus rc=4 avant tout déplacement.
  3. `restore` refusait dès qu'un fichier non nettoyé existait encore → un fichier identique à la sauvegarde est désormais ignoré, refus uniquement en cas de contenu différent.
- Cycle **backup → clean → restore** sur coffre synthétique : **12/12 PASS** (dont refus empreinte, refus coffre indisponible rc=3, restauration vérifiée). Tests unitaires vault-doctor : 2/2 PASS.

## LOT 4 — Interface commune / Sonic autonome

- Sonic Studio intégré à la navigation Mother Desktop (entrée nav active, iframe `/sonic` sandboxée `allow-scripts allow-same-origin allow-forms`), module `sonic` v4.0.0 déclaré actif.
- **Bug réel trouvé en recette** : la CSP globale (FIX-04, sans `unsafe-eval`) bloquait le moteur Strudel (eval) → PLAY/UPDATE en échec. Corrigé par une **CSP dédiée à la route `/sonic`** (`script-src` avec `'unsafe-eval'`, `frame-ancestors 'self'` conservé) ; toutes les autres routes gardent la CSP stricte.
- **Recette Chromium 12/12 PASS** : chargement `/desktop`, nav Sonic Studio, iframe `/sonic` sandboxée, signal `ready` reçu, PLAY → « Audio running · code évalué », UPDATE, STOP, aucune exception JS, aucune ressource externe, CSP `frame-ancestors 'self'` présente, traversée `/sonic/../server.ts` → 404.

## LOT 5 — Distribution RC2

- **Deux modes d'installation** : system (`install-thinkpad.sh`, sudo ponctuel, systemd durci, `/opt/mother-thinkpad`) et **utilisateur sans sudo** (`install-user.sh` : `~/.local/share/mother-thinkpad`, lanceurs `~/.local/bin/mother-start|stop.sh`, autostart `~/.config/autostart`, Node ≥ 22.5 détecté, réinstall idempotente avec backup `*.bak-*` et `var/` préservé, `--uninstall [--purge]`).
- Mode utilisateur testé en bac à sable (HOME isolé, port 3240) : install → healthz OK → desktop 200 → sonic 200 → réinstall (backup + marqueur de données préservé) → uninstall (données conservées).
- **Sonic embarqué dans toutes les distributions** (`lib/integrations/sonic-repl/dist` dans chaque profil Core du .deb) — la route `/sonic` ne dépend plus du dépôt Git.
- Distributions rebuildées et **re-signées** : amd64 sha256 `7270e44b10971f81…`, arm64 `1fc46587fda2a169…` ; correctif CSP vérifié embarqué ; moteur sonic vérifié embarqué.

## LOT 6 — Installation permanente (mise à jour contrôlée)

- Instance 3230 (staging permanent) mise à jour : arrêt propre → **sauvegarde complète** `/tmp/mother-thinkpad-stage.bak-1796108329.tar.gz` → re-stage RC2 → **préservation de `var/`** (identité connect, `vaults.json`, `watch.sqlite`, index) → redémarrage.
- Vérifications post-maj : `healthz` OK, `/desktop` 200, `/sonic` 200 (CSP `unsafe-eval` présente), coffre réel `vault-9047cc5cd151` **read-only, coffre par défaut, 685 fichiers indexés**.
- Services historiques 3210/8765 et recette 3220 untouched. Rollback possible : restaurer le tar.gz + relancer.

## LOT 7 — Publication

- Suite 363/363, builds OK, `git diff --check` OK, scan secrets (docs) OK.
- Branche `integration/mother-os-v2-rc2` publiée ; tag `v2.0.0-rc.2` si tous les critères ci-dessus restent verts au moment du tag.

## Anomalies restantes

- Conflit de port 39210 transitoire dans la suite V18B quand le port est occupé au lancement (test d installer), vert au relancement — à creuser (libération de port entre sous-tests) mais non bloquant.
- GitHub Actions : vérification manuelle dans l'interface GitHub (connecteur App non disponible depuis l'agent pour ce dépôt privé).
- LOT 4 Gateway (séparation UI/API/admin/Internet) non démarré — voir étude private cloud (branche `feat/mother-private-cloud-study`).

## État des modules

| Module | État |
|---|---|
| Desktop / Memory / Reader / Writer / Canvas / Graph / Library | actifs (Knowledge Studio) |
| Watch | actif (100 flux RSS du coffre réel importés en RC1) |
| Sonic Studio | **actif autonome** (RC2), recette 12/12 |
| Vault Doctor | actif, 3 bugs corrigés, cycle 12/12 |
| Connect / Link | actifs (mTLS, V06B) |
| Installer | dual mode, distributions signées |
| Quant | read-only, inchangé |
| Photo Lab / Darkroom / Creative / Asset Store | planned (contrats V05B) |
