# GOOGLE-DRIVE-EXIT-PLAN — Migration réversible vers Mother Storage (LOT 3)

Date : 2026-12-01. Étude + plan uniquement — **aucune donnée Google Drive supprimée ou déplacée**.

## 1. Situation actuelle

- Source : remote rclone `gdrive:SuperIA-Vault`, monté FUSE sur `/home/azoth/GoogleDrive/SuperIA-Vault`.
- Référentiel : **819 fichiers, 428 notes Markdown, 35,6 Mo**, 5 groupes de doublons, 88 orphelines, 258 pièces jointes non référencées, liens résiduels en cours de réparation (résolveur v2, `DOCUMENT-LINK-REPAIR.md`).
- Dans Mother : monté **read-only** (`vault-9047cc5cd151`, coffre par défaut) sur les instances 3220/3230. Aucune écriture possible côté Mother.
- `gdrive:SuperIA-Inbox` existe aussi (réception de documents externes).

## 2. Objectif

Rendre **Mother Storage (Pi 5)** la source documentaire principale, Google Drive conservé comme **référence historique** jusqu'à validation complète, puis archivé (jamais supprimé automatiquement).

## 3. Outil de migration réversible (`mother-migrate` — à construire en build)

Phases, chacune idempotente et journalisée :

| Phase | Action | Vérification |
|---|---|---|
| 1. Inventaire | Lister tous les fichiers source (chemin, taille, sha256, mtime) | manifeste source `source-manifest.json` |
| 2. Copie initiale | Copie vers le Pi 5 (via wg0 + API mTLS, ou rclone direct vers le stockage cible en recette) | sha256 de chaque fichier destination == source |
| 3. Arborescence | Conservation exacte des dossiers, noms, accents, espaces | comparaison récursive des chemins |
| 4. Pièces jointes | Images, PDF, canvas, excalidraw, audio | présence + sha256 + prévisualisation dans Mother Library |
| 5. Liens | Vérification des wikilinks, backlinks, ancres, alias, liens relatifs après copie | rapport de liens cassés post-migration (objectif : pas pire que pré-migration) |
| 6. Métadonnées | Frontmatter YAML, tags | parse + round-trip |
| 7. Sauvegarde | Snapshot restic du coffre cible **avant** bascule | `restic check` |
| 8. Qualification | Suite de tests sur coffre réel en lecture seule + recette Chromium (Memory, Watch, Reader) | 363+ tests verts, recette OK |
| 9. Synchronisation finale contrôlée | `rclone bisync` ou copie différentielle unique, fenêtre courte, Drive encore accessible | delta = 0 |
| 10. Bascule | Après **validation opérateur explicite** : Mother Storage devient le coffre par défaut ; Drive passe en lecture seule/archive | changement de `defaultVault`, rapport de bascule |

Réversibilité : rollback = re-monter le coffre Drive en read-write et restaurer `defaultVault` ; le snapshot restic permet aussi de restaurer le coffre Pi.

## 4. Règles de sécurité

- **Aucune suppression côté Google Drive**, jamais, même après bascule (archivage manuel ultérieur sur décision opérateur).
- Migration en **lecture seule sur la source** (le montage FUSE Mother est déjà read-only ; rclone utilisé en `--dry-run` puis copie, jamais `move`).
- Aucune donnée transmise à un service externe (pas de cloud tiers) : copie Drive → Pi directement sur le réseau privé.
- En cas d'indisponibilité du montage FUSE : **arrêt immédiat**, aucune suppression massive (règle vault-doctor rc=3).
- Journaux sans contenu de notes (chemins, tailles, empreintes uniquement).

## 5. Risques et mitigations

| Risque | Mitigation |
|---|---|
| FUSE indisponible pendant la copie | détection, pause, reprise idempotente (manifest de copie) |
| Fichiers modifiés côté Drive pendant la migration | fenêtre de synchro finale contrôlée + comparaison sha256 |
| Liens cassés pré-existants | rapport comparatif avant/après, pas de "réparation" des documents source |
| Conflit de version | détection par sha256, jamais d'écrasement silencieux |
| Régression Mother | rollback documenté + snapshot restic + tests avant bascule |

## 6. Critères de bascule (validation opérateur)

1. 100 % des fichiers copiés avec sha256 identique.
2. Rapport de liens post-migration ≥ état pré-migration.
3. Recette Chromium complète (Memory/Watch/Reader/Writer) sur le nouveau coffre.
4. Snapshot restic vérifié + test de restauration effectué.
5. Fenêtre de synchro finale : delta = 0.
6. Validation écrite de l'opérateur.

---

**Addendum CLOUD-05 / RC4 (2026-12-01)** : ce plan est le livrable officiel de la sortie Google Drive pour la RC4. Points réaffirmés : inventaire et copie initiale via **rclone** (lecture seule côté source), vérification **SHA256** de chaque fichier copié, préservation des documents, dessins (Canvas/Excalidraw), images, PDF, métadonnées (frontmatter/tags) et liens (wikilinks, backlinks, ancres), qualification de **Mother Memory sur le nouveau stockage local**, synchronisation finale contrôlée, **Google Drive reste la source officielle jusqu'à validation de la bascule**, aucune suppression de données distantes. Stockage cible : architecture hybride de `STORAGE-AND-SYNC.md`.
