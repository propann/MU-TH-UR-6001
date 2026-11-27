# SONIC LAB — Étude profonde du 27 novembre 2026

## Référence et périmètre
SHA fonctionnel 3ea4b79208c41f6f49599acb62f78187d57d0806, branche feat/sonic-lab-finition, PR #4 vers develop 22eb2d4. Avant ce lot documentaire : 7 commits, 24 fichiers, aucun retard sur develop. CI 46003578941 réussie ; 52/52 tests locaux, npm audit 0 vulnérabilité au moment du build, HTML 921 Kio, retour utilisateur global positif sur Pop!_OS. Pas de preuve détaillée pour chaque effet ni Windows. Le présent audit est statique et documentaire, pas un nouveau test d'écoute.

## Architecture et sources
- integrations/sonic-repl/src/main.js : transport, génération d'annulation, évaluation, audition, messages et cache sampler.
- project.js : source de vérité structurée, normalisation, empreinte de révision, compilation, transactions Mother ; trois scores 01/02/03, 20–300 BPM, 4000 caractères/score, 10000 cumulés, 24 niveaux de grammaire.
- project-ui.js : onglets, éditeurs, racks FX, audition temporaire, historique de 30 insertions/transactions (certains chemins de chargement à borner).
- compat.js : profil littéral note/n/s/sound/stack, méthodes s/sound/gain/lpf/hpf/room/delay/pan/fast/slow/rev/decay/sustain/attack/release. Conversion historique limitée ; ni JS arbitraire ni tempo dans une partition.
- track-editor.js et text-tools.js : analyse conservative, widgets CodeMirror, complétion, undo ; les widgets ne sont pas sauvegardés.
- meter.js : bus master Web Audio, gain direct, oscilloscope et spectre ; 25 Hz en lecture, 5 Hz au repos, buffers réutilisés.
- events-view.js : événements réels, maximum 1024, rendu suspendu lorsque masqué.
- library.js et strudel/ : 43 fragments, 38 sans banque externe qualifiés par signal en CI, 5 génériques désactivés ; 30 cartes/page, recherche 100 ms. 12,65 Ko JSON compact, 2418 octets de code. Test 100000 objets = pagination seulement.
- sample-browser.js et integrations/azoth-sample-engine : navigation, WAV locaux, registre de références SHA-256, cache décodé 128 Mio/128 entrées, 8 Mio par fichier. Pas d'éviction automatique.
- integrations/obsidian/superia-bridge/main.js (IntegratedSonicView) : coffre, faders, Mother, import/export, messages corrélés, sauvegardes. Plugin partagé avec autres fonctions ; changements doivent rester ciblés.
- build-embedded.mjs : Vite 6.4.6, core 1.0.1, REPL dépendance 1.0.2, bundle HTML autonome, patch SuperDough local, CSP sans réseau. Node 22.
- scripts/installer-sonic-lab.mjs : plan SHA-256 avant/après, sauvegarde hors coffre, rollback conditionnel ; quatre artefacts, pas data.json. Pas une transaction atomique contre panne ou sync concurrente.

## Contrat partition / bridge sonic-v2
Iframe opaque allow-scripts, contrôle source parent ; côté Obsidian contrôle contentWindow et origin null. Identifiants numériques corrélés, délais bornés. snapshot(compose/save/export/import) retourne code compilé, projet, révision, références optionnelles. project-load vérifie code compilé et révision, arrête puis restaure. project-change vérifie empreinte et lot de changements ; Mother ne peut écrire que partitionId/code, pas FX, tempo, transport ou sauvegarde. append/replace vérifient code et partition active. master-gain/project-gain : file faders 50 ms, dernière valeur par canal ; commandes normales indépendantes. Les modifications live du moteur sont regroupées à 70 ms. Aucun engagement audio-rate, phase ou latence stricte. Les racks sont overrides de patterns, pas bus post-effets. Master, mute/solo non persistés par choix actuel.

## Preuves et risques
P0 SL-A01 : concurrence faders et snapshot/load. Une commande en attente peut dépasser la frontière de sauvegarde/restauration ; tester et introduire barrière/epoch, annulation et ACK cohérents. Ne pas supprimer la capacité de mixer pendant Mother. Tester conflit de révision dû au gain.
P0 SL-A02 : coffre Drive, doublons et fichiers natifs Google Docs (voir SONIC_LAB_COFFRE_ALIGNEMENT.md). Aucune migration destructive.
P1 SL-A03 : validation bridge moins stricte que moteur (FX, noms, cumul, grammaire) ; source de schéma commune, erreurs explicites, tests négatifs.
P1 SL-A04 : stack imbriqués après insertions répétées ; normaliser uniquement les groupes sans effets propres et avec preuve de non-régression, garder commentaires/ordre ; ne pas aplatir un groupe avec transformations.
P1 SL-A05 : limites contexte Mother 8000 caractères, 3 références, priorité coffre validé ; envisager résumés et contexte ciblé par partition, sans activer RAG général. Références traitées comme données non fiables ; aucun auto-play.
P1 SL-A06 : registre WAV local, dépend du chemin et des empreintes ; portabilité non garantie entre machines. Manifeste de dépendances, réassociation par hash, erreurs visibles et cache LRU sûr.
P1 SL-A07 : gain/FX et phase : CI mesure silence/reprise gain et signal, pas réponse fréquentielle de chaque filtre, stéréo, réverbération, délai, ou continuité. Mesurer latences, phase, clipping, queues et CPU/RAM. Diagnostic 440 Hz et preview WAV distincts du master.
P1 SL-A08 : sauvegarde Markdown créée sans écrasement ; projet et code dupliqué, exactitude stricte à la restauration ; vérifier CRLF, édition manuelle, export titre/key, sauvegarde concurrente, récupération après fermeture. Pas de restauration physique complète confirmée.
P1 SL-A09 : registre de samples append-only, lookup linéaire et limites cache ; mesurer et compacter avec sauvegarde, sans toucher WAV.
P2 SL-A10 : interface et architecture : main.js moteur et classe bridge à scinder après tests ; protocole typé, tests contrats, états transport explicites, messages d'erreur accessibles, budget rendu et bench.
P2 SL-A11 : sécurité/licences : CSP isolée, pas de réseau moteur, validation syntaxique restrictive ; vérifier dépendances, licences AGPL et provenance des contenus avant redistribution. Limites de ressources et mini-notation à auditer pour éviter gel. Pas de garantie d'absence de vulnérabilité.
P2 SL-A12 : 43 fragments embarqués vs 500 annoncés dans le coffre ; qualifier corpus, ne pas promouvoir automatiquement. Guide historique confond méthodes Strudel générales et profil supporté.

## Qualification de sortie
CI verte sur le SHA candidat, revue humaine PR #4, recette Obsidian Pop!_OS : PLAY/UPDATE/STOP, tous sliders/racks, faders pendant Mother, mute/solo, préécoute, 3 partitions, sauvegarde/reload exact, sample réel après redémarrage, fermeture silencieuse ; puis Windows après accord séparé. Relever OS/version Obsidian/hash plugin, mesures et anomalies. Aucun merge ni déploiement par cet audit.

## Suivi R0 — barrière de commandes
Correctif : avant toute requête corrélée, vider la file de gains et attendre les ACK. Pendant la barrière et les requêtes moteur, faders verrouillés ; pendant la génération IA (sans requête moteur), ils restent actifs. En cas d'échec ou timeout gain, annuler l'opération en attente et demander vérification des gains. Tests de sauvegarde et refus de restauration ajoutés. La concurrence avec l'éditeur interne reste protégée par les empreintes de révision ; recette Electron à faire.

## Addendum de livraison — 20 h 30

Les chiffres et le profil de l'audit initial décrivent 3ea4b79, non le candidat actuel. Native V4 247484b installé selon opérateur ; corpus 500 recettes, 98 tests rapportés, logique consolidée 500/500. L'incident navigateur local et les risques physiques ne sont pas levés. Voir [journal](SONIC_LAB_JOURNAL_2026-11-27.md) et [gel V4](SONIC_LAB_GEL_NATIVE_V4.md).
