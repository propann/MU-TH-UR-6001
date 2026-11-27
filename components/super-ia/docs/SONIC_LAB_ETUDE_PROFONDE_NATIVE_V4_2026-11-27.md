# Sonic Lab — étude profonde Native V4 — 27 novembre 2026, 23 h 14 CET

Audit statique du candidat logiciel 247484b, documentation efd5151. Lecture ciblée des sources GitHub : main.js, project.js, project-ui.js, native-library.js, library.js, sample-bank.js, sample-browser.js, browser-audio.mjs, installer-sonic-lab.mjs, bridge Obsidian (extraits), sonic-writing-profile.ts. Aucun test exécuté ni écoute nouvelle. 98 tests et installation Linux rapportés ; CI verte rapportée ; recette physique et Windows ouvertes.

## Constats et plan de correction
| ID | Priorité proposée | Constat / preuve statique | Critère de sortie |
|---|---|---|---|
| AUD-01 | P0 | main.js 252 : ready envoyé avant projectUI.enable ; erreur init non remontée par message dédié | ready uniquement après initialisation complète ; échec explicite |
| AUD-02 | P0 | main.js 110 : catch play annule LIVE mais ne stoppe pas systématiquement | test échec initial/update, état audio cohérent ; politique explicite ancien pattern ou silence |
| AUD-03 | P1 | main.js 227 : project-load appelle stop sans await | ACK après arrêt effectif et restauration ; aucun son résiduel |
| AUD-04 | P1 | main.js 255 : nettoyage pagehide dans un seul try | chaque ressource libérée indépendamment |
| AUD-05 | P1 | main.js 38-40 : debounce/coalescence 70 ms sans mesure physique | mesure p95 et dernière valeur appliquée |
| AUD-06/SMP-04 | P2 | main.js 194-195 : cache 128 Mio/128 entrées, rejet plutôt qu'éviction | LRU sûre, aucune éviction de source active |
| IA-01 | P1 | bridge 1548 : contexte >8000 refusé, project.js permet 10000 caractères de code | test grands projets et contexte ciblé sans perte silencieuse |
| IA-02 | P1 | bridge 1557 : provider ollama, vaultContext/memoryContext false ; vérifier destination serveur et opt-in | preuve aucune transmission privée sans autorisation |
| IA-03 | P1 | projectFingerprint exclut onglet actif, inclut FX/code ; contrôle avant application | tests concurrentiels, transaction atomique |
| IA-04 | P1 | contrat harmonisation sans preuve d'écoute | benchmark demandes batterie/basse/nappe/harmonisation/discussion |
| IA-05/06 | P2 | sélection lexicale, absence de retour audio objectif | métadonnées musicales et métriques, hors gel |
| LIB-01 | P0 publication | native-library.js 9 : license non vérifiée | inventaire provenance/licences avant redistribution |
| LIB-02 | P1 | native-library.js 7-10 : validation au chargement du module entier | test recette invalide et diagnostic explicite |
| LIB-03 | P1 | 462 quick-pass, 38 signal-pass ; 500 pattern-pass rapportés, 50 rejets historiques | conserver empreintes et niveaux de preuve, écoute |
| LIB-04/05 | P2 | recherche lexicale + BPM, coût initial non mesuré | benchmark et métadonnées |
| SMP-01/05 | P1/P2 | sample-browser.js 23 : préécoute vers destination séparée, gain fixe .35 | STOP et niveau de préécoute testés |
| SMP-02/03 | P1 | portabilité fichiers réels et chemins non qualifiée | restauration par identité sur Linux puis Windows |
| SMP-06 | P2 | pages 40, délai 20s, grandes banques non mesurées | latence, mémoire, navigation |
| SAVE-01 | P0 recette | code compilé et JSON dupliqués ; contrôle strict existant | aller-retour trois partitions, FX, BPM, samples ; conflit sans perte |
| SAVE-02 | P1 | installateur CLI accepte uniquement plan/apply ; rollback automatique conditionnel, pas de commande manuelle dédiée | restauration sauvegarde vérifiée, refus si conflit, data.json intact |
| TEST-01 | P0 diagnostic | browser-audio.mjs 44-51 : premier onglet, pas de délai par commande CDP, erreurs limitées | sélection URL avec polling borné, délai/fermeture CDP, URL/readyState/erreurs init dans diagnostic |

## Architecture et arbitrage
Trois partitions compilées en stack et orbit ; racks = overrides de patterns, non bus indépendants post-FX. Machine à états transport et bus Web Audio indépendants proposés après stabilisation, pas de refonte pendant le gel. Profil Mother versionné, jusqu'à trois tentatives pour JSON ou refus du validateur moteur ; certaines erreurs de contrat sont refusées directement, pas réparées. Références Native V4 opt-in, maximum trois références privées sous 1500 caractères ; cela ne constitue pas un contrôle d'accès au corpus embarqué. Vérifier licences et provenance du corpus déjà commité.

## Ordre de travail
1. P0 : rendre le diagnostic observable, tester init/STOP/erreur ; qualification physique Obsidian sur candidat identifié.
2. Tester sauvegarde et restauration, Mother/Engineer et WAV réels ; corriger uniquement les anomalies bloquantes avec tests de non-régression.
3. Qualification Windows et revue PR ; licences avant redistribution.
4. Après gel : contexte IA ciblé, cache LRU, métadonnées, bus post-FX, architecture transport et performances.

Aucune modification de code, installation, fusion ou publication par cet audit. Les priorités sont des propositions ; les risques statiques ne sont pas des incidents reproduits. Voir SONIC_LAB_JOURNAL_2026-11-27.md et SONIC_LAB_ROADMAP_V2.md.
