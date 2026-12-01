# Fixtures RAW de test — licence

Fichiers issus de la suite de test d'ExifTool (Phil Harvey), publiée avec la
permission explicite « free for any use » (voir en-tête du dépôt exiftool,
répertoire `t/images`). Tailles réduites (4–53 Ko), utilisées UNIQUEMENT pour
les tests automatisés du moteur RAW. Aucun fichier personnel.

- `CanonRaw.cr2` (8,7 Ko) — structure CR2 (fichier de test exiftool, sans données capteur complètes)
- `CanonRaw.cr3` (51 Ko) — structure CR3 avec vraies dimensions capteur
- `DNG.dng` (13 Ko) — DNG décodable en pixels
- `Nikon.nef` (6 Ko) — NEF décodable en pixels
- `Panasonic.rw2` (12 Ko) — RW2 décodable en pixels
- `ExifTool.tif` (4,8 Ko) — TIFF 8 bits

Un CR2/ORF pleine taille sous licence CC (raw.pixls.us) pourra être ajouté en
fixture CI pour qualifier le décodage pixel de CR2/ORF (mêmes API, mêmes tests).
