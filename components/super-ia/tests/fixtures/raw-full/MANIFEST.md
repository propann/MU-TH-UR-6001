# Fixtures RAW pleine taille (NON versionnées dans Git — ~160 Mo)

Téléchargement + vérification via `fetch.sh`. Licences : rawsamples.ch = Creative Commons BY-NC-SA (usage test non commercial) ; lclevy/canon_cr3 = échantillons partagés pour l'analyse du format CR3 (dépôt public du descripteur du format).

| Fichier | Source | SHA256 | Contenu réel qualifié |
|---|---|---|---|
| RAW_CANON_5DMARK2.CR2 (26,3 Mo) | rawsamples.ch/raws/canon/5dm2/RAW_CANON_5DMARK2_PREPROD.CR2 | 0da28f6f2718ea82fdf95c35a1790597a3a7ecbe328a3f5b60a05f4e95e380e6 | Canon EOS 5D Mark II 5634×3752, développement réel 7,5 s (wasm), capteur 14 bits (max 14338) |
| RAW_CANON_EOS5DS.CR2 (67,1 Mo) | rawsamples.ch/raws/canon/RAW_CANON_EOS_5DS.CR2 | 8d24674dc6845efd89fc0df8cc0f6a79a6fde891e26026dd52e35768ef6fa6b3 | Canon EOS 5D S 8736×5856, développement réel 19,2 s (wasm) |
| RAW_OLYMPUS_EM5.ORF (14,8 Mo) | rawsamples.ch/raws/olympus/RAW_OLYMPUS_EM5.ORF | 44dd85802388526b7206a0fa832b09473bb7405ebdc2f2b482137e0639b90855 | Olympus E-M5 4640×3472, développement réel 5,5 s (wasm) |
| IMG_0483_craw.CR3 (14,1 Mo) | github.com/lclevy/canon_cr3 samples | f44c0f2f24f99bbe9dfa99bb9c861327eac87cafe8d881377fe8e80b9c0326b1 | Canon EOS M50 6024×4020, développement réel 6,3 s (wasm), capteur 14 bits |
| canon_eos_m50_02.cr3 (39,3 Mo) | github.com/lclevy/canon_cr3 samples | 850e4c292fb98f32c29fe5d041ad8c8020348ee95690fbba9c680fee7dd12576 | Canon EOS M50, développement réel 6,3 s (wasm), capteur max 16383 |

DNG pleine taille : le fixture embarqué `../raw/DNG.dng` (3474×2314, données capteur réelles) suffit. TIFF 16 bits : généré et vérifié via `writeTiff16` (test unitaire).

## Comparaison natif vs WASM (mesurée 2026-12-01, libraw.so.23 vs libraw-wasm 1.6.0)

| Fichier | Natif (open+unpack+process) | WASM develop(8) | RSS natif |
|---|---|---|---|
| 5D Mark II CR2 | 1454 ms | 7504 ms | 257 Mo |
| M50 CR3 | 866 ms | 6348 ms | 290 Mo |
| E-M5 ORF | 1216 ms | 5483 ms | 203 Mo |

Le WASM décode réellement (mêmes dimensions, capteur 16 bits) mais est ~5-7× plus lent que le natif. Distribution : embarquer le binaire natif quand disponible.
