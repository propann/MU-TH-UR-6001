# RELEASE-POLICY — MU-TH-UR-6001

## Tags

- `v2.0.0-rc.1`, `v2.0.0-rc.2` : existants, conservés.
- Prochaine RC : `v2.0.0-rc.3` (tag annoté) sur `integration/nostromo-v2-unified` après qualification complète (LOT 9).
- Tags `archive/*` : préservation de branches avant archivage — immuables, jamais supprimés.
- Jamais de tag « stable » sans qualification générale V2.0 (roadmap RC2→V2.0).

## Release GitHub

- Artefacts préparés hors Git (distributions signées, SHA256 + manifeste), jamais de binaires ni secrets dans le dépôt.
- Publication d'une release uniquement après : tests complets, recette Chromium, contrôle secrets, validation opérateur.
- Aucun déploiement automatique déclenché par une release.

## Interdictions permanentes

- Pas de fusion `main`/`develop` sans revue.
- Pas de force-push.
- Pas de trading réel.
- Pas de suppression de branches distantes sans validation finale opérateur.
