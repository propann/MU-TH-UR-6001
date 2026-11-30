# Rapport V18 — Mother Installer (LOT 3)

- **Base** : `feat/mother-v2-installer` depuis `fc2e7f5`. Mode BUILD CONTRÔLÉ. LOT 4 non démarré.

## Phase A — Audit

Réutilisé : `mother-link/deploy/build-deb.sh` (dpkg-deb amd64/arm64), `mother-link.service` (systemd durci), `install-windows.ps1`/`uninstall`/`upgrade` (mode plan + `-Apply`, service désactivé, ACLs), manifeste V06B, CLI V06B. Cohérence identités Go/TS : même principe (empreinte SHA256, clé privée locale) — voir MACHINE-IDENTITY.md. mTLS : transport assuré par l'agent Go (X.509) + vérification d'empreinte applicative côté TS (V06B) ; preuve de possession par défi signé ; anti-rejeu = invitations usage unique + TTL ; révocation testée.

## Phase B — CLI installateur (9 commandes)

`doctor`/`plan`/`profiles`/`connect` sans modification ; `install`/`update` exigent `--target` + `--yes`, vérifient signature + sha256, journal JSONL, idempotentes, reprise après interruption ; `rollback`/`backup`/`uninstall` (données `var/` conservées sauf `--purge`). Refus confirmé sans `--yes`.

## Phase C — Paquets Linux produits (chemins exacts)

```
components/super-ia/dist/artifacts/
├── mother-link_2.0.0-local_amd64.deb        (6 076 170 o, sha256 99c7753a…)
├── mother-link_2.0.0-local_arm64.deb        (5 510 022 o, sha256 699a6390…)
├── mother-link_2.0.0-local_windows-amd64.zip (6 704 350 o, sha256 9bfe7224…)
├── payload/mother-link-linux-{amd64,arm64}, mother-link-windows-amd64.exe (cross-compile Go, CGO_ENABLED=0)
├── release.json (signé ed25519) · release.pub · release.key (0600, ignoré Git — vérifié)
```

`dpkg-deb` réel utilisé ; binaires Go cross-compilés amd64/arm64/windows. L'installation ne requiert ni Git ni outils de dev (payload autonome : binaire + service + config exemple + README).

## Phase D — Windows

Cross-compile `GOOS=windows` OK + zip avec les scripts PS1 existants. **Aucun test Windows réel** — non revendiqué.

## Phase E — Release manifest

sha256 par artefact + signature ed25519 (clé privée locale, hors Git). `verifyRelease` + vérification payload testées (artefact altéré → refus ; signature invalide → refus).

## Phase F — Qualification (répertoires temporaires)

5 tests nouveaux, **346/346 PASS** : install vierge, réinstallation idempotente, paquet altéré, signature invalide, conflit de port (détecté même sur 3210 réellement occupé par le service actif), interruption→reprise, rollback avec données restaurées, uninstall conserve/efface, appairage de deux instances installées. + browser-smoke ALL PASS, migration OK, Go test+vet OK, `git diff --check` OK.

## Non fait

Aucune installation sur les vraies machines, services 3210/8765 non modifiés, Quant non démarré, aucun déploiement VPS, aucun push. Arrêt pour revue opérateur.
