# AUDIT SONIC LAB — 2026-11-25
## Référence et méthode
Audit statique de feat/sonic-lab-integrated au commit c5cf426954a486ce348b44874ec54695b0c8a9bd. main reste 2d3eedb. Lecture Git des composants, du backend compose/draft, des tests, de l'installateur et du RAG. Catalogue parsé : 43 IDs distincts, 43 provenances/licences, 10 boucles multicouches, 5 entrées samples désactivées. Aucun build ni test Node/Electron/audio exécuté. Ce rapport ne certifie pas le déploiement.
## Inventaire et anomalies
| ID | Priorité | Section / preuve | Action et critère |
|---|---|---|---|
| A01 | P0 | sonic-repl/build-embedded.mjs : bundle inline, CSP stricte, API repl.editor supposée | npm ci, vérifier API 1.0.2, build, test iframe opaque puis Obsidian. Aucun accès Node/parent, aucun trafic externe non autorisé. |
| A02 | P0 | installer-panneau-obsidian.mjs : files ne contient que main.js/styles.css/manifest.json | Inclure moteur construit, contrôler SHA des anciennes/nouvelles versions, sauvegarde hors Drive et rollback global testé. Ne pas toucher data.json. |
| A03 | P0 | IntegratedSonicView et src/main.js : ready/snapshot/result sans identifiant ni timeout | IDs par requête, validation stricte de type et taille, session par instance, reset au reload/close, timeout et reprise. Aucun message non sollicité ne déclenche IA ou écriture. |
| A04 | P0 | iframe sandbox allow-scripts, CSP connect-src none, unsafe-eval | Tester permissions Electron, navigation, trafic, arrêt/fermeture. Prévoir récupération moteur bloqué ; iframe ne garantit pas isolation CPU. Pas d'auto-évaluation. |
| A05 | P0 | Transport : evaluate/stop supposés disponibles ; replace/undo stoppent l'audio ; aucun master volume | Vérifier API réelle, Play/Update/Stop distincts, état fiable, édition non destructive en lecture, limite de gain et arrêt d'urgence testés. |
| A06 | P0 | Tests bridge : fixture sans adapter.read, ne couvre pas IntegratedSonicView ; workflows uniquement imbriqués | Tests du nouveau chemin réel, pipeline racine avec cwd explicite, build et tests bibliothèque/bridge/backend. Test physique sur Pop!_OS obligatoire. |
| A07 | P1 | library.js : regex simpleTracks, appendTrack concatène du code | Transactions CodeMirror, analyse syntaxique des pistes, modifier à la sélection, undo/redo unique. Refuser ambiguïtés (commentaires, chaînes, blocs, multiline), conserver édition manuelle. |
| A08 | P1 | Undo insertion restaure snapshot et perd éditions postérieures | Historique natif ; test insertion puis édition puis undo sans perte. |
| A09 | P1 | Catalogue statique : 43 entrées, aucune préécoute, favoris ou persistance | Schéma versionné, recherche, favoris, presets utilisateurs, préécoute isolée. Valider toutes les boucles et gains. |
| A10 | P1 | Samples : cinq entrées désactivées, aucun audio fourni | Banque originale ou licence vérifiée par fichier ; manifest SHA256/attribution ; chargement local qualifié sans CSP permissive. |
| A11 | P1 | IntegratedSonicView.compose et server.ts mode compose | Chat musical sans outils, distinction chat/patch, historique borné, diff et révision, annulation, limites harmonisées (5500/12000, cleanMessages tronque à 8000), tempo réel au lieu de 110 fixe. Ne pas activer chat général privilégié par raccourci. |
| A12 | P1 | saveCode -> api/vault/draft crée fichier wx dans Inbox mais pas MusicalNote | Titre, BPM, tonalité, moteur/version, provenance ; ouvrir/importer/exporter composition ; vérifier coffre backend = coffre synchronisé local ; sauvegarde explicite. |
| A13 | P1 | src/main.js et CSS : import/export ancien perdus, interface peu flexible | Restaurer import/export, panneaux réglables, transport permanent, diagnostics, autocomplétion et raccourcis via API native vérifiée. |
| A14 | P2 | knowledge-store.ts SUPERIA_RAG_SCOPES ; mode compose interdit vaultContext | RAG lecture seule limité Doc principale/Musique et audio, sources citées, aucun outil d'écriture. Vérifier chemins après migration et réindexer explicitement. |
| A15 | P2 | MIDI et samples tiers non câblés ; licence AGPL déclarée sans notices dans intégration | Vérifier MIDI par geste utilisateur, mapping et panic ; notices/licences et source correspondante avant distribution. |
## Ordre de reprise Vibe
1. Vérifier branche et git status, aucun changement réseau ou autres services. Lire SONIC_LAB_PASSATION_VIBE.md.
2. Node >=22. Dans integrations/sonic-repl : npm ci ; node --test tests/library.test.mjs ; node --check src/main.js ; node build-embedded.mjs. Conserver logs, corriger erreurs réelles.
3. Corriger A01/A03/A04/A05/A06 avant installation de production. Test navigateur isolé et audio à volume faible ; tester reprise après échec, requêtes tardives, rechargement, arrêt et fermeture.
4. Corriger A02 ; déployer d'abord sur coffre de test local hors sync, puis coffre officiel après sauvegarde et recette. Pas de fusion main sans validation.
5. Qualifier les 38 entrées disponibles sans banque (au moins une écoute par fragment), les 5 autres restent désactivées. Vérifier les effets sur pistes simples et cas refusés. Tester conservation du code et historique.
6. Développer les P1/P2 par petits commits, avec tests. Rédiger rapport matériel daté (OS, Obsidian, Node, version Strudel, SHA, commandes, résultats, limites). Revenir au backup si régression.
## Critère de sortie P0
Ouvrir Sonic Lab dans Obsidian, obtenir son réel, modifier le code sans couper le son, Update, Stop, fermer sans audio résiduel ; demander une proposition locale puis refuser une réponse obsolète ; sauvegarder et relire le brouillon ; prouver isolation et restauration. Aucune affirmation de succès sans preuve.
