# Sonic Lab V1 — dossier de qualification

## Décision de référence

Version fonctionnelle c6d07687337b9ecf5d46fb121d1c2ec389aff5a8, branche develop. 26 novembre 2026.

| Preuve | Résultat |
|---|---|
| Tests locaux Node | 46/46, aucun échec |
| Build Vite | 147 modules ; bundle JS 915,24 kB, gzip 296,83 kB ; avertissement taille non bloquant |
| Recette navigateur locale | 38/38 entrées disponibles + transport, signal, visualisations, sliders, effets ciblés, trois onglets |
| CI distante | [45825794345](https://github.com/propann/MU-TH-UR-6001/actions/runs/45825794345), tentative 2 succès |
| Installation | changed:true, plan vérifié sur les quatre fichiers |
| Recette Obsidian | retour utilisateur global : « tout passe » après installation et consigne de test des morceaux liés |

La première tentative CI a échoué avant lecture, Chrome n'ayant pas démarré. Relance sans modification du code. La version exacte d'Obsidian, le détail individuel des cases de recette et les mesures de séparation FX ne sont pas documentés ; ne pas inventer ces preuves. Le retour global utilisateur clôt la recette fonctionnelle déclarée, pas un audit exhaustif.

## Empreintes du déploiement de référence

| Fichier | SHA-256 installé |
|---|---|
| main.js | d652d63384e96c4850076ec84e0996acac9e64d7cb9abeda31d7895b30c0063b |
| styles.css | 9ed3105cf21bf003cf38691d3f4920a85655ed843b39439acd06308ead79af5b |
| manifest.json | e6a3cea7393552b9e8565e936a58e58502bb8c0ea1aa59ab7b4b40f91eaf5b92 |
| sonic-engine.html | 54d78865b9f69d3ddddaafbf1f271a7dc6c503c89b21052fadf93dae0429921c |

Ces empreintes sont celles du build et de l'installation rapportés, pas une promesse de reproductibilité binaire universelle. Sauvegarde hors coffre créée. Ne pas publier de chemins personnels dans les notes de livraison publiques.

## Périmètre et limites

Une composition, trois emplacements, tempo commun, racks par partition et Mother rédaction seule. Persistance du projet et code compilé, identité de sauvegarde et entrées virtuelles. Master et MUTE/SOLO non sauvegardés. 5 samples désactivés ; pas de MIDI, WAV/stems ou sampler qualifiés. Gains de voix = overrides de pattern. Qualité musicale et isolation complète non certifiées par test de signal.

## Promotion

Le lot documentaire ne change pas le code fonctionnel. Revoir le diff de la PR, vérifier les contrôles applicables au HEAD et obtenir la décision de fusion. Main stable, develop intégration ; pas de publication de tag ou release automatique. Conserver le SHA fonctionnel, les preuves et la procédure de retour arrière. Voir [index](../components/super-ia/docs/SONIC_LAB.md).
