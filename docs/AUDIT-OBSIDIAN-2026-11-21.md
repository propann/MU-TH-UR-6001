# Audit du système Obsidian — 21 novembre 2026

> Cet audit initial est complété par les preuves hôte reçues à 13:05 UTC :
> serveur actif, ports vérifiés, zéro extrait Copilot et bot confirmé en dry-run.
> Voir la [mise à jour du déploiement](DEPLOIEMENT.md#preuves-hôte-reçues-à-1305-utc).
> La sauvegarde SQLite séparée a aussi été testée ; la copie complète Drive reste à faire.

## Verdict

Le panneau natif et ses API disposent de tests concluants. Les fichiers des
modèles et de Piper sont présents, et une vraie synthèse vocale locale réussit.
La veille collecte des données, avec des sources en échec. La livraison complète
n’est pas encore validée : huit tests du socle échouent, l’index conserve du
contexte Copilot ancien et les contrôles des services réels restent à faire sur
le poste. Le [plan d’évolution](PLAN-EVOLUTION-OBSIDIAN.md) fixe cet ordre.

## Périmètre et preuves

Relecture des sources, unités utilisateur, modèles sur disque, base SQLite en
lecture seule et données du plugin RSS obtenues dans le coffre Drive officiel.
Compilation TypeScript et exécution séparée des 52 fichiers de tests Super IA.
Les poids des modèles ne sont pas chargés pour une génération dans cet audit.
Aucun service n’est démarré, aucun ordre ni action financière n’est effectué.

L’environnement de préparation ne joint pas les API hôte sur 3210, 8765 et
11434. Le socket Docker et le bus systemd sont refusés. Ces restrictions ne
prouvent pas que les services sont arrêtés. Les processus visibles dans cet
espace d’exécution ne permettent pas de conclure sur les processus de l’hôte.

Les détails RSS et résultats structurés sont conservés uniquement dans
`~/.superia/audits/2026-11-21-obsidian/`, avec permissions privées. Aucun article,
contenu de conversation, fichier de coffre ou secret n’est ajouté au dépôt.

## Tableau de situation

| Domaine | Constat vérifié | Ce qui manque |
|---|---|---|
| Panneau Obsidian | SuperIA Bridge 1.11.2 ; 33 tests réussis | essai réel Windows : texte, souris, voix et reprise réseau |
| Modèles locaux | quatre modèles de chat et embeddinggemma ; fichiers présents et tailles cohérentes | qualité, durée, placement CPU/GPU et disponibilité actuelle du moteur |
| Voix | vrai WAV Piper produit en 0,8 s sur CPU | écoute sur chaque appareil et volume perçu |
| Index | SQLite intègre ; 114 notes, 1 201 extraits, 512 vecteurs | nettoyage Copilot appliqué au service et progression de l’index sémantique |
| Historique et mémoire | deux conversations ; aucun souvenir enregistré | essai de reprise et proposition/validation sur le poste |
| RSS | 100 flux, 16 dossiers, 100 fichiers de cache correspondants | résoudre ou qualifier les 19 résultats non concluants |
| Trading | lecture seule testée ; API déclarée en boucle locale | état réel du moteur et confirmation dry-run depuis Quant Core |
| Synchronisation | métadonnées et cache RSS actualisés sur Drive ; plugin actif déclaré | vérification complète Linux/Windows et ouverture simultanée sans conflit |
| Sauvegarde | procédure de copie indépendante disponible | copie absente au chemin prévu, restauration isolée non vérifiée |
| Git | branches et changements locaux préservés | revue, correction des tests puis livraison reproductible |

## IA et mémoire

Inventaire des manifestes Ollama :

| Modèle | Volume approximatif déclaré | Usage prévu |
|---|---:|---|
| qwen3:8b | 5,23 Go | référence de comparaison |
| qwen3.5:9b | 6,55 Go | conversation à évaluer |
| qwen3.5:0.8b | 1,32 Go | tâches courtes à évaluer |
| huihui_ai/qwen3.5-abliterated:9b | 6,59 Go | variante expérimentale à comparer |
| embeddinggemma:latest | 0,62 Go | recherche documentaire, pas conversation |

L’audit contrôle la présence et la taille des blobs référencés, pas le hachage
complet des poids ni une inférence. Les déclarations Ollama fixent une requête
parallèle et un grand modèle chargé, un contexte de 8 192 tokens et l’écoute sur
127.0.0.1. Les performances de génération restent à mesurer sur le poste.

L’index sémantique est partiel : 512 vecteurs sur 1 201 extraits. Le moteur garde
une recherche par mots. Il contient encore 49 extraits issus de 19 notes du
dossier technique Copilot. Dernière date d’index enregistrée :
2026-11-21 à 10:15:35 UTC. Le correctif compilé exclut ces données et les purge
au démarrage, mais ce résultat n’est pas encore visible dans le cache lu.
Un compteur de mémoires à zéro signifie qu’aucun souvenir n’a été enregistré,
pas que le stockage est défectueux.

## Voix : vérification réelle

Piper a généré « Test du terminal. » avec le modèle français installé : sortie
WAV PCM 16 bits, mono, 22 050 Hz, durée 1,56 s, 68 652 octets ; génération en
0,8 s. Ce contrôle ne joue pas le son et ne valide donc ni les haut-parleurs,
ni l’écoute dans Obsidian. Les cinq tests du module vocal réussissent aussi.

## Veille RSS

RSS Dashboard 2.7.1 est déclaré actif. Sa dernière actualisation globale
mémorisée est le 21 novembre à **11:42:05 UTC, soit 12:42:05 à Paris**.
L’intervalle configuré est de 30 minutes. Les 100 identifiants de flux ont chacun
un fichier de cache correspondant dans le dossier Drive inspecté ; les fichiers
listés représentent environ 7,23 Mo. Aucun doublon d’URL ou d’identifiant n’a
été trouvé dans la configuration.

Résultats du dernier passage :

- 81 flux sans erreur et avec une actualisation réussie ;
- 17 flux signalent un délai dépassé ;
- 2 flux sont valides mais ne proposent aucune entrée ;
- parmi les flux en difficulté, 15 n’ont jamais eu de succès enregistré.

Il ne faut pas conclure que les 17 sites sont tous hors service : transport,
proxy et ancienne URL doivent être distingués. Le proxy CORS automatique est
activé et le code installé possède un délai global de 30 secondes pour analyser
un flux. Augmenter aveuglément les délais n’est pas une réparation.

Les 83 diagnostics présents comprennent deux succès plus anciens pour des flux
maintenant en erreur. Leur somme indique 1 429 entrées récupérées et 846 retenues
lors de leurs dernières réussites ; ce n’est pas un comptage exhaustif et
simultané des articles actuels. Quinze diagnostics conservent zéro article malgré
une récupération non vide. La conservation à 30 jours, les limites par source et
la coupure temporelle expliquent qu’un flux valide puisse apparaître vide.
Aucune règle globale de mots-clés ni règle de mots-clés par flux n’est active.

Les favoris et articles sauvegardés sont protégés ; les non-lus et articles
simplement étiquetés ne le sont pas. Les sauvegardes OPML et état utilisateur
sont activées dans le plugin, celle du fichier général de données est désactivée.
Ces options ne constituent pas une copie indépendante vérifiée du coffre.

Exemple d’URL à corriger après validation dans le lecteur : l’ancienne
[adresse Azure Updates](https://azure.microsoft.com/en-us/updates/feed/)
redirige vers une page HTML, et non vers un document RSS. Le nouvel
[endpoint Microsoft](https://www.microsoft.com/releasecommunications/api/v2/azure/rss)
annonce `application/rss+xml` ; son import complet reste à essayer dans Obsidian.
Les échecs de lecture de certains flux par l’outil web ne sont pas comptés comme
une preuve de panne de leurs sites.

Les articles cachés dans `.rss-dashboard-data` ne sont pas injectés automatiquement
dans le contexte IA : l’index documentaire exclut les dossiers cachés. Les
articles volontairement enregistrés en Markdown peuvent, eux, être recherchés.
Une connexion directe entre cache RSS et IA reste donc une évolution à réaliser,
sans rétablir l’ancien collecteur.

## Tests complets du dépôt Super IA

**173 tests exécutés : 165 réussis, 8 en échec, aucun ignoré.** Les huit fichiers
concernant directement index/chat, bridge, entrée LAN, streaming, voix, suivi
trading et serveur web totalisent **69 réussites sans échec**. Deux scénarios de
migration de l’infrastructure réussissent séparément.

| Fichier | Échecs | Observation |
|---|---:|---|
| connections.test.mjs | 3 | attentes d’anciens types et identifiants de fournisseurs absents du catalogue courant |
| connections-cli.test.mjs | 1 | sortie JSON vide dans le test ; la commande isolée produit bien du JSON, cause à isoler |
| machines.test.mjs | 1 | test attend trois machines, registre amorcé et sauvegardes en produisent quatre |
| process-runner.test.mjs | 1 | processus déclaré réussi mais sortie attendue absente du fichier capturé |
| readiness.test.mjs | 1 | test attend warn, verdict obtenu pass |
| toolchain-install.test.mjs | 1 | test attend des commandes d’installation alors que des outils sont déjà présents dans le PATH |

Les échecs CLI et capture de processus ont été reproduits séparément. Les tests
ne doivent pas être affaiblis pour afficher du vert : préciser le périmètre du
catalogue conservé, isoler l’environnement des fixtures, puis vérifier les
contrats de sortie. Aucun fournisseur supprimé n’est à réinstaller uniquement
pour satisfaire une ancienne assertion.

## Trading, synchronisation et sauvegardes

Le Compose Quant Core place le moteur et rack-agent dans le profil facultatif
`trading-engine`. Le script de démarrage actuel appelle `compose up -d` sans
activer ce profil et aucune valeur COMPOSE_PROFILES n’a été relevée dans la
configuration locale examinée. Cela ne permet pas de savoir si un moteur déjà
créé tourne encore. Il faut confronter l’état API, les conteneurs et le mode
confirmé avant d’ajuster le démarrage, sans lancer de nouvel ordre.

Le coffre Linux est un montage rclone avec cache, pas une copie hors ligne
complète. Aucun dossier de copie indépendante n’a été trouvé à
`~/Sauvegardes/SuperIA-Vault` et le dossier standard de sauvegardes Super IA
inspecté est vide. D’autres sauvegardes peuvent exister ailleurs ; elles ne
sont pas attestées par cet audit. Aucun test de restauration réelle n’a été fait.
