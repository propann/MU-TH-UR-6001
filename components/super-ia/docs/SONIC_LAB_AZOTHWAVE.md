# Azothwave — banque locale Sonic Lab V1.1

## Inventaire documentaire du 26 novembre 2026

Dossier Drive initial Azothwave - KO II, renommé Azothwave sans déplacer ni copier les fichiers. Racine synchronisée proposée : ~/GoogleDrive/Azothwave, à vérifier sur Pop!_OS. Le coffre SuperIA-Vault reste voisin, hors banque : éviter de faire indexer par Obsidian des dizaines de milliers de WAV.

Arborescence observée : BASS, CYMBALS, KICKS, LOOPS, MELODIES, PERC, SFX, SNARES, SYNTHS, VOIX. LOOPS possède des sous-dossiers NNN_BPM. ORGANISATION.md annonce 55 490 WAV après nettoyage, 20 packs thématiques sous 64 Mo et 999 fichiers ; ces chiffres historiques n'ont pas été recomptés sur Drive. Formats documentés : PCM 16 bits mono 24 kHz pour KICKS/SNARES/CYMBALS/PERC/BASS/VOIX, 32 kHz pour MELODIES/SYNTHS/LOOPS/SFX. Des listings partiels confirment les WAV et l'organisation ; fréquence, canaux et durée réels à vérifier sur fichiers locaux. Les liens physiques décrits dans la note ne sont pas garantis après synchronisation Drive. Aucun fichier audio dans Git.

## Décision : exploiter le stock, pas le reconstruire

1. Réutiliser les WAV existants ; aucune conversion globale, aucun déplacement interne ni renumérotation. Utiliser les catégories du premier dossier et le BPM du dossier de loops en priorité. Garder les packs comme sélections, pas comme doublons à indexer.
2. Scanner uniquement les dix familles principales ; exclure 00_SAMPLES_A_RANGER, 04_Pocket_Operator, 08_PACKS_64MB, 90_*, 99_Documentation et tools du stock actif par défaut. Adapter le scanner prototype : sa limite actuelle de 20 000 fichiers et sa classification lexicale ne conviennent pas à cette banque. Inventaire léger, cache incrémental, empreinte à la demande ou en tâche explicite ; ne pas lancer ffprobe sur tout à chaque ouverture.
3. Démarrer avec quelques WAV existants par catégorie ; lecture directe des octets via bridge local et transfert borné vers iframe isolée ; vérifier l'API Strudel verrouillée avant intégration. Ne pas assouplir CSP, ne pas exposer un serveur HTTP de fichiers, ne pas convertir systématiquement en PCM stéréo 44,1 kHz. Le prototype prepare.mjs reste un outil facultatif de compatibilité, non le flux standard.
4. Registre stable par identité de contenu, cache limité et chargement à la demande. Sauvegarder les références nécessaires à la restauration ; absence de fichier = erreur explicite sans remplacer par un autre son. Pas de chargement intégral en RAM. Sélections initiales par famille et BPM, puis packs stylistiques existants.
5. Mother reçoit une liste bornée de sons réellement utilisables, avec famille et BPM si connu ; jamais chemins absolus, contenu audio, ni ID inventés. Le modèle rédige uniquement les partitions, jamais accès disque ou commandes.
6. Qualifier quelques WAV 24/32 kHz, kicks, snares, hats, loops, restauration après redémarrage, limites mémoire, STOP et absence de réseau. Vérifier les licences des collections tierces avant redistribution ; utilisation locale uniquement par défaut.

## État

Prototype scanner/prepare et tests déposés sur develop (8759867), non qualifiés sur le stock réel. La banque Drive est renommée ; synchronisation locale et intégration audio restent à vérifier. Pas de changement du moteur V1. Le chemin local proposé est un réglage, pas une constante imposée.

## Source locale confirmée
Pop!_OS : Musique/Azothwave (espace terminal retiré), lien ~/.superia/sonic-lab/samples fonctionnel. Mesure utilisateur : 14G et 77 823 WAV toutes branches confondues, pas un nombre de sons uniques. Drive reste distinct et seuls Vault/Inbox sont montés. Nouveau index.mjs : dix familles, lecture RIFF PCM 16 bits bornée, BPM par dossier ou nom, identité SHA-256 à la demande, plafond 150 000 fichiers. Pas de conversion ni ffprobe global. Index hors banque et hors Git. Tests à exécuter. Intégration Strudel toujours à qualifier.

## Tri non destructif
Audit séparé de l'index : groupement par taille puis SHA-256 seulement pour tailles partagées. Rapport des groupes exacts, familles croisées, durées atypiques et erreurs. La taille logique des doublons n'est pas l'espace récupérable (liens physiques possibles). Aucun renommage, suppression, déplacement ni choix automatique de fichier canonique. Les variantes audio proches nécessitent une analyse distincte ; une durée longue n'est pas une erreur. Les packs et archives restent exclus de l'index actif. Après revue, construire une sélection virtuelle par style et famille ; conserver les sources. Commande : node audit.mjs ~/.superia/sonic-lab/index.json ~/.superia/sonic-lab/audit.json. Tests locaux à exécuter.

## Politique de nettoyage local
Le stock local est la source de travail ; Drive reste intact, mais son exhaustivité et sa concordance ne sont pas prouvées. tri.mjs produit une sélection virtuelle et des candidats longs, sans aucune mutation de la banque. Un doublon exact par famille est masqué dans la sélection ; les alias entre familles restent disponibles pour revue. Les seuils de durée sont des signaux, jamais des ordres de découpe. Une future optimisation ne doit écrire que des dérivés hors source, avec vérification audio, manifeste source/dérivé, empreintes et bascule réversible. Ne jamais supposer que les octets logiques exclus correspondent à de l'espace disque libérable. Aucune copie Drive supplémentaire requise. Exécuter après index et audit : node tri.mjs ~/.superia/sonic-lab/index.json ~/.superia/sonic-lab/audit.json ~/.superia/sonic-lab/tri-plan.json. Les erreurs d'index/audit doivent être examinées avant toute décision physique.
