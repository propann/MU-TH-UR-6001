# Sonic Lab — journal de livraison — 27 novembre 2026, 20 h 30 CET

## Référence
Branche feat/sonic-lab-finition, candidat 247484b1fc0e96c254efa95fc65e692e5a99e3ea (tête distante vérifiée avant documentation), 63 commits devant develop, aucun retard. 98 tests unitaires réussis et CI verte rapportés par l'opérateur. Installation Pop!_OS dans Obsidian rapportée réussie : bridge et moteur remplacés, configuration data.json conservée, sauvegarde créée hors coffre. Aucun merge ni publication.

## Avancées
Native V4 : 500 recettes intégrées, profil Strudel versionné, trois partitions, Engineer préféré, Mother Auto-Fix, références privées opt-in, insertion et remplacement avec confirmation. Consolidation antérieure de476b4 : 462 quick-pass, 38 signal-pass, 500 pattern-pass, 50 entrées rejetées par contrôle identité/empreinte. Pas de certification profonde uniforme ni d'écoute humaine exhaustive. Azothwave reste à vérifier avec les WAV réels.

## Incident local
Node v22.23.4, Brave puis Chromium : timeout window.ready===true, diagnostic {} dans tests/browser-audio.mjs:51-52. APT sélectionne chromium-browser 2:1snap1-0ubuntu2 (paquet de transition). Cause non établie ; ne pas assimiler CI verte à une validation locale. Suspendre les essais navigateur redondants et privilégier la recette Electron réelle.

## Installation et retour arrière
Installateur scripts/installer-sonic-lab.mjs : plan JSON, extraction .plan via jq, application --apply avec contrôle d'empreintes. Obsidian fermé et synchronisation suspendue préalablement selon procédure. Sauvegarde rapportée : ~/.superia/sonic-backups/a211e205-771e-4c04-8722-05c41e30ecf2. Vérifier la procédure de rollback dans l'installateur avant usage ; restauration non testée ce soir. Ne pas versionner coffre, data.json, secrets, références privées ni sauvegardes locales.

## Recette physique Linux — 0/10 contrôles confirmés sur ce candidat
- [ ] Ouvrir Sonic Lab dans Obsidian.
- [ ] Vérifier Engineer sélectionné automatiquement.
- [ ] Activer les références privées Native V4.
- [ ] PLAY / STOP : signal audible et silence après arrêt.
- [ ] Écouter une recette Native V4.
- [ ] Ajouter une recette à une partition.
- [ ] Remplacer avec confirmation, vérifier refus et conservation.
- [ ] Mother compose une basse en P02.
- [ ] Samples Azothwave réels : préécoute et lecture.
- [ ] Enregistrer, fermer et rouvrir le morceau : vérifier les trois partitions et références.

Scénario Mother : batterie techno P01 ; basse acid P02 ; nappe sombre P03 ; harmoniser les trois en industriel ; expliquer sans modifier (changes vide). Relever SHA, OS, version Obsidian, résultat attendu/observé, erreurs et preuves. Ne pas déclarer la recette réussie avant retour opérateur.

## Jalons — 4/9 rapportés
Développement, tests unitaires, compilation/CI, installation Linux acquis selon retour opérateur. Lecture audio réelle, composition Mother/Engineer, samples Azothwave, sauvegarde/restauration musicale et Windows ouverts. Windows après qualification Linux. Gel fonctionnel : uniquement correctifs bloquants, pas de nouvelles fonctionnalités. Licences, écoute, parité transpileur, qualification approfondie et revue PR restent ouvertes. Aucun accès au worktree local depuis ce journal ; modifications non poussées éventuelles à vérifier via git status.

## Clôture Git et audit de fin de soirée
Opérateur confirme worktree propre et synchronisé sur efd5151 ; modification locale de sélection onglet CDP archivée dans ~/sonic-browser-diagnostic.patch puis restaurée. Audit Native V4 5fa33cc, statique uniquement. Les risques et critères de sortie sont repris en roadmap V2 ; aucune qualification physique nouvelle. Passage à Mother distribuée sans promotion Sonic Lab.
