# ALPHA-01..07 — Creative Suite finalisation (rapport, 2026-12-03)

- Branche `feat/alpha-creative-finalisation` (base `feat/desktop-restore-02` @07d4952). Recette maintenue : **http://127.0.0.1:3250/desktop**. Productions 3210/3230, ACL, périmètres Beta/Gamma/Cloud : non touchés.
- **ALPHA-01 Sonic Studio** : PLAY → statut « Projet 3 partitions · UPDATE », STOP → « STOP », bibliothèque de patterns présente (Rythmes/Basses/Mélodies/Nappes/…), éditeur + UPDATE OK, **0 erreur console**, 0 requête 404. Audio : moteur Strudel réel (AudioContext resume + scheduler), mesurable en headless jusqu'au statut ; sortie sonore non mesurable en headless. Projets : format `sonic-project-v1` (encode/decode), persistance via memory (pas de localStorage) — pas de faux export.
- **ALPHA-02 Asset Store** : import PNG synthétique → 200 + sha256, search OK, list OK, **fichier réellement stocké** sur disque (`~/.superia/assets-store/originals/c4/c414cd…`, indexé). Liaison Memory Cloud : à faire côté Cloud (hors périmètre).
- **ALPHA-03 Photo Lab** : import PNG → 200 (descriptor sha256), list OK. EXIF/RAW : moteurs existants non exercés ici (RAW via libraw-wasm prévu, JPEG EXIF à qualifier sur vrais fichiers).
- **ALPHA-04 Darkroom** : création pellicule → 201 (caméra/objectif/format), list OK.
- **ALPHA-05 Creative Lab** : création projet → 201, list OK. Capacités réelles affichées ; aucune génération simulée.
- **ALPHA-06 Intégration** : câblage existant réutilisé (Asset Store → Photo/Darkroom/Creative via `/api/*` same-origin ; Sonic → drafts mémoire via contrat `music_draft`) ; vérifié par appels API réels.
- **ALPHA-07 Recette** : tests web 10/10 OK ; scripts API ALPHA-02..05 OK ; captures Chromium dans `/tmp/dr-shots*` ; persistance disque prouvée (note versionnée + original asset). Anomalies restantes : audio non mesurable en headless ; EXIF/RAW à qualifier sur vrais fichiers ; stockage recette tombé dans `~/.superia` (SUPERIA_HOME non surchargé — à isoler pour la prochaine recette).
- SHA : voir `git log` de la branche.
