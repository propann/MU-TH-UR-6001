# BACKUP / RESTORE — Mother Cloud

Date : 2026-12-01. Testé localement (données synthétiques).

## Sauvegarde (automatique)

- Service `restic-backup` (profil `backup`) : `restic backup /data` (volume `mother-vault`, monté read-only) vers `/backups/mother.restic` (volume `mother-backups`), puis rétention (7 jours / 4 semaines / 6 mois) et `check --read-data-subset=1/10`.
- Déclenchement : tâche planifiée Coolify (toutes les heures recommandé) lançant ce service, ou cron local.
- Secret : `RESTIC_PASSWORD` injecté par Coolify (env), jamais dans le dépôt.
- Complément : snapshots VPS IONOS (hors Coolify) hebdomadaires.

## Restauration

```bash
# Lister les snapshots
docker compose --profile backup run --rm restic-backup \
  -e RESTIC_PASSWORD=... snapshots   # (via entrypoint adapté)

# Restaurer le dernier snapshot dans un répertoire neuf
docker compose --profile backup run --rm \
  -v mother-vault-restored:/restore restic-backup \
  restic -r /backups/mother.restic restore latest --target /restore
```

Procédure complète : 1) arrêter mother-core, 2) restaurer vers un nouveau volume, 3) repointer `mother-vault`, 4) redémarrer, 5) rescan `/api/vaults/<id>/scan`, 6) vérifier sha256 du manifest de référence.

## Rollback déploiement

1. Coolify : redeploy de la branche/tag précédent (`v2.0.0-rc.1` / `v2.0.0-rc.2`) — volumes persistants conservés.
2. Ou restaurer le coffre via restic (ci-dessus).
3. Retirer le domaine `mother.azoth.cloud` si besoin. **Jamais de suppression de volumes.**

## Points d'attention

- Ne jamais synchroniser directement une base SQLite active (control.sqlite, watch.sqlite) : copier à froid ou exclure des backups applicatifs (elles vivent dans `mother-state`, hors du coffre).
- Le coffre (`mother-vault`) est la seule donnée versionnée par restic ; l'état core est reconstruit (index) au pire.

## Complément session 6 (2026-12-01)

- Test reconduit sur la stack officielle convergée : `restic init || true` + `backup`
  + `forget --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune` + `check
  --read-data-subset=1/10` → « no errors were found » (données synthétiques).
- Rappel : restic = sauvegarde/restauration, **pas un moteur de synchro live** (voir STORAGE-SYNC.md).
