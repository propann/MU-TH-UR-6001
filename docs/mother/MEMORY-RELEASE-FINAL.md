# MEMORY-RELEASE-FINAL — Convergence Memory + préparation bascule IONOS (2026-12-03)

Responsable : Vibe, développeur unique, Mother Beta.
Base : `develop` @ **5b370b1** (PR #21 : convergence MEMORY-MIGRATION-02, CI 8/8 verte).
Recette 3250 : SHA exécuté **5b370b12449a0850ec536ab573c821ddd1323b19**, active.

## LOT 1 — Travail Gamma récupéré (code/docs)
- Branche `feat/memory-migration-01` @ f6b88cf récupérée : `DocumentStore.restore()` (sidecar d'origine, 409 sans écrasement, chemins refusés), `migrate-mdf.mjs` (MDF 1.0), tests, `MDF-01-SPEC.md`, `BASCULE-IONOS-01.md`.
- **Bloquant** : le coffre candidat de Gamma (861 fichiers, 43 Mo + exports Google Docs) nécessite un transfert privé ; `mother-gamma` (100.70.76.71) est idle et **aucun port ouvert** (22/80/443/3220/3230/3240/3250/8443/9443/7443/8080 tous fermés). Transfert impossible pour l'instant — à coordonner quand Gamma sera en ligne.
- Aucun contenu personnel dans Git (vérifié : la branche ne contient que code, tests et docs techniques).

## LOT 2 — Convergence Git : OK
- Cherry-pick 309e411 + f6b88cf sur la canonique (aucune nouvelle branche), PR #21 → develop, **CI 8/8 pass**, 421/421 tests locaux.
- Compatibilité avec les correctifs Knowledge Studio vérifiée (pas de conflit ; healthz/build-info, attachments, embeds intacts).
- Les « deux échecs knowledge-store » = les deux échecs CI Mother AI Lab (build desktop manquant, test V18B sans distributions) — déjà caractérisés et corrigés en KNOWLEDGE-RELEASE-01 (PR #13/#15/#17/#18).

## LOT 3 — Qualification du coffre candidat (recette 3250) : OK
Candidat construit localement en attendant le transfert Gamma (copie fidèle du coffre réel, 914 fichiers / 43 Mo, MDF 1.0 appliqué : 401 modifiés, **idempotent** au second passage, `.mdf-backup/` 401 sauvegardes, `manifest-sha256.txt` vérifié 915/915).
- Intégrité : manifeste SHA256 OK. 437 notes historiques lisibles. Pièces jointes OK (200 image/png via fallback Obsidian). Recherche OK (12 résultats « TSSR »). Métadonnées MDF présentes (`schema: mdf/1.0`, `id` + `id_genere`).
- Écriture : OK (fichier réel 0600). Conflit : refusé (`conflict:true`). Corbeille → **restauration fidèle au dossier d'origine** (`Projets/GitHub/…`) : le défaut MEMORY-MIGRATION-01 est corrigé. Collision : 409 sans écrasement. Persistance après redémarrage : OK.
- Coffre historique `GoogleDrive/SuperIA-Vault` non modifié.

## LOT 4 — SHA de release : OK
- develop 5b370b1 qualifié (CI verte, builds backend+desktop, 421 tests).
- `docker compose config` OK. Invariants présents : `traefik.docker.network=coolify`, volumes `mother-vault` (`:ro`) et `mother-state` séparés, gateway 8443 loopback, wireguard, restic. Auth gateway conservée.
- Aucune branche Alpha/Gamma embarquée.

## LOT 5 — Bascule IONOS : PRÉPARÉE, NON EXÉCUTÉE (validation opérateur requise)
Plan prêt (BASCULE-IONOS-01) : sauvegardes (restic + copie froide + snapshot VPS), import sans écrasement dans un **nouveau** volume `mother-vault-v2`, montage écriture limité à mother-core (`SUPERIA_DOCS_ROOT=/vault`), permissions minimales, rescan + reconstruction index, rollback par repointage. **Bloquants** : (a) transfert du coffre candidat Gamma indisponible ; (b) validation opérateur non reçue. Aucun accès IONOS effectué.

## LOT 6-8 — En attente
Sauvegardes 3 emplacements, recette 3 machines, clôture Git (archivage `feat/memory-migration-01` après validation) : à exécuter après validation opérateur de la bascule.
