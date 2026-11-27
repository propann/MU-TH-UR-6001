# Strudel natif — contrat de compatibilité Sonic Lab

## Trois niveaux distincts
1. Le moteur Strudel épinglé par package-lock.json est l'autorité sur la sémantique musicale.
2. Le profil de validation Mother est un sous-ensemble de sécurité ; un refus du profil ne signifie pas que Strudel refuse la fonction.
3. Le banc audio vérifie le signal et STOP sur notre intégration ; un succès ne prouve pas l'identité artistique ni la portabilité des samples.

Ne pas inventer une fonction musicale lorsque l'équivalent natif existe. Ne pas modifier silencieusement les partitions originales, ni remplacer une gamme par une autre. Tout alias éventuel doit être documenté, testé et distingué du langage standard. Les alias Azothwave sont des ressources locales, non des extensions syntaxiques. Les correctifs d'intégration, notamment shape, restent explicitement documentés.

## Audit sans audio
```bash
node scripts/audit-native-patterns.mjs
```
Le script construit des cas fixes avec les API natives mini, n, scale, chord et voicing, puis interroge queryArc(0,2). Il ne lit ni n'évalue les partitions importées et ne charge pas de WAV. Il relève les valeurs des événements et notes pour distinguer erreurs, événements sans notes et patterns vides. Les formes avec espaces ne sont que des sondes comparatives. Un événement sans note n'est pas forcément invalide dans Strudel en général, mais mérite une revue pour ces sondes tonales.

Le script utilise les dépendances effectivement installées ; package.json indique les versions demandées, non une preuve de l'intégrité de node_modules. Son exécution réelle sur la version 1.0.1 reste à valider. Aucun changement de moteur ni mise à niveau dans ce lot.

## Référence et mise à niveau
Documentation officielle : https://strudel.cc/learn/tonal/ et https://strudel.cc/reference/ . La documentation actuelle n'est pas nécessairement celle de la version embarquée. Avant toute mise à niveau : branche distincte, inventaire des exports et méthodes, comparaison des événements, compilation, tests audio, qualification du corpus puis validation opérateur. Ne pas modifier la version stable sur une simple différence de nomenclature.

## Inventaire des capacités

`node scripts/audit-native-capabilities.mjs` produit les exports de core/mini/tonal, les méthodes du prototype de pattern et leur comparaison avec le profil Mother, désormais exporté directement par le validateur. Les fonctions hors profil ne sont pas automatiquement autorisées. Le module webaudio n'est pas chargé dans Node : une absence dans cet inventaire ne démontre pas une absence dans le moteur navigateur. Aucun changement de grammaire dans ce lot.

## Sorties machine

Les audits natifs redirigent la console vers stderr avant les imports dynamiques de Strudel ; stdout est réservé au JSON. Les avertissements Node hors navigateur restent visibles ou peuvent être capturés séparément avec `2> /tmp/sonic-native.log`. Aucun avertissement n'est filtré. Les accords du corpus sont tous reconnus par Tonal selon le premier audit opérateur ; cela ne valide pas les voicings Strudel.

## Résultats opérateur et sondes des dictionnaires

Les trois noms camelCase de gammes produisent zéro événement ; les formes natives avec espaces produisent 16 événements chacune. Le dictionnaire Tonal reconnaît les 30 symboles recensés, mais 11 des 12 sondes voicing initiales sont vides. Le profil Node ne trouve pas add. Le banc étendu compare tous les symboles du corpus avec le dictionnaire implicite et `dict('ireal')`, quelques graphies iReal natives, et les méthodes add/transpose. Ces sondes ne changent aucune partition. Référence actuelle : https://strudel.cc/learn/tonal/ ; la disponibilité de dict et transpose en 1.0.1 est à confirmer par les résultats. Aucun accord ne sera simplifié automatiquement.

## Résultats iReal et migration des gammes

Sur les 30 symboles originaux, 4 produisent des notes avec le dictionnaire implicite, 21 avec iReal. Les neuf autres sont des graphies maj7/maj9 et G7sus4. Le test C^7 fonctionne dans le dictionnaire implicite ; ne pas généraliser à iReal ou aux autres symboles sans sondes. add sur note conserve les notes textuelles dans le test opérateur ; transpose ne fournit pas de champ note, ce qui ne suffit pas à conclure. Les sondes v3 comparent les valeurs complètes et l'ordre des opérations sur les degrés.

`node scripts/normalize-native-scales.mjs` : prévisualisation des substitutions confirmées. `--out /tmp/sonic-native-scales.json` crée exclusivement un corpus dérivé avec historique avant/après et empreinte source. Le corpus original n'est jamais écrasé. Aucune migration d'accord ni de transposition dans ce lot. Le fichier dérivé n'est pas encore utilisé par le banc audio.

## Édition Native v1

Les sondes opérateur confirment les neuf graphies restantes avec iReal : maj7/maj9 deviennent ^7/^9, G7sus4 devient G7sus. L'édition dérivée choisit iReal pour toutes les progressions littérales du corpus afin de conserver une palette cohérente ; cela peut changer les voicings déjà audibles. Les 21 recettes add restent en revue sémantique : add avant scale change les degrés, après scale ne change pas les notes observées. Aucune réécriture automatique de ces transformations.

`node scripts/build-native-corpus.mjs --out /tmp/sonic-native-v1.json` exporte le corpus dérivé et son historique. `node scripts/qualify-audio.mjs --native --changed --quick --out /tmp/sonic-native-quick.jsonl` teste uniquement les recettes modifiées. Recompiler le moteur avant le test : dict est autorisé par le profil Mother uniquement avec le littéral ireal. Les rapports historiques restent séparés par empreinte de corpus. Les originaux et la bibliothèque active restent inchangés.

## Qualification des événements du corpus

`node scripts/qualify-patterns.mjs --native --out /tmp/sonic-patterns-native.json` interroge 16 cycles par recette sans scheduler ni WebAudio. Le compilateur de qualification traduit le sous-ensemble Mother validé en appels API natifs, sans eval du code importé. Les formes non prises en charge (échappements, préambule tempo) restent en revue API. Les résultats distinguent syntax-review, api-review, empty-review, value-review et pattern-pass. Ce dernier atteste seulement des événements avec notes ou sons ; il ne valide ni toutes les branches d'une progression ni le rendu sonore. Core/mini/tonal seulement : les fonctions ou contrôles initialisés par WebAudio peuvent manquer. Le mode historique est disponible sans --native. Les deux rapports peuvent être comparés, mais aucune réussite audio ne doit être déduite automatiquement. Les tests de compilation utilisent des doubles d'API ; l'exécution native reste à confirmer localement.

## Qualification opérateur Native V1

498/500 pattern-pass, 2 syntax-review, 16 cycles par recette en 4,431 s. Audio rapide sur 55 modifications : 50 quick-pass, 4 event-review, 1 signal-review. Retest profond des 5 : 5 signal-review (silence). Les cinq utilisent harmonic minor. Le banc logique appelle scale avec une chaîne JS directe, contrairement au transpileur REPL qui transforme les chaînes de mini-notation ; la documentation https://strudel.cc/reference/ précise que les espaces séparent des événements. Les nouvelles sondes mini-scale comparent espaces, deux-points et underscores avec mini.mini réellement appliqué à l'argument scale. Ne pas considérer les 498 résultats comme une preuve d'équivalence au REPL. Le reset iframe retire également l'ancien srcdoc avant insertion pour éviter un double chargement possible ; son rôle causal n'est pas établi. Aucun changement de corpus avant confirmation des sondes.

## Native V2 — graphies mini-notation confirmées

Le test opérateur mini-scale confirme 16 événements et les notes attendues pour harmonic:minor, minor:pentatonic, phrygian:dominant. Les formes avec espaces sont invalides ou partielles en mini-notation. Native V2 remplace donc les trois graphies dans les 15 recettes ; les 40 progressions iReal restent identiques. Le compilateur logique passe désormais les arguments littéraux textuels par mini.mini, comme approximation du transpileur, plutôt que les transmettre en chaînes JS directes. Cette approximation reste à confronter au véritable transpileur. Les empreintes de V1 et V2 sont différentes : ne pas utiliser --retry sur un rapport V1. `node scripts/qualify-audio.mjs --native --scales --cycles 4` sélectionne les 15 gammes corrigées. Les rapports V1 restent historiques. Aucune modification du bundle moteur ni du coffre.

## Validation Native V2 et consolidation

Résultat opérateur : 15/15 signal-pass sur quatre cycles pour les gammes V2, crêtes 0,06794 à 0,32839. Les 40 progressions iReal ont passé le test rapide V1 et leur code reste identique en V2. Ne pas assimiler dépistage rapide et qualification profonde. Le nouveau consolidateur `scripts/consolidate-native.mjs` accepte des rapports audio JSONL et logiques JSON, contrôle id/index et SHA-256 du code Native V2, conserve l'historique et retient le dernier résultat fourni par catégorie. Les empreintes de bundle sont conservées mais non fusionnées en une certification unique. Les résultats d'anciennes éditions ne sont repris que si le code est identique ; ils restent historiques. Les deux recettes hors profil restent inchangées : Walking Jazz Bass (division /2 ambiguë, candidat .slow(2)) et Acid 303 Squelch (lpq(13) hors limite Mother 12, candidat 12). Aucun remplacement sans qualification. Les sondes transposition-v2 explorent les API natives sans modifier les 21 recettes add.

## Résultat audio complet Native V2

Opérateur, 27 novembre 2026 : 495 quick-pass, 2 syntax-review (49,159), 2 signal-review (74,478), 1 level-review (369, crête 1,0031087), zéro event-review. Les deux patterns radar sont identiques et alternent silence et note sur huit cycles : qualification profonde à huit cycles avant modification. Trois candidats explicites, non activés dans Native V2, sont disponibles avec `--native --exceptions --cycles 8` : ralentissement Walking Jazz Bass, lpq(12) Acid 303, gain global .8 Motorik. La marge de niveau est une hypothèse, non une garantie ; réécouter et mesurer. Aucun changement de bundle, de profil ni du corpus original. Les rapports candidats ont une empreinte distincte.

## Native V3 — intégration des trois exceptions

Validation opérateur sur huit cycles, rapport `/tmp/sonic-exceptions-1795793549.jsonl` : Walking Jazz Bass 0,129897 ; Acid 303 Squelch 0,351128 ; Motorik Krautrock 0,704667 ; trois signal-pass. Native V3 intègre les trois textes candidats exacts, soit 58 recettes modifiées sur 500. Le corpus original reste intact. L'option --exceptions sélectionne toujours ces trois recettes mais ne les applique plus une deuxième fois. Les empreintes de code restent identiques aux candidats qualifiés ; le consolidateur V3 peut reprendre leurs résultats et ceux des recettes V2 inchangées. Les rapports V2 complets ne peuvent pas servir directement à --retry V3 à cause de l'empreinte globale différente ; utiliser --ids pour les deux radars restants. 498 recettes ont au moins un résultat audio positif (495 rapide + 3 profond), sous réserve de consolidation effective des rapports locaux. Les transpositions add restent en revue sémantique. Aucun changement de bundle ni du coffre.

## Validation opérateur Native V3 — 27 novembre 2026

56/56 tests unitaires réussis. Les deux radars (74 et 478) passent sur huit cycles, crêtes 0,425834 et 0,395006. Consolidation locale : 500 recettes, 480 quick-pass et 20 signal-pass, trois entrées rejetées par contrôle d'identité/empreinte (anciennes versions attendues), 500 untested côté logique car aucun rapport logique n'a été fourni au consolidateur. Couverture audio positive complète, mais pas de certification profonde de toutes les recettes. Rapports opérateur conservés localement, non importés dans Git. Avant activation du catalogue : qualification logique V3, audit sémantique add, droits de réutilisation et validation du plugin installé. Aucun déploiement.

## Qualification logique Native V3 et transpositions — retour opérateur

HEAD 6f5e5d1, 27 novembre 2026 : 500/500 pattern-pass, zéro anomalie, 16 cycles par recette. Preuve de présence d'événements avec notes ou sons via le compilateur approximatif, pas de fidélité exhaustive au transpileur. Les rapports restent locaux ; consolidation par empreinte encore à effectuer.

Sondes transposition-v2 : note add(7) conserve c4/e4 ; transpose(7) et transpose('7P') après note produisent des chaînes vides ; add({note:7}) après note produit MIDI 67/71 ; transpose(7) avant note produit G4/B4 ; add(7) avant scale décale de sept degrés (C5/Eb5), après scale conserve C4/Eb4. L'objet note est une piste native, pas encore une syntaxe autorisée par Mother. Ne pas modifier automatiquement les 21 recettes : intention des intervalles et valeur fractionnaire .15 à vérifier. Les sondes semantic-v3 testent les objets après scale, les callbacks et les gains de stack. Aucun changement de grammaire, de corpus ou de moteur.

## Sondes semantic-v3 — retour opérateur 5397b57

Les objets add({note:7}), -7, 12 après scale donnent respectivement MIDI 67/70, 53/56, 72/75 sur C4/Eb4. Après note, .15 donne 60.15/64.15. off conserve les voix originales et transpose la copie ; every et sometimes produisent les variantes attendues dans la fenêtre observée. Le gain après stack remplace chaque gain par .8 : le test par voix conserve .88/.72/.4/.56/.4/.64. Les 22 candidats isolés de semantic-candidates.mjs (21 transpositions et Motorik) ne sont pas activés ; les intervalles sont interprétés chromatiquement, choix artistique à écouter. Le profil Mother V3 refuse toujours les objets. Avant V4 : autoriser uniquement l'objet littéral note borné, tester le transpileur réel, qualifier événements et audio des candidats, aligner contrats et empreintes. Aucun changement de moteur ni de corpus actif.

## Native V4 — consolidation opérateur

27 novembre 2026, HEAD de476b4 : 500/500 couverture audio positive (462 quick-pass, 38 signal-pass), 500/500 pattern-pass, 50 entrées rejetées par identité/empreinte. 22 candidats V4 qualifiés sur huit cycles, 60 tests locaux au HEAD 4694154, 88 tests CI au HEAD de476b4 ; CI verte en deuxième tentative. Les rapports locaux ne sont pas joints ; pas de certification artistique ou profonde uniforme. V4 explicite via --v4 ; V3 et sources conservées. Pas de déploiement.
