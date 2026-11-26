# Étude profonde — audit Sonic Lab
Date : 26 novembre 2026. Référence immuable : 06b054ecb5c7077a83fc461bb7fe093c54dc607f.
Statut : pilote fonctionnel, qualification finale en attente. Aucun changement de code ou de configuration réseau dans cet audit.

## 1. Synthèse et preuves
CI [45801665621](https://github.com/propann/MU-TH-UR-6001/actions/runs/45801665621) : succès du job sonic, vérifié via API GitHub. npm ci, tests unitaires moteur/bridge/installateur, syntaxe des deux main.js, build embarqué, recette audio Chrome et compilation TypeScript serveur réussis. Les CI intermédiaires 45801219011 et 45801235886 avaient échoué ; la dernière référence réussit. Ne pas extrapoler la CI à Electron, à la qualité d'un modèle réel, ni à la connectivité de la machine.
Retours utilisateur : son et édition LIVE confirmés précédemment, insertion IA confirmée, qualité rédactionnelle encore variable. Sauvegarde nommée : 10 tests bridge réussis localement ; retour utilisateur global favorable, mais checklist détaillée 7/7 non effectivement transmise dans les messages disponibles. Ne pas traiter cette checklist comme preuve. Dernier moteur annoté : validation Chrome CI, recette physique non fournie. Internet/rack/synchronisation non confirmés après changement de serveur.

## 2. Architecture et responsabilités
- Obsidian : IntegratedSonicView dans integrations/obsidian/superia-bridge/main.js ; titre, bibliothèque du coffre, snapshot, réponse IA, sauvegarde.
- Iframe opaque allow-scripts, sans allow-same-origin ; CSP connect-src none, ressources embarquées, exécution Strudel autorisée par unsafe-eval ; communication postMessage corrélée par identifiant, source vérifiée. Le sandbox réduit les privilèges, ne constitue pas une garantie contre toutes les formes de navigation ou de consommation CPU.
- CodeMirror : texte source unique, widgets de paramètres et annotations visuelles ; sauvegarde sans widgets.
- Strudel core 1.0.1 / REPL 1.0.2 : compatibilité des pistes historiques, séquenceur, synthés et sortie Web Audio.
- Bus master : gain, analyseur et destination ; événements transmis au visualiseur séparé.
- Mother : API locale mode music-chat, réponse message/code, snapshot attendu, outils désactivés uniquement en mode musical. Chat général conserve web_search selon politique existante. Ollama-only préexistant, pas de changement de politique Internet.
- Vault : notes Markdown à bloc Strudel unique, frontmatter, fichiers distincts sous Strudel/morceaux. Pas de dépendance au serveur IA pour sauvegarder.

## 3. Registre de risques et correctifs proposés
P0 = avant promotion stable ; P1 = consolidation prochaine ; P2 = évolution. Constats statiques distingués des bugs reproduits.
| ID | Priorité | Constat / preuve | Correctif et critère d'acceptation |
|---|---|---|---|
| SL-01 | P0 | library.js appendTrack concatène toujours une piste $: ; compat.js rejette un stack multilignes mélangé aux labels. Bridge loadMusic possède aussi des chemins mixtes et refuse certains tempos. Reproduction statique : stack(note("c4"),note("e4")) multiligne + fragment $:. | Un contrat unique d'assemblage ; convertir les fragments historiques sans réécrire les notes sources. Tests catalogue et coffre sur stack multiligne, tempo et legacy ; lecture du résultat mesurée. |
| SL-02 | P0 | Mother : parseImport contrôle la forme textuelle, pas la validité Strudel ; replace accepte du texte sans analyse musicale. UPDATE peut échouer. Protection additive par regex d'intention et comparaison de préfixe ; ne garantit pas les modifications ciblées ni l'équivalence sémantique. | Contrat action explicite discussion/ajout/modification/remplacement ; validation syntaxique sans exécution, diff et undo fiables. Tester JSON malformé, code invalide, résultat concurrent, ajout destructif, effet ciblé, réponse tronquée. Ne pas exécuter automatiquement. |
| SL-03 | P0 | CI Chrome utilise --autoplay-policy=no-user-gesture-required ; ne prouve pas les contraintes Electron. Recette réelle Internet/rack/sync manquante. | Tester sur Pop!_OS, noter SHA, version Obsidian, signal, fermeture, sauvegarde, Mother et recherche web réelle. Aucun changement réseau global. |
| SL-04 | P1 | meter.js redirige AudioNode.prototype.connect vers master mais pas disconnect(destination). Diagnostic 440 Hz possède son propre contexte, hors master. Aucun limiteur, aucune preuve de suppression des queues à la reprise. | Préférer routage explicite ; vérifier contrats connect/disconnect, stop/reprise, crête et saturation, diagnostic sous contrôle. Ne pas modifier le bus validé sans test audio. |
| SL-05 | P1 | Deux historiques (CodeMirror et history d'insertions) ; divergence possible après édition manuelle, Undo Insert refuse alors l'opération. | Unifier historique transactionnel ; tester undo/redo après IA, insertion, slider et édition manuelle. |
| SL-06 | P1 | annotations : widgets inline uniquement si piste commence après indentation ; un stack monoligne ne bénéficie pas de toutes les annotations. Couleur sombre non qualifiée visuellement. | Tester présence DOM, snapshots intacts et ergonomie réelle ; formateur volontaire sans modification des littéraux, commentaires ou tempo. |
| SL-07 | P1 | Dépendances directes importées mais déclarées transitivement via @strudel/repl ; CSS historique redondante. | Déclarer versions exactes déjà verrouillées, audit npm et licences, nettoyage CSS avec recette visuelle. |
| SL-08 | P1 | Sauvegarde : métadonnées redige_par manuel même avec IA ; relecture titre JSON par suppression de guillemets, échappements non décodés. Rafraîchissement double et plafond 500 fichiers triés par chemin. | Tests titres Unicode/guillemets, provenance, sélection dernier fichier même au-delà de 500, pagination, erreurs disque, sauvegarde/rechargement réels. |
| SL-09 | P1 | installateur valide uniquement les empreintes before et la présence de sonic-v2 ; le plan n'engage pas les empreintes after. Remplacements atomiques fichier par fichier, pas transaction globale. | Approbation des deux empreintes, manifeste de version du bundle, tests source changée, interruption et rollback. Fermer Obsidian, éviter sync concurrente. |
| SL-10 | P1 | Contexte IA borné à 5500 caractères de code, payload 8000, historique 6 messages ; aucune garantie de format JSON natif. | Budgets explicites, schema structuré si modèle compatible, tests modèle réel, journal des erreurs sans secrets. |
| SL-11 | P2 | Visualiseur groupe par son et non identité stable de piste ; synchronisation précise et latence non mesurées. | Identifiants stables, mesure temps audio/événements, mixeur par piste, profiling. |
| SL-12 | P2 | 5 entrées samples non disponibles ; travail local ancien non intégré. | Auditer ancien worktree sans reset, inventaire/licences, manifeste et intégration locale isolée. |

## 4. Couverture et protocole de recette
- Tests unitaires : compatibilité, bibliothèque, événements, ciblage, paramètres, annotations, transport bridge, sauvegarde, contrôle Mother, installateur.
- Chrome : signal non nul, analyseur, événements, mute, volume zéro, STOP, slider LIVE, molette, insertion LPF ciblée, catalogue sans banque. Le test insertion LPF contrôle le texte mais ne rejoue pas ce résultat spécifique avant STOP. Les annotations ne sont pas vérifiées directement dans le DOM.
- Recette physique obligatoire : ouverture, PLAY, UPDATE, STOP, silence, reprise, fermeture ; sliders et molette ; annotations sur plusieurs pistes ; ajout depuis catalogue et coffre sur stack multiligne ; Mother discussion et modification ; sauvegarde nommée, ouverture et rechargement ; Internet général et rack ; retour arrière.
- Recette négative : invalide, conflit de snapshot, modèle absent, timeout, coffre non accessible, source changée avant install, réponse IA non JSON.
- Pour reproduire : dans integrations/sonic-repl, npm ci, node --test tests/*.test.mjs ../../tests/sonic-install.test.mjs ../../tests/sonic-bridge-v2.test.mjs, node build-embedded.mjs, node tests/browser-audio.mjs (Chrome requis). Dans components/super-ia : npm ci && npm run build. Examiner plan d'installation avant apply. Voir SONIC_LAB_INSTALLATION.md.

## 5. Décision de livraison et roadmap
1. P0 : normalisation insertion bibliothèque, validation des propositions IA, recette Electron et réseau.
2. P1 : formateur et historique, robustesse sauvegarde, bus audio et installateur, dépendances.
3. P2 : mixer, samples locaux, export et MIDI.
Ne pas fusionner main à ce stade : CI verte mais critères physiques et P0 ouverts. Aucun correctif fonctionnel dans le présent commit documentaire. Les estimations de risque sont issues d'une revue statique, non de tests reproduits sur le poste.
