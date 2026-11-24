# SONIC LAB — consignes communes Windows / Pop!_OS

## Identité
Terminal MU-TH-UR 6001 inspiré du Nostromo : fond #090d0b, panneaux #101912, phosphore #a7e88b, ambre #e2b56e, monospace. Pas de simulation graphique présentée comme mesure audio. Réduire les animations si demandé par le système.

## Code
Sous-projet autonome : components/super-ia/integrations/sonic-repl.
Branche : feat/rag-local-fts5. Ne pas fusionner main ni déployer sans validation.
Depuis ce dossier : vérifier node --version et npm --version, examiner package.json, puis npm install --ignore-scripts dans un environnement de test (auditer les dépendances et scripts nécessaires), npm run build, npm run preview -- --host 127.0.0.1. Verrouiller les dépendances après validation du lockfile. Ne pas exposer le serveur au LAN.
La version du REPL et les méthodes editor.code, editor.setCode, editor.evaluate, editor.stop doivent être vérifiées dans le paquet réellement installé. Si elles divergent, corriger sur la branche et documenter les méthodes réelles. Ne pas annoncer une recette réussie sans preuve.

## Recette des deux agents
1. Vérifier que le REPL charge sans CDN en exploitation.
2. Jouer un motif original de synthèse locale, vérifier arrêt et réinitialisation.
3. Tester import/export et comparer exactement le texte, sans lecture automatique à l'import.
4. Tester les fragments _punchcard, _pianoroll, _scope, _spectrum, _pitchwheel individuellement ; noter incompatibilités et charge CPU. Les boutons copient des fragments, ils ne changent pas automatiquement le morceau.
5. Vérifier les restrictions réseau du lecteur : CSP seule ne constitue pas une isolation complète du JavaScript. Utiliser un profil navigateur dédié sans secrets ; ne jamais exécuter le code musical dans le contexte Node/Electron privilégié. Ne pas modifier DNS, routes ou pare-feu des machines.
6. Tester le mode COMPOSER du serveur local, acceptation/rejet des propositions, sauvegarde Markdown dans Inbox et absence d'écrasement. Le lecteur reste utilisable sans IA.
7. Documenter résultats réels, versions, erreurs et correctifs dans Obsidian. Ne pas inclure de secrets, ne pas prétendre avoir testé sur l'autre machine.

## Répartition
Windows : vérifier le navigateur local, Obsidian, presse-papiers, audio et ergonomie.
Pop!_OS : vérifier le build, le serveur Mother, COMPOSER, RAG et rédaction Markdown.
Les deux agents peuvent tester localement sans Engineering-Studio.
La liaison intégrée Obsidian–REPL et le retour de code automatique ne sont pas encore implémentés ; transfert manuel pour le pilote. Aucun téléchargement de modèles requis pour les tests audio.
