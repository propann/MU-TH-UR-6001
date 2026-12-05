# RAPPORT V16 — MOTHER DARKROOM (PC fixe, 2026-12-01)

Branche : `feat/mother-v2-darkroom` (base `workstation/pop-os-v2` @ 7d1288c).

## LOT 0 — Vérification locale
- 3230 : paquet installé (sans dépôt), Node 22.23.4, raccourci + autostart présents, données `var/lib/mother` persistantes (index coffre 719 fichiers conservé après mise à jour), raw-develop disponible.
- Scan coffre Google Drive terminé : **719 documents indexés**, aucune erreur FUSE constatée, `scannedAt 2026-12-01T14:36:47Z`.

## LOT 1 — Qualification RAW finale
Fixtures pleine taille vérifiées SHA256 (hors Git, `tests/fixtures/raw-full/`) : **CR2 5D Mark II** 5634×3752 (7,5 s), CR2 5DS 8736×5856 (19,2 s), **CR3 M50** 6024×4020 (~6,3 s ×2), **ORF E-M5** 4640×3472 (5,5 s), DNG 3474×2314 (1,8 s), TIFF16 (writer maison). Décodage réel + capteur 16 bits + originaux intacts partout. Natif vs WASM mesuré : natif 0,9–1,5 s vs wasm 5,5–7,5 s (mêmes dimensions) → wasm réel mais lent ; natif à embarquer quand dispo.

## LOT 2-4 — Darkroom
Moteur + API + UI fonctionnels (voir MOTHER-DARKROOM.md). 397/397 tests. Recette API 3220 : 10/10. Recette Chromium UI 3220 : 9/9. Install 3230 à jour (darkroom active 0.1.0, 5 sauvegardes .bak, rollback = réinstaller tarball précédent).

## LOT 5 — Liens documentaires
Résolveur corrigé (pièces jointes, URL-decoding, ancres internes, backslash, placeholders) : **liens cassés 235 → 3** (les 3 = exemples littéraux dans la prose de docs : « fiche citée », « models », « providers »). 22 placeholders de gabarits classés. 1841 arêtes, 83 orphelins (liste non modifiée : une note orpheline n'est pas une note inutile). Aucun document original modifié. Liste Obsidian archivable : voir OBSIDIAN-EXIT-STATUS.md (bridge 3210/8765 conservé tant que d'autres machines en dépendent).

## Ce qui fonctionne / expérimental / manque
- ✅ Fonctionnel : pellicules, import, cadres, N&B (inversion/niveaux/contraste/densité/gamma/histogramme), exports JPEG/PNG/TIFF16, planches, diptyques, RAW réel CR2/CR3/ORF/DNG.
- ⚠️ Expérimental : masque orange couleur (approximation par canaux, étiqueté tel quel).
- ❌ Manque : courbes libres, correction de perspective, ORF E-M5 II spécifiquement, développement couleur pro, import appareil photo (GPhoto2 non installé).

Aucun trading. Aucune suppression. Aucune intervention IONOS. Services historiques 3210/8765 non modifiés.
