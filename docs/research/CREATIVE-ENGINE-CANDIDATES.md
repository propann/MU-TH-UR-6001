# CREATIVE-ENGINE-CANDIDATES (NOSTROMO-01 LOT 8 — étude seule, AUCUNE intégration)

Sources : artraweditor.github.io, github.com/CyberTimon/RapidRAW, docs LibRaw/libvips/Inkscape/FFmpeg.

| Moteur | Licence | CLI | API | Worker isolé | Formats | Taille/deps | Statut |
|---|---|---|---|---|---|---|---|
| **LibRaw** (natif) | LGPL/CDDL dual | oui (outils) | C/C++ | oui (notre `libraw-ppm`) | RAW large | ~2 Mo + jpeg/lcms | **déjà intégré, prioritaire via MOTHER_LIBRAW_BIN** |
| **libraw-wasm** | ISC (npm) | non | JS/WASM | oui (fork) | idem | ~10 Mo npm | **repli actuel, intégré** |
| **libvips/sharp** | LGPL | vips CLI | C + npm sharp | oui (worker) | raster large | ~15 Mo | **intégré (Asset Store/Photo Lab)** |
| ART (artraweditor) | GPL-3 | oui | C++ | possible | RAW | ~30 Mo + deps GTK | candidat futur développement RAW libre complet |
| RapidRAW | propriétaire/GPL混 | oui | — | possible | RAW (dont CR3 récent) | binaire propriétaire | à étudier pour CR3 récent ; licence à clarifier avant toute intégration |
| Inkscape | GPL | oui | — | non | vectoriel SVG | ~100 Mo + GTK | trop lourd pour du rendu embarqué ; SVG natif préféré (LOT 3) |
| FFmpeg | LGPL/GPL | oui | C | oui (process) | audio/vidéo/conteneurs | ~30 Mo | candidat futur pour export audio/vidéo Sonic (NON livré) |

Règle : aucun moteur remplacé ou intégré dans cette mission. Le couple LibRaw natif + WASM + sharp couvre le besoin courant.
