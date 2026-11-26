# Sonic Lab intégré — prototype P0
Base : integration/sonic-rag-fts5, 06f354dd. Aucun changement du backend ou du réseau.
## Installation de développement
Depuis components/super-ia/integrations/sonic-repl : npm ci puis node build-embedded.mjs.
Copier dist/sonic-engine.html dans .obsidian/plugins/superia-bridge/ du coffre local, et installer main.js/styles.css via la procédure existante avec sauvegarde préalable. Ne pas écraser une version non reconnue par l'installateur. Recharger le plugin. Le bundle généré n'est pas versionné.
## Sécurité
iframe sandbox allow-scripts sans allow-same-origin, sans Node, CSP connect-src none. Aucun message ne permet une lecture de fichier arbitraire ni une exécution côté hôte. Les snapshots ne déclenchent un appel IA ou une sauvegarde qu'après geste utilisateur. Comparaison exacte du code avant application. Le moteur ne reçoit pas de secrets. Ce cloisonnement doit être vérifié dans Electron réel avant déploiement. Code musical non fiable : pas de lecture automatique, pas de garantie de limitation CPU ou volume.
## Recette manuelle obligatoire
Compiler, ouvrir Obsidian, vérifier qu'aucun require/process/accès parent n'est accessible dans la frame. Jouer le preset oscillateur, modifier, Update, Stop, fermer la vue. Tester insertion et undo. Demander une variation avec Ollama puis modifier le code avant application : refus attendu. Sauvegarder dans Inbox et contrôler le fichier. Tester absence de trafic externe. Si le bundle ne se charge pas, conserver le REPL externe comme solution de diagnostic.
## Limites
Non qualifié sur Obsidian réel : API du REPL, compilation, isolation Electron, audio et arrêt à tester. Pas de banque de samples locale embarquée, donc preset oscillateur. Pas de MIDI, pas de réouverture des notes, pas de BPM synchronisé, pas de vrai chat libre ni patch granulaire; historique de demandes seulement, proposition intégrale contrôlée. Effets et visuels sélectionnent un fragment à coller; insertion AST à venir. Autocomplétion dépend du REPL natif. Pas de migration RAG. Respecter AGPL Strudel et notices lors de distribution.
