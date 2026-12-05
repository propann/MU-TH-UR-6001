# Rapport V18B — Qualification installateur (LOT 3 suite)

- **Base** : `feat/mother-v2-installer-qualification` depuis `1055635`.

## Phase A — Audit des artefacts (constat honnête)

Les paquets V18 initiaux (`mother-link_*.deb`, zip Windows) ne contenaient **que l'agent Mother Link** — aucun Core, Desktop, Memory, Watch, Connect, CLI, ni doc. Composants absents identifiés précisément. **Corrigé en Phase C** : nouvelles distributions complètes.

## Phase B — Sécurité de distribution (corrigé + testé)

- **Ancrage indépendant** : `verifyRelease(release, pinnedPublicKey)` + flag `--pinned-key` — release signé par une clé inconnue → refus (testé).
- Paquet altéré (sha256) → refus avant écriture (testé).
- **Rétrogradation refusée** : install/update comparent les versions (semver) à l'état installé (testé).
- Permissions : `release.key` 0600 hors Git (vérifié `git check-ignore` + mode), identité machine dans `var/` séparée de la clé de publication.
- **Anomalie corrigée** : `IdentityStore.open` régénérait l'identité à chaque ouverture (export spki depuis la clé privée) → empreinte instable. Corrigé (createPublicKey) ; test : empreinte identique après réouverture, et **préservée à travers une mise à jour** (testé).

## Phase C — Distributions complètes par profil (sans Git)

`scripts/build-distributions.mjs` produit dans `components/super-ia/distributions/` (ignoré Git) :

```
mother-os_2.0.0-local_amd64.deb   31 454 746 o  sha256=e7331023…
mother-os_2.0.0-local_arm64.deb   28 613 100 o  sha256=4a2a8926…
mother-os_2.0.0-local_windows-amd64.zip          (agent + scripts PS1)
release.json (signé ed25519) · release.pub · release.key (0600, local)
```

Chaque .deb embarque les 5 profils sous `/opt/mother/<profil>/` avec, selon le profil : binaire `mother-link` (cross-compilé), **Core** (`lib/core/server.ts` + `dist/` compilé), **Desktop** (`lib/desktop/` build Vite + entrée `.desktop` workstation), **CLI installateur** + **assistant premier run** (`bin/mother-*.mjs` 0755), services systemd (`mother-core.service`, `mother-link.service`), manifeste, doc. Dépendance runtime déclarée : `nodejs (>= 22.18), systemd`. Aucun dépôt Git ni outil de dev requis (testé : install depuis un kit copié hors du dépôt).

Assistant `mother-first-run.mjs` : 6 étapes (profil, emplacement données, coffre, appairage, services, ouverture Desktop) — mode PLAN par défaut, `--apply` exigé.

## Phase D — Plan ThinkPad (présenté, NON exécuté)

Nouvelle instance isolée : `sudo dpkg -i mother-os_2.0.0-local_amd64.deb`, cible `/opt/mother-thinkpad`, ports libres vérifiés (39210+), données dans `/opt/mother-thinkpad/var` — **instances 3210/8765/3220 non touchées**. Désinstallation complète possible sans toucher aux données historiques (`uninstall` conserve `var/`). Plan détaillé dans `MACHINE-SETUP-GUIDE.md` — en attente d'autorisation opérateur avant toute installation système.

## Phase E — Kits

Kits transférables = les artefacts ci-dessus + commandes exactes dans `MACHINE-SETUP-GUIDE.md` (Linux amd64/arm64, Windows amd64). Windows : cross-compile uniquement, **non testé réellement**.

## Phase F — Qualification

**350/350 tests** (346 + 4 nouveaux V18B), browser-smoke ALL PASS, migration OK, Go test+vet OK, `git diff --check` OK. Scénarios testés : clé inconnue, paquet altéré, rétrogradation, install sans Git, persistance identité/données à l'update, contenu des paquets (présence réelle de chaque composant annoncée), permissions.

Aucun démarrage de moteur de trading, aucune modification des services actifs, aucun push.
