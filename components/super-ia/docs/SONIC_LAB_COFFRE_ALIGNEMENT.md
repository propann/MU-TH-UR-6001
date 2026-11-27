# SONIC LAB — Alignement Git / coffre Drive (27 novembre 2026)

## Inventaire vérifié
Coffre principal candidat https://drive.google.com/drive/folders/1qOd-SetSWtOGONX7CujzBCBhB9U72Ygf (également monté sous /Google Drive/SuperIA-Vault). Ancien homonyme https://drive.google.com/drive/folders/1neR2HJaPB0jCbq5JW9-pQ_HNbm_fq24v, sans Strudel visible. Confirmer correspondance locale avant modification.
Strudel https://drive.google.com/drive/folders/1MXdilKh9E_7MaxXfdlLGN4wgdSi3MQk5 : 34 éléments directs observés, dont deux dossiers morceaux. Six slots historiques en double (Mélodie, Nappe, Arpège, Basse, Accords, Batterie), REFERENCE-CODE en double, cinq volumes natifs Google Docs annoncés comme 500 patterns. Le suffixe .md ne prouve pas le MIME text/markdown.
- morceaux natif Google Docs : https://drive.google.com/drive/folders/1STfEXOJoRxt-a3LhxG6IrHNPxt4hS0fC ; 22 documents.
- morceaux Markdown : https://drive.google.com/drive/folders/1q-8o80iZ3s8-EFWfsObrElTnysSQzcDA ; 11 fichiers. Candidat pour les compositions actives ; conserver les deux dossiers jusqu'à revue.
- Exemple réel https://drive.google.com/open?id=1VGiuzzK7bKrRicobo-W7Kgh_A6_l1MF7 : sonic-project-v1, deux scores actifs, gain de chaque voix, BPM 120, valide false, stack imbriqués. Aucun contenu musical privé recopié dans Git.
- Plugin distant https://drive.google.com/drive/folders/1R0K-ZILfVccP0npKubLzfJDAsU1JQ98L : seul sonic-engine.html visible, 942838 octets, modifié 27/11 13:11 UTC ; cohérent en ordre de grandeur avec build local, pas une preuve SHA-256. main.js/styles.css/manifest.json/data.json non visibles au connecteur ; ne pas conclure à leur suppression locale. Vérifier filtres de sync.
- CONVENTION.md (https://drive.google.com/open?id=1Upu-X4PAH0uqYLl2cKDlSOHbnIuFdlWx) est historique : un bloc Strudel, slots racine, pas de projet structuré. REFERENCE-CODE contient des capacités avancées non toutes supportées. Volume 5 et exemple Bassline Frenzy inspectés : shape/lpq/scale, LFO, callbacks, percussions non qualifiées, format export texte altéré. Ne pas marquer valide:true.

## Sources de vérité
Git : code moteur, catalogue embarqué, tests, contrat, documentation technique, version. Coffre : morceaux personnels, fragments validés, journal et documentation utilisateur versionnée. Banque Azothwave locale : WAV + références ; pas de copie massive dans Git. Index SQLite éventuellement dérivé, jamais source unique ni synchronisation live d'une base en écriture.
Format projet : frontmatter title/category/bpm/key/song_id/partition_count/format/valide, un bloc strudel compilé ET un bloc sonic-project JSON. Le JSON est l'état éditable ; le code compilé doit correspondre au moteur. Fragment : un bloc strudel autonome, pas de tempo global, catégories Melodies/Nappes/Arpeges/Basses/Accords/Batteries/Effets/Instruments/Textures/Experiences. Les guides ne doivent pas être considérés comme fragments. Les notes anciennes restent intactes.

## Migration proposée, non exécutée
1. Suspendre sync et fermer Obsidian partout ; sauvegarder coffre complet et plugin hors Drive, inventaire chemins/IDs/MIME/taille/hash, conflits et permissions.
2. Confirmer le coffre réel local et le dossier morceaux Markdown. Ne pas choisir un dossier homonyme par nom seul.
3. Exporter Google Docs en zone de staging hors coffre ; préserver ID source, texte original, métadonnées et licence ; reconstruire blocs Markdown sans marqueurs de mise en forme ; ne pas écraser les originaux.
4. Extraire 500 patterns annoncés, compter réellement, dédoublonner par empreinte et provenance, classer compatible/adaptation/expérimental/rejet. Valider chaque fragment avec le profil local ; rejeter réseau/JS non autorisé ; adapter sons absents sans prétendre équivalence.
5. Tests syntaxe et signal par lot, écoute manuelle avant valide:true, vérifier BPM/tonalité, niveau sonore, provenance.
6. Importer uniquement les notes qualifiées avec noms uniques, journal de correspondance ID→chemin→hash, aucune suppression automatique. Les 22 compositions Docs peuvent nécessiter conversion structurée en trois partitions et migration de tempo.
7. Vérifier après sync sur chaque machine : inventaire, doublons, ouverture, sauvegarde, réouverture, références WAV, empreintes des quatre artefacts du plugin. Ne pas copier secrets/data.json dans Git.
8. En cas d'écart : stopper, restaurer depuis sauvegarde, ne pas écraser une édition concurrente.

Ce document est un alignement documentaire et un plan de migration, non une preuve de synchronisation complète. Aucun original Drive modifié.

## Inventaire local reproductible (R1)
Depuis components/super-ia : `node scripts/audit-sonic-vault.mjs "$VAULT" > /tmp/sonic-vault-audit.json`. Lecture seule : notes, compatibilité syntaxique moteur, cohérence du projet compilé, doublons de contenu et de nom, pointeurs gdoc, SHA-256 des quatre artefacts. Aucun code exécuté, aucun fichier du coffre modifié. Le rapport contient les noms de compositions : ne pas le publier dans Git sans revue. Les Docs natifs non synchronisés localement nécessitent l'inventaire Drive séparé. Les résultats ne valent pas validation sonore.

## Retour local R1 — 27 novembre
21 notes inspectées : 11 review (dont CONVENTION.md, faux positif documentaire), 5 fragments et 2 projets compatibles, 3 documents. Aucune collision de fichiers/nom, mais deux sauvegardes avec même code compilé ; conserver les deux. Les quatre hashes locaux correspondent au plan 3ea4b79. Les 500 patterns natifs Docs ne sont pas présents localement. Les dix sources musicales à examiner incluent scale/every/arp, chord/voicing, dec/cut, hush et un ancien rev avec argument suivi de setcps chaîné. Ne pas élargir aveuglément le profil Mother ; qualification sonore des instruments et des méthodes séparée. Audit amélioré : exclusion des guides identifiés, appels hors profil et groupes par code/projet (y compris état actif), aucune suppression.
