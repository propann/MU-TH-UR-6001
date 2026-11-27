# Mise à jour du 27 novembre 2026

La [roadmap de référence V2](SONIC_LAB_ROADMAP_V2.md) et l'[étude profonde](SONIC_LAB_ETUDE_PROFONDE_2026-11-27.md) priment sur les cases historiques ci-dessous. Le SHA 3ea4b79 est confirmé fonctionnel globalement sur Pop!_OS ; pas de qualification exhaustive.

# Roadmap Sonic Lab — état V1 RC et suites

## V1 : périmètre stabilisé

c6d0768, 46 tests unitaires, 38 recettes audio, CI verte après relance du navigateur, installation et retour global positif de recette Obsidian. Voir [qualification](../../../docs/SONIC_LAB_V1_QUALIFICATION.md). Ne pas assimiler ce retour global à une mesure exhaustive de chaque contrôle.

- [x] Transport et signal audio, visualisations, master, molette après STOP.
- [x] Trois partitions permanentes, tempo commun, racks et orbits.
- [x] Catalogue disponible et import historique, insertion ciblée.
- [x] Mother : discussion et rédaction atomique, contexte global, références locales.
- [x] Persistance structurée, morceaux et entrées de partitions liées.
- [x] Installation contrôlée et sauvegarde des artefacts.
- [x] Documentation consolidée.
- [ ] Promotion main / tag / publication : décision séparée.
- [ ] Audit de licences complet avant redistribution ; mesures d'isolation FX et robustesse audio prolongée.

## V1.1 — priorités proposées, non promises

[Plan Azothwave : réutilisation de la banque existante](SONIC_LAB_AZOTHWAVE.md). Priorité : lecture directe des WAV organisés, index léger et intégration Mother ; aucune conversion massive.

1. Banque de samples locale originale ou licenciée, manifeste, cinq entrées aujourd'hui désactivées.
2. Tests navigateur de restauration intégrale et corpus Mother plus riche ; validation des conflits, réouvertures, performances prolongées.
3. Confort d'édition et complétion sans agrandir l'interface ; mesurer avant de modifier.
4. Évaluer bus de gain post-effets et isolation réelle des queues, sans appeler les overrides actuels des faders physiques.

## Après V1.1

Export WAV/stems, sampler, MIDI/OSC avec consentement de périphérique et panic, scènes/arrangements, contrôleurs physiques. Chaque évolution doit préserver le format, la compatibilité du coffre, les tests audio et le contrôle humain. Ne pas ajouter de dépendances ou de réseau sans justification.

## Historique conservé

Les étapes et cases ci-dessous sont historiques, non l'état actuel. Voir aussi les commits et audits datés.

# SONIC LAB — Roadmap vivante

## Méthode
Deux branches : main stable, develop intégration. Un changement cohérent à la fois. Tests unitaires, build, recette navigateur isolée, vérification des erreurs et du signal, revue puis fusion autorisée. Recette Obsidian sur Pop!_OS avant de déclarer une version qualifiée physiquement. Aucun changement de dépendances sans justification. Sauvegarde avant installation, jamais de migration destructive du coffre.

## Journal — 2026-11-26
- main c1abba0 : lecture audio et compatibilité des pistes historiques confirmées par l'utilisateur dans Obsidian.
- develop 783c56b : CI 45775461553 verte, signal et moniteur mesurés, événements punchcard détectés. Piano roll, synchronisation précise, arrêt et options des widgets restent à qualifier.
- Convention Strudel V1 : expression autonome / stack, anciens fichiers conservés. Synchronisation du coffre à faire.

- develop c2fbab0 : CI 45779978398 verte, molette et LIVE confirmés par utilisateur navigateur ; Vite 6.4.6, audit local zéro. Voir SONIC_LAB_RELEASE_2026-11-26.md.

## P0 — Fiabilité
- [ ] Vérifier chaque vue sur signal réel, Update/Stop, silence après arrêt, fermeture et réouverture.
- [x] Master, mute et STOP du moteur Strudel : silence mesuré en CI. Diagnostic 440 Hz distinct.
- [ ] Tests navigateur indépendants : aucun faux positif par signal résiduel, erreurs et délais bornés.
- [x] Correctif Vite 6.4.6, audit local sans vulnérabilité détectée.
- [ ] Revue des licences et notices ; surveiller les dépendances.
- [ ] Recette Obsidian et documentation du SHA testé.

## P1 — Bibliothèque
- [x] Qualifier les 38 entrées sans banque : signal mesuré en CI.
- [ ] Normaliser les 43 fragments ; qualifier les cinq samples après intégration.
- [ ] Harmoniser catalogue, insertion, sauvegarde, format Markdown, Composer et coffre Strudel.
- [ ] Banque locale originale ou licenciée, manifeste, kick/snare/hat/clap, préécoute et favoris.
- [x] Première version CodeMirror, coloration, sliders inline, molette, LIVE, historique et suggestions limitées.
- [ ] Analyse syntaxique exhaustive, complétion enrichie et recette Electron.

## P2 — Instrument
- [ ] Mixeur et pistes identifiables, mute/solo, gain/pan/effets par piste.
- [ ] Transport et tempo, grille synchronisée au cycle, piano roll lisible, moniteur compact.
- [ ] Presets, raccourcis, ergonomie responsive.

## P3 — Mother
- [ ] Capacités moteur versionnées, prompts cohérents, propositions contrôlées, diff, annulation.
- [ ] RAG musical en lecture seule avec sources, jamais d'exécution automatique.

## P4 — Production / idées futures
- [ ] Export WAV, stems, MIDI entrée/sortie avec autorisation explicite et panic.
- [ ] Interaction instruments physiques et contrôleurs, mapping personnalisable.
- [ ] Sampler, enregistrement, banques de sons, scènes et arrangements.
- [ ] Interface performance live, synchronisation externe et partage de compositions.

Les idées futures ne sont pas des engagements de livraison. Chaque case doit avoir une preuve reproductible avant validation.

## Consolidation — audit 06b054e
Référence : [Étude profonde Sonic Lab](SONIC_LAB_ETUDE_PROFONDE_2026-11-26.md), CI 45801665621 réussie.
- [x] Dialogue Mother unifié, insertion réelle confirmée par utilisateur.
- [x] Sauvegarde nommée et confirmation implémentées ; tests locaux 10/10 sur 433cac9.
- [x] Annotations automatiques en décoration CodeMirror ; test unitaire et build CI réussis.
- [ ] SL-01 : assemblage catalogue/coffre compatible stack multiligne et tempo.
- [ ] SL-02 : validation de proposition IA, politique de modification, conflit et undo.
- [ ] SL-03 : recette physique et réseau complète ; ne pas fusionner avant validation.
- [ ] SL-04 à SL-10 : robustesse audio, historique, formateur, dépendances, sauvegarde, installateur et contexte.
- [ ] SL-11 à SL-12 : identité des pistes, samples locaux.
Correction de traçabilité : la checklist interactive de sauvegarde 7/7 n'a pas été renvoyée explicitement dans les échanges disponibles. Ne pas la considérer comme preuve de validation complète. Se référer à l'audit pour distinguer résultats CI, tests locaux, retours utilisateur et travaux à confirmer.

## Multipartition V1 — extension SL-11
Voir [architecture et contrat](SONIC_LAB_MULTIPARTITION_V1.md). Noyau project.js et tests ajoutés ; interface, bridge, sauvegarde et qualification restent à intégrer. Aucun changement de réseau ni migration automatique.

## Suivi V1.1 — navigation Azothwave (26 novembre 2026)

Référence fonctionnelle : afa2947fbadc97dde76a93d327899d8e9b0192d6. [CI 45885058374](https://github.com/propann/MU-TH-UR-6001/actions/runs/45885058374) terminée avec succès, y compris recette navigateur audio. Cette section complète les cases historiques sans réécrire leurs preuves.

- [x] Catalogue local essentiel : inventaire et tri non destructif documentés dans SONIC_LAB_AZOTHWAVE.md ; qualification locale antérieure consignée.
- [x] Lecture WAV, préécoute, insertion et restauration par identité de contenu : recette navigateur isolé réussie (fixture WAV synthétique, pas toute la banque).
- [x] Overlay par dossiers : requête catalogue, sous-dossiers cliquables, accès aux fichiers du dossier, chemin parent et mode tous les sons implémentés. La recette navigateur couvre le parcours racine → dossier KICKS → préécoute et insertion avec catalogue simulé.
- [x] Build du bundle, syntaxe JS, tests unitaires bibliothèque/projet/bridge/installateur et compilation backend : CI réussie sur ce SHA.
- [x] Installation précédente 4f86185 rapportée par utilisateur : changed:true, sauvegarde créée et quatre empreintes before/after identiques après installation.
- [ ] Installation du commit afa2947 et recette Obsidian sur Pop!_OS : non confirmées.
- [ ] Vérifier navigation profonde, retour parent, recherche/famille, clic sur nom, mode tous les sons et grands dossiers sur le catalogue réel. La CI ne couvre pas exhaustivement ces gestes ni le vrai pont disque dans Electron.
- [ ] Vérifier restauration de plusieurs WAV réels après redémarrage, limites cache, comportement des références après déplacement et arrêt audio réel.
- [ ] Favoris/presets, qualification de chaque entrée historique sample, licences, redistribution, MIDI et export audio : non clôturés par ce lot.

Aucune promotion main, aucune modification des fichiers WAV ou du coffre par ce lot documentaire.

## Journal — 27 novembre 2026, 20 h 30

Native V4 247484b : installation Linux rapportée réussie, 98 tests et CI verte rapportés, 500 recettes intégrées. Test navigateur local non validé, recette Obsidian 0/10 contrôles confirmés. Voir [journal de livraison](SONIC_LAB_JOURNAL_2026-11-27.md). La roadmap V2 reste la référence ; aucune fusion main.

## Audit Native V4 — suite
[Étude profonde V4](SONIC_LAB_ETUDE_PROFONDE_NATIVE_V4_2026-11-27.md), priorités AUD-01/AUD-02/TEST-01 et SAVE-01/02 reportées en roadmap V2. Aucun test physique supplémentaire ni correction effectuée. Reprise Mother distribuée, Sonic Lab reste gelé.
