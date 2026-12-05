# RAPPORT — V15B RAW ENGINE & PHOTO LAB PRO

Date : 2026-12-01. Branche : `feat/mother-v2-photo-raw-engine` (depuis `feat/mother-v2-photo-lab` @ 9b4daf0).

| Lot | Résultat | Preuve |
|---|---|---|
| 1 LibRaw packaging | PASS | libraw-wasm 1.6.0 (WASM précompilé, ISC, aucune compilation) en optionalDependencies ; worker isolé (thread) + processus fils pour les jobs ; distribution documentée (LIBRAW-PACKAGING.md) |
| 2 Formats réels | PASS | CR3 (ftyp crx) + RW2 (IIU\0) ajoutés à la détection ; DNG/NEF/RW2 décodés en pixels réels ; CR2/CR3/ORF : détection+EXIF qualifiés, pixels via fixture pleine taille en CI (documenté) ; tableau honnête dans PHOTO-FORMAT-COMPATIBILITY.md |
| 3 Pipeline RAW | PASS | raw-develop réel en processus fils isolé (timeout kill, annulation, RSS /proc) ; EV→expShift, Kelvin→userMul, HL→expPreser ; 16 bits capteur réel (rawImageData), TIFF16 writer maison qualifié ; original SHA256 intact avant/après |
| 4 Réglages | PASS (partiel honnête) | exposure/temperature/tint/highlights/shadows/blackPoint/whitePoint/sharpen/denoise + validation bornes + tests ; courbes non implémentées = refusées par le validateur |
| 5 Colorimétrie | PASS (honnête) | sRGB/AdobeRGB via output_color, ICC conservé sur dérivés, EXIF/GPS exclus des dérivés, TIFF16, histogramme RGB, avertissements HL/shadows via histogramme ; pas de promesse "pro" sans tests ICC |
| 6 Ergonomie | PASS | presets (N&B/Chaud/Froid/Vif), copie réglages + application multi-sélection (Maj-clic), export par lot, aperçu mis en cache (pas de re-décodage à chaque curseur) |
| 7 Sécurité/ressources | PASS | fils tué sur timeout, annulation réelle, fichier corrompu → échec propre, bombe de dimensions refusée (100 MP), RSS réel mesuré (284 Mo sur DNG), tmp nettoyés (finally), imports concurrents testés (V14), aucune exécution arbitraire (recettes whitelistées) |
| 8 Distribution | PASS | capacité raw-develop déclarée seulement si le moteur répond (health testé live: available:true) ; install sans sudo via install-user.sh ; exécution distante Mother Link préparée (RC5), aucun nouveau port |
| 9 Qualification | PASS | **389/389 tests** (381 préservés + 8 raw-engine) ; recette live 3220 : import DNG + raw-develop 2,8 s + verify 3/3 ; benchmarks mesurés (PHOTO-LAB-BENCHMARKS.md) |
| 10 Docs | PASS | 6 documents + changelog/roadmap |

## Anomalies restantes

- imageData (LibRaw WASM) sort en 8 bits : la précision 16 bits est préservée côté capteur (rawImageData) et export TIFF16, pas dans le développement intermédiaire (documenté, V16 pourra chaîner un dév 16 bits).
- CR2/ORF pleine taille : à qualifier en CI avec fixture CC (raw.pixls.us).
- Instances permanentes non modifiées.
