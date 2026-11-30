# Étude profonde — Asset Store (ressources numériques communes)

Date : 2026-11-30. Mode PLAN. Branche `research/mother-v2-vision`.

## Objectif
Gestion commune des ressources numériques pour Memory, Photo Lab, Darkroom, Creative Lab : **originaux immuables**, métadonnées, versions, dérivés, miniatures, traitements distribués, sauvegardes, provenance.

## Règles absolues
- **Jamais d'originaux photographiques (ni binaires personnels) dans Git.** Git = code + contrats + recettes + docs. Données = système de fichiers local + sync Drive (autorité) + sauvegardes chiffrées.
- Original = immuable : on ne modifie jamais un original ; on crée un dérivé versionné.

## Modèle proposé
- `AssetId` = hash contenu (sha256) + chemin logique (`photos/2026/.../img.raw`). Le contenu est adressé par hash (dédup naturel, intégrité vérifiable).
- Métadonnées : SQLite local (`assets.sqlite`) — id, chemin, taille, mime, hash, date, EXIF/résumé, tags, projet, provenance (source : appareil/scanner/import, date, outil+version).
- Versions : un asset édité = nouveau hash + lien `derives-from` ; l'historique reste adressable.
- Dérivés : cache local (`derivatives/<hash>/<recette-hash>.<ext>`), régénérable, jamais versionné.
- Traitements distribués : file de jobs locale (comme V06), workers bornés, priorités, reprise après crash ; Mother Link peut exécuter des jobs sur nœuds LAN (mTLS) si besoin.
- Sauvegardes : chiffrées (restic déjà en place côté super-ia), test de restauration régulier, 3-2-1.
- Provenance : chaque dérivé garde la recette (paramètres + outil + version + hash d'entrée) → reproductible et auditable.

## Contrats V05
`AssetStore` (put/get/stat/hash-verify), `DerivativeJob` (recette, entrée, sortie, statut, worker), `ProvenanceRecord`. Permissions `asset-read`, `asset-write`. Le registre de modules V05 déclare `asset-store` comme dépendance de photo-lab, darkroom, creative-lab, memory (pièces jointes).

## Licences / portabilité
Aucun nouveau composant lourd requis au début : SQLite + sha256 + recettes JSON. Libvips/LibRaw arrivent avec Photo Lab.

## Risques
- Coût disque des originaux + dérivés : politique de rétention (dérivés purgables, originaux jamais).
- Confidentialité : les métadonnées (GPS) sont des données sensibles → chiffrement au repos optionnel, nettoyage EXIF à l'export.
