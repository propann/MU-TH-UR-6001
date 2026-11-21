# SuperIA Bridge 1.13.0 — Trading et voix

## Vue Trading native

Le bouton existant ouvre un onglet ItemView, redimensionnable avec Obsidian.
Navigation : vue d’ensemble, positions, historique et ordres, graphique,
stratégie et paires, journaux, résultats de backtests déjà présents.
Actualisation toutes les 30 secondes, arrêtée à la fermeture du panneau.
Les journaux disposent d’un filtre de niveau, recherche et défilement désactivable.
Le graphique utilise les OHLC réels ; les flèches sont des signaux de stratégie,
les lettres E/S des opérations retournées par le moteur (100 dernières au maximum).
Aucune courbe d’équité n’est reconstruite artificiellement.

La route GET `/ia/api/trading/view` relaie seulement cinq sections fixes vers
`/quant/api/obsidian`. Quant Core filtre les champs et impose `dry_run === true`
avant toute lecture détaillée. Les écritures sont refusées, les anciens GET
status/logs restent compatibles. Aucun démarrage, arrêt, ordre ou reload.
Les endpoints Freqtrade sont référencés dans sa documentation officielle :
https://www.freqtrade.io/en/latest/rest-api/

Les sections absentes de la version installée restent explicitement indisponibles.
Le mode RUNNING vient de l’état moteur ; dry-run n’est jamais déduit d’une note.
Une pagination vide n’est pas un défaut réseau, un endpoint absent est signalé.

## Voix réelle

Piper inventorie les paires `.onnx` + `.onnx.json` installées. La sélection du
client est vérifiée contre cet inventaire ; aucun chemin arbitraire n’est accepté.
Le débit rejoint le worker Python, le volume et le timbre sont appliqués par
HTMLAudio sur le client. Activation, voix et lecture automatique sont mémorisées.
La lecture automatique reste opt-in et conserve son choix si Piper est momentanément
indisponible. Test, pause/reprise Piper et Silence sont dans les réglages vocaux ;
Écouter rejoue la dernière réponse et l’onde lit le PCM du WAV reçu.

Si `setSinkId` et `enumerateDevices` existent, une sortie audio peut être choisie.
Son identifiant est conservé dans le stockage local du poste, pas sur Drive.
Aucun accès au micro n’est demandé. Sinon la sortie système reste utilisée.
La synthèse système reste limitée aux voix françaises locales ; aucune pause
n’est annoncée pour cette synthèse, car le contrôle est celui de l’audio Piper.

Le grave est un traitement de lecture, pas une reproduction attestée de la voix
du film Alien. Une écoute humaine reste nécessaire pour ajuster son rendu.

## Preuves et mise en service

- TypeScript Super IA compilé ; parse JavaScript du plugin correct.
- 40 tests bridge, 6 tests speech et 3 tests trading réussis.
- Suite complète : 182 tests, 174 réussis et 8 échecs déjà présents avant ce lot.
- Quant Core : 31 tests Bun réussis ; typage du lecteur DTO vérifié séparément.
- Vrai Piper : modèle SIWIS installé, WAV mono 22 050 Hz, 1,74 seconde.

Le rendu Electron/Windows, l’écoute sur haut-parleur et les nouveaux GET contre
le conteneur en production restent à vérifier. Le sandbox interdit ici systemd
et les sockets de l’hôte : aucun redémarrage du service ni rebuild Docker n’est
prétendu. La v1.13 nécessite le serveur compilé rechargé et l’API Quant Core
mise à jour pour les nouveaux onglets. Le correctif de reconnexion v1.12 reste
compatible avec le service actuel. Les données privées ne vont pas dans Git.

Retour arrière : restaurer les trois fichiers du plugin sauvegardés hors Git,
revenir à la version précédente du serveur et de l’image Quant Core ; ne pas
supprimer volumes, notes ou base du bot.
