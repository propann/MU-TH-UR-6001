# Livraison historique — étapes antérieures à la V1 RC

> Les sections ci-dessous décrivent des versions antérieures. Pour l'état actuel, consulter [Sonic Lab V1](SONIC_LAB.md) et [qualification finale](../../../docs/SONIC_LAB_V1_QUALIFICATION.md).

# Sonic Lab — référence de livraison du 26 novembre 2026

## Référence et qualification
- Code fonctionnel testé : c2fbab06d2978b5d930264a2b3175ba5deae3280.
- CI complète : https://github.com/propann/MU-TH-UR-6001/actions/runs/45779978398 (succès).
- Recette utilisateur Pop!_OS / navigateur : audio, visuels, commandes et sliders LIVE/molette confirmés. Version antérieure confirmée dans Obsidian ; recette Electron de cette nouvelle version encore nécessaire.
- Vite 6.4.6, @strudel/repl 1.0.2, moteur Strudel core 1.0.1. npm audit local : 0 vulnérabilité au moment du contrôle, pas une garantie permanente.
- 38 entrées sans banque externe qualifiées par mesure de signal, 5 entrées samples indisponibles. La mesure ne certifie pas le rendu musical de chaque effet.

## Architecture
Obsidian superia-bridge → iframe opaque (allow-scripts) → éditeur CodeMirror → compatibilité des anciens patterns → Strudel core/transpiler → Web Audio → master gain → analyseur → destination.
Le code demeure la source de vérité. Les widgets CodeMirror ne font pas partie du texte sauvegardé. Le contrat snapshot/replace est conservé. Les visuels sont transparents, derrière le texte, sans interception des clics. Le header possède deux rangées, avec défilement horizontal si nécessaire.

## Utilisation
PLAY : lancer ; UPDATE : appliquer les éditions manuelles ; STOP : arrêter et couper le master. Ctrl/Alt+Entrée : Update ; Ctrl+. : Stop. Master initial 65 %, MUTE indépendant. Le test 440 Hz utilise un contexte de diagnostic distinct.
Les effets sont attribués à une chaîne note/n/s/sound reconnue, y compris dans stack(). Sélectionner la piste par le curseur, ou la choisir dans le catalogue. Les doublons et paramètres modulés sont refusés par l'édition numérique ciblée. Les formes JavaScript complexes ne sont pas entièrement prises en charge.
Sliders inline : déplacer, flèches, molette haut/bas ; Maj+molette multiplie le pas par cinq. Modification numérique locale ; actualisation LIVE coalescée à 70 ms seulement sur un morceau actif et sans édition manuelle divergente. STOP annule les actualisations en attente. Les widgets ne sont pas une automation audio-rate : réévaluation du pattern, effet sur les événements futurs, continuité rythmique stricte non mesurée.
Les suggestions contextuelles couvrent un ensemble limité de fonctions. Ctrl+Z/Redo via historique CodeMirror ; UNDO INSERT concerne les insertions du catalogue, pas toutes les modifications.

## Exemple original
```strudel
setcps(120/240)
stack(
  note("c2 ~ eb2 g2").s("triangle").gain(0.15).lpf(800),
  note("c4 eb4 g4 c5").s("sine").gain(0.08).room(0.3)
)._pianoroll()
```
Les anciens $: simples restent compatibles à la lecture ; privilégier stack() pour les nouveaux morceaux. Voir STRUDEL_CONVENTION_V1.md. Les options des anciens widgets visuels ne sont pas intégralement reproduites.

## Reproduction et déploiement
Depuis integrations/sonic-repl, Node >=22 :
```sh
npm ci
npm audit
node --test tests/*.test.mjs
node build-embedded.mjs
xdg-open "$PWD/dist/sonic-engine.html"
# Chrome installé et CHROME_BIN adapté si nécessaire :
node tests/browser-audio.mjs
```
Pour Obsidian, suivre SONIC_LAB_INSTALLATION.md : fermer Obsidian, tester une copie locale hors synchronisation, examiner les empreintes du plan, approuver explicitement, sauvegarder hors coffre. Aucun changement de data.json. En cas de problème restaurer les fichiers sauvegardés selon le plan.

## Recette Electron à consigner
SHA, OS, version Obsidian, résultat PLAY/UPDATE/STOP, molette et sliders multipistes, visibilité, sauvegarde et réouverture, fermeture sans audio, installation et restauration. Ne pas déclarer la recette accomplie avant le retour utilisateur.

## Suite
Roadmap : convention catalogue/coffre/Composer, banque locale licenciée, mixage par piste, puis MIDI/export. Aucun déploiement automatique. Respecter les licences et vérifier les notices avant redistribution.

## Qualification complémentaire — Obsidian et Mother
- Référence de recette : 433cac9. CI https://github.com/propann/MU-TH-UR-6001/actions/runs/45796119661 réussie. Tests bridge locaux 10/10.
- Retour utilisateur : insertion de code Mother confirmée ; tests locaux de sauvegarde nommée réussis ; checklist physique détaillée non transmise explicitement.
- Serveur de qualification : develop, via drop-in systemd 99-muthur-develop.conf ; ancien worktree intact. Voir SONIC_LAB_NETWORK_REGRESSION.md.
- La qualité rédactionnelle du modèle reste variable. 114ef0e impose une convention musicale lisible et ajuste la comparaison lexicale des pistes ; a054b03 ajoute un test de conservation. Nouvelle recette nécessaire. La comparaison lexicale est heuristique, non une preuve d'équivalence sémantique JavaScript.
- Sauvegarde : nouvelle note versionnée sous Strudel/morceaux, titre obligatoire, confirmation ouvrable. Aucun écrasement.
- Restent à confirmer : non-régression Internet/rack/synchronisation sur la machine, comportement de modifications ciblées complexes et CI de la consolidation. Ne pas fusionner avant validation.

## Référence audit complémentaire
06b054e : CI 45801665621 réussie. Voir SONIC_LAB_ETUDE_PROFONDE_2026-11-26.md pour les preuves, risques et conditions de promotion. Annotations : recette visuelle physique encore à confirmer.
