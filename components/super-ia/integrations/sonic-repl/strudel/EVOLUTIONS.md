# Sonic Lab — évolutions et critères de qualification

## Stockage
43 fragments : 2 418 octets de code, 12 650 octets en JSON compact. Conserver les sources Strudel et projets JSON/Markdown ; les samples Azothwave restent des fichiers audio. Pagination 30 cartes, recherche temporisée 100 ms. La recherche et les sources sont encore en mémoire ; ne pas prétendre avoir mesuré les performances du navigateur avec 100 000 entrées. Test unitaire de pagination sur 100 000 objets seulement. Mesurer démarrage, recherche, rendu, heap, underruns audio à 1k/10k/100k ; introduire SQLite FTS5 et lecture par ID via le bridge si nécessaire. Pas de base synchronisée en écriture dans Drive.

## Transport et contrôles
Master Web Audio direct, transition lissée ; racks et sliders CodeMirror : réévaluation du pattern regroupée à 70 ms, sans rechargement de la page. Vérifier phase, continuité et CPU sur les deux OS. Évolution : modulation native par signaux Strudel ou AudioParam, bus par partition, tempo sans réévaluation, MIDI CC et automation enregistrable. Ne pas promettre un temps réel strict ni une continuité sans mesure. Les paramètres structurels fast/slow peuvent changer la phase. Les sliders historiques du mixeur monopartition ne sont pas la surface active du studio à trois partitions.

## Restant
Mother : index documentaire local en lecture seule des fragments, provenance et licences, recherche par style/BPM/tonalité, aucune auto-exécution. Tester export/import projet et réouverture depuis le coffre, résolution des samples par hash, restauration. Ajouter favoris et presets, élargir catalogue après qualification audio. Recette physique Obsidian Linux/Windows obligatoire avant diffusion. Aucun changement de connexion Windows, Quant Core ou services.
