# P1 — Convergence, lot candidat

Base : cbe9ccd. Main : c1abba0 (ancien commit de fusion sans changement propre par rapport à l'ancêtre commun). Develop : 804 commits spécifiques au moment de l'audit.

Récupération Arcade : 20 chemins du composant identiques entre les deux branches Arcade, tous inchangés dans develop depuis leur ancêtre commun. Le bundle généré engine.bundle.mjs est exclu ; le script test:engine le reconstruit. Les captures et changements photographiques ne sont pas repris. La sonde de disponibilité Desktop est préservée.

Conservation : Watch et ancienne canonique entièrement intégrés ; correctif de renommage Memory et test correspondant présents. Sauvegardes privées, Cloud, Quant et Sonic nécessitent une revue séparée ; aucune fusion globale de branches anciennes.

Qualification requise : build/typecheck/tests Arcade, build Desktop, recette navigateur intégrée, contrôle P0, simulation de fusion main/develop et inventaire des tags. Aucun résultat de test local revendiqué avant exécution. Aucun déploiement ni suppression autorisés par ce document.

## Revue résiduelle P1-02

Tool Guard : 14/14 lignes ajoutées au serveur présentes ; les quatre autres fichiers identiques incluent politique et tests. Seul l'ancien test Obsidian du workflow n'est plus applicable. Aucun import.

Sonic : 99/110 chemins identiques. Les ajouts du catalogue et du test audio sont présents. Les différences de build, CSP, durée CI et profil musical relèvent de l'intégration autonome plus récente. Ne pas réintroduire le bridge supprimé. Revue de sécurité CSP réservée au chantier P0.

Sauvegardes privées : six chemins n'ont pas changé depuis l'ancêtre commun (deux nouveaux, quatre modifiés) ; Memory.tsx a évolué. Le candidat refuse explicitement les sauvegardes v1, ce qui impose un plan de récupération et une qualification des clés avant intégration. Conserver la branche, ne pas promouvoir ce changement dans P1.

Recette Arcade : choix du navigateur par CHROME_BIN, détection de l'origine via URL et requêtes CDP via fetch natif. Qualification réelle encore requise.

## Sonic — réouverture après retour utilisateur

Le moteur et les racks sont présents mais le Desktop ne consommait pas les messages mix-state/master-state. Les volumes des trois partitions et du master sont réintroduits dans le Desktop via le protocole existant, avec vérification d'origine et acquittement. La sauvegarde utilise maintenant le snapshot multipartition (tempo, trois codes, noms, FX) et la restauration project-load avec contrôle de révision. Les anciennes notes Strudel restent lisibles comme partition active. Recette audio et persistance réelles requises. Les alias de samples et le copilote musical restent à examiner séparément.

### Sonic — alias instruments

Route GET dédiée et pont Desktop pour bd/sd/hh/cp/piano. Réutilisation du registre sonic-instruments-v1 local ; vérification SHA256 du WAV et fondamentale c3 du piano. Aucun accès réseau externe ni nouvelle banque. Tests de route ajoutés ; exécution à qualifier.

### Sonic — copilote musical local

Raccordement Desktop au mode music-chat existant, sélection du modèle local, discussion sans écriture par défaut, sélection explicite des partitions, validation moteur project-check, aperçu avant/après et confirmation humaine avant project-change. Révision contrôlée à l'application, aucune commande transport ni sauvegarde automatique, contexte documentaire désactivé. Trois essais maximum en cas de réponse invalide. Qualification TypeScript, modèles et navigateur encore requise.

## Évolution différée — MOTHER-COPILOT-01

Orientation opérateur du 5 décembre 2026 : un seul chat IA transversal, accessible depuis toutes les applications. Deux variantes UX à comparer : bulle persistante ou zone latérale réservée, rétractable. La conversation peut rester ouverte pendant la navigation ; le contexte et les capacités disponibles suivent l'espace actif, avec indication explicite du périmètre et des permissions. Sonic utilise les contrats musicaux et les propositions par partition, Memory les documents autorisés, les autres ateliers leurs propres capacités. Ne pas transférer automatiquement le contexte privé d'un espace à un autre. Réutiliser Tool Guard, ModuleRegistry et les API existantes ; aucune écriture sans autorisation appropriée. Choix de l'interface et réalisation différés après P1 ; conserver le copilote Sonic actuel comme adaptateur transitoire.

### Sonic — persistance et références

Master enregistré dans le frontmatter des nouveaux projets, restauré après project-load sans lecture automatique. Les fichiers audio passent par le client HTTP authentifié existant. Les références intégrées du catalogue peuvent enrichir le copilote dans la limite de contexte ; pas de références privées automatiques. Une demande d'ajout doit conserver textuellement le code précédent (contrôle conservateur, susceptible de refuser des reformattages légitimes). Tests et recette à exécuter.

## Cloud / NOVPN — convergence ciblée

Les anciennes branches Cloud contiennent un second gateway et des contrats de connexion antérieurs au transport NOVPN. Aucune fusion globale. Le compose de base et le gateway actif restent inchangés (coordination P0). L’overlay candidat corrige une ancre YAML inter-fichier non résolue, une redéclaration réseau incompatible et la sonde wget/HTTP d’une image distroless mTLS. La nouvelle sonde est une vivacité TCP locale, pas une preuve d’authentification ni de disponibilité fonctionnelle. Qualification : docker compose config, build, tests Go race, échange mTLS réel et reprise après redémarrage avec volume de test. Vérifier permissions du volume nonroot et persistance effective avant toute promotion. Aucun retrait de VPN, aucune modification de production.

### NOVPN — distribution

Le workflow candidat sépare les métadonnées de build des empreintes, vérifie le manifeste avant publication et exécute les tests Go race avant compilation. La détection textuelle de clés privées ne saute plus les binaires ; elle ne constitue pas un audit exhaustif. Les binaires déjà suivis dans Git sont réservés au nettoyage P0 : aucune suppression ni republication ici.

## Quant Core — recherche uniquement

Décision opérateur : aucun démarrage de bot, même dry-run ; pas de portefeuille, credentials ni trading réel. Les anciens scripts d'accès bot restent archivables après revue, sans import. Le contrôleur de qualité reconnaît désormais les fichiers futures/funding/mark/index et vérifie valeurs finies, prix positifs lorsque pertinents, ordre, grille temporelle et trous. Un audit sans série valide échoue. Tests synthétiques ajoutés ; aucun téléchargement ni exécution de bot. Develop a avancé de deux commits P0 depuis la base P1 ; convergence à effectuer sans écraser leurs neuf chemins de sécurité.

## Private Backup — P1

Durcissement du format historique V1 sans changement de format : répertoires privés, nettoyage après échec, refus des fichiers symboliques, vérification des octets réellement restaurés, refus des erreurs de lecture du journal hors ENOENT. La branche chiffrée V2 reste conservée sans fusion : elle refuse V1 et sa gestion des clés et des fichiers temporaires doit être qualifiée. Le gestionnaire de clés existant peut remplacer une clé de longueur invalide : chantier sécurité à coordonner avec P0 avant activation V2. Aucun accès aux données réelles ni migration effectuée.

### Protection des clés — P1

Refus de remplacer une clé invalide ou absente lorsqu'un coffre existe. Initialisation par fichier temporaire privé et lien atomique sans écrasement. Coffre JSON invalide : erreur explicite plutôt que réinitialisation. Tests ajoutés. Le support des liens physiques du filesystem et les accès concurrents doivent être qualifiés sur Windows et Linux. Aucun changement de clé réelle. La protection des mises à jour concurrentes du registre vault.enc reste un sujet distinct.

### Sauvegardes — copie chiffrée expérimentale

API interne createEncryptedBackupCopy : copie V1 vérifiée vers un conteneur chiffré distinct, clé de récupération explicite, aucun fichier clair dans la destination, contrôle avant publication. Le lecteur/restaurateur détecte V1 et ce nouveau format enveloppe V2. Le manifeste interne reste V1 ; ce format n'est pas compatible avec le prototype V2 historique (branche conservée). Création V1 par défaut inchangée, pas de migration automatique ni de raccordement UI/CLI avant qualification. Test synthétique de restauration, mauvaise clé, altération et collision ajouté. Vérifier compilation, limites mémoire, permissions et course de destination. Ne jamais journaliser la clé.

## Memory Cloud — concurrence documentaire

Cible opérateur : maître cloud, copies locales facultatives, clients humains et IA via API. Pas de bascule de volume dans P1. Sérialisation des mutations par racine dans un processus Node, refus des écritures via instance read-only, détection du conflit lorsqu'une note a disparu, versions uniques et nettoyage des temporaires. Tests synthétiques ajoutés. Ce verrou ne couvre pas plusieurs processus ni les écritures externes. Le protocole de synchronisation hors ligne reste à concevoir et qualifier ; aucun transfert privé effectué.

## Suite opérateur — qualification machine par machine et discipline Git

Après convergence, inventaire et qualification de chaque nœud (voir MACHINE-QUALIFICATION.md). Tout travail de développement publiable doit être commité et poussé depuis chaque machine sur GitHub, avec contrôle P0 préalable. Les données réelles restent dans le cloud privé, non dans Git. Aucun accès aux clones locaux effectué depuis ce lot.

## Memory Sync — planificateur candidat

Inventaire SHA256 en lecture seule et comparaison à trois états (base commune vérifiée, local, maître). Détection des conflits, suppressions à valider, exclusion des états techniques et clés usuelles. Aucun transfert, aucun effacement, aucune API publique ajoutée. Les manifestes sont privés. Le scan n'est pas un snapshot transactionnel ; revalider les empreintes avant toute future application. Les tests restent à exécuter.

### Memory — clôture des corrections de concurrence

Version restore sous verrou, création journal sans écrasement concurrent, chemins internes vérifiés, corbeille à identifiant unique, réécriture des liens via sauvegarde versionnée. Tests non exécutés. Synchronisation réelle, écriture binaire et déploiement cloud reportés en lot dédié après qualification ; ne pas présenter le planificateur comme un client de synchronisation opérationnel.
