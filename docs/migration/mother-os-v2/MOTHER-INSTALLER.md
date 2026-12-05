# Mother Installer (V18 / LOT 3)

Installateur multiplateforme transformant une machine vierge en membre du réseau Mother. Cœur : `src/link/install/installer.ts` + CLI `scripts/mother-installer.mjs` + build `scripts/build-packages.mjs`.

## Commandes (contrat)

| Commande | Effet |
|---|---|
| `doctor` | diagnostic plateforme + validité release, sans modification |
| `plan` | dry-run ordonné, **aucune modification** |
| `profiles` | liste les 5 profils |
| `connect` | instructions d'appairage (invitation → appairage → approbation) |
| `status` | état de l'installation cible (`--target`) |
| `install` / `update` | exigent `--target` explicite + `--yes` ; vérifient signature ed25519 + sha256, journalisent (`state/install.jsonl`), idempotentes, reprise après interruption |
| `rollback` | restaure la dernière sauvegarde de `var/` (données) |
| `backup` | liste les sauvegardes (créées à chaque install/update) |
| `uninstall` | retire binaires/config, **conserve `var/`** sauf `--purge` |

## Installation réelle

```bash
cd components/super-ia
node scripts/mother-installer.mjs plan    --manifest install/mother-os.manifest.json --release dist/artifacts/release.json --profile workstation --platform debian-amd64
node scripts/mother-installer.mjs install --manifest ... --release ... --target /opt/mother --profile workstation --platform debian-amd64 --payload dist/artifacts/payload --yes
node scripts/mother-installer.mjs status  --manifest ... --target /opt/mother
```

Layout cible : `bin/` (binaires) · `etc/` (config, ports) · `var/lib/mother/` (données, jamais effacées) · `state/` (journal JSONL, sauvegardes). Jamais de dépôt Git ni d'outils de dev requis.

## Garde-fous

Paquet altéré (sha256) → refus avant écriture ; signature invalide → refus ; conflit de port → refus (testé contre un port réellement occupé) ; interruption → état partiel repris au prochain appel ; rollback sans perte de données ; aucune clé de signature privée dans Git (`dist/artifacts/release.key` ignoré, vérifié).
