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
