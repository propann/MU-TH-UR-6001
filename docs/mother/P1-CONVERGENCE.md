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
