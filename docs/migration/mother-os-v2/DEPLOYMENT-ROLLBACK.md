# Déploiement et retour arrière (V18)

## Déploiement

1. `doctor` → 2. `plan` (revue opérateur) → 3. `install --yes` (sauvegarde auto de `var/` avant toute modification) → 4. `status` → 5. appairage via `connect` + espace System.

## Retour arrière

- `rollback` : restaure `var/` depuis la dernière sauvegarde `state/backup-<ts>/`, remet l'état à non terminé. **Aucune perte de données** (testé).
- `uninstall` : supprime `bin/` + `etc/`, conserve `var/` ; `--purge` efface aussi les données (testé).
- Interruption : le journal `state/install.jsonl` + `state/install.json` permettent la reprise idempotente (testé : état partiel → install reprend et termine).

## Erreurs explicites testées

paquet altéré (sha256) → refus ; signature invalide → refus ; conflit de port → refus ; artefact manquant → refus ; réinstallation → aucune étape rejouée.
